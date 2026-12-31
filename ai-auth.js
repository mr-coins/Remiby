import { createRemoteJWKSet, jwtVerify } from 'jose'

const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const sessionName = '__Host-remiby'
const challengeName = '__Host-remiby-nonce'
const cookie = (req, name) =>
  req.headers
    .get('cookie')
    ?.split(/; */)
    .find((part) => part.startsWith(name + '='))
    ?.slice(name.length + 1) || ''
const set = (name, value, age) =>
  name + '=' + value + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=' + age
function result(body, status = 200, cookies = []) {
  const headers = new Headers({ 'Cache-Control': 'no-store' })
  for (const value of cookies) headers.append('Set-Cookie', value)
  return Response.json(body, { status, headers })
}

export const authSchema = [
  'CREATE TABLE IF NOT EXISTS google_returns (receipt TEXT PRIMARY KEY,nonce TEXT NOT NULL,subject TEXT NOT NULL,email TEXT,expires INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS google_accounts(id TEXT PRIMARY KEY, subject TEXT UNIQUE NOT NULL, created INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires)'
]

export async function sessionOwner(req, db) {
  const token = cookie(req, sessionName)
  return (
    token &&
    db
      .prepare('SELECT owner FROM sessions WHERE token=? AND expires>?')
      .bind(token, Date.now())
      .first('owner')
  )
}

export function withGoogleChallenge(status) {
  const nonce = crypto.randomUUID()
  return result({ ...status, nonce }, 200, [set(challengeName, nonce, 300)])
}

export async function googleSession(req, db, audience, body, resolver = keys, owner = null) {
  if (!audience) return result({ enabled: false }, 503)
  const token = cookie(req, sessionName)
  if (body.action === 'logout') {
    await db.prepare('DELETE FROM sessions WHERE token=?').bind(token).run()
    return result({ enabled: true }, 200, [set(sessionName, '', 0), set(challengeName, '', 0)])
  }
  if (body.action === 'status') return result({ enabled: true, active: !!(await sessionOwner(req, db)) })
  if (body.action === 'start') return withGoogleChallenge({ client: audience })
  const handoff = body.action === 'handoff'
  const nonce = handoff ? body.nonce : cookie(req, challengeName)
  if (
    (!handoff && !['login', 'finish'].includes(body.action)) ||
    typeof nonce !== 'string' ||
    !/^[a-f0-9-]{36}$/.test(nonce) ||
    typeof body.credential !== 'string' ||
    body.credential.length > 8192
  )
    return result({}, 400)
  let subject, email
  if (body.action === 'finish') {
    const row = await db
      .prepare('DELETE FROM google_returns WHERE receipt=? AND nonce=? AND expires>? RETURNING subject,email')
      .bind(body.credential, nonce, Date.now())
      .first()
    if (!row) return result({}, 401)
    subject = row.subject
    email = row.email
  } else
    try {
      const { payload } = await jwtVerify(body.credential, resolver, {
        issuer: ['accounts.google.com', 'https://accounts.google.com'],
        audience,
        algorithms: ['RS256'],
        requiredClaims: ['sub', 'iat', 'exp', 'nonce'],
        maxTokenAge: '5m'
      })
      if (!payload.sub || payload.nonce !== nonce || (payload.azp && payload.azp !== audience))
        return result({}, 401)
      subject = payload.sub
      if (payload.email_verified === true && typeof payload.email === 'string' && payload.email.length <= 254)
        email = payload.email
    } catch {
      return result({}, 401)
    }
  if (handoff) {
    const receipt = crypto.randomUUID()
    const now = Date.now()
    await db.batch([
      db.prepare('DELETE FROM google_returns WHERE expires<=?').bind(now),
      db
        .prepare('INSERT INTO google_returns VALUES(?,?,?,?,?)')
        .bind(receipt, nonce, subject, email || null, now + 90000)
    ])
    return result({ receipt })
  }
  const known = await db.prepare('SELECT id FROM google_accounts WHERE subject=?').bind(subject).first('id')
  if (
    owner &&
    (await db.prepare('SELECT subject FROM google_accounts WHERE id=?').bind(owner).first('subject')) &&
    known !== owner
  )
    return result({}, 409)
  const key = crypto.randomUUID(),
    now = Date.now(),
    age = 180 * 86400
  const adopting = owner && known !== owner
  if (adopting && !owner.startsWith('device:')) return result({}, 409)
  const account = known || owner || crypto.randomUUID()
  const moves = adopting && known ? await adoptLists(db, owner, account, now) : []
  await db.batch([
    // A concurrent first login must roll back instead of orphaning the device.
    ...(!known ? [db.prepare('INSERT INTO google_accounts VALUES(?,?,?)').bind(account, subject, now)] : []),
    // Recheck the guest session inside the batch. A stale session yields NULL
    // in the NOT NULL owner column and rolls back every ownership change.
    adopting
      ? db.prepare(`INSERT INTO sessions VALUES(?,(
          SELECT ? FROM sessions WHERE token=? AND owner=? AND expires>?
          AND NOT EXISTS(SELECT 1 FROM google_accounts WHERE id=? AND subject<>?)
        ),?)`).bind(key, account, token, owner, now, owner, subject, now + age * 1000)
      : db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(key, account, now + age * 1000),
    ...moves,
    ...(adopting ? [db.prepare('DELETE FROM sessions WHERE owner=? AND token<>?').bind(owner,key)] : []),
    db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),
    db.prepare('DELETE FROM sessions WHERE token=?').bind(token),
    ...(email
      ? [
          db
            .prepare(
              'INSERT OR REPLACE INTO verified_emails SELECT id,? FROM google_accounts WHERE subject=?'
            )
            .bind(email, subject)
        ]
      : [])
  ])
  return result({ enabled: true, active: true }, 200, [
    set(sessionName, key, age),
    set(challengeName, '', 0),
    set('__Host-remiby-personal', '', 0)
  ])
}

// Only move owned lists. Invite credentials never confer ownership.
async function adoptLists(db, device, account, now) {
  const { results } = await db.prepare(
    'SELECT id,host,name FROM remiby_spaces WHERE host IN (?,?) ORDER BY created,id'
  ).bind(account, device).all()
  const taken = new Set(results.map(row => row.name.toLowerCase()))
  function distinct(name) {
    let n = 2
    while (taken.has((name + ' · ' + n).toLowerCase())) n++
    const next = name + ' · ' + n
    taken.add(next.toLowerCase())
    return next
  }
  const moves = []
  const existing = new Set(results.filter(r => r.host === account).map(r => r.name.toLowerCase()))
  for (const row of results) {
    if (row.host === device && existing.has(row.name.toLowerCase())) {
      moves.push(db.prepare('UPDATE remiby_spaces SET name=? WHERE host=? AND id=?')
        .bind(distinct(row.name), device, row.id))
    }
  }
  moves.push(db.prepare('UPDATE remiby_spaces SET host=? WHERE host=?').bind(account, device))
  const occupied = await db.prepare('SELECT 1 FROM families WHERE owner=?').bind(account).first()
  const target = occupied ? 'space:' + crypto.randomUUID() : account
  if (occupied) {
    moves.push(db.prepare(`INSERT INTO remiby_spaces(id,host,name,created)
      SELECT ?,?,?,? FROM families WHERE owner=?`).bind(target, account, distinct('Семья'), now, device))
  }
  for (const table of ['families','members','remiby_profiles','remiby_transfers']) {
    moves.push(db.prepare('UPDATE ' + table + ' SET owner=? WHERE owner=?').bind(target, device))
  }
  return moves
}
