// Personal data is scoped to the verified session, never a family code or a client-selected owner.
export const privateSchema =
  'CREATE TABLE IF NOT EXISTS private_lists(owner TEXT PRIMARY KEY, rev INTEGER NOT NULL, data TEXT NOT NULL)'
export async function syncPrivate(db, owner, body, clean) {
  const send = (payload, status = 200) =>
    Response.json(payload, { status, headers: { 'Cache-Control': 'no-store' } })
  const rev = body.privateRev
  if (!Number.isSafeInteger(rev) || rev < -1) return send({}, 400)
  if (body.data !== undefined) {
    if (rev < 0) return send({}, 400)
    let data
    try {
      const rows = {}
      for (const key of ['tasks', 'goods']) {
        const entries = clean(body.data[key], key === 'tasks')
        if (new Set(entries.map((row) => row.id)).size !== entries.length) return send({}, 400)
        rows[key] = entries.map(({ author, assignee, ...entry }) => entry)
      }
      data = JSON.stringify(rows)
    } catch {
      return send({}, 400)
    }
    if (new TextEncoder().encode(data).length > 950000) return send({}, 413)
    const result =
      rev === 0
        ? await db
            .prepare('INSERT OR IGNORE INTO private_lists(owner,rev,data) VALUES(?,1,?)')
            .bind(owner, data)
            .run()
        : await db
            .prepare('UPDATE private_lists SET rev=rev+1,data=? WHERE owner=? AND rev=?')
            .bind(data, owner, rev)
            .run()
    return result.meta.changes ? send({ rev: rev + 1 }) : send({}, 409)
  }
  const row = await db
    .prepare('SELECT rev,CASE WHEN rev<>? THEN data END AS data FROM private_lists WHERE owner=?')
    .bind(rev, owner)
    .first()
  if (!row) return send({ rev: 0, data: rev === 0 ? undefined : { tasks: [], goods: [] } })
  return send({ rev: row.rev, data: row.data ? JSON.parse(row.data) : undefined })
}
