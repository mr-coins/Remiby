import { digest } from './devices.js'
const keyDigest = 'ed9205122e510019d40182389185d3679531b58f6adba153290f515c3f78af86'
const accounts =
  'WITH users AS (SELECT id AS owner,created,1 AS registered FROM google_accounts UNION ALL SELECT owner,created,0 FROM sync_people) '
export const metricSchema = [
  'CREATE TABLE IF NOT EXISTS journeys(id TEXT PRIMARY KEY, day TEXT NOT NULL, channel TEXT NOT NULL, stage INTEGER NOT NULL, apk INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS journey_day ON journeys(day)'
]
export async function traffic(db,b) {
  const stages={view:1,web:2,opened:3,added:4,apk:1}
  if(typeof b.id!=='string'|| !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(b.id) ||
    !['instagram','telegram','google','direct','other'].includes(b.channel) ||
    typeof b.step!=='string'||!Object.hasOwn(stages,b.step))return new Response(null,{status:400})
  await db.prepare(`INSERT INTO journeys VALUES(?,date('now'),?,?,?) ON CONFLICT(id) DO UPDATE
    SET stage=max(stage,excluded.stage),apk=max(apk,excluded.apk)`)
    .bind(b.id,b.channel,stages[b.step],Number(b.step==='apk')).run()
  if(b.step==='view')await db.prepare("DELETE FROM journeys WHERE day<date('now','-89 days')").run()
  return new Response(null,{status:204})
}

export async function report(db, body) {
  const send = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options':'nosniff' } })
  if (typeof body.key !== 'string' || body.key.length !== 64 || (await digest(body.key)) !== keyDigest)
    return send({}, 403)
  const page = Number.isSafeInteger(body.page) && body.page >= 0 && body.page < 100000 ? body.page : 0
  const cutoff=Number.isSafeInteger(body.until)?Math.min(Date.now(),body.until):Date.now()
  const query=typeof body.search==='string'?body.search.trim().slice(0,254).toLowerCase():''
  const filter=' FROM users u LEFT JOIN verified_emails e ON u.owner=e.owner WHERE u.created<=? AND (?=\'\' OR instr(lower(e.email),?)>0)'
  const size=body.export===true?250:50
  const users=db.prepare(accounts+`, selected AS (
      SELECT u.*,e.email ${filter} ORDER BY u.created DESC,u.owner LIMIT ? OFFSET ?)
    SELECT u.created,u.registered,u.email,max(d.last) last_seen,count(d.day) days,coalesce(sum(d.visits),0) visits,
      EXISTS(SELECT 1 FROM private_lists l WHERE l.owner=u.owner) activated
    FROM selected u LEFT JOIN usage_days d ON u.owner=d.owner AND d.day>=date('now','-29 days')
    GROUP BY u.owner ORDER BY u.created DESC,u.owner`).bind(cutoff,query,query,size,page*size)
  const count=db.prepare(accounts+'SELECT count(*) n'+filter).bind(cutoff,query,query)
  const summary=body.export===true||body.listOnly===true?[]:[
    db.prepare(accounts+`SELECT count(*) total,coalesce(sum(registered),0) registered,
      count(CASE WHEN created>=unixepoch('now','-7 days')*1000 THEN 1 END) new7,
      count(CASE WHEN EXISTS(SELECT 1 FROM private_lists l WHERE l.owner=users.owner) THEN 1 END) activated FROM users`),
    db.prepare(`SELECT count(distinct case when day=date('now') then owner end) dau,
      count(distinct case when day>=date('now','-6 days') then owner end) wau,count(distinct owner) mau,
      coalesce(sum(visits),0) visits FROM usage_days WHERE day>=date('now','-29 days')`),
    db.prepare("SELECT day,count(*) people,sum(visits) visits FROM usage_days WHERE day>=date('now','-29 days') GROUP BY day ORDER BY day"),
    db.prepare(accounts+`, periods(n) AS (VALUES(1),(7),(14),(30)),
      cohorts AS (SELECT owner,date(created/1000,'unixepoch') first_day FROM users WHERE date(created/1000,'unixepoch')>=date('now','-89 days'))
      SELECT n,count(c.owner) eligible,count(d.owner) returned FROM periods p
      LEFT JOIN cohorts c ON date(c.first_day,'+'||p.n||' days')<date('now')
      LEFT JOIN usage_days d ON d.owner=c.owner AND d.day=date(c.first_day,'+'||p.n||' days')
      GROUP BY n ORDER BY n`),
    db.prepare(`SELECT channel,count(*) views,sum(stage>=2) web,sum(stage>=3) opened,sum(stage>=4) added,sum(apk) downloads,min(day) since
      FROM journeys WHERE day>=date('now','-29 days') GROUP BY channel ORDER BY views DESC`),
    db.prepare("SELECT count(*) joined FROM members WHERE joined>=unixepoch('now','-29 days','start of day')*1000")
  ]
  const [rows,total,totals,activity,history,retention,channels,referrals]=await db.batch([users,count,...summary])
  const list={users:rows.results,matched:total.results[0].n,until:cutoff}
  if(!summary.length)return send(list)
  return send({...list,stats:{...totals.results[0],...activity.results[0],...referrals.results[0]},
    history:history.results,retention:retention.results,channels:channels.results})
}