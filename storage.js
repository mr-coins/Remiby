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
        throw Error('Invalid personal data')
      if (!rows.has(item.id)) rows.set(item.id, item)
    }
    result[key] = [...rows.values()]
  }
  return result
}

let googleLoading,
  personalTimer,
  pendingSync,
  lastSyncError = ''
const sameRows = (a, b) => JSON.stringify(a) === JSON.stringify(b)
function reconcilePersonal(base, local, remote) {
  const merged = {}
  for (const key of ['tasks', 'goods']) {
    const original = new Map(base[key].map((row) => [row.id, row]))
    const here = new Map(local[key].map((row) => [row.id, row]))
    const result = new Map(remote[key].map((row) => [row.id, row]))
    for (const id of original.keys()) if (!here.has(id)) result.delete(id)
    for (const [id, row] of here) {
      const old = original.get(id),
        next = result.get(id)
      if (!old) {
        result.set(id, row)
        continue
      }
      if (!next) continue
      const updated = { ...next }
      for (const field of new Set([...Object.keys(row), ...Object.keys(old)])) {
        if (sameRows(row[field], old[field])) continue
        if (Object.hasOwn(row, field)) updated[field] = row[field]
        else delete updated[field]
      }
      result.set(id, updated)
    }
    merged[key] = [...result.values()]
  }
  return merged
}
function activateAccount(status) {
  const account = status.subject
  if (!account) throw Error('Session')
  const key = 'remiby.user.' + account
  if (!activeAccount) {
    const local = family ? personal : db
    const saved = JSON.parse(localStorage.getItem(key) || '{"tasks":[],"goods":[]}')
    const merged = restoreRows(local, { version: 1, ...personalRows(saved) })
    localStorage.setItem(key, JSON.stringify({ ...local, ...merged }))
    localStorage.setItem(accountKey, account)
    localStorage.setItem('remiby.1', JSON.stringify({ ...local, tasks: [], goods: [] }))
  } else localStorage.setItem(accountKey, account)
  if (status.hasList && !family) location.replace('/family#own')
  else location.reload()
}
function schedulePersonalSync(delay = 700) {
  if (!activeAccount || location.origin !== familyOrigin) return
  clearTimeout(personalTimer)
  if (navigator.onLine) personalTimer = setTimeout(() => syncPersonal(), delay)
}
async function exchangePersonal() {
  const checkpoint = personalCacheKey + '.base'
  const previous = JSON.parse(localStorage.getItem(checkpoint) || '{"rev":-1,"data":{"tasks":[],"goods":[]}}')
  const call = (payload) =>
    request('privateSync', { account: activeAccount, invite: null, space: '', ...payload })
  const remote = await call({ privateRev: previous.rev })
  if (activeAccount !== localStorage.getItem(accountKey)) return false
  const target = family ? personal : db
  const local = personalRows(target)
  const baseline = remote.data || previous.data
  const updated = remote.data ? reconcilePersonal(previous.data, local, baseline) : local
  if (!sameRows(local, updated)) {
    if (dialog.open && !document.querySelector('#googleAccess')) return false
    const fired = new Map(target.tasks.filter((row) => row.fired).map((row) => [row.id, row.at]))
    const tasks = updated.tasks.map((row) => ({
      ...row,
      fired: fired.has(row.id) && fired.get(row.id) === row.at
    }))
    const value = JSON.stringify({ ...target, ...updated, tasks })
    localStorage.setItem(personalCacheKey, value)
    Object.assign(target, structuredClone(updated), { tasks })
    if (family) privateSnapshot = value
    render()
  }
  let rev = remote.rev
  if (!sameRows(updated, baseline)) {
    const written = await call({ privateRev: rev, data: updated })
    rev = written.rev
  }
  if (activeAccount !== localStorage.getItem(accountKey)) return false
  const current = localStorage.getItem(checkpoint)
  if (!current || JSON.parse(current).rev < rev)
    localStorage.setItem(checkpoint, JSON.stringify({ rev, data: updated }))
  return sameRows(personalRows(family ? personal : db), updated)
}
function syncPersonal() {
  if (pendingSync) return pendingSync
  clearTimeout(personalTimer)
  const exchange = navigator.locks
    ? navigator.locks.request('remiby-personal', exchangePersonal)
    : exchangePersonal()
  pendingSync = exchange
    .then((clean) => {
      lastSyncError = ''
      if (!clean || !document.hidden) schedulePersonalSync(clean ? 90000 : 5000)
      return clean
    })
    .catch((e) => {
      lastSyncError = e.message
      const expired = ['401', '403'].includes(lastSyncError)
      if (expired || lastSyncError === '413')
        toast(
          expired
            ? ru('Войдите снова для синхронизации', 'Sign in again to sync')
            : ru('Список слишком большой для синхронизации', 'List too large to sync')
        )
      else schedulePersonalSync(lastSyncError === '409' ? 1000 : 30000)
      return false
    })
    .finally(() => {
      pendingSync = null
    })
  return pendingSync
}
function startPersonalSync() {
  if (!activeAccount || familyOrigin !== location.origin) return
  schedulePersonalSync(0)
  window.addEventListener('online', () => schedulePersonalSync(0))
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) schedulePersonalSync(0)
    else if (!pendingSync && !lastSyncError) {
      const cp = localStorage.getItem(personalCacheKey + '.base')
      if (cp && sameRows(JSON.parse(cp).data, personalRows(family ? personal : db)))
        clearTimeout(personalTimer)
    }
  })
}
function loadGoogle() {
  if (!googleLoading)
    googleLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.referrerPolicy = 'strict-origin'
      script.onload = resolve
      script.onerror = () => {
        googleLoading = null
        reject(Error('Google'))
      }
      document.head.append(script)
    })
  return googleLoading
}

