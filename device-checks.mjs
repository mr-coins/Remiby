import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { devices, deviceOwner, deviceSchema, visit } from './devices.js'
import { privateSchema, syncPrivate } from './private-sync.js'
import { authSchema } from './ai-auth.js'
import { report, traffic, metricSchema } from './report.js'
import { readFileSync } from 'node:fs'
function setup() {
  const sql = new DatabaseSync(':memory:')
  for (const s of [
    ...authSchema,
    ...deviceSchema,
    privateSchema,
    ...metricSchema,
    'CREATE TABLE members(joined INTEGER)',
    'CREATE TABLE attempts(id TEXT PRIMARY KEY,count INTEGER)'
  ])
    sql.exec(s)
  function prepare(s, args = []) {
    const st = sql.prepare(s)
    return {
      bind: (...params) => prepare(s, params),
      first: (k) => {
        const row = st.get(...args)
        return k ? row?.[k] : row
      },
      run: () => ({ meta: st.run(...args) }),
      execute: () => ({
        results: st.all(...args),
        meta: { changes: sql.prepare('SELECT changes() n').get().n }
      })
    }
  }
  const db = { prepare, batch: (items) => items.map((i) => i.execute()) }
  return { sql, db }
}
const req = (res) =>
  new Request('https://example.org/api', {
    headers: { cookie: res?.headers.get('set-cookie').split(';')[0] || '' }
  })
test('one-time pairing, revocation, independence of personal records and expiry', async () => {
  const { sql, db } = setup()
  const a = req(await devices(req(), db, { op: 'startSync' }, null))
  const owner = await deviceOwner(a, db)
  assert.ok(owner?.startsWith('sync:'))
  assert.equal((await devices(req(), db, { op: 'makeCode' }, null)).status, 401)
  const issue = async () => (await (await devices(a, db, { op: 'makeCode' }, owner)).json()).code
  const old = await issue()
  const code = await issue()
  const pair = (code) => devices(req(), db, { op: 'pair', code }, null)
  assert.equal((await pair(old)).status, 403)
  const b = req(await pair(code))
  assert.equal(await deviceOwner(b, db), owner)
  for (const op of ['disconnectOthers', 'makeCode', 'deleteSync'])
    assert.equal((await devices(b, db, { op }, owner)).status, 403)
  assert.equal((await pair(code)).status, 403)
  const data = { tasks: [{ name: 'Private', id: 'a' }], goods: [] }
  await syncPrivate(db, owner, { privateRev: 0, data }, (v) => v)
  const read = async (user) => (await (await syncPrivate(db, user, { privateRev: -1 }, (v) => v)).json()).data
  assert.deepEqual(await read(await deviceOwner(b, db)), data)
  const other = await deviceOwner(req(await devices(req(), db, { op: 'startSync' }, null)), db)
  assert.equal((await read(other)).tasks.length, 0)
  await devices(a, db, { op: 'disconnectOthers' }, owner)
  assert.equal(await deviceOwner(b, db), undefined)
  assert.equal(await deviceOwner(a, db), owner)
  const stale = await issue()
  sql.exec('UPDATE sync_codes SET expires=0')
  assert.equal((await pair(stale)).status, 403)
  await devices(a, db, { op: 'deleteSync' }, owner)
  assert.equal((await read(owner)).tasks.length, 0)
  assert.equal(await deviceOwner(a, db), undefined)
  sql.close()
})
test('report refuses wrong keys and visit counter deduplicates sessions', async () => {
  const { db, sql } = setup()
  const t = Date.parse('2026-12-31T10:00:00Z')
  for (const n of [0, 60000, 3700000]) await visit(db, 'a', t + n)
  assert.equal(sql.prepare('SELECT sum(visits) n FROM usage_days').get().n, 2)
  assert.equal((await report(db, { key: 'x'.repeat(64) })).status, 403)
  sql.close()
})
test('owner metrics omit private payloads', { skip: !process.env.REMIBY_OWNER_CHECK }, async () => {
  const { db, sql } = setup()
  sql.exec(
    "INSERT INTO google_accounts VALUES('g','123',1);INSERT INTO verified_emails VALUES('g','demo@example.org');INSERT INTO sync_people VALUES('a',2);INSERT INTO private_lists VALUES('a',1,'SECRET')"
  )
  await visit(db, 'a')
  const key = readFileSync('../RemibySigning/Remiby-admin.html', 'utf8').split('#')[1].slice(0, 64)
  const resp = await report(db, { key })
  assert.equal(resp.status, 200)
  const data = await resp.json()
  assert.equal(data.stats.registered, 1)
  assert.equal(data.stats.total, 2)
  assert.equal(data.stats.activated, 1)
  assert.equal(data.stats.dau, 1)
  assert.equal(data.users[1].email, 'demo@example.org')
  assert.ok(!JSON.stringify(data).includes('SECRET'))
  sql.close()
})

test('journeys deduplicate repeat events and preserve order', async()=>{
 const {db,sql}=setup()
 const id=crypto.randomUUID()
 for(const step of ['web','view','opened','added','view','apk','apk'])
   assert.equal((await traffic(db,{id,step,channel:'telegram'})).status,204)
 assert.equal((await traffic(db,{id,step:'bad',channel:'telegram'})).status,400)
 const row=sql.prepare('SELECT count(*) n,max(stage) stage,max(apk) apk FROM journeys').get()
 assert.deepEqual([row.n,row.stage,row.apk],[1,4,1])
 sql.close()
})
test('retention excludes unfinished cohorts, search and export page across 250 accounts',{skip:!process.env.REMIBY_OWNER_CHECK},async()=>{
 const {db,sql}=setup()
 const key=readFileSync('../RemibySigning/Remiby-admin.html','utf8').split('#')[1].slice(0,64)
 for(let i=0;i<251;i++){
   sql.prepare("INSERT INTO google_accounts VALUES(?,?,unixepoch('now','-8 days')*1000)").run('u'+i,'s'+i)
   sql.prepare('INSERT INTO verified_emails VALUES(?,?)').run('u'+i,'test'+i+'@example.org')
 }
 sql.exec("INSERT INTO usage_days VALUES(date('now','-1 day'),'u0',1,1)")
 const data=await (await report(db,{key,search:'TEST0@'})).json()
 assert.equal(data.matched,1)
 assert.equal(data.retention[1].eligible,251)
 assert.equal(data.retention[1].returned,1)
 assert.equal(data.retention[2].eligible,0)
 const last=await (await report(db,{key,export:true,page:1})).json()
 assert.equal(last.users.length,1)
 assert.equal(last.matched,251)
 sql.close()
})
