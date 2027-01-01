import { deviceSchema, deviceOwner, primaryDevice, devices, visit } from './devices.js'
import { report, traffic, metricSchema } from './report.js'
import { syncPrivate, privateSchema } from './private-sync.js'
import { createPlan } from './plan-service.js'
import { and, eq, gt, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { env } from 'cloudflare:workers'
const getDb = () => drizzle(env.DB)
import { families as F, sessions as S, members as M, attempts as T } from './worker-schema'
import { googleSession, authSchema, withGoogleChallenge } from './ai-auth.js'

const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
const uuid = () => crypto.randomUUID()
function clean(rows: any[], tasks: boolean) {
  if (!Array.isArray(rows) || rows.length > 3000) throw Error()
  return rows.map((r) => {
    if (
      !/^[a-f0-9-]{36}$/.test(r.id) ||
      typeof r.name !== 'string' ||
      !r.name.trim() ||
      r.name.length > 12000
    )
      throw Error()
    const rule = r.repeat
    const repeat =
      rule &&
      ['day', 'week', 'month', 'year'].includes(rule.unit) &&
      Number.isInteger(rule.n) &&
      rule.n > 0 &&
      rule.n <= 999
        ? {
            unit: rule.unit,
            n: rule.n,
            anchor:
              Number.isInteger(rule.anchor) && rule.anchor > 0 && rule.anchor <= 31 ? rule.anchor : undefined
          }
        : null
    const common = {
      author: '',
      assignee: '',
      repeat,
      last: Number(r.last) || 0,
      next: Number(r.next) || 0,
      id: r.id,
      name: r.name,
      done: Number(r.done) || 0,
      priority: [1, 2, 3].includes(r.priority) ? r.priority : 0
    }
    if (tasks && (!Number.isSafeInteger(r.at) || !Number.isFinite(new Date(r.at).getTime()))) throw Error()
    return tasks
      ? {
          ...common,
          at: r.at,
          ...(!r.todo && ['off', 'quiet'].includes(r.signal) ? { signal: r.signal } : {}),
          ...(!r.todo && r.signal !== 'off' && [5, 10, 15, 30, 60, 120, 1440].includes(r.lead)
            ? { lead: r.lead }
            : {}),
          ...(r.todo ? { todo: true } : {}),
          range: !!r.range,
          ...(r.event ? { event: true } : {}),
          ...(r.week ? { week: true } : {}),
          ...(Number.isInteger(r.minutes) && r.minutes > 0 && r.minutes <= 720 ? { minutes: r.minutes } : {})
        }
      : {
          ...common,
          ...(typeof r.parent === 'string' && /^[a-f0-9-]{36}$/.test(r.parent) ? { parent: r.parent } : {}),
          ...(typeof r.qty === 'string' && r.qty ? { qty: r.qty.slice(0, 60) } : {}),
          added: Number(r.added) || 0,
          used: Number(r.used) || 1
        }
  })
}
async function POST(req: Request) {
  if (req.headers.get('x-remiby') !== '1' || req.headers.get('sec-fetch-site') === 'cross-site')
    return reply({}, 403)
  const b = await req.json<any>().catch(() => null)
  if (!b || typeof b.op !== 'string') return reply({}, 400)
  if (b.op === 'report' || b.op === 'traffic') {
    const key = b.op + ':' + (req.headers.get('cf-connecting-ip') || 'unknown')
    if (!(await env.REMIBY_LIMIT.limit({key})).success) return reply({},429)
    return b.op === 'report' ? report(env.DB,b) : traffic(env.DB,b)
  }
  const client = env.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || ''
  const db = getDb(),
    guest = typeof b.invite === 'string'
  const token = req.headers.get('cookie')?.match(/(?:^|; *)__Host-remiby=([a-f0-9-]+)/)?.[1] || ''
  const session = (id: string) =>
    Response.json(
      { ok: true },
      {
        headers: {
          'Cache-Control': 'no-store',
          'Set-Cookie':
            '__Host-remiby=' + id + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + (id ? 31536000 : 0)
        }
      }
    )
  const current = (
    await db
      .select()
      .from(S)
      .where(and(eq(S.token, token), gt(S.expires, Date.now())))
  )[0]?.owner
  if (['startSync', 'pair', 'makeCode'].includes(b.op)) return reply({}, 410)
  if (
    [
      'accountStatus',
      'privateSync',
      'visit',
      'startSync',
      'pair',
      'detach',
      'deleteSync',
      'makeCode',
      'disconnectOthers'
    ].includes(b.op)
  ) {
    const google = current
      ? await env.DB.prepare('SELECT subject FROM google_accounts WHERE id=?').bind(current).first('subject')
      : null
    const linked = await deviceOwner(req, env.DB)
    const personal = linked || (google ? current : null)
    const subject = linked || google
    if (b.op === 'accountStatus') {
      const ownedLists = google
        ? await env.DB.prepare(
            'SELECT (SELECT count(*) FROM families WHERE owner=?) + (SELECT count(*) FROM remiby_spaces WHERE host=?) AS total'
          ).bind(current, current).first<number>('total')
        : 0
      const status = {
        client,
        subject,
        linked: !!linked,
        primary: linked ? await primaryDevice(req, env.DB, linked) : !!google,
        ownedLists,
        hasList: !!ownedLists
      }
      if (b.prepareSignIn === true && client && (!subject || linked)) return withGoogleChallenge(status)
      return reply(status)
    }
    if (b.op === 'privateSync' || b.op === 'visit') {
      if (!personal) return reply({}, 401)
      if (subject !== b.account) return reply({}, 403)
      if (b.op === 'visit') {
        await visit(env.DB, personal)
        return reply({ ok: true })
      }
      return syncPrivate(env.DB, personal, b, clean)
    }
    return devices(req, env.DB, b, personal, !!google && !linked)
  }
  if (b.op === 'google') {
    if (!['start', 'login', 'handoff', 'finish'].includes(b.action)) return reply({}, 400)
    return googleSession(req, env.DB, client, b, undefined, current || null)
  }
  if (b.op === 'start') {
    if (current) return reply({ ok: true })
    const key = uuid()
    await db.insert(S).values({ token: key, owner: 'device:' + uuid(), expires: Date.now() + 31536000000 })
    return session(key)
  }
  if (b.op === 'join') {
    const [group] = await db
      .select({owner:F.owner})
      .from(F)
      .where(eq(F.code, String(b.link)))
    if (!group) return reply({}, 403)
    if (group.owner === current) return reply({ self: true, space: '' })
    if (
      current &&
      (await env.DB.prepare('SELECT 1 FROM remiby_spaces WHERE id=? AND host=?')
        .bind(group.owner, current)
        .first())
    )
      return reply({ self: true, space: group.owner })
    const [known] = await db
      .select()
      .from(M)
      .where(and(eq(M.owner, group.owner), eq(M.token, String(b.known))))
    if (known) return reply({ key: known.token })
    const people = await db.select({ name: M.name }).from(M).where(eq(M.owner, group.owner))
    if (people.length >= 50) return reply({}, 429)
    const key = uuid()
    const platform =
      ['Android', 'iPhone', 'iPad', 'Windows', 'Mac', 'Linux'].find((k) =>
        req.headers.get('user-agent')?.includes(k)
      ) || 'Web'
    const name = typeof b.name === 'string' ? b.name.trim().slice(0, 50) : ''
    const avatar = Number.isInteger(b.avatar) && b.avatar >= 0 && b.avatar < 17 ? b.avatar : 0
    await db.insert(M).values({
      token: key,
      publicId: uuid(),
      owner: group.owner,
      avatar,
      device: platform,
      joined: Date.now(),
      name: name || 'Гость · ' + uuid().slice(-4)
    })
    return reply({ key })
  }
  if (b.op === 'logout') {
    await db.delete(S).where(eq(S.token, token))
    return session('')
  }
  if (['login', 'register'].includes(b.op)) return reply({}, 410)
  const [member] = guest ? await db.select().from(M).where(eq(M.token, b.invite)) : []
  if (guest && ['spaces', 'newSpace'].includes(b.op)) return reply({}, 403)
  if (!guest && !current && b.op === 'spaces') return reply({spaces:[],primary:false})
  if (!guest && current && b.op === 'spaces') {
    const { results } = await env.DB.prepare(
      'SELECT id,name FROM remiby_spaces WHERE host=? ORDER BY created'
    )
      .bind(current)
      .all()
    const primary = !!(await env.DB.prepare('SELECT 1 FROM families WHERE owner=?').bind(current).first())
    return reply({ spaces: results, primary })
  }
  if (!guest && current && b.op === 'newSpace') {
    const name = String(b.name || '')
      .trim()
      .slice(0, 40)
    if (!name) return reply({}, 400)
    const id = 'space:' + uuid()
    const [result] = await env.DB.batch([
      env.DB.prepare(
        'INSERT OR IGNORE INTO remiby_spaces(id,host,name,created) SELECT ?,?,?,? WHERE (SELECT count(*) FROM remiby_spaces WHERE host=?)<30'
      ).bind(id, current, name, Date.now(), current),
      env.DB.prepare('INSERT INTO families(owner,code) SELECT id,? FROM remiby_spaces WHERE id=? AND host=?')
        .bind(uuid(),id,current)
    ])
    return result.meta.changes ? reply({ id }) : reply({}, 409)
  }
  let owner = guest ? member?.owner : current
  if (!guest && current && b.space) {
    if (
      typeof b.space !== 'string' ||
      !(await env.DB.prepare('SELECT 1 FROM remiby_spaces WHERE host=? AND id=?')
        .bind(current, b.space)
        .first())
    )
      return reply({}, 403)
    owner = b.space
  }
  if (!owner) return reply({}, guest ? 403 : 401)
  if (b.op === 'leaveSpace') {
    if (!member) return reply({}, 403)
    await env.DB.batch([
      env.DB.prepare('DELETE FROM remiby_transfers WHERE owner=? AND recipient=?').bind(owner,member.publicId),
      env.DB.prepare('DELETE FROM members WHERE owner=? AND token=?').bind(owner,member.token)
    ])
    return reply({ ok: true })
  }
  if (b.op === 'deleteSpace') {
    if (guest || !current) return reply({}, 403)
    if (!Number.isInteger(b.rev) || typeof b.code !== 'string') return reply({}, 400)
    // Keep the same guard throughout the transaction. Old tabs cannot delete a replacement list.
    const guard = ' AND EXISTS(SELECT 1 FROM families WHERE owner=? AND revision=? AND code=?)'
    const params = [owner,b.rev,b.code]
    const batch = await env.DB.batch([
      ...['members','remiby_profiles','remiby_transfers'].map(table =>
        env.DB.prepare('DELETE FROM '+table+' WHERE owner=?'+guard).bind(owner,...params)),
      env.DB.prepare('DELETE FROM remiby_spaces WHERE host=? AND id=?'+guard).bind(current,owner,...params),
      env.DB.prepare('DELETE FROM families WHERE owner=? AND revision=? AND code=?').bind(...params)
    ])
    return batch[batch.length-1].meta.changes ? reply({ ok:true }) : reply({},409)
  }
  const where = eq(F.owner, owner)
  const hand = await env.DB.prepare('SELECT recipient FROM remiby_transfers WHERE owner=? AND expires>?')
    .bind(owner, Date.now())
    .first()
  if (b.op === 'offer') {
    if (guest) return reply({}, 403)
    if (!b.to) {
      await env.DB.prepare('DELETE FROM remiby_transfers WHERE owner=?').bind(owner).run()
      return reply({ ok: true })
    }
    const target = await env.DB.prepare('SELECT public_id FROM members WHERE owner=? AND public_id=?')
      .bind(owner, b.to)
      .first()
    if (!target) return reply({}, 404)
    await env.DB.prepare('INSERT OR REPLACE INTO remiby_transfers(owner,recipient,expires) VALUES(?,?,?)')
      .bind(owner, b.to, Date.now() + 86400000)
      .run()
    return reply({ ok: true })
  }
  if (b.op === 'acceptOwner') {
    if (!member || !current || current === owner || hand?.recipient !== member.publicId) return reply({}, 403)
    const existing = await env.DB.prepare('SELECT owner FROM families WHERE owner=?').bind(current).first()
    if (existing) return reply({}, 409)
    const old = await env.DB.prepare('SELECT revision,payload FROM families WHERE owner=?')
      .bind(owner)
      .first()
    if (!old) return reply({}, 404)
    const records = JSON.parse(String(old.payload))
    for (const row of [...records.tasks, ...records.goods]) {
      if (row.author === 'owner') row.author = 'previous:' + uuid()
      if (row.author === member.publicId) row.author = 'owner'
      if (row.assignee === 'owner') row.assignee = ''
      if (row.assignee === member.publicId) row.assignee = 'owner'
    }
    const newCode = uuid()
    const guard = ' AND EXISTS(SELECT 1 FROM families WHERE owner=? AND code=?)'
    const results = await env.DB.batch([
      env.DB.prepare(
        'INSERT INTO families(owner,code,revision,payload) SELECT ?,?,revision+1,? FROM families WHERE owner=? AND revision=? AND EXISTS(SELECT 1 FROM remiby_transfers WHERE owner=? AND recipient=? AND expires>?) AND EXISTS(SELECT 1 FROM members WHERE owner=? AND token=?)'
      ).bind(
        current,
        newCode,
        JSON.stringify(records),
        owner,
        old.revision,
        owner,
        member.publicId,
        Date.now(),
        owner,
        b.invite
      ),
      env.DB.prepare('DELETE FROM members WHERE owner=? AND token=?' + guard).bind(
        owner,
        b.invite,
        current,
        newCode
      ),
      env.DB.prepare('UPDATE members SET owner=? WHERE owner=?' + guard).bind(
        current,
        owner,
        current,
        newCode
      ),
      env.DB.prepare('DELETE FROM families WHERE owner=?' + guard).bind(owner, current, newCode),
      env.DB.prepare('DELETE FROM remiby_transfers WHERE owner=?' + guard).bind(owner, current, newCode),
      env.DB.prepare('DELETE FROM remiby_profiles WHERE owner=?' + guard).bind(owner, current, newCode),
      env.DB.prepare(
        'INSERT OR REPLACE INTO remiby_profiles(owner,name,avatar) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM families WHERE owner=? AND code=?)'
      ).bind(current, member.name, member.avatar, current, newCode),
      env.DB.prepare('DELETE FROM remiby_spaces WHERE id=?' + guard).bind(owner, current, newCode)
    ])
    return results[0].meta.changes ? reply({ ok: true }) : reply({}, 409)
  }
  if (b.op === 'myProfile') {
    const name = String(b.name || '')
      .trim()
      .slice(0, 50)
    const avatar = b.avatar
    if (!Number.isInteger(avatar) || avatar < 0 || avatar > 16) return reply({}, 400)
    if (guest)
      await db
        .update(M)
        .set({ name: name || 'Гость · ' + member.publicId.slice(-4), avatar })
        .where(and(eq(M.owner, owner), eq(M.token, b.invite)))
    else
      await env.DB.prepare(
        'INSERT INTO remiby_profiles(owner,name,avatar) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET name=excluded.name,avatar=excluded.avatar'
      )
        .bind(owner, name, avatar)
        .run()
  }
  const scope = member?.scope || 'both'
  const rights = {
    scope,
    edit: !guest || !!member.editing,
    remove: !guest || !!member.deleting,
    complete: !guest || !!member.finish
  }
  const visible = (k: string) => scope === 'both' || scope === k
  if (!guest && b.op === 'open' && owner === current && b.create === true)
    await env.DB.prepare('INSERT OR IGNORE INTO families(owner,code) VALUES(?,?)').bind(owner,uuid()).run()
  if (['profile', 'rotate', 'rename', 'grant', 'remove'].includes(b.op)) {
    if (guest) return reply({}, 403)
    const match = and(eq(M.publicId, b.token || ''), eq(M.owner, owner))
    if (b.op === 'profile') {
      const name = String(b.name || '')
        .trim()
        .slice(0, 50)
      if (
        !name ||
        !['goods', 'tasks', 'both'].includes(b.scope) ||
        !Number.isInteger(b.avatar) ||
        b.avatar < 0 ||
        b.avatar > 16
      )
        return reply({}, 400)
      const [old] = await db.select().from(M).where(match)
      if (!old) return reply({}, 404)
      if (old.scope !== b.scope && b.scope !== 'both') await db.update(F).set({ code: uuid() }).where(where)
      await db
        .update(M)
        .set({
          name,
          avatar: b.avatar,
          scope: b.scope,
          finish: b.complete === true ? 1 : 0,
          editing: b.edit === true ? 1 : 0,
          deleting: b.remove === true ? 1 : 0
        })
        .where(match)
    } else if (b.op === 'rename') {
      const name = String(b.name || '')
        .trim()
        .slice(0, 50)
      if (!name) return reply({}, 400)
      await db.update(M).set({ name }).where(match)
    } else if (b.op === 'remove' || b.op === 'rotate') {
      await db.update(F).set({ code: uuid() }).where(where)
      if (b.op === 'remove') await db.delete(M).where(match)
    } else
      await db
        .update(M)
        .set({ finish: b.finish === true ? 1 : 0 })
        .where(match)
  }
  // Avoid materializing a large payload when only the roster has changed.
  const seen = b.op === 'open' && Number.isSafeInteger(b.rev) && (!guest || b.scope === scope) ? b.rev : -1
  const expected = !guest && typeof b.expectedCode === 'string' ? b.expectedCode : ''
  let family = await env.DB.prepare(
    "SELECT code,revision,CASE WHEN revision<>? OR (?<>'' AND code<>?) THEN payload END AS payload FROM families WHERE owner=?"
  ).bind(seen,expected,expected,owner).first<{code:string,revision:number,payload:string|null}>()
  // Older releases could leave an empty named list if navigation was interrupted.
  if (!family && !guest && b.op === 'open' && owner !== current) {
    await env.DB.prepare('INSERT OR IGNORE INTO families(owner,code) SELECT id,? FROM remiby_spaces WHERE id=? AND host=?')
      .bind(uuid(),owner,current).run()
    family = await env.DB.prepare('SELECT code,revision,payload FROM families WHERE owner=?').bind(owner).first()
  }
  if (!family) return reply({}, !guest && b.op === 'open' ? 410 : 403)
  const self = member?.publicId || 'owner'
  const roster = await db
    .select({
      id: M.publicId, name: M.name, avatar: M.avatar, scope: M.scope,
      ...(!guest && b.op !== 'save' ? {
        token: M.publicId, finish: M.finish, edit: M.editing, remove: M.deleting,
        device: M.device, joined: M.joined
      } : {})
    })
    .from(M)
    .where(eq(M.owner, owner))
  if (b.op === 'save') {
    if (expected && expected !== family.code) return reply({},412)
    if (b.rev !== family.revision) return reply({}, 409)
    if (guest && (b.scope || 'both') !== scope) return reply({}, 412)
    let payload
    try {
      const data = { tasks: clean(b.data.tasks, true), goods: clean(b.data.goods, false) }
      const old = JSON.parse(family.payload!)
      for (const k of ['tasks', 'goods'] as const) {
        if (!visible(k)) {
          if (data[k].length) return reply({}, 403)
          Object.assign(data, { [k]: old[k] })
          continue
        }
        const map = new Map<string, any>(data[k].map((x) => [x.id, x]))
        if (map.size !== data[k].length) return reply({}, 400)
        const previous = new Map<string, any>(old[k].map((x: any) => [x.id, x]))
        for (const [i, x] of data[k].entries()) {
          const was = previous.get(x.id),
            input = b.data[k][i]
          x.author = was ? was.author || '' : self
          const target = guest
            ? was
              ? was.assignee || ''
              : 'owner'
            : (input.assignee ?? was?.assignee ?? '')
          const valid =
            target === '' ||
            target === 'owner' ||
            roster.some((m) => m.id === target && (m.scope === 'both' || m.scope === k))
          if (!valid && target !== was?.assignee) return reply({}, 400)
          x.assignee = valid ? target : ''
        }
        if (!guest) continue
        for (const prev of old[k]) {
          const current = map.get(prev.id)
          if (!current) {
            if (rights.remove) continue
            return reply({}, 403)
          }
          map.delete(prev.id)
          if (rights.edit) {
            if (!rights.complete && (prev.done !== current.done || prev.last !== current.last))
              return reply({}, 403)
            continue
          }
          if (member.finish && !prev.done) {
            if (k === 'tasks' && prev.repeat && current.at > prev.at) {
              const delta = current.at - prev.at
              const days =
                prev.repeat.n *
                ({ day: 1, week: 7, month: 31, year: 366 } as Record<string, number>)[prev.repeat.unit]
              if (delta <= days * 86400000 + 7200000) prev.at = current.at
            } else if (current.done && Math.abs(Date.now() - current.done) < 3600000) {
              prev.done = current.done
              if ((k === 'goods' || prev.todo) && prev.repeat) prev.next = current.next
            }
          }
          const { author, assignee, ...comparable } = current
          const { author: a, assignee: d, ...original } = prev
          if (JSON.stringify(original) !== JSON.stringify(comparable)) return reply({}, 403)
        }
        for (const x of map.values())
          if ((x.done || x.last || x.next) && !rights.complete) return reply({}, 403)
      }
      payload = JSON.stringify(data)
    } catch {
      return reply({}, 400)
    }
    if (new TextEncoder().encode(payload).length > 900000) return reply({}, 413)
    const changed = await db
      .update(F)
      .set({ payload, revision: b.rev + 1 })
      .where(and(where, eq(F.revision, b.rev),eq(F.code,family.code),
        guest ? sql`EXISTS(SELECT 1 FROM members WHERE owner=${owner} AND token=${member.token}
          AND scope=${scope} AND editing=${member.editing} AND deleting=${member.deleting} AND finish=${member.finish})`
        : sql`EXISTS(SELECT 1 FROM sessions WHERE token=${token} AND owner=${current} AND expires>${Date.now()})`
      ))
      .returning({ revision: F.revision })
    if (!changed.length) return reply({}, 409)
    return reply({ rev: b.rev + 1 })
  }
  const members = guest ? undefined : roster
  const data = family.payload == null ? undefined : JSON.parse(family.payload)
  if (data) for (const k of ['tasks', 'goods']) if (!visible(k)) data[k] = []
  const hostProfile = (await env.DB.prepare('SELECT name,avatar FROM remiby_profiles WHERE owner=?')
    .bind(owner)
    .first()) || { name: '', avatar: 0 }
  const spaceName = owner.startsWith('space:')
    ? await env.DB.prepare('SELECT name FROM remiby_spaces WHERE id=?').bind(owner).first('name')
    : null
  return reply({
    spaceName,
    hostProfile,
    offer: guest ? hand?.recipient === self : hand?.recipient || null,
    self,
    roster: roster.map(({ id, name, avatar }) => ({ id, name, avatar })),
    rights,
    members,
    code: guest ? undefined : family.code,
    label: roster.find((m) => m.id === self)?.name,
    finish: !guest || !!member.finish,
    rev: family.revision,
    data
  })
}
const schema = [
  ...authSchema,
  ...deviceSchema,
  privateSchema,
  ...metricSchema,
  'CREATE TABLE IF NOT EXISTS remiby_profiles(owner TEXT PRIMARY KEY,name TEXT NOT NULL,avatar INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS remiby_spaces(id TEXT PRIMARY KEY,host TEXT NOT NULL,name TEXT NOT NULL COLLATE NOCASE,created INTEGER NOT NULL,UNIQUE(host,name))',
  'CREATE TABLE IF NOT EXISTS remiby_transfers(owner TEXT PRIMARY KEY,recipient TEXT NOT NULL,expires INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS families(owner TEXT PRIMARY KEY,code TEXT UNIQUE NOT NULL,revision INTEGER NOT NULL DEFAULT 0,payload TEXT NOT NULL DEFAULT \'{"tasks":[],"goods":[]}\')',
  'CREATE TABLE IF NOT EXISTS attempts(id TEXT PRIMARY KEY,count INTEGER NOT NULL)',
  "CREATE TABLE IF NOT EXISTS members(token TEXT PRIMARY KEY,owner TEXT NOT NULL,name TEXT NOT NULL,finish INTEGER NOT NULL DEFAULT 0,public_id TEXT NOT NULL UNIQUE,device TEXT NOT NULL DEFAULT '',joined INTEGER NOT NULL DEFAULT 0,avatar INTEGER NOT NULL DEFAULT 0,scope TEXT NOT NULL DEFAULT 'both',editing INTEGER NOT NULL DEFAULT 0,deleting INTEGER NOT NULL DEFAULT 0)",
  'CREATE INDEX IF NOT EXISTS people_by_owner ON members(owner)'
]
let ready: Promise<unknown> | undefined
function ensureSchema() {
  ready ??= env.DB.batch(schema.map(s => env.DB.prepare(s))).catch((error: Error) => {
    ready = undefined
    throw error
  })
  return ready
}
export default {
  async fetch(request: Request) {
    const url = new URL(request.url)
    if (url.pathname === '/account') return Response.redirect(new URL('/?account', url).href, 302)
    if (url.pathname === '/plan') return planRequest(request, url)
    if (url.pathname !== '/api') return env.ASSETS.fetch(request)
    if (request.method !== 'POST') return reply({}, 405)
    if (request.headers.get('origin') && request.headers.get('origin') !== url.origin) return reply({}, 403)
    if (Number(request.headers.get('content-length')) > 1000000) return reply({}, 413)
    try {
      await ensureSchema()
      return await POST(request)
    } catch {
      return reply({ error: 'Unavailable' }, 503)
    }
  }
}

async function planRequest(req: Request, url: URL) {
  const origin = req.headers.get('origin') || url.origin
  if (![url.origin, 'https://mr-coins.github.io'].includes(origin)) return reply({}, 403)
  const headers = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    Vary: 'Origin',
    'Cache-Control': 'no-store'
  }
  if (req.method === 'OPTIONS') return new Response(null, { headers, status: 204 })
  const out = (data: unknown, status = 200) => Response.json(data, { headers, status })
  if (
    req.method !== 'POST' ||
    !req.headers.get('content-type')?.startsWith('application/json') ||
    Number(req.headers.get('content-length')) > 8100000
  )
    return out({}, 400)
  try {
    const body = await req.json<any>().catch(() => null)
    if (!body) return out({}, 400)
    const { text, now, audio, lang } = body
    const speech = typeof audio === 'string' && audio.startsWith('UklGR') && audio.length <= 8000000
    if (
      !speech &&
      (typeof text !== 'string' ||
        !text.trim() ||
        text.length > 5000 ||
        typeof now !== 'string' ||
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(now) ||
        !Number.isFinite(Date.parse(now)))
    )
      return out({}, 400)
    await ensureSchema()
    const bucket = Math.floor(Date.now() / 600000)
    const address = req.headers.get('cf-connecting-ip') || 'local'
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(bucket + ':' + address))
    const id = 'plan:' + bucket + ':' + Array.from(new Uint8Array(hash).slice(0, 12)).join('-')
    if (Math.random() < 0.02)
      await env.DB.prepare("DELETE FROM attempts WHERE id >= 'plan:' AND id < ?")
        .bind('plan:' + (bucket - 2) + ':')
        .run()
    const [rate] = await getDb()
      .insert(T)
      .values({ id, count: 1 })
      .onConflictDoUpdate({ target: T.id, set: { count: sql`${T.count}+1` } })
      .returning()
    if (rate.count > 24) return out({}, 429)
    if (speech) {
      const transcript: any = await env.AI.run('@cf/openai/whisper-large-v3-turbo', {
        audio,
        language: ['en','uk','ru','de','fr','es','it','pt','pl','tr','zh','ja','ko'].includes(lang) ? lang : 'ru',
        task: 'transcribe'
      })
      return out({
        text: String(transcript.text || '')
          .trim()
          .slice(0, 5000)
      })
    }
    return out(await createPlan(env, text, now, req.signal))
  } catch (e: any) {
    return out({}, e?.status === 429 ? 429 : 503)
  }
}
