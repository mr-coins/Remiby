import { createRemoteJWKSet, jwtVerify } from 'jose'

const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const sessionName = '__Host-remiby-ai'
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
  'CREATE TABLE IF NOT EXISTS ai_users(id TEXT PRIMARY KEY, subject TEXT UNIQUE NOT NULL, created INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS ai_sessions(token TEXT PRIMARY KEY, uid TEXT NOT NULL, expires INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS ai_expiry ON ai_sessions(expires)'
]

export async function aiUser(req, db) {
  const token = cookie(req, sessionName)
  return (
    token &&
    db.prepare('SELECT uid FROM ai_sessions WHERE token=? AND expires>?').bind(token, Date.now()).first('uid')
  )
}

export async function aiSession(req, db, audience, body, resolver = keys) {
  if (!audience) return result({ enabled: false })
  const token = cookie(req, sessionName)
  if (body.action === 'logout') {
    await db.prepare('DELETE FROM ai_sessions WHERE token=?').bind(token).run()
    return result({ enabled: true }, 200, [set(sessionName, '', 0), set(challengeName, '', 0)])
  }
  if (body.action === 'status') return result({ enabled: true, active: !!(await aiUser(req, db)) })
  if (body.action === 'start') {
    const nonce = crypto.randomUUID()
    return result({ client: audience, nonce }, 200, [set(challengeName, nonce, 300)])
  }
  const nonce = cookie(req, challengeName)
  if (
    body.action !== 'login' ||
    !nonce ||
    typeof body.credential !== 'string' ||
    body.credential.length > 8192
  )
    return result({}, 400)
  let subject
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
  } catch {
    return result({}, 401)
  }
  const key = crypto.randomUUID(),
    now = Date.now(),
    age = 30 * 86400
  await db.batch([
    db.prepare('DELETE FROM ai_sessions WHERE expires<=?').bind(now),
    db.prepare('DELETE FROM ai_sessions WHERE token=?').bind(token),
    db
      .prepare('INSERT INTO ai_users VALUES(?,?,?) ON CONFLICT(subject) DO NOTHING')
      .bind(crypto.randomUUID(), subject, now),
    db
      .prepare('INSERT INTO ai_sessions SELECT ?,id,? FROM ai_users WHERE subject=?')
      .bind(key, now + age * 1000, subject)
  ])
  return result({ enabled: true, active: true }, 200, [set(sessionName, key, age), set(challengeName, '', 0)])
}
