// Personal sync capabilities never grant family ownership or dashboard access.
export const deviceSchema = [
  'CREATE TABLE IF NOT EXISTS sync_roots(owner TEXT PRIMARY KEY,digest TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS sync_people(owner TEXT PRIMARY KEY,created INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS sync_devices(digest TEXT PRIMARY KEY,owner TEXT NOT NULL,expires INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS devices_by_owner ON sync_devices(owner)',
  'CREATE TABLE IF NOT EXISTS sync_codes(owner TEXT PRIMARY KEY,digest TEXT UNIQUE NOT NULL,expires INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS usage_days(day TEXT NOT NULL,owner TEXT NOT NULL,visits INTEGER NOT NULL,last INTEGER NOT NULL,PRIMARY KEY(day,owner))',
  'CREATE INDEX IF NOT EXISTS activity_by_owner ON usage_days(owner,day)',
  'CREATE TABLE IF NOT EXISTS verified_emails(owner TEXT PRIMARY KEY,email TEXT NOT NULL)'
]
export async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes), (x) => x.toString(16).padStart(2, '0')).join('')
}
const cookie = '__Host-remiby-personal'
const lifetime = 365 * 86400
const result = (data, status = 200, token = null) => {
  const headers = new Headers({ 'Cache-Control': 'no-store' })
  if (token !== null)
    headers.set(
      'Set-Cookie',
      cookie + '=' + token + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + (token ? lifetime : 0)
    )
  return Response.json(data, { status, headers })
}
async function fingerprint(req) {
  const token = req.headers.get('cookie')?.match(/(?:^|; *)__Host-remiby-personal=([a-f0-9-]{36})/)?.[1]
  return token ? digest(token) : null
}
export async function deviceOwner(req, db) {
  const key = await fingerprint(req)
  return key
    ? db
        .prepare('SELECT owner FROM sync_devices WHERE digest=? AND expires>?')
        .bind(key, Date.now())
        .first('owner')
    : null
}
export async function primaryDevice(req, db, owner) {
  const hash = await fingerprint(req)
  return !!(
    hash &&
    owner &&
    (await db.prepare('SELECT 1 FROM sync_roots WHERE owner=? AND digest=?').bind(owner, hash).first())
  )
}
export async function devices(req, db, body, owner, google = false) {
  const now = Date.now()
  if (body.op === 'deleteSync') {
    if (!owner?.startsWith('sync:') || !(await primaryDevice(req, db, owner))) return result({}, 403)
    await db.batch(
      ['sync_codes', 'sync_devices', 'sync_roots', 'usage_days', 'private_lists', 'sync_people'].map(
        (table) => db.prepare('DELETE FROM ' + table + ' WHERE owner=?').bind(owner)
      )
    )
    return result({}, 200, '')
  }
  if (body.op === 'detach') {
    const key = await fingerprint(req)
    if (key) await db.prepare('DELETE FROM sync_devices WHERE digest=?').bind(key).run()
    return result({}, 200, '')
  }
  if (body.op === 'makeCode' || body.op === 'disconnectOthers') {
    if (!owner) return result({}, 401)
    if (!google && !(await primaryDevice(req, db, owner))) return result({}, 403)
    if (body.op === 'disconnectOthers') {
      await db.batch([
        db
          .prepare('DELETE FROM sync_devices WHERE owner=? AND digest<>?')
          .bind(owner, (await fingerprint(req)) || ''),
        db.prepare('DELETE FROM sync_codes WHERE owner=?').bind(owner)
      ])
      return result({ ok: true })
    }
    const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
    const code = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => alphabet[n % 32]).join('')
    await db.batch([
      db.prepare('DELETE FROM sync_codes WHERE expires<=?').bind(now),
      db
        .prepare('INSERT OR REPLACE INTO sync_codes VALUES(?,?,?)')
        .bind(owner, await digest(code), now + 300000)
    ])
    return result({ code })
  }
  if (owner || google) return result({}, 409)
  const fresh = body.op === 'startSync'
  if (!fresh && body.op !== 'pair') return result({}, 400)
  const address = req.headers.get('cf-connecting-ip') || 'local'
  const bucket = 'device:' + Math.floor(now / 600000) + ':'
  const key = bucket + (await digest(bucket + address))
  const attempts = await db
    .prepare('INSERT INTO attempts VALUES(?,1) ON CONFLICT(id) DO UPDATE SET count=count+1 RETURNING count')
    .bind(key)
    .first('count')
  if (attempts > 30) return result({}, 429)
  const session = crypto.randomUUID()
  const hash = await digest(session)
  const expires = now + lifetime * 1000
  if (fresh) {
    owner = 'sync:' + crypto.randomUUID()
    await db.batch([
      db.prepare('INSERT INTO sync_people VALUES(?,?)').bind(owner, now),
      db.prepare('INSERT INTO sync_roots VALUES(?,?)').bind(owner, hash),
      db.prepare('INSERT INTO sync_devices VALUES(?,?,?)').bind(hash, owner, expires)
    ])
  } else {
    const code = String(body.code || '')
      .replace(/[\s-]/g, '')
      .toUpperCase()
    if (!/^[A-Z2-9]{16}$/.test(code)) return result({}, 400)
    const codeHash = await digest(code)
    const [insert] = await db.batch([
      db
        .prepare('INSERT INTO sync_devices SELECT ?,owner,? FROM sync_codes WHERE digest=? AND expires>?')
        .bind(hash, expires, codeHash, now),
      db.prepare('DELETE FROM sync_codes WHERE digest=?').bind(codeHash)
    ])
    if (!insert.meta.changes) return result({}, 403)
    owner = await db.prepare('SELECT owner FROM sync_devices WHERE digest=?').bind(hash).first('owner')
  }
  if (Math.random() < 0.1)
    await db.batch([
      db.prepare('DELETE FROM attempts WHERE id>=? AND id<?').bind('device:', bucket),
      db.prepare('DELETE FROM sync_devices WHERE expires<=?').bind(now)
    ])
  return result({ subject: owner }, 200, session)
}
export async function visit(db, owner, now = Date.now()) {
  const day = new Date(now).toISOString().slice(0, 10)
  await db
    .prepare(
      'INSERT INTO usage_days VALUES(?,?,1,?) ON CONFLICT(day,owner) DO UPDATE SET visits=visits+(excluded.last-last>=1800000),last=max(last,excluded.last)'
    )
    .bind(day, owner, now)
    .run()
  if (Math.random() < 0.02) await db.prepare("DELETE FROM usage_days WHERE day<date('now','-90 days')").run()
}
