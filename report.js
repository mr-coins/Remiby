import { digest } from './devices.js'
const keyDigest = 'ed9205122e510019d40182389185d3679531b58f6adba153290f515c3f78af86'
const accounts =
  'WITH users AS (SELECT id AS owner,created,1 AS registered FROM google_accounts UNION ALL SELECT owner,created,0 FROM sync_people) '
export async function report(db, body) {
  const send = (data, status = 200) =>
    Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
  if (typeof body.key !== 'string' || body.key.length !== 64 || (await digest(body.key)) !== keyDigest)
    return send({}, 403)
  const page = Number.isSafeInteger(body.page) && body.page >= 0 && body.page < 100000 ? body.page : 0
  const [totals, activity, history, users] = await db.batch([
    db.prepare(
      accounts +
        `SELECT count(*) total,coalesce(sum(registered),0) registered,
 count(CASE WHEN created>=unixepoch('now','-7 days')*1000 THEN 1 END) new7,
 count(CASE WHEN EXISTS(SELECT 1 FROM private_lists l WHERE l.owner=users.owner) THEN 1 END) activated FROM users`
    ),
    db.prepare(`SELECT count(distinct case when day=date('now') then owner end) dau,
 count(distinct case when day>=date('now','-6 days') then owner end) wau,count(distinct owner) mau,
 coalesce(sum(visits),0) visits FROM usage_days WHERE day>=date('now','-29 days')`),
    db.prepare(
      "SELECT day,count(*) people,sum(visits) visits FROM usage_days WHERE day>=date('now','-13 days') GROUP BY day ORDER BY day"
    ),
    db
      .prepare(
        accounts +
          `SELECT u.created,u.registered,e.email,max(d.last) last_seen,count(d.day) days,coalesce(sum(d.visits),0) visits FROM (SELECT * FROM users ORDER BY created DESC,owner LIMIT 50 OFFSET ?) u LEFT JOIN verified_emails e ON u.owner=e.owner LEFT JOIN usage_days d ON u.owner=d.owner AND d.day>=date('now','-29 days') GROUP BY u.owner ORDER BY u.created DESC,u.owner`
      )
      .bind(page * 50)
  ])
  return send({
    stats: { ...totals.results[0], ...activity.results[0] },
    history: history.results,
    users: users.results
  })
}
