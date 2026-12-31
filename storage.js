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
function countVisit() {
  if (document.hidden || !navigator.onLine) return
  const key = personalCacheKey + '.visit',
    now = Date.now()
  if (now - Number(localStorage.getItem(key) || 0) < 60000) return
  request('visit', { account: activeAccount, invite: null, space: '' })
    .then(() => localStorage.setItem(key, String(now)))
    .catch(() => {})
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
  deviceControls(root, state)
  if (
    !state?.client ||
    state.linked ||
    navigator.userAgent.includes('RemibyAndroid/') ||
    (state.subject && state.subject !== activeAccount)
  )
    return
  const warn = document.createElement('small')
  warn.setAttribute('role', 'alert')
  root.append(warn)
  const error = () => {
    warn.textContent = ru('Не удалось подключиться. Попробуйте ещё раз.', 'Could not connect. Try again.')
  }
  if (!state.subject) {
    const slot = document.createElement('div')
    root.prepend(slot)
    const hint = document.createElement('small')
    hint.textContent = ru(
      'Google передаст почту Remiby для учёта аккаунта.',
      'Google shares your email with Remiby for account records.'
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
            ? ru('Код неверный или истёк', 'Invalid or expired code')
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
  if (!state.subject) {
    if (activeAccount?.startsWith('sync:')) {
      el('small', ru('Сеанс истёк. Записи остались здесь.', 'Session expired. Entries remain here.'))
      button(ru('Оставить на устройстве', 'Keep on this device'), () => returnToLocal())
      return
    }
    if (activeAccount) return
    const start = button(ru('Включить синхронизацию', 'Enable sync'), async () => {
      if (dirty) return (msg.textContent = ru('Идёт сохранение', 'Saving changes'))
      activateAccount(await request('startSync'))
    })
    start.className = 'primary wide'
    const link = el('details')
    el('summary', ru('Ввести код с другого устройства', 'Enter code from another device'), link)
    const input = el('input', '', link)
    input.placeholder = 'XXXX-XXXX-XXXX-XXXX'
    input.autocapitalize = 'characters'
    input.autocomplete = 'off'
    input.spellcheck = false
    input.maxLength = 24
    input.setAttribute('aria-label', ru('Код подключения', 'Pairing code'))
    button(
      ru('Объединить записи', 'Merge entries'),
      async () => {
        if (dirty) return (msg.textContent = ru('Идёт сохранение', 'Saving changes'))
        if (input.value.replace(/[\s-]/g, '').length !== 16)
          return (msg.textContent = ru('Введите 16 символов', 'Enter 16 characters'))
        activateAccount(await request('pair', { code: input.value }))
      },
      link
    )
    el(
      'small',
      ru(
        'Личные записи сохранятся в облаке Remiby. Учитываем частоту визитов.',
        'Remiby stores personal entries in the cloud and counts visits.'
      )
    )
    return
  }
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
  tools.open = true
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
  const out = el('div', '', tools)
  if (state.primary)
    button(
      ru('Подключить устройство', 'Link a device'),
      async () => {
        if (!(await syncPersonal())) return update()
        const { code } = await request('makeCode')
        out.replaceChildren()
        const shown = el('code', code.match(/.{4}/g).join('-'), out)
        el(
          'small',
          ru(
            'Введите в настройках своего второго устройства в течение 5 минут. Код открывает личные записи.',
            'Enter in Settings on your second device within 5 minutes. Grants access to personal entries.'
          ),
          out
        )
        button(
          ru('Скопировать', 'Copy'),
          async (btn) => {
            try {
              await navigator.clipboard.writeText(shown.textContent)
              btn.textContent = ru('Скопировано', 'Copied')
            } catch {
              const r = document.createRange()
              r.selectNodeContents(shown)
              getSelection().removeAllRanges()
              getSelection().addRange(r)
            }
          },
          out
        )
        setTimeout(() => {
          if (shown.isConnected) out.replaceChildren()
        }, 300000)
      },
      tools
    )
  tools.append(out)
  const more = el('details', '', tools)
  el('summary', ru('Управление доступом', 'Manage access'), more)
  if (state.primary)
    button(
      ru('Отвязать другие устройства по коду', 'Revoke other paired devices'),
      async () => {
        if (
          !confirm(
            ru(
              'Отключить другие устройства? Локальные копии останутся на них.',
              'Disconnect other paired devices? Local copies will remain.'
            )
          )
        )
          return
        await request('disconnectOthers')
        out.replaceChildren()
        msg.textContent = ru('Устройства отвязаны', 'Devices disconnected')
      },
      more
    )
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
              'Записи останутся на этом устройстве. Для возврата в облако нужен код с другого подключённого устройства.',
              'Keep a local copy? Reconnecting requires another linked device.'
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
