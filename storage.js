// Only personal rows go to Drive. Credentials stay in memory in this tab.
const driveScope = 'https://www.googleapis.com/auth/drive.appdata'
let driveSession, driveTimer, driveLoading
function personalRows(source) {
  return Object.fromEntries(
    ['tasks', 'goods'].map((key) => [key, source[key].map(({ fired, author, assignee, ...item }) => item)])
  )
}
function restoreRows(local, saved) {
  const result = {}
  if (saved.version !== 1) throw Error('Version')
  for (const key of ['tasks', 'goods']) {
    const rows = new Map(local[key].map((r) => [r.id, r]))
    for (const item of saved[key]) {
      if (
        !/^[a-f0-9-]{36}$/.test(item.id) ||
        typeof item.name !== 'string' ||
        !item.name.trim() ||
        (key === 'tasks' && !Number.isSafeInteger(item.at)) ||
        (item.repeat &&
          (!['day', 'week', 'month', 'year'].includes(item.repeat.unit) ||
            !Number.isInteger(item.repeat.n) ||
            item.repeat.n < 1 ||
            item.repeat.n > 999))
      )
        throw Error('Invalid backup')
      if (!rows.has(item.id)) rows.set(item.id, item)
    }
    result[key] = [...rows.values()]
  }
  return result
}
async function driveCall(session, path, options = {}) {
  if (session !== driveSession || session.expires <= Date.now()) throw Error('Expired')
  const res = await fetch('https://www.googleapis.com/' + path, {
    ...options,
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    credentials: 'omit',
    signal: AbortSignal.timeout(20000),
    headers: { ...options.headers, Authorization: 'Bearer ' + session.token }
  })
  if (!res.ok || session !== driveSession) throw Error('Drive')
  return res.json()
}
async function saveDrive(session) {
  if (session.busy) {
    session.again = true
    return
  }
  session.busy = true
  try {
    const rows = JSON.stringify(personalRows(family ? personal : db))
    if (rows === session.last) return
    const body = '{"version":1,' + rows.slice(1)
    if (session.file) {
      await driveCall(
        session,
        'upload/drive/v3/files/' + encodeURIComponent(session.file) + '?uploadType=media',
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body
        }
      )
    } else {
      const boundary = crypto.randomUUID()
      const metadata = JSON.stringify({ name: session.name, parents: ['appDataFolder'] })
      const part = (value) =>
        '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + value + '\r\n'
      const file = await driveCall(session, 'upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
        body: part(metadata) + part(body) + '--' + boundary + '--'
      })
      session.file = file.id
    }
    session.last = rows
  } finally {
    session.busy = false
    if (session.again) {
      session.again = false
      scheduleDrive()
    }
  }
}
function scheduleDrive() {
  const session = driveSession
  if (!session?.ready) return
  clearTimeout(driveTimer)
  driveTimer = setTimeout(
    () =>
      saveDrive(session).catch(() => {
        if (session !== driveSession) return
        driveSession = null
        toast(ru('Копия только на устройстве', 'Saved on device only'))
      }),
    650
  )
}
async function connectDrive(token) {
  let device = localStorage.getItem('remiby.backup.id')
  if (!device) {
    device = crypto.randomUUID()
    localStorage.setItem('remiby.backup.id', device)
  }
  const session = (driveSession = {
    token: token.access_token,
    expires: Date.now() + Number(token.expires_in) * 1000,
    name: 'remiby-' + device + '.json'
  })
  const params = new URLSearchParams({
    spaces: 'appDataFolder',
    q: "trashed=false and name contains 'remiby-'",
    fields: 'files(id,name,modifiedTime)',
    orderBy: 'modifiedTime desc'
  })
  const { files } = await driveCall(session, 'drive/v3/files?' + params)
  const own = files.find((f) => f.name === session.name)
  session.file = own?.id
  if (!own && files.length) {
    const backup = await driveCall(
      session,
      'drive/v3/files/' + encodeURIComponent(files[0].id) + '?alt=media'
    )
    const target = family ? personal : db
    const merged = restoreRows(target, backup)
    localStorage.setItem('remiby.1', JSON.stringify({ ...target, ...merged }))
    Object.assign(target, merged)
    if (family) privateSnapshot = JSON.stringify(target)
    render()
  }
  await saveDrive(session)
  session.ready = true
  scheduleDrive()
}
function loadGoogle() {
  if (!driveLoading)
    driveLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.referrerPolicy = 'strict-origin'
      script.onload = resolve
      script.onerror = () => {
        driveLoading = null
        reject(Error('Google'))
      }
      document.head.append(script)
    })
  return driveLoading
}
async function setupStorage() {
  const root = $('.preferences')
  if (familyOrigin !== location.origin || !root) return
  const config = await request('storage').catch(() => null)
  if (!config?.client || !root.isConnected) return
  const button = document.createElement('button')
  button.className = 'familyOption'
  button.innerHTML = scopeGlyph(2) + '<span>' + ru('Аккаунт', 'Account') + '</span>' + chevron
  root.prepend(button)
  button.onclick = async () => {
    const connected = driveSession?.ready && driveSession.expires > Date.now()
    modal(
      ru('Аккаунт', 'Account'),
      '<p>' +
        ru('Личные записи · Google Диск', 'Personal backup · Google Drive') +
        '</p>' +
        actionButton(
          'connectDrive',
          connected ? ru('Отключить', 'Disconnect') : ru('Продолжить с Google', 'Continue with Google'),
          'primary'
        )
    )
    const btn = $('#connectDrive')
    if (connected) {
      btn.onclick = () => {
        driveSession = null
        clearTimeout(driveTimer)
        dialog.close()
      }
      return
    }
    btn.disabled = true
    const retry = () => {
      driveSession = null
      btn.disabled = false
      btn.textContent = ru('Повторить', 'Try again')
    }
    try {
      await loadGoogle()
      const client = google.accounts.oauth2.initTokenClient({
        client_id: config.client,
        scope: driveScope,
        include_granted_scopes: false,
        error_callback: retry,
        callback: async (token) => {
          if (!btn.isConnected || !dialog.open) return
          if (!token.access_token) return retry()
          try {
            await connectDrive(token)
            if (btn.isConnected) dialog.close()
            toast(ru('Копия сохранена', 'Backup saved'))
          } catch {
            retry()
          }
        }
      })
      btn.disabled = false
      btn.onclick = () => {
        btn.disabled = true
        client.requestAccessToken()
      }
    } catch {
      btn.textContent = ru('Нет подключения', 'Offline')
    }
  }
}
