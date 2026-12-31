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
    known &&
    known !== owner &&
    (await db.prepare('SELECT owner FROM families WHERE owner=?').bind(owner).first('owner'))
  )
    return result({}, 409)
  if (
    owner &&
    (await db.prepare('SELECT subject FROM google_accounts WHERE id=?').bind(owner).first('subject')) &&
    known !== owner
  )
    return result({}, 409)
  const key = crypto.randomUUID(),
    now = Date.now(),
    age = 180 * 86400
  await db.batch([
    ...(!known && owner ? [db.prepare('DELETE FROM sessions WHERE owner=?').bind(owner)] : []),
    db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),
    db.prepare('DELETE FROM sessions WHERE token=?').bind(token),
    db
      .prepare('INSERT INTO google_accounts VALUES(?,?,?) ON CONFLICT(subject) DO NOTHING')
      .bind(known || owner || crypto.randomUUID(), subject, now),
    db
      .prepare('INSERT INTO sessions SELECT ?,id,? FROM google_accounts WHERE subject=?')
      .bind(key, now + age * 1000, subject),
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