async function googleAccess() {
  const root = $('#googleAccess')
  if (familyOrigin !== location.origin) {
    root.innerHTML =
      '<a class="accountLink" href="' +
      familyOrigin +
      '/?account">' +
      ru('Войти через Google', 'Sign in with Google') +
      '</a>'
    return
  }
  let state
  root.setAttribute('aria-busy', 'true')
  try {
    state = await request('accountStatus')
  } catch {
    state = null
  }
  if (!root.isConnected) return
  root.removeAttribute('aria-busy')
  if (!state?.client) {
    root.innerHTML =
      '<details class="googleInfo"><summary>' +
      ru('Регистрация через Google', 'Sign up with Google') +
      '<span>' +
      ru(state ? 'Скоро' : 'Нет сети', state ? 'Soon' : 'Offline') +
      '</span></summary><small>' +
      ru(
        'После входа личные записи будут доступны на других устройствах.',
        'Sign in to access your entries on other devices.'
      ) +
      '</small></details>'
    return
  }
  const warn = document.createElement('small')
  warn.setAttribute('role', 'alert')
  root.append(warn)
  const error = () => {
    warn.textContent = ru('Не удалось подключиться. Попробуйте ещё раз.', 'Could not connect. Try again.')
  }
  if (!state.subject || state.subject !== activeAccount) {
    const slot = document.createElement('div')
    root.prepend(slot)
    const hint = document.createElement('small')
    hint.textContent = ru(
      'При входе личные записи с устройства сохранятся в облаке Remiby.',
      'Signing in saves personal entries from this device to Remiby cloud.'
    )
    slot.after(hint)
    try {
      const [challenge] = await Promise.all([request('google', { action: 'start' }), loadGoogle()])
      if (!root.isConnected || !dialog.open) return
      const id = google.accounts.id
      id.initialize({
        client_id: state.client,
        nonce: challenge.nonce,
        auto_select: false,
        ux_mode: 'popup',
        callback: async (response) => {
          if (!slot.isConnected || !dialog.open || dirty) return
          try {
            await request('google', { action: 'login', credential: response.credential })
            const status = await request('accountStatus')
            if (!status.subject) return error()
            activateAccount(status)
          } catch (e) {
            if (e.message === '409')
              warn.textContent = ru(
                'К этому аккаунту привязан другой список.',
                'Another list is linked to this account.'
              )
            else error()
          }
        }
      })
      id.renderButton(slot, {
        type: 'standard',
        theme: document.documentElement.hasAttribute('data-night') ? 'filled_black' : 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        locale: en ? 'en' : 'ru',
        width: Math.min(360, Math.floor(root.getBoundingClientRect().width))
      })
    } catch {
      error()
    }
    return
  }

  root.insertAdjacentHTML(
    'afterbegin',
    '<div class="accountSession"><span>' +
      ru('Вход через Google', 'Signed in with Google') +
      '</span>' +
      actionButton('signOut', ru('Выйти', 'Sign out'), 'plain') +
      '</div>'
  )
  $('#signOut').onclick = async () => {
    if (dirty) return toast(ru('Идёт сохранение', 'Saving changes'))
    try {
      if (!(await syncPersonal())) {
        warn.textContent = ru('Сначала дождитесь синхронизации', 'Wait for sync before signing out')
        return
      }
      const saved = localStorage.getItem(personalCacheKey)
      await request('logout')
      clearTimeout(personalTimer)
      window.google?.accounts?.id?.disableAutoSelect()
      if (localStorage.getItem(accountKey) === activeAccount) localStorage.removeItem(accountKey)
      if (localStorage.getItem(personalCacheKey) === saved) {
        localStorage.removeItem(personalCacheKey)
        localStorage.removeItem(personalCacheKey + '.base')
      }
      localStorage.removeItem('remiby.home')
      localStorage.removeItem('remiby.shared')
      sessionStorage.removeItem('remiby.space')
      sessionStorage.removeItem(inviteKey)
      location.replace('/?personal')
    } catch {
      error()
    }
  }
}
