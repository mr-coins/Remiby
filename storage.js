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
function accountHome() {
  const title = ru('Мой аккаунт', 'My account')
  const member = family && connected && (invite ? roster.find((m) => m.id === selfId) : hostProfile)
  const driveOn = driveSession?.ready && driveSession.expires > Date.now()
  modal(
    title,
    '<div class="accountPane">' +
      (member
        ? '<button id="accountProfile" class="person selfCard"><span>' +
          portrait(member.avatar) +
          '</span><span>' +
          escapeHTML(member.name || ru('Мой профиль', 'My profile')) +
          '<small>' +
          escapeHTML(spaceName) +
          '</small></span>' +
          chevron +
          '</button>'
        : '') +
      '<div id="emailAccess"></div><details class="accountInfo"><summary>' +
      ru('Зачем аккаунт?', 'Why sign in?') +
      '</summary><p>' +
      ru(
        'С почтой вы откроете свои общие списки на другом телефоне. Личные записи остаются на этом устройстве.',
        'Email gives you access to shared lists on another phone. Personal items stay on this device.'
      ) +
      '</p></details><div class="driveInfo"><strong>' +
      ru('Личная копия', 'Personal backup') +
      '</strong>' +
      '<button class="wide" id="connectDrive" disabled>Google Drive</button>' +
      '<details class="accountInfo"><summary>' +
      ru('Какие данные доступны?', 'What can Remiby access?') +
      '</summary><p>' +
      ru(
        'После подключения Remiby сможет сохранять и восстанавливать личные записи из своей скрытой папки на Google Диске. Другие файлы ему недоступны.',
        'Once connected, Remiby can save and restore personal items in its hidden Google Drive folder. Other files are inaccessible.'
      ) +
      '</p><p>' +
      ru(
        'Общие списки хранятся на сервере. AI обрабатывает отправленный текст или голос.',
        'Shared lists are stored on the server. AI processes the text or voice you submit.'
      ) +
      '</p></details></div></div>'
  )
  sheetRoute(settings, accountHome)
  if (member) $('#accountProfile').onclick = () => editSelf(member, [settings, accountHome])
  const area = $('#emailAccess')
  const showAccess = (email = '') => {
    if (!area.isConnected) return
    area.innerHTML = email
      ? '<p>' + escapeHTML(email) + '</p>' + actionButton('signOut', ru('Выйти', 'Sign out'))
      : actionButton('signUp', ru('Зарегистрироваться', 'Sign up'), 'primary') +
        actionButton('signIn', ru('Войти', 'Sign in'), 'plain')
    if (email)
      $('#signOut').onclick = async () => {
        if (dirty) return toast(ru('Идёт сохранение', 'Saving changes'))
        try {
          await request('logout')
          localStorage.removeItem('remiby.home')
          localStorage.removeItem('remiby.shared')
          sessionStorage.removeItem('remiby.space')
          location.replace('/?personal')
        } catch {
          toast(ru('Нет связи', 'Offline'))
        }
      }
    else {
      $('#signUp').onclick = () => emailForm(true)
      $('#signIn').onclick = () => emailForm(false)
    }
  }
  if (familyOrigin !== location.origin) {
    area.innerHTML = actionButton('hostAccount', ru('Аккаунт Remiby', 'Remiby account'), 'primary')
    $('#hostAccount').onclick = () => location.assign(familyOrigin + '/account')
    $('#connectDrive').textContent = ru('Google Диск · недоступно', 'Drive · unavailable')
    return
  }
  request('accountStatus')
    .then((s) => showAccess(s.email))
    .catch(() => {
      area.textContent = ru('Нет связи', 'Offline')
    })
  setupStorage(driveOn)
}
function emailForm(create) {
  const title = create ? ru('Регистрация', 'Sign up') : ru('Войти', 'Sign in')
  modal(
    title,
    '<form class="accountPane" id="emailForm"><label>' +
      ru('Почта', 'Email') +
      '<input type="email" required name="email" autocomplete="email" maxlength="254"></label><label>' +
      ru('Пароль', 'Password') +
      '<input type="password" required name="password" minlength="12" autocomplete="' +
      (create ? 'new-password' : 'current-password') +
      '" placeholder="' +
      ru('От 12 символов', '12+ characters') +
      '"></label>' +
      (create
        ? '<small>' +
          ru('Восстановление пароля пока недоступно.', 'Password recovery is not available yet.') +
          '</small>'
        : '') +
      '<small role="alert"></small><button class="wide primary">' +
      (create ? ru('Создать аккаунт', 'Create account') : title) +
      '</button></form>'
  )
  sheetRoute(settings, accountHome, () => emailForm(create))
  const form = $('#emailForm')
  form.onsubmit = async (e) => {
    e.preventDefault()
    const button = form.querySelector('button'),
      hint = form.querySelector('[role=alert]')
    if (dirty) {
      hint.textContent = ru('Идёт сохранение', 'Saving changes')
      return
    }
    button.disabled = true
    try {
      const out = await request(create ? 'register' : 'login', Object.fromEntries(new FormData(form)))
      if (!out.ok) throw Error()
      const state = await request('accountStatus')
      if (state.hasList && !invite) location.replace('/family?account#manage')
      else {
        registered = true
        history.back()
      }
    } catch (e) {
      button.disabled = false
      hint.textContent =
        e.message === '409'
          ? ru('Почта уже занята', 'Email already in use')
          : e.message === '429'
            ? ru('Повторите через 10 минут', 'Try in 10 minutes')
            : ru('Проверьте почту и пароль', 'Check email and password')
    }
  }
}
async function setupStorage(connected) {
  const btn = $('#connectDrive')
  const config = await request('storage').catch(() => null)
  if (!btn.isConnected) return
  if (!config?.client) {
    btn.textContent = ru('Google Диск · недоступно', 'Drive · unavailable')
    return
  }
  btn.textContent = connected
    ? ru('Отключить', 'Disconnect')
    : ru('Продолжить с Google', 'Continue with Google')
  btn.disabled = false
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
