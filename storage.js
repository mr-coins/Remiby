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
  if (!activeAccount || (activeAccount.startsWith('sync:') && account !== activeAccount)) {
    const local = family ? personal : db
    const saved = JSON.parse(localStorage.getItem(key) || '{"tasks":[],"goods":[]}')
    const merged = restoreRows(local, { version: 1, ...personalRows(saved) })
    localStorage.setItem(key, JSON.stringify({ ...local, ...merged }))
    localStorage.setItem(accountKey, account)
    if (!activeAccount) localStorage.setItem('remiby.1', JSON.stringify({ ...local, tasks: [], goods: [] }))
  } else localStorage.setItem(accountKey, account)
  sessionStorage.setItem('remiby.openSync', '1')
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
  if (activeAccount !== localStorage.getItem(accountKey)) return false
  const priorCheckpoint = localStorage.getItem(checkpoint)
  const previous = JSON.parse(priorCheckpoint || '{"rev":-1,"data":{"tasks":[],"goods":[]}}')
  const call = (payload) =>
    request('privateSync', { account: activeAccount, invite: null, space: '', ...payload })
  const remote = await call({ privateRev: previous.rev })
  if (activeAccount !== localStorage.getItem(accountKey)) return false
  if (priorCheckpoint !== localStorage.getItem(checkpoint)) return false
  const target = family ? personal : db
  // An inactive tab may receive the storage event after the network reply.
  const persisted = localStorage.getItem(personalCacheKey)
  const local = personalRows(target)
  if (persisted && !sameRows(personalRows(JSON.parse(persisted)), local)) return false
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
      if (clean) localStorage.setItem(personalCacheKey + '.at', String(Date.now()))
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
let reportingVisit = false, nextVisit = 0
function countVisit() {
  if (document.hidden || !navigator.onLine || reportingVisit || Date.now() < nextVisit) return
  const key = personalCacheKey + '.visit',
    now = Date.now()
  nextVisit = Number(localStorage.getItem(key) || 0) + 60000
  if (now < nextVisit) return
  reportingVisit = true
  nextVisit = now + 60000
  request('visit', { account: activeAccount, invite: null, space: '' })
    .then(() => localStorage.setItem(key, String(now)))
    .catch(() => {})
    .finally(() => { reportingVisit = false })
}
function startPersonalSync() {
  if (!activeAccount || familyOrigin !== location.origin) return
  countVisit()
  window.addEventListener('pointerdown', countVisit, { passive: true })
  schedulePersonalSync(0)
  window.addEventListener('online', () => schedulePersonalSync(0))
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      countVisit()
      schedulePersonalSync(0)
    } else if (!pendingSync && !lastSyncError) {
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
      script.src = 'https://accounts.google.com/gsi/client?hl='+L10N.google
      script.referrerPolicy = 'strict-origin'
      const timeout = setTimeout(() => script.onerror(), 12000)
      script.onload = () => { clearTimeout(timeout); resolve() }
      script.onerror = () => {
        clearTimeout(timeout)
        script.remove()
        googleLoading = null
        reject(Error('Google'))
      }
      document.head.append(script)
    })
  return googleLoading
}

function googlePanel(root) {
  const slot = document.createElement('div')
  root.prepend(slot)
  const hint = document.createElement('small')
  hint.textContent = ru(
    'Вход объединит личные записи в облаке Remiby. Сохраняем почту и частоту посещений.',
    'Sign in to merge personal entries in Remiby cloud. We store email and visit counts.'
  )
  slot.className='googleButton'
  const info=document.createElement('details')
  info.className='signInfo'
  const summary=document.createElement('summary')
  summary.textContent=ru('Зачем входить?', 'Sync details')
  info.append(summary,hint)
  slot.after(info)
  const privacy = document.createElement('a')
  privacy.href = '/privacy'
  privacy.textContent = ru('Конфиденциальность', 'Privacy')
  hint.append(' ', privacy)
  slot.dataset.label=ru('Войти через Google','Sign in with Google')
  slot.setAttribute('aria-busy','true')
  return slot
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
  if (/^#finish=[0-9a-f-]{36}$/.test(location.hash) && navigator.userAgent.includes('RemibyAndroid/')) {
    const credential = location.hash.slice(8)
    history.replaceState(null, '', '/?account')
    try {
      root.textContent = ru('Завершаем вход…', 'Signing in…')
      await request('google', { action: 'finish', credential })
      const status = await request('accountStatus')
      if (!status.subject || status.linked) throw Error()
      activateAccount(status)
      return
    } catch {
      root.textContent = ru('Откройте вход ещё раз.', 'Try signing in again.')
    }
  }
  const native = navigator.userAgent.match(/RemibyAndroid\/(\d+)/)
  const preview = !activeAccount ? googlePanel(root) : null
  const sdk = preview && !native ? loadGoogle().then(()=>true,()=>false) : null
  let state
  root.setAttribute('aria-busy', 'true')
  try {
    state = await request('accountStatus', { prepareSignIn: !native })
  } catch {
    state = null
  }
  if (!root.isConnected) return
  root.removeAttribute('aria-busy')
  if (preview && (!state?.client || state.subject && !state.linked)) root.replaceChildren()
  deviceControls(root, state)
  if (!state?.client || (state.subject && state.subject !== activeAccount)) return
  const warn = document.createElement('small')
  warn.setAttribute('role', 'alert')
  root.append(warn)
  const error = () => {
    warn.textContent = ru('Не удалось подключиться. Попробуйте ещё раз.', 'Could not connect. Try again.')
  }
  if (!state.subject || state.linked) {
    const slot = preview || googlePanel(root)
    if (native) {
      const btn = document.createElement('a')
      btn.className = 'accountLink'
      slot.removeAttribute('aria-busy')
      slot.append(btn)
      if (Number(native[1]) < 48) {
        btn.href = '/Remiby.apk'
        btn.textContent = ru('Обновить APK для входа Google', 'Update APK for Google sign-in')
        return
      }
      btn.textContent = ru('Войти через Google', 'Sign in with Google')
      btn.href = '/connect'
      btn.onclick = async (e) => {
        e.preventDefault()
        if (dirty || btn.ariaBusy === 'true') return
        btn.ariaBusy = 'true'
        try {
          if (state.linked && !(await syncPersonal())) return error()
          const challenge = await request('google', { action: 'start' })
          location.assign('/connect?lang='+L10N.lang+'#' + challenge.nonce)
        } catch {
          error()
        } finally {
          btn.ariaBusy = 'false'
        }
      }
      return
    }
    try {
      const [challenge, loaded] = await Promise.all([
        state.nonce ? state : request('google', { action: 'start' }),
        sdk || loadGoogle().then(()=>true)
      ])
      if (!loaded) throw Error('Google')
      if (!root.isConnected || !dialog.open) return
      const id = google.accounts.id
      id.initialize({
        client_id: state.client,
        nonce: challenge.nonce,
        auto_select: false,
        ux_mode: 'popup',
        callback: async (response) => {
          if (!slot.isConnected || !dialog.open) return
          if (dirty || (state.linked && !(await syncPersonal()))) return error()
          try {
            await request('google', { action: 'login', credential: response.credential })
            const status = await request('accountStatus')
            if (!status.subject || status.linked) return error()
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
        theme: 'filled_blue',
        size: 'large',
        shape: 'rectangular',
        text: 'signin_with',
        locale: L10N.google,
        width: Math.min(400, slot.clientWidth - 4)
      })
      const frame = slot.querySelector('iframe')
      const ready = () => slot.removeAttribute('aria-busy')
      if (frame) frame.addEventListener('load', ready, {once:true})
      else ready()
    } catch {
      if (!slot.isConnected) return
      slot.removeAttribute('aria-busy')
      const retry = document.createElement('button')
      retry.className = 'accountLink'
      retry.textContent = ru('Повторить подключение','Retry connection')
      retry.onclick = () => { root.replaceChildren(); googleAccess() }
      slot.replaceChildren(retry)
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

function deviceControls(root, state) {
  const el = (tag, text = '', parent = root) => {
    const node = document.createElement(tag)
    node.textContent = text
    parent.append(node)
    return node
  }
  const msg = el('small')
  msg.setAttribute('role', 'status')
  function button(label, run, parent = root) {
    const btn = el('button', label, parent)
    btn.type = 'button'
    btn.onclick = async () => {
      if (btn.disabled) return
      btn.disabled = true
      msg.textContent = ''
      try {
        await run(btn)
      } catch (e) {
        msg.textContent =
          e.message === '403'
            ? ru('Войдите снова', 'Sign in again')
            : e.message === '429'
              ? ru('Повторите через 10 минут', 'Try again in 10 minutes')
              : ru('Не удалось подключиться', 'Connection failed')
      } finally {
        btn.disabled = false
      }
    }
    return btn
  }
  if (!state) {
    button(ru('Повторить подключение', 'Retry connection'), () => {
      root.replaceChildren()
      return googleAccess()
    })
    return
  }
  if (state.subject && state.subject !== activeAccount) {
    button(ru('Продолжить синхронизацию', 'Resume sync'), () => activateAccount(state))
    return
  }
  if (!state.subject) return
  const tools = el('details')
  tools.className = 'syncTools'
  el('summary', ru('Синхронизация', 'Sync'), tools)
  const check = el('small', '', tools)
  function update() {
    const time = localStorage.getItem(personalCacheKey + '.at')
    check.textContent = !navigator.onLine
      ? ru('Нет сети', 'Offline')
      : lastSyncError
        ? ru('Есть несохранённые изменения', 'Pending changes')
        : time
          ? ru('Обновлено · ', 'Updated · ') +
            new Date(Number(time)).toLocaleString(locale(), {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit'
            })
          : ru('Подключено', 'Connected')
  }
  tools.open = false
  tools.ontoggle = update
  update()
  button(
    ru('Обновить сейчас', 'Sync now'),
    async () => {
      await syncPersonal()
      update()
    },
    tools
  )
  if (!state.linked) return
  const more = el('details', '', tools)
  el('summary', ru('Управление доступом', 'Manage access'), more)
  if (state.linked && state.primary)
    button(
      ru('Удалить облачную копию', 'Delete cloud copy'),
      async () => {
        if (
          !confirm(
            ru(
              'Удалить личные записи из облака и отключить все устройства? Локальные копии сохранятся.',
              'Delete cloud data and unlink all devices? Local copies will remain.'
            )
          )
        )
          return
        await request('deleteSync')
        returnToLocal()
      },
      more
    )
  if (state.linked && !state.primary)
    button(
      ru('Отключить синхронизацию', 'Disable sync'),
      async () => {
        if (
          !confirm(
            ru(
              'Записи останутся на этом устройстве. Для синхронизации войдите через Google.',
              'Keep a local copy? Use Google to sync again.'
            )
          )
        )
          return
        if (!(await syncPersonal())) return update()
        await request('detach')
        returnToLocal()
      },
      more
    )
}
function returnToLocal() {
  const local = family ? personal : db
  const other = JSON.parse(localStorage.getItem('remiby.1') || '{"tasks":[],"goods":[]}')
  const rows = restoreRows(local, { version: 1, ...personalRows(other) })
  localStorage.setItem('remiby.1', JSON.stringify({ ...local, ...rows }))
  localStorage.removeItem(accountKey)
  location.reload()
}
