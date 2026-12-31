const dbKey = family ? 'remiby.family.settings' : personalCacheKey,
  read = () => JSON.parse(localStorage.getItem(dbKey) || '{"tasks":[],"goods":[],"sound":"system"}')
let db = read(),
  en = typeof L10N==='undefined' ? db.lang === 'en' : L10N.lang !== 'ru',
  locale = () => typeof L10N!=='undefined'?L10N.locale: (en ? 'en-US' : 'ru-RU')
const escapeHTML = s => String(s).replace(/[&<>"']/g, x => '&#' + x.charCodeAt(0) + ';')
const art = {
  frequent: 'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-1v5l3 2',
  plus: 'M12 5v14M5 12h14',
  bell: 'M5 10a7 7 0 0 1 14 0v4l2 4H3l2-4zM10 21h4',
  bag: 'M4 7h16l1 14H3zM8 10V6a4 4 0 1 1 8 0v4',
  tune: 'M3 7h4m5 0h9M3 17h10m5 0h3M7 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M13 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'
}
const icon = k =>
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  art[k] +
  '"/></svg>'
const drawing =
  shop => `<svg viewBox="0 0 150 100" aria-hidden="true"><ellipse cx="75" cy="88" rx="50" ry="5" fill="#edefF5"/><g stroke="#343957" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">
${shop ? '<path fill="#ffbe74" d="M51 61 29 25Q24 9 40 15L69 56M35 33l8-5M42 45l8-5"/><path fill="#9bd5ac" d="M89 59Q74 3 100 12Q108 17 99 40Q117 12 125 27Q130 42 89 59Z"/><circle cx="71" cy="38" r="15" fill="#ff968b"/><path fill="#bec5ff" d="M33 43h83l-9 41H44z"/><path d="M56 55l3 17m15-17v17m17-17-2 17M30 43h89"/>' : '<path d="M52 76l-7 10m51-10 8 10M40 37Q23 24 43 13Q56 6 62 20M91 19Q105 4 116 21Q121 32 111 36" fill="#a2adff"/><circle cx="76" cy="49" r="36" fill="#b6bfff"/><circle cx="76" cy="49" r="28" fill="white"/><path d="M76 31v18l14 7" fill="none"/><circle cx="76" cy="49" r="3" fill="#343957"/>'}
<path d="M16 44v10m-5-5h10m109 8v12m-6-6h12" stroke="#929bea"/><circle cx="22" cy="72" r="3" fill="#ffbf60" stroke="none"/></g></svg>`
const dialog = $('dialog'),
  content = $('#content'),
  notice = $('#notice')
// Mirror nested sheets in the browser history. Store only route depth, never invitation keys.
const sheetId = crypto.randomUUID()
let sheetPath = [], returning = false
function sheetRoute(...path) {
  if (!returning && path.length < sheetPath.length) {
    history.go(path.length - sheetPath.length)
    return
  }
  if (!returning) for (let i = sheetPath.length; i < path.length; i++)
    history.pushState({ sheetId, depth: i + 1 }, '')
  sheetPath = path
  if (path.length < 2) return
  const back = document.createElement('button')
  back.id = 'sheetBack'
  back.innerHTML = navBack + ru('Назад', 'Back')
  back.onclick = () => history.back()
  dialog.append(back)
}
window.addEventListener('popstate', e => {
  if (!sheetPath.length) return
  const depth = e.state?.sheetId === sheetId ? e.state.depth : 0
  if (!depth || depth > sheetPath.length) {
    sheetPath = []
    dialog.close()
    return
  }
  returning = true
  try { sheetPath[depth - 1]() } finally { returning = false }
})
dialog.addEventListener('cancel', e => {
  if (!sheetPath.length) return
  e.preventDefault()
  history.back()
})
dialog.addEventListener('close', () => {
  if (dialog.open || !sheetPath.length) return
  const depth = sheetPath.length
  sheetPath = []
  if (history.state?.sheetId === sheetId) history.go(-depth)
})
function modal(title, html) {
  $('#previewTone')?.dispatchEvent(new Event('stop-preview'))
  $('#sheetBack')?.remove()
  dialog.querySelector('.dialogAction')?.remove()
  $('.heading .tools')?.remove()
  $('#modalTitle').textContent = title
  content.innerHTML = html
  content.scrollTop = 0
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  if ($('.profileScroll')) {
    $('#modalTitle').tabIndex = -1
    $('#modalTitle').focus({ preventScroll: true })
  }
}
$('#closeModal').onclick = () => dialog.close()
function fitToKeyboard() {
  const area = window.visualViewport
  if (!area) return
  document.documentElement.style.setProperty('--keyboard-room', Math.round(area.height) + 'px')
}
window.visualViewport?.addEventListener('resize', fitToKeyboard)
fitToKeyboard()
dialog.onclick = e => {
  if (e.target === dialog && e.clientY < dialog.getBoundingClientRect().top) dialog.close()
}
let hide
function toast(msg, action, label = ru('Отменить', 'Undo')) {
  clearTimeout(hide)
  notice.hidden = false
  notice.textContent = msg
  if (action) {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = () => {
      notice.hidden = true
      action()
    }
    notice.append(b)
  }
  hide = setTimeout(() => (notice.hidden = true), action ? 8000 : 3500)
}
function commit() {
  const snapshot = family ? JSON.stringify(personal) : null
  if (family && snapshot !== privateSnapshot) {
    try {
      localStorage.setItem(personalCacheKey, snapshot)
      privateSnapshot = snapshot
    } catch {
      alert(ru('Не удалось сохранить на устройстве', 'Device storage full'))
    }
  }
  if (family && connected)
    for (const k of ['tasks', 'goods']) {
      const old = new Set(base[k].map(x => x.id))
      for (const x of db[k]) if (!old.has(x.id) && !x.author) {
        x.author = selfId
        if (invite) x.assignee = 'owner'
      }
    }
  if (family && connected && JSON.stringify(base) !== JSON.stringify(shareData())) {
    dirty = true
    setStatus(ru('Сохраняю…', 'Saving…'))
    sync()
  }
  try {
    localStorage.setItem(dbKey, JSON.stringify(family ? { ...db, tasks: [], goods: [] } : db))
  } catch {
    alert(ru('Не удалось сохранить. Проверьте свободное место.', 'Unable to save. Check device storage.'))
  }
  schedulePersonalSync()
  render()
}
const fmt = (t, o) => new Date(t).toLocaleDateString(locale(), o)
const dayLabel = t =>
  [0, 1, 2].map(d => date(d).toDateString()).includes(new Date(t).toDateString())
    ? [ru('Сегодня', 'Today'), ru('Завтра', 'Tomorrow'), ru('Послезавтра', 'In two days')].find(
        (v, d) => date(d).toDateString() === new Date(t).toDateString()
      )
    : fmt(t, { day: 'numeric', month: 'short', year: 'numeric' })
function timeIcon(at) {
  const h = new Date(at).getHours()
  const path =
    at < Date.now()
      ? 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0'
      : at >= +date(2)
        ? 'M3 6h18v15H3zM3 10h18M7 3v5m10-5v5M8 15h4'
        : at >= +date(1)
          ? 'M3 6h18v15H3zM3 10h18M7 3v5m10-5v5M8 15h8m-3-3 3 3-3 3'
          : h < 5 || h >= 21
            ? 'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z'
            : h < 11 || h >= 17
              ? 'M2 18h20M6 18a6 6 0 1 1 12 0M3 11l2 2m14 0 2-2M12 2v7' +
                (h < 11 ? 'M9 5l3-3 3 3' : 'M9 6l3 3 3-3')
              : 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1'
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    path +
    '"/></svg>'
  )
}
const when = r =>
  dayLabel(r.at) +
  ' · ' +
  clock(r.at) +
  (r.minutes || r.range ? '–' + clock(r.at + (r.minutes || 60) * 60000) : '')
const priorityName = n =>
  [
    ru('Без срочности', 'Normal'),
    ru('Срочно', 'Urgent'),
    ru('Очень срочно', 'Very urgent'),
    ru('В первую очередь', 'Top priority')
  ][n]
const flame = n =>
  '<svg viewBox="0 0 24 24" fill="' +
  (n ? 'currentColor' : 'none') +
  '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 22C5 22 2 15 6 9c0 2 1 3 2 3C7 7 13 5 11 2c5 2 6 6 5 9 1-1 2-2 2-4 6 9 1 15-6 15Z"/>' +
  (n ? '<path stroke="none" fill="white" d="M12 20q-4-1 0-7 5 6 0 7Z"/>' : '') +
  '</svg>' +
  (n ? '<sup>' + n + '</sup>' : '')
function fire(n = 0, id = '', name = '') {
  const title = priorityName(n) + ' · ' + ru('Удерживайте для выбора', 'Hold to choose')
  return (
    '<button type="button" class="fire level' +
    n +
    '" data-key="' +
    id +
    '" data-level="' +
    n +
    '" title="' +
    title +
    '" aria-label="' +
    escapeHTML(name) +
    ' · ' +
    title +
    '">' +
    flame(n) +
    '</button>'
  )
}
let taskLevel = 0,
  goodLevel = 0
const picker = document.createElement('dialog')
picker.className = 'priorityPicker'
document.body.append(picker)
function setLevel(b, n) {
  const key = b.dataset.key
  if (key === 'task' || key === 'good') {
    if (key === 'task') taskLevel = n
    else goodLevel = n
    b.outerHTML = fire(n, key, ru('Срочность', 'Priority'))
    return
  }
  const row = (
    b.closest('section')?.querySelector('.scopePick')?.dataset.private === 'true'
      ? [...personal.tasks, ...personal.goods]
      : [...db.tasks, ...db.goods]
  ).find(x => x.id === key)
  if (!row) return
  row.priority = n
  commit()
  const moved = document.querySelector('.fire[data-key="' + key + '"]')
  if (moved) {
    const box = moved.closest('.row').parentElement
    if (box.scrollHeight > box.clientHeight)
      box.scrollTop = moved.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 8
    moved.focus({ preventScroll: true })
  }
  toast(priorityName(n))
}
function chooseLevel(b) {
  if (picker.open) return
  picker.innerHTML =
    '<div class="heading"><h2>' +
    ru('Срочность', 'Priority') +
    '</h2><button type="button">×</button></div>' +
    [0, 1, 2, 3]
      .map(
        n =>
          '<button class="wide priorityOption" data-n="' +
          n +
          '" aria-pressed="' +
          (Number(b.dataset.level) === n) +
          '"><span class="level' +
          n +
          '">' +
          flame(n) +
          '</span>' +
          priorityName(n) +
          '</button>'
      )
      .join('')
  picker.onclick = e => {
    const choice = e.target.closest('[data-n]')
    if (choice) {
      picker.close()
      setLevel(b, Number(choice.dataset.n))
    } else if (e.target.closest('button')) picker.close()
  }
  picker.showModal()
}
let hold, down
function cancelHold() {
  clearTimeout(hold)
  down = null
}
document.addEventListener(
  'pointerdown',
  e => {
    const b = e.target.closest('.fire')
    if (!b || e.button !== 0) return
    cancelHold()
    down = [e.clientX, e.clientY]
    hold = setTimeout(() => {
      cancelHold()
      if (b.isConnected) chooseLevel(b)
    }, 480)
  },
  true
)
document.addEventListener(
  'pointermove',
  e => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 10) cancelHold()
  },
  true
)
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, cancelHold, true)
document.addEventListener(
  'contextmenu',
  e => {
    const b = e.target.closest('.fire')
    if (b) {
      e.preventDefault()
      cancelHold()
      chooseLevel(b)
    }
  },
  true
)
document.addEventListener(
  'click',
  e => {
    const b = e.target.closest('.fire')
    if (!b) return
    e.stopPropagation()
    e.preventDefault()
    if (!picker.open) setLevel(b, Number(b.dataset.level) ? 0 : 1)
  },
  true
)
document.addEventListener('keydown', e => {
  const b = e.target.closest('.fire')
  if (b && e.key === 'ArrowDown') {
    e.preventDefault()
    chooseLevel(b)
  }
})
function view() {
  if (location.hash === '#todos') history.replaceState(null, '', '#tasks')
  const mode = location.hash.slice(1)
  document.body.dataset.view = mode
  $('#back').hidden = !['tasks', 'goods', 'frequent'].includes(mode)
  if (!findBar.hidden) searchOpen(false)
  render()
  window.scrollTo(0, 0)
}
window.onhashchange = view
$('#back').onclick = () => (location.hash = '')
$('#buyNow').onclick = () => buyModal()
$('.columns').addEventListener('click', e => {
  const section = e.target.closest('section')
  const target = section?.querySelector('[data-list]')
  if (target && !location.hash && (!e.target.closest('button,details,.food') || e.target.closest('[data-list]')))
    location.hash = target.dataset.list
})
function eligible(shop) {
  return members.filter(m => m.id && m.id !== selfId && (m.scope === 'both' || m.scope === (shop ? 'goods' : 'tasks')))
}
function person(id) {
  if (!id) return { avatar: 0, name: ru('Автор неизвестен', 'Unknown author') }
  if (id === 'owner') return { avatar: hostProfile.avatar, name: hostProfile.name || ru('Владелец', 'Owner') }
  return roster.find(x => x.id === id) || { avatar: 0, name: ru('Бывший участник', 'Former member') }
}
function displayName(id) {
  const p = person(id)
  return faces[p.avatar] + ' ' + escapeHTML(p.name) + (id === selfId ? ru(' (вы)', ' (you)') : '')
}
function assigneeOptions(r, shop) {
  const choices = [{ id: 'owner' }, ...eligible(shop)]
  return (
    '<label>' +
    ru('Кто отвечает', 'Assigned to') +
    '<select id="toPerson"><option value="">' +
    ru('Без назначения', 'Unassigned') +
    '</option>' +
    choices
      .map(
        m =>
          '<option value="' +
          escapeHTML(m.id) +
          '" ' +
          (r.assignee === m.id ? 'selected' : '') +
          '>' +
          displayName(m.id) +
          '</option>'
      )
      .join('') +
    '</select></label>'
  )
}
function peopleButtons(r, shop) {
  if (!family) return ''
  const other = r.author && r.author !== selfId && (r.author === 'owner' || roster.some(m => m.id === r.author))
  const author = other
    ? '<button data-people class="requested" aria-label="' +
      ru('Автор', 'Requested by') +
      ' ' +
      escapeHTML(person(r.author).name) +
      '">' +
      portrait(person(r.author).avatar) +
      '</button>'
    : ''
  const canDelegate = !invite && eligible(shop).length > 0
  const assigned = r.assignee && (canDelegate || invite) && (!other || r.assignee !== r.author)
    ? '<button data-people class="assigned" aria-label="' +
      ru('Отвечает', 'Assigned to') +
      ' ' +
      escapeHTML(person(r.assignee).name) +
      '">' +
      (r.assignee === selfId ? '<span class="forMe">' + ru('Мне', 'Me') + '</span>' : portrait(person(r.assignee).avatar)) +
      '</button>'
    : canDelegate && !r.done
      ? '<button data-people class="assign" aria-label="' +
        ru('Назначить', 'Assign') +
        '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="9" cy="7" r="3.5"/><path d="M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m0-11h6m-3-3v6"/></svg></button>'
      : ''
  return author + assigned
}
function assignmentMenu(r, shop) {
  const author = person(r.author)
  modal(
    ru('Участники', 'People'),
    '<h3 class="itemName">' +
      escapeHTML(r.name) +
      '</h3><small>' +
      ru('Автор', 'Requested by') +
      '</small><p>' +
      displayName(r.author) + (spaceName ? ' · ' + escapeHTML(spaceName) : '') +
      '</p>' +
      (invite || r.done || !eligible(shop).length
        ? '<small>' +
          ru('Отвечает', 'Assigned to') +
          '</small><p>' +
          (r.assignee ? displayName(r.assignee) : ru('Без назначения', 'Unassigned')) +
          '</p>'
        : assigneeOptions(r, shop) +
          (!shop && signalMode(r) !== 'off'
            ? '<small>' + ru('Сигнал получит ответственный.', 'Only the assignee gets the alert.') + '</small>'
            : '') +
          actionButton('assignSave', ru('Сохранить', 'Save'), 'primary')) +
      (!invite && roster.includes(author)
        ? actionButton('openPerson', ru('Карточка участника', 'Member profile'))
        : '')
  )
  if ($('#assignSave'))
    $('#assignSave').onclick = () => {
      r.assignee = $('#toPerson').value
      dialog.close()
      commit()
    }
  if ($('#openPerson')) $('#openPerson').onclick = () => memberCard(members.find(m => m.id === r.author))
}
const assignedMode = new Set()
const scopeGlyph = n =>
  glyph(
    [
      '<circle cx="9" cy="8" r="3.4"/><path d="M2 20v-1a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v1m0-15a3.4 3.4 0 0 1 0 6.5m2 3q4 1 4 5"/>',
      '<circle cx="9" cy="8" r="3.4"/><path d="M2 20v-1a6 5 0 0 1 6-5h2q2 0 3 1m2-4 2 2 5-6"/>',
      '<circle cx="12" cy="7" r="4"/><path d="M4 21v-1a8 6 0 0 1 16 0v1"/>'
    ][n]
  )
const scopeLabel = n => [ru('Общее', 'Shared'), ru('Мне', 'Assigned'), ru('Моё', 'Mine')][n]
const modeOf = k => (localMode.has(k) ? 2 : assignedMode.has(k) ? 1 : 0)
function setSection(k, n) {
  k = listKind(k)
  localMode.delete(k)
  assignedMode.delete(k)
  if (n === 1) assignedMode.add(k)
  if (n === 2) localMode.add(k)
}
function resetListMode() {
  const mode = localStorage.getItem('remiby.startPrivate') === 'yes' ? 2 : 0
  for (const key of sections) setSection(key, mode)
}
function markFilter() {
  if (!family || !$('#mine')) return
  ;['everyone', 'mine', 'onlyLocal'].forEach((id, n) => {
    const b = $('#' + id)
    b.innerHTML = scopeGlyph(n) + (n===0 && spaceName && (space || invite) ? escapeHTML(spaceName.slice(0,14)) : scopeLabel(n))
    b.setAttribute(
      'aria-pressed',
      sections.every(k => modeOf(k) === n)
    )
  })
  $('#resetScope').disabled = !localMode.size && !assignedMode.size && !location.hash && !findField.value
}
function filterMode(next) {
  for (const k of sections) setSection(k, next ? 1 : 0)
  render()
}
function scopeMenu(kind) {
  modal(
    kindTitle(kind),
    [0, 1, 2]
      .map(
        i =>
          '<button class="scopeChoice" aria-pressed="' +
          (modeOf(kind) === i) +
          '" data-scope-choice="' +
          i +
          '">' +
          scopeGlyph(i) +
          scopeLabel(i) +
          (modeOf(kind) === i ? '<b>✓</b>' : '') +
          '</button>'
      )
      .join('')
  )
  for (const b of content.querySelectorAll('[data-scope-choice]'))
    b.onclick = () => {
      setSection(kind, +b.dataset.scopeChoice)
      dialog.close()
      render()
    }
}
function shortKey(s) {
  if (!/^[0-9a-f-]{36}$/i.test(s)) return s
  return btoa(
    String.fromCharCode(
      ...s
        .replaceAll('-', '')
        .match(/../g)
        .map(v => parseInt(v, 16))
    )
  )
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .slice(0, 22)
}
function longKey(s) {
  if (!/^[A-Za-z0-9_-]{22}$/.test(s)) return s
  const h = Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/') + '=='), c =>
    c.charCodeAt(0).toString(16).padStart(2, '0')
  ).join('')
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-')
}
function sharePanel() {
  return (
    '<div class="inviteCard"><div class="linkBar"><input readonly id="url" aria-label="' +
    ru('Приглашение', 'Invitation') +
    '"><button id="share" aria-label="' +
    ru('Копировать ссылку', 'Copy link') +
    '">' +
    glyph(
      '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5V4a2 2 0 0 0-2-2H5a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2h1"/>'
    ) +
    '</button></div><small id="copied" role="status"></small><div class="networks"><button id="telegram" aria-label="Telegram"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#249fd8"/><path fill="white" d="M5 11.6 18.4 6q1-.3.7 1l-2 11q-.2 1-1.4.4l-5-3.7q-.5-.4.1-1l5-4.8q.4-.5-.2-.2l-6.7 4.5q-.6.4-1.3.2l-2.7-.9q-1-.4.1-.9"/></svg>Telegram</button><button id="whatsapp" aria-label="WhatsApp"><svg viewBox="0 0 24 24"><path fill="#21b967" d="M2 22l1.5-5A10.6 10.6 0 1 1 7 20.8Z"/><path fill="white" d="M7 6q1-.8 2 .2l1.4 3q.2.6-1.2 1.9 1.5 3 4.3 3.8l1.4-1.6q.3-.4 1-.1l2.6 1.4q.5 2.6-2.9 3.4Q8 16.7 5.9 9.8 5.4 7.5 7 6"/></svg>WhatsApp</button><button id="sendOther">' +
    glyph('<path d="M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2"/>') +
    ru('Ещё', 'More') +
    '</button><button id="linkHelp" aria-label="' +
    ru('О доступе', 'About access') +
    '" aria-expanded="false">' +
    glyph('<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.5"/>') +
    '</button></div><p id="linkPolicy" hidden>' +
    ru(
      'Любой со ссылкой видит общие записи и может добавлять свои.',
      'Anyone with the link can view and add shared items.'
    ) +
    '</p></div>'
  )
}
function wireShare(url) {
  const encoded = encodeURIComponent(url)
  $('#telegram').onclick = () =>
    window.open('https://t.me/share/url?url=' + encoded + '&text=Remiby', '_blank', 'noopener,noreferrer')
  $('#whatsapp').onclick = () => window.open('https://wa.me/?text=' + encoded, '_blank', 'noopener,noreferrer')
  $('#sendOther').hidden = !navigator.share
  $('#sendOther').onclick = async () => {
    try {
      await navigator.share({ title: 'Remiby', url })
    } catch (e) {
      if (e.name !== 'AbortError')
        $('#copied').textContent = ru('Скопируйте ссылку вручную', 'Copy the link manually')
    }
  }
  $('#linkHelp').onclick = e => {
    const info = $('#linkPolicy')
    info.hidden = !info.hidden
    e.currentTarget.setAttribute('aria-expanded', !info.hidden)
  }
}
function frequencies(source = db) {
  const map = new Map()
  for (const g of source.goods) {
    const k = norm(g.name),
      row = map.get(k) || { name: g.name, used: 0, last: 0, active: false }
    row.used += g.used || 1
    row.active ||= !g.done
    row.last = Math.max(row.last, g.done || g.added || 0)
    map.set(k, row)
  }
  return [...map.values()].sort((a, b) => b.used - a.used || b.last - a.last)
}
function putGood(target, item, repeat, assignee, priority, added) {
  const { name, qty } = item
  const reusable = target !== db || !invite || (access.edit && access.complete)
  const previous = reusable && target.goods.find(g => g.done && norm(g.name) === norm(name))
  const next = {
    name,
    qty,
    assignee,
    repeat,
    priority,
    added,
    done: 0,
    used: (previous?.used || 0) + 1,
    id: previous?.id || crypto.randomUUID()
  }
  if (previous?.author) next.author = previous.author
  if (previous && invite && target === db) next.assignee = previous.assignee || ''
  if (previous) target.goods[target.goods.indexOf(previous)] = next
  else { target.goods.push(next); if(typeof reach==='function')reach('added') }
  return () => {
    const index = target.goods.findIndex(g => g.id === next.id && g.added === added && !g.done)
    if (index < 0) return
    if (previous) target.goods[index] = previous
    else target.goods.splice(index, 1)
  }
}
// The search stays inside the visible scope. It never combines private and shared data.
const findField = $('#query'),
  findBar = $('#findBar')
const searchIcon = glyph('<circle cx="10.5" cy="10.5" r="6.6"/><path d="m16 16 5 5"/>')
const aisleIcon = glyph('<path d="M3 5h6v6H3zM15 5h6v6h-6zM3 15h6v5H3zM15 15h6v5h-6z"/>')
const orderIcon = glyph('<path d="M3 6h18M3 12h13M3 18h8"/>')
const chevron = glyph('<path d="m9 5 7 7-7 7"/>')
const navBack = glyph('<path d="M20 12H4m7-7-7 7 7 7"/>')
let byAisle = localStorage.getItem('remiby.aisle') !== 'off'
function searchOpen(open) {
  findBar.hidden = !open
  $('#find').setAttribute('aria-expanded', String(open))
  if (open) {
    findField.focus()
    findField.select()
  } else {
    findField.value = ''
    render()
    $('#find').focus({ preventScroll: true })
  }
}
$('#find').onclick = () => searchOpen(findBar.hidden)
$('#closeFind').onclick = () => searchOpen(false)
findField.oninput = () => {
  render()
  window.scrollTo(0, 0)
}
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return
  if (e.key === 'Escape' && !findBar.hidden) {
    e.preventDefault()
    searchOpen(false)
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchOpen(true)
  }
})
function highlightMatches(value, query = findField.value) {
  const text = String(value)
  const words = norm(query).split(/\s+/).filter(Boolean)
  if (!words.length) return escapeHTML(text)
  const lower = text.toLowerCase().replaceAll('ё','е')
  let result = '', end = 0, active = false
  for (let i = 0; i < text.length; i++) {
    for (const word of words) if (lower.startsWith(word, i)) end = Math.max(end, i + word.length)
    if (active !== (i < end)) result += active ? '</mark>' : '<mark>'
    active = i < end
    result += escapeHTML(text[i])
  }
  return result + (active ? '</mark>' : '')
}
function listMatches(item, query, source) {
  if (!query) return true
  const text = norm(
    [
      item.name,
      item.qty,
      item.parent && source.tasks.find(t => t.id === item.parent)?.name,
      item.at && dayLabel(item.at),
      item.at && clock(item.at),
      item.todo && signalLabel(item)
    ]
      .filter(Boolean)
      .join(' ')
  )
  return query.split(' ').every(word => text.includes(word))
}
function timeBucket(r, now) {
  if (r.todo || !r.at) return 4
  if (r.at + (r.minutes || (r.range ? 60 : 0)) * 60000 < now) return 0
  if (r.at < +date(1)) return 1
  if (r.at < +date(2)) return 2
  return 3
}
function arrangedList(rows, shop, renderRow, grouped) {
  if (!grouped) return rows.map(renderRow).join('')
  const labels = shop
    ? [ru('Срочно', 'Urgent'), ...pantry.map(p => p[en ? 1 : 0]), ru('Другое', 'Other')]
    : [
        ru('Просрочено', 'Past due'),
        ru('Сегодня', 'Today'),
        ru('Завтра', 'Tomorrow'),
        ru('Позже', 'Later'),
        ru('Без даты', 'No date')
      ]
  const groups = labels.map(() => []),
    now = Date.now()
  for (const r of rows) {
    const i = shop ? (r.priority ? 0 : 1 + foodInfo(r.name)[4]) : timeBucket(r, now)
    groups[i].push(r)
  }
  return groups
    .map((items, i) =>
      items.length
        ? '<div class="cluster' +
          (i === 0 ? ' attention' : '') +
          '"><h3>' +
          labels[i] +
          '<span>' +
          items.length +
          '</span></h3>' +
          items.map(renderRow).join('') +
          '</div>'
        : ''
    )
    .join('')
}
function homeReminders(active) {
  const current = [], scheduled = []
  for (const row of active) {
    const rule = row.repeat
    const periodic = rule && (rule.unit === 'day' ? rule.n > 1 : ['week','month','year'].includes(rule.unit))
    if (periodic) scheduled.push(row)
    else current.push(row)
  }
  scheduled.sort((a,b) => (a.at || Infinity) - (b.at || Infinity))
  return { current, scheduled }
}
function schedulePanel(rows, renderItem, open) {
  if (!rows.length) return ''
  const at = rows[0].at
  const late = at && at < Date.now()
  const next = !at ? '' : late ? ru('Просрочено','Overdue') :
    at < +date(1) ? ru('Сегодня','Today') + ' ' + clock(at) :
    at < +date(2) ? ru('Завтра','Tomorrow') : fmt(at,{day:'numeric',month:'short'})
  const loop = glyph('<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>')
  return '<details class="schedulePanel"'+(open?' open':'')+'><summary>'+loop+
    '<span>'+ru('По расписанию','Scheduled')+'</span><b>'+rows.length+'</b>'+
    '<small class="'+(late?'late':'')+'">'+next+'</small>'+chevron+'</summary>'+
    rows.map(renderItem).join('')+'</details>'
}
function finishEntry(row, shop, now) {
  if (row.done) return
  if (!shop && !row.todo && row.repeat) {
    row.at = nextTime(row.at, row.repeat)
    row.fired = false
  } else {
    row.done = now
    if (row.repeat) row.next = nextTime(now, row.repeat)
  }
}
function applySection(rows, selected, shop, clear, now) {
  const ids = new Set(selected.map(row => row.id))
  if (clear) return rows.filter(row => !ids.has(row.id))
  for (const row of rows) if (ids.has(row.id)) finishEntry(row, shop, now)
  return rows
}
function sectionActions(title, kind, shop, source, guest, visible, query) {
  if (!visible.length || (guest && !canFinish && !access.remove)) return
  const more = document.createElement('button')
  more.className = 'sectionMore'
  more.setAttribute('aria-label', kindTitle(kind) + ' · ' + ru('Действия','Actions'))
  more.setAttribute('aria-haspopup','dialog')
  more.innerHTML = glyph('<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></g>')
  title.insertBefore(more, title.querySelector('.scopePick'))
  more.onclick = () => {
    const key = shop ? 'goods' : 'tasks'
    const mode = modeOf(kind)
    const active = visible.filter(row => !row.done)
    const canMark = !guest || canFinish
    const canClear = !guest || access.remove
    const heading = kindTitle(kind) + (family ? ' · ' + scopeLabel(mode) : '')
    const finish = ru('Выполнено всё','Complete all')
    const clear = ru('Очистить всё','Clear all')
    const tick = glyph('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>')
    const bin = glyph('<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>')
    modal(heading,
      (canMark ? '<button class="scopeChoice" id="finishAll" '+(active.length?'':'disabled')+'>'+tick+finish+'<b>'+active.length+'</b></button>' : '') +
      (canClear ? '<button class="scopeChoice danger" id="clearAll">'+bin+clear+'<b>'+visible.length+'</b></button>' : ''))
    if (canMark) $('#finishAll').onclick = () => confirmSection(false)
    if (canClear) $('#clearAll').onclick = () => confirmSection(true)
    function confirmSection(remove) {
      const selected = remove ? visible : active
      const count = selected.length
      const snapshot = JSON.stringify(source[key])
      const repeating = selected.filter(row => row.repeat).length
      const scope = heading + (query ? ' · '+ru('Поиск','Search')+' «'+query+'»' : '')
      const message = remove
        ? ru('Будут удалены все записи, включая выполненные','All entries will be deleted, including completed ones')
        : ru('Будут отмечены выполненными','Entries to complete')
      const note = !remove && repeating ? ru('Повторы сохранятся','Repeats will continue')+' · '+repeating : ''
      const folded = !shop && !query ? homeReminders(selected).scheduled.length : 0
      modal((remove ? clear : ru('Выполнить всё','Complete all'))+'?',
        '<div class="sectionConfirm"><strong>'+escapeHTML(scope)+'</strong><p>'+message+' · '+count+'</p>'+
        (folded?'<p>'+ru('В том числе по расписанию','Including scheduled')+' · '+folded+'</p>':'')+
        (note?'<p>'+note+'</p>':'')+
        '<div><button id="bulkCancel">'+ru('Отмена','Cancel')+'</button><button id="bulkApply" class="primary '+(remove?'destructive':'')+'">'+
        (remove?ru('Удалить','Delete'):ru('Выполнить','Complete'))+'</button></div></div>')
      $('#bulkCancel').onclick = () => dialog.close()
      $('#bulkCancel').focus({preventScroll:true})
      $('#bulkApply').onclick = () => {
        if (modeOf(kind)!==mode || source!==(family && mode===2?personal:db) ||
            snapshot!==JSON.stringify(source[key]) || (guest && !(remove?access.remove:canFinish))) {
          dialog.close()
          toast(ru('Список изменился. Проверьте ещё раз.','List changed. Please review.'))
          return
        }
        const before = JSON.parse(snapshot)
        source[key] = applySection(source[key],selected,shop,remove,Date.now())
        const after = JSON.stringify(source[key])
        dialog.close()
        commit()
        toast((remove?ru('Удалено','Deleted'):ru('Выполнено','Completed'))+' · '+count,guest?null:()=>{
          if (JSON.stringify(source[key])!==after || (source!==db && source!==personal))
            return toast(ru('Список изменился','List changed'))
          source[key]=before
          commit()
        })
      }
    }
  }
}
function listHeading(el, kind, count, filter, shop, list) {
  const detail = location.hash === '#' + list
  const inner =
    '<span class="kindMark">' +
    icon(shop ? 'bag' : 'bell') +
    '</span>' +
    kindTitle(kind) +
    '<span class="badge">' +
    count +
    '</span>'
  el.innerHTML = detail
    ? '<span class="listCaption">' + inner + '</span>'
    : '<button data-list="' + list + '">' + inner + '<i>' + chevron + '</i></button>'
  if (detail && shop) {
    const mode = document.createElement('button')
    mode.className = 'aisleSwitch'
    mode.setAttribute('aria-pressed', String(byAisle))
    mode.setAttribute('aria-label', ru('По отделам', 'Group by aisle'))
    mode.innerHTML = byAisle ? aisleIcon : orderIcon
    mode.onclick = () => {
      byAisle = !byAisle
      localStorage.setItem('remiby.aisle', byAisle ? 'on' : 'off')
      render()
    }
    el.append(mode)
  }
  if (family) {
    el.insertAdjacentHTML(
      'beforeend',
      '<button class="scopePick" data-private="' +
        (filter === 2) +
        '" aria-label="' +
        kindTitle(kind) +
        ' · ' +
        scopeLabel(filter) +
        '">' +
        scopeGlyph(filter) +
        '</button>'
    )
    el.lastChild.onclick = () => scopeMenu(kind)
  }
}
function renderMeta(r, shop, source) {
  const meta = []
  if (shop && r.qty) {
    const [amount,index]=quantityParts(r.qty)
    const tag=index<0?amount:(en?amount:amount.replace('.',','))+' '+measures[index][en?1:0]
    meta.push('<span class="amount">'+highlightMatches(tag)+'</span>')
  }
  if (!shop) {
    const late = !r.done && timeBucket(r, Date.now()) === 0
    const extra = signalLabel(r)
    if (r.todo) {
      if (location.hash !== '#tasks' || r.done) meta.push('<small>' + extra + '</small>')
    } else
      meta.push(
        '<small class="when' +
          (late ? ' late' : '') +
          '">' +
          timeIcon(r.at) +
          highlightMatches(planTime(r)) +
          (extra ? ' · ' + extra : '') +
          '</small>'
      )
  }
  const label = linkedLabel(r, source)
  if (label) meta.push('<small class="linked">' + highlightMatches(label) + '</small>')
  if (r.repeat) meta.push('<small>↻ ' + escapeHTML(repeatText(r.repeat)) + '</small>')
  return meta.join('')
}
function renderRow(r, shop, guest, priv, source) {
  const name = escapeHTML(r.name)
  const checkDisabled = guest && (!canFinish || (r.done && !access.edit))
  const locked = guest && ((!access.edit && !access.remove) || r.done)
  const check =
    '<button data-check ' +
    (checkDisabled ? 'disabled' : '') +
    ' aria-label="' +
    (r.done ? ru('Вернуть', 'Restore') : ru('Отметить', 'Complete')) +
    ' ' +
    name +
    '">' +
    (r.done ? '✓' : '<i class="circle"></i>') +
    '</button>'
  const replay =
    '<button class="again" aria-label="' +
    ru('Повторить', 'Repeat') +
    '">' +
    glyph(
      '<path d="M6 3v3m12-3v3M4 10h16M10 21H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4m-7 2-2.7 3 2.7 3m-2.7-3H18a2.5 2.5 0 0 1 0 5h-2"/>'
    ) +
    '</button>'
  const action =
    guest && (!access.edit || (r.done && !canFinish)) ? '' : r.done ? replay : fire(r.priority, r.id, r.name)
  const compact = shop && location.hash !== '#goods'
  const disabled = locked ? 'disabled' : ''
  const title = highlightMatches(r.name)
  const meta = renderMeta(r, shop, source)
  const symbol = '<span class="food" aria-hidden="true">' + (shop ? food(r.name) : reminderIcon(r.name)) + '</span>'
  const actions = (priv ? '' : peopleButtons(r, shop)) + action
  const row = '<div class="row' + (compact ? '' : ' taskRow') +
    (family && !priv ? (r.author && r.author !== selfId ? ' shared incoming' : ' shared') : '') +
    '" data-id="' + escapeHTML(r.id) + '">'
  if (compact) {
    return row + check + symbol + '<button class="item" ' + disabled +
      '><span class="itemName">' + title + '</span>' + meta + '</button>' + actions + '</div>'
  }
  return row + '<button class="taskTitle" ' + disabled + '>' + title + '</button>' +
    check + symbol + '<button class="item taskMeta" aria-label="' +
    escapeHTML([r.name,r.qty].filter(Boolean).join(' ')) + '" ' + disabled + '>' +
    (meta || (shop ? '' : '<small>' + ru('Без даты','No date') + '</small>')) +
    '</button><div class="taskActions">' + actions + '</div></div>'
}

function render() {
  markFilter()
  $('#closeModal').ariaLabel = ru('Закрыть', 'Close')
  document.documentElement.lang = typeof L10N!=='undefined'?L10N.lang:en ? 'en' : 'ru'
  $('#settings').innerHTML = icon('tune')
  $('#settings').ariaLabel = ru('Настройки', 'Settings')
  $('#today').textContent = fmt(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })
  $('#create').innerHTML = icon('bell') + ru('Напомнить', 'Remind')
  $('#buyNow').innerHTML = icon('bag') + ru('Покупки', 'Shopping')
  $('#back').innerHTML = navBack
  $('#back').ariaLabel = ru('На главную', 'Home')
  $('#find').innerHTML = searchIcon
  $('#find').ariaLabel = ru('Поиск', 'Search')
  $('#closeFind').ariaLabel = ru('Закрыть поиск', 'Close search')
  findField.placeholder = ru('Найти в списках', 'Search lists')
  findField.ariaLabel = findField.placeholder
  const query = norm(findField.value)
  $('#today').textContent = $('#today').textContent.replace(/ г\.$/, '')
  $('#plan').innerHTML = planGlyph + ru('AI план', 'AI plan')
  $('#plan').onclick = () => openPlan()
  for (const kind of sections) {
    const shop = kind === 'good',
      priv = family && localMode.has(kind)
    const source = priv ? personal : db,
      guest = invite && !priv
    const list = shop ? 'goods' : 'tasks'
    const title = $(shop ? '#st' : '#rt')
    const data = shop ? source.goods : source.tasks,
      visible = data.filter(
        r => (!family || priv || !assignedMode.has(kind) || r.assignee === selfId) && listMatches(r, query, source)
      ),
      active = visible
        .filter(r => !r.done)
        .sort(
          (a, b) =>
            (b.priority || 0) - (a.priority || 0) ||
            (shop ? b.added - a.added : (a.at || Infinity) - (b.at || Infinity))
        ),
      done = visible.filter(r => r.done).sort((a, b) => b.done - a.done)
    const holder = $(shop ? '#shopping' : '#reminders'),
      opened = holder.querySelector('.completedRows')?.open,
      expanded = holder.querySelector('.schedulePanel')?.open
    const full = location.hash === '#' + list
    const { current, scheduled } = !shop && !full && !query
      ? homeReminders(active) : { current:active, scheduled:[] }
    listHeading(title, kind, current.length, modeOf(kind), shop, list)
    if (!['#goods','#tasks','#frequent'].includes(location.hash)) sectionActions(title,kind,shop,source,guest,visible,query)
    const row = r => renderRow(r, shop, guest, priv, source)
    const empty = query
      ? ru('Ничего не найдено', 'No results')
      : shop
        ? ru('Список пуст', 'Your list is empty')
        : ru('Всё спокойно', 'All clear')
    if (shop && location.hash === '#frequent') {
      const all = frequencies(source).filter(g => listMatches(g, query, source))
      $('#st').innerHTML = '<button>' + icon('frequent') + ru('Мои покупки', 'My staples') + '</button>'
      holder.innerHTML = all.length
        ? all
            .map(
              g =>
                '<button class="favorite" data-buy="' +
                escapeHTML(g.name) +
                '" ' +
                (g.active ? 'disabled' : '') +
                '><span class="food">' +
                food(g.name) +
                '</span><span>' +
                highlightMatches(g.name) +
                '</span><i>' +
                (g.active ? '✓' : '+') +
                '</i></button>'
            )
            .join('')
        : '<div class="empty">' + ru('Пока пусто', 'No purchases yet') + '</div>'
      holder.onclick = e => {
        const b = e.target.closest('[data-buy]')
        if (b && !b.disabled) {
          const undo = putGood(source, { name: b.dataset.buy, qty: '' }, null, '', 0, Date.now())
          commit()
          toast(
            ru('Добавлено', 'Added'),
            guest
              ? null
              : () => {
                  undo()
                  commit()
                }
          )
        }
      }
      continue
    }
    const shown = shop || full || query ? current : current.slice(0, 5)
    holder.innerHTML =
      (current.length
        ? arrangedList(shown, shop, row, full && (!shop || byAisle))
        : scheduled.length || (query && done.length)
          ? ''
          : `<div class="empty">${drawing(shop)}<div><b>${empty}</b></div></div>`) +
      (shown.length < current.length
        ? '<button class="more" data-list="' +
          list +
          '">' +
          ru('Ещё', 'More') +
          ' ' +
          (current.length - shown.length) +
          ' ›</button>'
        : '') +
      schedulePanel(scheduled, row, expanded) +
      (done.length
        ? '<details class="completedRows" ' +
          (query || opened ? 'open' : '') +
          '><summary>' +
          (shop ? ru('Куплено', 'Bought') : ru('Выполнено', 'Completed')) +
          ' · ' +
          done.length +
          '</summary>' +
          done.map(row).join('') +
          '</details>'
        : '')
    if (shop && !query) {
      const button = document.createElement('button')
      button.className = 'favoritesLink'
      button.innerHTML = icon('frequent') + ru('Мои частые покупки', 'My staples') + '<i>›</i>'
      button.onclick = () => (location.hash = 'frequent')
      holder.querySelector('details') ? holder.querySelector('details').before(button) : holder.append(button)
    }
    holder.onclick = e => {
      const r = data.find(x => x.id === e.target.closest('.row')?.dataset.id)
      if (!r) return
      if (e.target.closest('[data-people]')) {
        assignmentMenu(r, shop)
        return
      }
      if (r.done && r.todo) {
        if (!guest || (canFinish && access.edit)) {
          r.done = 0
          commit()
        }
        return
      }
      if (r.done) {
        if (guest && (!canFinish || !access.edit)) return
        if (shop) {
          if (data.some(g => !g.done && norm(g.name) === norm(r.name)))
            return toast(ru('Уже в списке', 'Already listed'))
          r.done = 0
          r.used++
          r.added = Date.now()
          commit()
        } else {
          const d = new Date(r.at)
          if (+d <= Date.now()) {
            const t = date(0, d.getHours(), d.getMinutes())
            if (+t <= Date.now()) t.setDate(t.getDate() + 1)
            r.at = +t
          }
          if (data.some(x => !x.done && x.at === r.at && norm(x.name) === norm(r.name)))
            return toast(ru('Уже в списке', 'Already listed'))
          r.done = 0
          r.fired = false
          r.priority = 0
          localStorage.removeItem('alarm:' + r.id)
          commit()
          toast(
            when(r),
            () => (priv ? reviewPlan([{ ...seed(kind), ...r, private: true }], r) : edit(r)),
            ru('Изменить', 'Edit')
          )
        }
        return
      }
      if (guest && !e.target.closest('[data-check]') && !access.edit) {
        if (access.remove) deleteOnly(r, shop ? 'goods' : 'tasks')
        return
      }
      if (guest && !canFinish && e.target.closest('[data-check]')) return
      if (e.target.closest('[data-check]')) {
        if (!shop && !r.todo && r.repeat && !r.done) {
          const before = { ...r }
          finishEntry(r, shop, Date.now())
          commit()
          if (guest) return
          toast(when(r), () => {
            Object.assign(r, before)
            commit()
          })
          return
        }
        const old = r.done
        if (old) r.done = 0
        else finishEntry(r, shop, Date.now())
        commit()
        if (guest) return
        toast(old ? ru('Возвращено', 'Restored') : shop ? ru('Куплено', 'Bought') : ru('Готово', 'Done'), () => {
          const saved = (shop ? source.goods : source.tasks).find(v => v.id === r.id)
          if (saved && saved.done === r.done) {
            saved.done = old
            commit()
          }
        })
      } else if (e.target.closest('button,.food')) {
        if ((priv && shop) || r.event || r.minutes || r.parent)
          reviewPlan([{ ...seed(r.todo ? 'todo' : kind), ...r, private: priv }], r)
        else if (shop) buyModal(r)
        else edit(r, priv)
      }
    }
  }
}
function deleteOnly(r, key) {
  modal(
    ru('Удалить запись?', 'Delete item?'),
    '<p>' +
      escapeHTML(r.name) +
      '</p><button id="drop" class="wide danger">' +
      ru('Удалить', 'Delete') +
      '</button>'
  )
  $('#drop').onclick = () => remove(r, key)
}
function remove(r, key, target = db) {
  if (target === db && invite && !access.remove) return
  const list = target[key]
  const index = list.findIndex(v => v.id === r.id)
  if (index < 0) {
    dialog.close()
    return
  }
  const [saved] = list.splice(index, 1)
  dialog.close()
  commit()
  if (target === db && invite) return
  toast(ru('Удалено', 'Deleted'), () => {
    if (!target[key].some(x => x.id === saved.id)) {
      target[key].splice(index, 0, saved)
      commit()
    }
  })
}
const unitNames = () => (en ? ['days', 'weeks', 'months', 'years'].map(localLabel) : ['дн.', 'нед.', 'мес.', 'г.'])
function repeatText(rule) {
  if (!rule) return ru('Без повтора', 'Once')
  const i = units.indexOf(rule.unit)
  return rule.n === 1
    ? (en ? ['Daily', 'Weekly', 'Monthly', 'Yearly'].map(localLabel) : ['Ежедневно', 'Еженедельно', 'Ежемесячно', 'Ежегодно'])[i]
    : ru('Раз в ', 'Every ') + rule.n + ' ' + unitNames()[i]
}
function headerTools(r, shop, onRepeat, again, priv = false) {
  let rule = r?.repeat || null
  const key = shop ? 'good' : 'task'
  $('#closeModal').insertAdjacentHTML(
    'beforebegin',
    '<div class="tools"><button id="cycle" aria-label="' +
      ru('Повтор', 'Repeat') +
      '"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6m10-6v6M3 10h18M9 12v3h3M9 15a3.5 3.5 0 1 1 1 4" stroke-linejoin="round" stroke-linecap="round"/></svg></button>' +
      fire(shop ? goodLevel : taskLevel, key, ru('Срочность', 'Priority')) +
      '</div>'
  )
  const box = document.createElement('div')
  box.className = 'cycleBox'
  box.hidden = true
  box.innerHTML =
    '<div class="grid">' +
    [null, ...units.map(unit => ({ unit, n: 1 }))]
      .map((v, i) => '<button data-rule="' + i + '">' + repeatText(v) + '</button>')
      .join('') +
    '</div><div class="period"><input type="number" min="1" max="999" aria-label="' +
    ru('Интервал', 'Interval') +
    '" value="' +
    (rule?.n || 1) +
    '"><select aria-label="' +
    ru('Период', 'Unit') +
    '">' +
    units.map((u, i) => '<option value="' + u + '">' + unitNames()[i] + '</option>').join('') +
    '</select><button>' +
    ru('Готово', 'Apply') +
    '</button></div>'
  $('#speech').after(box)
  const summary = document.createElement('button')
  summary.className = 'cycleSummary'
  box.after(summary)
  function display(v) {
    rule = v
    $('#cycle').setAttribute('aria-pressed', !!v)
    summary.hidden = !v
    summary.textContent = '↻ ' + repeatText(v)
    if (v) {
      box.querySelector('select').value = v.unit
      box.querySelector('input').value = v.n
    }
  }
  const toggle = () => {
    box.hidden = !box.hidden
  }
  $('#cycle').onclick = toggle
  summary.onclick = toggle
  box.querySelector('select').value = rule?.unit || 'month'
  box.onclick = e => {
    const b = e.target.closest('button')
    if (!b) return
    const idx = b.dataset.rule
    const input = box.querySelector('input')
    if (idx === undefined && (!input.value || !input.reportValidity())) return
    display(
      idx === undefined
        ? { unit: box.querySelector('select').value, n: Number(input.value) }
        : +idx
          ? { unit: units[+idx - 1], n: 1 }
          : null
    )
    box.hidden = true
    onRepeat(rule)
  }
  display(rule)
  if (r?.id && !shop) {
    const b = document.createElement('button')
    b.className = 'wide'
    b.textContent = r.done ? ru('Возобновить', 'Resume') : ru('Через час', 'In an hour')
    b.onclick = again
    $('#save').before(b)
  }
  if (family && (!priv || !r) && !invite && eligible(shop).length) {
    const field = $(shop ? '#rename' : '#task')
    const control = document.createElement('div')
    control.className = 'assignField'
    control.innerHTML = assigneeOptions(r || {}, shop)
    field.parentElement.querySelector('#speech').after(control)
  }
  return {
    display,
    get: () => rule,
    who: () => $('#toPerson')?.value || ($('#toPerson') ? '' : r?.assignee || '')
  }
}
function pages(grid, head, size, index = 0) {
  const items = Array.from(grid.children),
    count = Math.ceil(items.length / size)
  head.querySelector('.dots')?.remove()
  grid.classList.add('pages')
  for (let i = 0; i < count; i++) {
    const group = document.createElement('div')
    group.className = 'sheet'
    group.append(...items.slice(size * i, size * (i + 1)))
    grid.append(group)
  }
  grid.onscroll = null
  if (count < 2) {
    grid.scrollLeft = 0
    return
  }
  const dots = document.createElement('span')
  dots.className = 'dots'
  head.append(dots)
  for (let i = 0; i < count; i++) {
    const b = document.createElement('button')
    b.setAttribute('aria-label', ru('Страница ', 'Page ') + (i + 1))
    b.onclick = () => grid.scrollTo({ left: i * (grid.clientWidth + 8), behavior: 'smooth' })
    dots.append(b)
  }
  const mark = i =>
    Array.from(dots.children).forEach((b, n) => b.setAttribute('aria-current', i === n ? 'page' : 'false'))
  grid.onscroll = () => mark(Math.round(grid.scrollLeft / (grid.clientWidth + 8)))
  index = Math.min(count - 1, index)
  mark(index)
  grid.scrollLeft = index * (grid.clientWidth + 8)
}
function sky(n) {
  const phase = Math.max(0, Math.sin((Math.PI * (n - 300)) / 960))
  const y = 16 - 5 * phase,
    hue = 24 + 28 * phase
  const moon =
    '<path fill="#bddbff" d="M20 16A10 10 0 0 1 8 3a10 10 0 1 0 12 13"/><path fill="#fff4bd" d="m16 2 1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>'
  const sun =
    '<g transform="translate(12 ' +
    y +
    ')" fill="hsl(' +
    hue +
    ' 100% 65%)"><circle r="' +
    (4 + phase * 1.6) +
    '"/>' +
    Array.from(
      { length: 8 },
      (_, i) => '<rect x="-0.9" y="-10" width="1.8" height="3" rx=".9" transform="rotate(' + 45 * i + ')"/>'
    ).join('') +
    '</g>'
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24">' +
    (n < 300 || n >= 1260
      ? moon
      : sun +
        (phase < 0.65
          ? '<path d="M2 18H22M7 21H17" stroke="#ffc792" stroke-width="1.6" stroke-linecap="round"/>'
          : '')) +
    '</svg>'
  )
}
function destinationPicker(kind, priv, change) {
  if (!family || !allowedKind(kind)) return
  const choose=document.createElement('button')
  choose.className='destination'
  const update=()=>{
    choose.innerHTML=scopeGlyph(priv ? 2 : 0)+'<span>'+escapeHTML(priv ? ru('Моё','Mine') : spaceName || ru('Общее','Shared'))+'</span>'
    choose.setAttribute('aria-label',ru('Список','List')+' · '+choose.textContent)
    choose.setAttribute('aria-pressed',String(priv))
    const assignment=$('.assignField')
    if(assignment)assignment.hidden=priv
  }
  choose.onclick=()=>{
    priv=!priv
    change(priv)
    update()
  }
  update()
  $('.dialogAction').prepend(choose)
}
function pinAction() {
  // Keep actions outside the scrolling body so no date cell is obscured.
  const save = $('#save')
  const footer = document.createElement('div')
  footer.className = 'dialogAction'
  footer.append(save)
  content.after(footer)
}
function buyModal(r) {
  let priv = !r && family && (localMode.has('good') || !allowedKind('good'))
  let target = priv ? personal : db
  goodLevel = r?.priority || 0
  modal(
    ru('Купить', 'Buy'),
    '<textarea id="rename" rows="1" maxlength="12000" placeholder="' +
      ru('Что купить?', 'What to buy?') +
      '"></textarea><div class="measureBox"><input id="quantity" inputmode="decimal" maxlength="60" placeholder="' +
      ru('Кол-во', 'Qty') +
      '" aria-label="' +
      ru('Количество', 'Quantity') +
      '"><select id="measure" aria-label="'+ru('Единица измерения','Unit')+'">'+
      measures.map((row,i)=>'<option value="'+i+'">'+row[en?1:0]+'</option>').join('')+'</select></div><div id="pickedGoods" hidden></div><div class="foodTabs"></div><div class="bar orderHead"><b id="popular"></b></div><div class="grid grocery"></div><small id="warning" role="status"></small><button id="save" class="primary wide"></button>' +
      (r ? '<button class="wide danger" id="remove">' + ru('Удалить', 'Delete') + '</button>' : '')
  )
  const field = $('#rename'),
    qty = $('#quantity'),
    chosen = $('#pickedGoods'),
    save = $('#save'),
    grid = $('.grocery'),
    tabs = $('.foodTabs')
  field.value = r?.name || ''
  const unit=$('#measure')
  function setAmount(raw){
    const [number,index]=quantityParts(raw)
    qty.value=number
    unit.value=String(Math.max(0,index))
    unit.hidden=index<0 && !!number
    qty.inputMode=unit.hidden?'text':'decimal'
  }
  setAmount(r?.qty)
  qty.oninput=()=>{if(!qty.value)unit.hidden=false;update()}
  unit.onchange=()=>{if(!qty.value.trim())qty.value='1';update()}
  let group = -1,
    fromTile = false
  const basket = new Map()
  const suggestions = () => {
  const old = frequencies(target).filter(g => !g.active)
  const picks = [
    'Хлеб',
    'Молоко',
    'Яйца',
    'Картошка',
    'Куриное филе',
    'Рис',
    'Бананы',
    'Сыр',
    'Помидоры',
    'Масло',
    'Яблоки',
    'Огурцы'
  ]
  return [
    ...old.slice(0, 6),
    ...picks
      .map(n => productIndex.get(norm(n)))
      .filter(Boolean)
      .map(f => ({ name: f[en ? 2 : 1] })),
    ...old,
    ...foods.map(f => ({ name: f[en ? 2 : 1] }))
  ]
  }
  let options=suggestions()
  attachMic(field, text => {
    const spoken=productName(text)
    const rows=r?[quantityOf(spoken)]:parseGoods(spoken)
    if(rows.length){
      for(const row of rows.slice(0,-1))basket.set(norm(row.name),row)
      const last=rows.at(-1)
      field.value=last.name
      if(last.qty||!r)setAmount(last.qty)
    }else field.value=spoken
    field.oninput()
  })
  const cycle = headerTools(r, true, () => {}, null, priv)
  pinAction()
  if (!r) destinationPicker('good', priv, next=>{
    priv=next
    target=priv?personal:db
    options=suggestions()
    fill()
  })
  const active = () => new Set(target.goods.filter(g => !g.done && g !== r).map(g => norm(g.name)))
  const items = () => {
    if (r) return [quantityOf(productName(field.value))]
    return parseGoods(field.value)
  }
  function current() {
    const result = items()
    if (result.length && qty.value.trim() && !result[0].qty) {
      const raw=qty.value.trim()
      result[0].qty=/^\d+(?:[.,]\d+)?$/.test(raw)?raw+' '+measures[Number(unit.value)][en?1:0]:raw
    }
    return result
  }
  function update() {
    const pending = new Map(basket)
    for (const item of current()) if (item.name) pending.set(norm(item.name), item)
    save.disabled = !pending.size
    save.textContent = r
      ? ru('Сохранить', 'Save')
      : ru('Добавить', 'Add') + (pending.size > 1 ? ' · ' + pending.size : '')
    chosen.hidden = !basket.size
    chosen.innerHTML = [...basket.values()]
      .map(
        g =>
          '<button data-drop="' +
          escapeHTML(g.name) +
          '">' +
          escapeHTML([g.name, g.qty].filter(Boolean).join(' ')) +
          ' ×</button>'
      )
      .join('')
    $('#warning').textContent = ''
    for (const b of grid.querySelectorAll('[data-name]'))
      b.setAttribute('aria-pressed', pending.has(norm(b.dataset.name)))
  }
  function fill() {
    const input = productName(field.value)
    const q = fromTile ? '' : norm(quantityOf(input.split(/(?<!\d),|,(?!\d)|[;\n]/).pop()).name)
    const seen = active()
    $('#popular').textContent = q
      ? ru('Подсказки', 'Suggestions')
      : group < 0
        ? ru('Частые покупки', 'Popular items')
        : pantry[group][en ? 1 : 0]
    for (const b of tabs.children) b.setAttribute('aria-pressed', !q && +b.dataset.cat === group)
    const list = q ? [...options,...brandSuggestions(q)] : group < 0 ? options : foods.filter(f => f[4] === group).map(f => ({ name: f[en ? 2 : 1] }))
    const shown = list
      .filter(g => {
        const k = norm(g.name)
        if (seen.has(k) || (!k.split(' ').some(w => w.startsWith(q)) && !k.startsWith(q) && !g.brandMatch)) return false
        seen.add(k)
        return true
      })
      .slice(0, 54)
    grid.scrollLeft = 0
    grid.innerHTML = shown
      .map(
        g =>
          '<button data-name="' +
          escapeHTML(g.name) +
          '"><span>' +
          food(g.name) +
          '</span>' +
          escapeHTML(g.name) +
          '</button>'
      )
      .join('')
    pages(grid, $('.orderHead'), 6)
    if (!shown.length) $('#popular').textContent = ''
    update()
  }
  function collect() {
    if (!r) for (const item of current()) if (item.name) basket.set(norm(item.name), item)
    field.value = ''
    setAmount('')
  }
  tabs.innerHTML = [ru('Частые', 'Frequent'), ...pantry.map(f => f[en ? 1 : 0])]
    .map((v, i) => '<button data-cat="' + (i - 1) + '">' + v + '</button>')
    .join('')
  tabs.onclick = e => {
    const b = e.target.closest('[data-cat]')
    if (!b) return
    group = Number(b.dataset.cat)
    if (!r && fromTile) collect()
    fromTile = true
    fill()
  }
  chosen.onclick = e => {
    const b = e.target.closest('[data-drop]')
    if (b) {
      basket.delete(norm(b.dataset.drop))
      update()
    }
  }
  grid.onclick = e => {
    const b = e.target.closest('[data-name]')
    if (!b) return
    const name = b.dataset.name,
      key = norm(name),
      wasFiltered = !fromTile && !!field.value
    if (!r && basket.has(key)) {
      basket.delete(key)
      update()
      return
    }
    if (!r && fromTile && norm(field.value) === key) {
      field.value = ''
      setAmount('')
      update()
      return
    }
    if (!r && fromTile) collect()
    if (!r && wasFiltered) {
      const values = current()
      for (const v of values.slice(0, -1)) basket.set(norm(v.name), v)
      setAmount(values.at(-1)?.qty)
    }
    field.value = name
    fromTile = true
    if (wasFiltered) fill()
    else update()
  }
  function submit() {
    const records = new Map(basket)
    for (const item of current()) if (item.name) records.set(norm(item.name), item)
    if (!records.size) return
    const repeat = cycle.get(),
      who = priv ? '' : cycle.who()
    if (r) {
      const [{ name, qty }] = records.values()
      if (active().has(norm(name))) {
        $('#warning').textContent = ru('Уже в списке', 'Already listed')
        return
      }
      Object.assign(r, { name, qty, assignee: who, priority: goodLevel, repeat })
      commit()
      dialog.close()
      return
    }
    const pending = [...records.values()].filter(g => !active().has(norm(g.name)))
    if (!pending.length) {
      $('#warning').textContent = ru('Уже в списке', 'Already listed')
      return
    }
    if(family)setSection('good',priv?2:0)
    const changes = pending.map((g, i) => putGood(target, g, repeat, who, goodLevel, Date.now() - i))
    dialog.close()
    commit()
    toast(
      ru('Добавлено · ', 'Added · ') + changes.length,
      invite && !priv
        ? null
        : () => {
            for (const undo of changes) undo()
            commit()
          }
    )
  }
  field.oninput = () => {
    fromTile = false
    fill()
  }
  field.onblur=()=>{
    const rows=items()
    if(rows.length===1 && rows[0].qty){
      field.value=rows[0].name
      setAmount(rows[0].qty)
      update()
    }
  }
  field.onkeydown = e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault()
      submit()
    }
  }
  save.onclick = submit
  if (r) {
    $('#remove').hidden = !!invite && !access.remove
    $('#remove').onclick = () => remove(r, 'goods')
  }
  fill()
}
function attachMic(field, receive) {
  field.insertAdjacentHTML(
    'afterend',
    '<button id="mic" aria-label="' +
      ru('Голосовой ввод', 'Voice input') +
      '">' +
      voiceGlyph +
      '</button><small id="speech" role="status"></small>'
  )
  const mic = $('#mic'),
    info = $('#speech'),
    Speech = window.SpeechRecognition || window.webkitSpeechRecognition
  let rec
  const fallback = () => {
    info.textContent = ru('Используйте микрофон клавиатуры', 'Use your keyboard microphone')
    field.focus()
  }
  mic.onclick = () => {
    if (rec) return rec.stop()
    if (!Speech) return fallback()
    try {
      rec = new Speech()
      rec.lang = locale()
      rec.onresult = e => {
        if (dialog.open && field.isConnected) {
          receive(e.results[0][0].transcript)
          info.textContent = ''
        }
      }
      rec.onerror = fallback
      rec.onend = () => {
        rec = null
        mic.classList.remove('picked')
        if (info.textContent.endsWith('…')) info.textContent = ''
      }
      rec.start()
      mic.classList.add('picked')
      info.textContent = ru('Слушаю…', 'Listening…')
    } catch {
      rec = null
      fallback()
    }
  }
  dialog.addEventListener(
    'close',
    () => {
      if (rec) {
        rec.onerror = null
        rec.abort()
      }
    },
    { once: true }
  )
}
function edit(r, priv = false) {
  if(!r && family && !allowedKind('reminder'))priv=true
  let target = priv ? personal : db
  const presets = [
    [ru('Через 5 мин', 'In 5 min'), later(5)],
    [ru('Через 30 мин', 'In 30 min'), later(30)],
    [ru('Через 15 минут', 'In 15 minutes'), later(15)],
    [ru('Через час', 'In an hour'), later(60)],
    [ru('Сегодня в обед', 'Today at lunch'), +date(0, 13)],
    [ru('Сегодня вечером', 'This evening'), +date(0, 19)],
    [ru('Завтра утром', 'Tomorrow morning'), +date(1, 9)],
    [ru('Завтра в обед', 'Tomorrow at lunch'), +date(1, 13)],
    [ru('Завтра вечером', 'Tomorrow evening'), +date(1, 19)],
    [ru('Послезавтра в обед', 'Lunch in two days'), +date(2, 13)],
    [ru('Через 2 часа', 'In 2 hours'), later(120)],
    [ru('Сегодня ночью', 'Tonight'), +date(0, 22)],
    [ru('Послезавтра утром', 'In two days, AM'), +date(2, 9)]
  ]
    .filter(x => x[1] > Date.now())
    .sort((a, b) => a[1] - b[1])
  let shownMonth = null,
    at = r?.at || later(60),
    range = r?.range || false,
    month = new Date(at),
    custom = false
  month.setDate(1)
  modal(
    ru('Напоминание', 'Reminder'),
    `<textarea id="task" rows="2" placeholder="${ru('О чём напомнить?', 'Remind me to…')}"></textarea><div id="choices"></div><small id="timing"></small><button class="primary wide" id="save">${r?.id ? ru('Сохранить', 'Save') : ru('Создать', 'Create')}</button><small id="hint"></small>${r?.id ? '<button class="wide danger" id="erase">' + ru('Удалить', 'Delete') + '</button>' : ''}`
  )
  const input = $('#task')
  input.value = r?.name || ''
  const prefs = {
    kind: r?.todo ? 'todo' : 'reminder',
    todo: !!r?.todo,
    signal: signalMode(r || {}),
    lead: r?.lead || 0,
    at
  }
  let autoSignal = false
  const controls = () =>
    signalFields(prefs, () => {
      autoSignal = false
      refresh()
    })
  $('#choices').before(controls())
  let manual = false,
    parsed = null,
    typed = '',
    baseTime = at
  attachMic(input, text => {
    typed = input.value = text
    manual = false
    understand(true)
    refresh()
  })
  taskLevel = r?.priority || 0
  let autoRule = false
  const cycle = headerTools(
    r,
    false,
    () => {
      autoRule = false
      refresh()
    },
    () => {
      const copy = { ...r, done: 0, fired: false, at: r.at > Date.now() ? r.at : later(60) }
      if (!r.done) copy.at = later(60)
      edit(copy, priv)
    },
    priv
  )
  function understand(spoken) {
    const intent = speechSignal(typed)
    if (intent.signal || intent.lead || intent.undated || autoSignal) {
      autoSignal = !!(intent.signal || intent.lead || intent.undated)
      prefs.kind = intent.undated ? 'todo' : 'reminder'
      prefs.todo = intent.undated
      prefs.signal = intent.signal || 'ring'
      prefs.lead = intent.lead || 0
      $('.signalFields').replaceWith(controls())
    }
    const found = extractRepeat(intent.name)
    if (found.rule || autoRule) {
      cycle.display(found.rule || null)
      autoRule = !!found.rule
    }
    parsed = parseTime(found.text)
    if (!parsed && found.rule)
      parsed = { at: baseTime, name: found.text.replace(/^(напомни мне|напомни|remind me to)\s+/i, '') }
    if (manual) return
    if (parsed) {
      if (prefs.todo && !intent.undated) {
        prefs.todo = false
        prefs.kind = 'reminder'
        prefs.signal = intent.signal || 'ring'
        $('.signalFields').replaceWith(controls())
      }
      adaptive = false
      at = parsed.at
      range = false
      custom = false
      if (spoken && parsed.name) input.value = parsed.name
      draw()
    } else if (!manual && at !== baseTime) {
      at = baseTime
      draw()
    }
  }
  function refresh() {
    $('#choices').hidden = !!prefs.todo
    $('#timing').textContent = prefs.todo ? '' : when({ at, range })
    if (prefs.todo) {
      $('#hint').textContent = ''
      $('#save').disabled = !input.value.trim()
      return
    }
    $('#hint').textContent =
      at <= Date.now()
        ? ru('Выберите время в будущем', 'Choose a future time')
        : prefs.lead && at - prefs.lead * 60000 <= Date.now()
          ? ru('Время сигнала уже прошло', 'Alert time has passed')
          : ''
    $('#save').disabled = !input.value.trim() || at - (prefs.lead || 0) * 60000 <= Date.now()
  }
  let adaptive = false,
    page = 0
  function near() {
    const grid = $('#choices .grid')
    const quarter = 900000,
      mid = Math.round(at / quarter) * quarter
    const options = new Set([at])
    for (let i = -5; i <= 6; i++) {
      const v = mid + i * quarter
      if (v > Date.now() && new Date(v).toDateString() === new Date(at).toDateString()) options.add(v)
    }
    const ordered = [...options]
      .sort((x, y) => Math.abs(x - at) - Math.abs(y - at))
      .slice(0, 6)
      .sort((x, y) => x - y)
    function label(t) {
      const mins = Math.max(1, Math.ceil((t - Date.now()) / 60000)),
        h = Math.floor(mins / 60),
        m = mins % 60
      if (h >= 24) return dayLabel(t)
      return ru('Через ', 'In ') + (h ? h + ru(' ч ', 'h ') : '') + (m ? m + ru(' мин', 'm') : '')
    }
    grid.innerHTML =
      ordered
        .map(
          t =>
            '<button data-at="' +
            t +
            '" aria-pressed="' +
            (t === at) +
            '">' +
            clock(t) +
            '<small>' +
            label(t) +
            '</small></button>'
        )
        .join('') +
      presets
        .filter(([, a]) => !ordered.includes(a))
        .slice(0, 6)
        .map(([t, a]) => '<button data-at="' + a + '">' + t + '<small>' + clock(a) + '</small></button>')
        .join('')
    pages(grid, $('.timeHead'), 6, page)
    grid.querySelectorAll('[data-at]').forEach(
      b =>
        (b.onclick = () => {
          page = Math.round(grid.scrollLeft / (grid.clientWidth + 8))
          at = Number(b.dataset.at)
          manual = true
          range = false
          draw()
        })
    )
  }
  function draw() {
    const choices = $('#choices')
    month = new Date(at)
    month.setDate(1)
    if (custom && shownMonth) month = shownMonth
    if (!custom) {
      choices.innerHTML =
        '<div class="timeHead"></div><div class="grid">' +
        presets
          .slice(0, 12)
          .map(
            ([t, a]) =>
              '<button data-at="' +
              a +
              '" aria-pressed="' +
              (a === at && !range) +
              '">' +
              t +
              '<small>' +
              clock(a) +
              '</small></button>'
          )
          .join('') +
        '</div><button class="wide" id="custom">' +
        icon('clock') +
        ' ' +
        ru('Выбрать дату и время', 'Pick date and time') +
        '</button>'
      choices.querySelectorAll('[data-at]').forEach(
        b =>
          (b.onclick = () => {
            page = Math.round($('#choices .grid').scrollLeft / ($('#choices .grid').clientWidth + 8))
            manual = true
            at = +b.dataset.at
            range = false
            draw()
          })
      )
      choices.insertAdjacentHTML(
        'afterbegin',
        '<div class="scale"><output></output><input type="range" min="0" max="1435" step="5" aria-label="' +
          ru('Время суток', 'Time of day') +
          '"><div><span>' +
          ru('Ночь', 'Night') +
          '</span><span>' +
          ru('Утро', 'Morning') +
          '</span><span>' +
          ru('День', 'Day') +
          '</span><span>' +
          ru('Вечер', 'Evening') +
          '</span></div></div>'
      )
      if (adaptive) near()
      else pages($('#choices .grid'), $('.timeHead'), 6, page)
      const slider = $('.scale input'),
        tip = $('.scale output')
      slider.value = new Date(at).getHours() * 60 + new Date(at).getMinutes()
      function paint() {
        const n = Number(slider.value),
          p = n / 1435
        tip.innerHTML = sky(n) + ' ' + clock(at)
        tip.style.left = 'clamp(44px,' + p * 100 + '%,calc(100% - 44px))'
        slider.setAttribute('aria-valuetext', clock(at))
      }
      paint()
      const anchor = new Date(at),
        auto = anchor.toDateString() === date().toDateString()
      slider.oninput = () => {
        manual = true
        range = false
        const n = Number(slider.value)
        at = new Date(anchor).setHours(0, n, 0, 0)
        if (auto && at <= Date.now()) at = +date(1, 0, n)
        choices
          .querySelectorAll('[data-at]')
          .forEach(b => b.setAttribute('aria-pressed', b.dataset.at === String(at)))
        adaptive = true
        page = 0
        near()
        paint()
        refresh()
      }
      $('#custom').onclick = () => {
        custom = true
        shownMonth = null
        draw()
      }
    } else {
      const y = month.getFullYear(),
        m = month.getMonth(),
        selected = new Date(at)
      const days = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => new Date(y, m, i + 1))
      const week = Array.from({length:7},(_,i)=>fmt(new Date(2024,0,1+i),{weekday:'short'}))
      choices.innerHTML = `<div class="bar"><button id="prev" aria-label="${ru('Назад', 'Previous')}" ${new Date(y, m + 1, 0) < date() ? 'disabled' : ''}>‹</button><b>${fmt(month, { month: 'long', year: 'numeric' })}</b><button id="next" aria-label="${ru('Далее', 'Next')}">›</button></div>
 <div class="calendar">${week.map(x => '<small>' + x + '</small>').join('')}${'<i></i>'.repeat((days[0].getDay() + 6) % 7)}${days.map(d => '<button data-day="' + +d + '" aria-pressed="' + (d.toDateString() === selected.toDateString()) + '" ' + (d < date() ? 'disabled' : '') + '>' + d.getDate() + '</button>').join('')}</div>
 <div class="bar"><b>${dayLabel(at)}</b><input type="time" id="exact" aria-label="${ru('Точное время', 'Exact time')}" value="${clock(at)}"></div>
 <div class="wrap">${[8, 9, 12, 13, 17, 18, 19, 20]
   .map(h => {
     const start = new Date(at).setHours(h, 0, 0, 0)
     return (
       '<button data-slot="' +
       start +
       '" aria-pressed="' +
       (range && at === start) +
       '" ' +
       (start <= Date.now() ? 'disabled' : '') +
       '>' +
       h +
       '–' +
       (h + 1) +
       '</button>'
     )
   })
   .join('')}</div>
 <button id="quick" class="wide">${ru('Быстрый выбор', 'Quick picks')}</button>`
      $('#prev').onclick = () => {
        shownMonth = month
        month.setMonth(m - 1)
        draw()
      }
      $('#next').onclick = () => {
        shownMonth = month
        month.setMonth(m + 1)
        draw()
      }
      $('#quick').onclick = () => {
        custom = false
        draw()
      }
      choices.querySelectorAll('[data-day]').forEach(
        b =>
          (b.onclick = () => {
            manual = true
            at = new Date(+b.dataset.day).setHours(selected.getHours(), selected.getMinutes(), 0, 0)
            draw()
          })
      )
      choices.querySelectorAll('[data-slot]').forEach(
        b =>
          (b.onclick = () => {
            manual = true
            at = +b.dataset.slot
            range = true
            draw()
          })
      )
      $('#exact').onchange = e => {
        if (e.target.value) {
          manual = true
          at = selected.setHours(...e.target.value.split(':').map(Number), 0, 0)
          range = false
          draw()
        }
      }
    }
    refresh()
  }
  input.oninput = () => {
    typed = input.value
    understand(false)
    refresh()
  }
  draw()
  pinAction()
  if (!r) destinationPicker('reminder', priv, next=>{
    priv=next
    target=priv?personal:db
    recentTasks()
  })
  function recentTasks(){
    $('#recentTasks')?.remove()
    const recent = [...new Set([...target.tasks].reverse().map(x => x.name))].slice(0, 5)
    if (recent.length) {
      const group = document.createElement('div')
      group.id='recentTasks'
      group.innerHTML =
        '<h3>' +
        ru('Недавние', 'Recent') +
        '</h3><div class="wrap">' +
        recent.map(t => '<button>' + escapeHTML(t) + '</button>').join('') +
        '</div>'
      group.onclick = e => {
        if (e.target.closest('button')) {
          input.value = e.target.textContent
          input.oninput()
          content.scrollTop = 0
        }
      }
      content.append(group)
    }
  }
  if(!r)recentTasks()
  if (r?.id) {
    if (!priv && invite && !access.remove) $('#erase').hidden = true
    $('#erase').onclick = () => remove(r, 'tasks', target)
  }
  $('#save').onclick = () => {
    if ($('#save').disabled || !input.value.trim()) return refresh()
    const duplicate = target.tasks.find(
      x =>
        !x.done &&
        x.id !== r?.id &&
        x.at === (prefs.todo ? 0 : at) &&
        norm(x.name) === norm(parsed?.name || input.value)
    )
    if (duplicate) {
      $('#hint').textContent = ru('Уже есть на это время', 'Already scheduled at this time')
      return
    }
    const entry = target.tasks.find(x => x.id === r?.id) || { id: crypto.randomUUID() }
    Object.assign(entry, {
      assignee: priv ? '' : cycle.who(),
      repeat: cycle.get() ? { ...cycle.get(), anchor: new Date(at).getDate() } : null,
      priority: taskLevel,
      at: prefs.todo ? 0 : at,
      range: !prefs.todo && range,
      name: parsed?.name || speechSignal(input.value).name || input.value.trim(),
      done: 0,
      fired: false
    })
    delete entry.todo
    delete entry.lead
    delete entry.signal
    if (prefs.todo) entry.todo = true
    else {
      if (prefs.signal !== 'ring') entry.signal = prefs.signal
      if (prefs.lead && prefs.signal !== 'off') entry.lead = prefs.lead
    }
    localStorage.removeItem('alarm:' + entry.id)
    if (!target.tasks.includes(entry)) { target.tasks.push(entry); reach('added') }
    if(family && !r)setSection('reminder',priv?2:0)
    dialog.close()
    commit()
    toast(entry.todo ? ru('Сохранено', 'Saved') : when(entry))
  }
}
$('#create').onclick = () => edit(null, family && localMode.has('reminder'))
let audio, install
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault()
  install = e
})
document.addEventListener(
  'pointerdown',
  () => {
    if (window.AudioContext) {
      audio ??= new AudioContext()
      if (audio.state === 'suspended') audio.resume()
    }
  },
  { passive: true }
)
let source,
  timer,
  queue = []
const alarm = document.createElement('dialog')
document.body.append(alarm)
alarm.className = 'alarm'
function stopAudio() {
  clearTimeout(timer)
  if (source) {
    source.stop()
    source.disconnect()
    source = null
  }
}
function stopAlarm() {
  stopAudio()
  for (const item of queue) clearNotification(item)
  alarm.close()
  queue = []
}
alarm.oncancel = stopAlarm
// Original alert timbres. Short attack and a smooth tail keep each cycle click-free.
const tones = {
  dew: [[0,560,1.1],[.34,700,1.2],[.86,840,1.65]],
  wood: [[0,430,.46],[.23,645,.58],[.76,540,.74],[1.18,645,.75]],
  dawn: [[0,392,1.6],[.42,588,1.7],[1.08,784,1.8]],
  glass: [[0,720,1.25],[.25,900,1.05],[1.09,720,1.35]]
}
function chime(ctx,key){
  const rate=ctx.sampleRate, buffer=ctx.createBuffer(1,Math.round(4*rate),rate), samples=buffer.getChannelData(0)
  const wood=key==='wood', glass=key==='glass', soft=key==='dawn'
  const attack = soft ? .07 : wood ? .009 : .022
  for(const [start,hz,len] of tones[key]){
    for(let i=0;i<len*rate;i++){
      const t=i/rate,phase=2*Math.PI*hz*t
      const envelope=Math.sin(Math.min(1,t/attack)*Math.PI/2)**2 * Math.exp(-(wood?5:3)*t/len) *
        Math.min(1,(len-t)/.16)**2
      const partials=(wood ? .32 : glass ? .25 : .12)*Math.sin(phase*(glass?2.71:wood?2.4:2)) * Math.exp(-6*t)
      samples[Math.round(start*rate)+i]+=envelope*(Math.sin(phase)+partials+(soft ? .2 : 0)*Math.sin(phase*1.5))
    }
  }
  let peak=.01
  for(const sample of samples)peak=Math.max(peak,Math.abs(sample))
  for(let i=0;i<samples.length;i++)samples[i]*=.89/peak
  return buffer
}
function pulse(ctx) {
  if(Object.hasOwn(tones,db.sound))return chime(ctx,db.sound)
  const rate = ctx.sampleRate,
    b = ctx.createBuffer(1, Math.round(3.6 * rate), rate),
    x = b.getChannelData(0)
  const soft = db.sound === 'soft'
  for (const [start, len, hz] of [
    [0, 0.46, 625],
    [0.51, 0.46, 820],
    [1.08, 0.7, 700],
    [2, 0.38, 820],
    [2.45, 0.78, 740]
  ]) {
    for (let i = 0; i < len * rate; i++) {
      const t = i / rate,
        f = soft ? 490 : hz
      const phase = 2 * Math.PI * (f * t + 1.8 * (1 - Math.exp(-32 * t)) + 0.22 * Math.sin(30 * t))
      const shape = Math.sin((Math.PI / 2) * Math.min(1, t / 0.013, (len - t) / 0.085)) ** 2
      const wave = Math.sin(phase) + 0.36 * Math.sin(2.012 * phase) + 0.18 * Math.sin(1.5 * phase)
      x[Math.round(start * rate) + i] =
        shape * (soft ? 0.55 * Math.tanh(1.2 * wave) : 0.96 * Math.tanh(2.2 * wave))
    }
  }
  return b
}
function alarmDetails(r) {
  return [
    clock(r.occurrence ? r.last : r.at || Date.now()),
    r.priority ? priorityName(r.priority) : '',
    r.repeat ? repeatText(r.repeat) : '',
    family && r.author ? person(r.author).name : ''
  ]
    .filter(Boolean)
    .join(' · ')
}
function alarmActions() {
  const r = queue[0],
    test = r.id === 'test',
    privateItem = r.isPrivate || personal.tasks.includes(r)
  const current = () => (privateItem ? personal : db).tasks.find(x => x.id === r.id)
  const done = !test && !r.occurrence && (!invite || privateItem || canFinish)
  const shopping =
    !test &&
    access.scope !== 'tasks' &&
    ((privateItem ? personal : db).goods.some(g => g.parent === r.id && !g.done) ||
      /покуп|купи|магазин|shopping|buy|grocery/i.test(r.name))
  const canAssign = !test && family && !privateItem && !invite && eligible(false).length
  const next = () => {
    const rest = queue.slice(1)
    queue = [r]
    stopAlarm()
    for (const item of rest) ring(item, true)
  }
  alarm.innerHTML =
    '<div class="alertSymbol">' +
    icon(shopping ? 'bag' : 'bell') +
    '</div><small>' +
    escapeHTML(alarmDetails(r)) +
    '</small><h2>' +
    escapeHTML(r.name) +
    '</h2><p>' +
    escapeHTML(
      queue.length > 1
        ? ru('Ещё · ', 'More · ') + (queue.length - 1)
        : test
          ? ru('Проверка сигнала', 'Test alert')
          : r.occurrence
            ? ru('Следующий повтор · ', 'Next · ') + when(r)
            : ''
    ) +
    '</p>' +
    (shopping ? actionButton('goShopping', ru('Открыть покупки', 'Open shopping'), 'primary') : '') +
    (done ? actionButton('finishAlert', ru('Выполнено', 'Done'), shopping ? '' : 'primary') : '') +
    (!test ? actionButton('snooze', ru('Через 10 минут', 'In 10 minutes')) : '') +
    (canAssign ? actionButton('passAlert', ru('Передать', 'Assign')) : '') +
    actionButton('silence', ru('Остановить', 'Stop'), test || (!shopping && !done) ? 'primary' : 'plain')
  $('#silence').onclick = next
  if (done)
    $('#finishAlert').onclick = () => {
      const x = current()
      if (x && !x.done) {
        if (x.repeat) {
          x.at = nextTime(x.at, x.repeat)
          x.fired = false
        } else x.done = Date.now()
        commit()
      }
      next()
    }
  if (shopping)
    $('#goShopping').onclick = () => {
      next()
      if (dialog.open) dialog.close()
      if (family) setSection('good', privateItem ? 2 : 0)
      location.hash = 'goods'
      render()
    }
  if (canAssign)
    $('#passAlert').onclick = () => {
      const x = current()
      next()
      if (x) assignmentMenu(x, false)
    }
  if (!test)
    $('#snooze').onclick = () => {
      const x = current()
      if (x)
        localStorage.setItem(
          'snooze:' + x.id,
          JSON.stringify({ at: x.at, until: later(10), occurrence: !!r.occurrence })
        )
      next()
    }
}
async function clearNotification(item) {
  try {
    const sw = await navigator.serviceWorker?.getRegistration('./')
    for (const n of (await sw?.getNotifications({ tag: String(item.id) })) || [])
      if (n.data?.stamp === item.noticeStamp) n.close()
  } catch {}
}
async function notifyAlarm(r) {
  if (!permitted() || !navigator.serviceWorker) return false
  try {
    const stamp = r.noticeStamp = crypto.randomUUID()
    const sw = navigator.serviceWorker.getRegistration
      ? await navigator.serviceWorker.getRegistration()
      : await navigator.serviceWorker.ready
    if (!sw) return false
    if (!queue.includes(r)) return false
    const options = {
      body: 'Remiby · ' + alarmDetails(r),
      tag: String(r.id), icon: new URL('192.png', sw.scope).href,
      data: { stamp }, requireInteraction: true,
      silent: signalMode(r) === 'quiet' || db.sound === 'silent' || (!!source && audio?.state === 'running')
    }
    try {
      await sw.showNotification(r.name, options)
    } catch {
      if (!queue.includes(r)) return false
      const { body, tag, data, silent } = options
      await sw.showNotification(r.name, { body, tag, data, silent })
    }
    if (!queue.includes(r)) await clearNotification(r)
    return true
  } catch {
    return false
  }
}
async function ring(r, resuming = false) {
  if (queue[0]?.id === 'test') stopAlarm()
  if (!resuming) r = { ...r }
  queue.push(r)
  if (audio?.state === 'suspended') audio.resume().catch(() => {})
  const seconds = { short: 3, long: 30, loop: 0 }[db.duration] ?? 0
  alarmActions()
  if (!alarm.open) alarm.showModal()
  try {
    if (audio && signalMode(queue[0]) === 'ring' && db.sound !== 'silent' && !source) {
      source = audio.createBufferSource()
      source.buffer = pulse(audio)
      source.loop = true
      source.connect(audio.destination)
      source.start()
    }
  } catch { source = null }
  clearTimeout(timer)
  if (seconds && source) timer = setTimeout(stopAudio, seconds * 1000)
  if (!resuming && !(await notifyAlarm(r)) && queue[0] === r)
    alarm.querySelector('p').textContent = ru('Уведомления недоступны. Проверьте разрешения сайта.', 'Check site notification permissions.')
}
function alertForMe(r) {
  return (
    !family || !r.assignee || r.assignee === selfId || (!invite && !eligible(false).some(m => m.id === r.assignee))
  )
}
function tick() {
  const now = Date.now()
  if (!db.muted)
    for (const r of family ? [...db.tasks, ...personal.tasks] : db.tasks) {
      const key = 'snooze:' + r.id
      const cached = localStorage.getItem(key)
      if (!cached) continue
      let delay
      try { delay = JSON.parse(cached) } catch { /* Only discard the invalid snooze. */ }
      if (!Number.isFinite(delay?.until) || !Number.isFinite(delay.at)) {
        localStorage.removeItem(key)
        continue
      }
      if (
        r.done ||
        signalMode(r) === 'off' ||
        (r.at !== delay.at && r.last !== delay.at) ||
        (family && !personal.tasks.includes(r) && !alertForMe(r))
      ) {
        localStorage.removeItem(key)
        continue
      }
      if (delay.until <= now) {
        localStorage.removeItem(key)
        ring({
          ...r,
          isPrivate: family && personal.tasks.includes(r),
          occurrence: delay.occurrence || r.last === delay.at
        })
      }
    }
  if (family) {
    let changed = false
    for (const r of [...personal.tasks, ...personal.goods]) {
      if (r.done && r.repeat && r.next && r.next <= now) {
        r.done = 0
        r.added = now
        changed = true
      }
      if (r.todo || !r.at || r.done) continue
      if (r.repeat && r.at <= now && (r.fired || signalMode(r) === 'off' || db.muted)) {
        r.at = nextTime(r.at, r.repeat)
        r.fired = false
        changed = true
        continue
      }
      if (r.fired || alertTime(r) > now || db.muted) continue
      r.fired = true
      changed = true
      ring({ ...r, isPrivate: true })
    }
    if (changed) commit()
  }
  if (family && !connected) return
  let changed = false
  if (!invite)
    for (const g of [...db.goods, ...db.tasks.filter(x => x.todo)])
      if (g.done && g.repeat && g.next && g.next <= now) {
        g.done = 0
        g.added = now
        changed = true
      }
  if (!invite)
    for (const r of db.tasks)
      if (!r.todo && !r.done && r.at && r.repeat && r.at <= now) {
        const last = r.at
        r.at = nextTime(last, r.repeat)
        r.last = last
        r.fired = false
        changed = true
      }
  if (changed) commit()
  for (const r of db.tasks)
    if (
      !r.todo &&
      alertForMe(r) &&
      r.repeat &&
      r.last &&
      !r.done &&
      localStorage.getItem('repeat:' + r.id) !== String(r.last)
    ) {
      localStorage.setItem('repeat:' + r.id, String(r.last))
      if (
        signalMode(r) !== 'off' &&
        !db.muted &&
        now - r.last < 86400000 &&
        localStorage.getItem('alarm:' + r.id) !== String(r.last)
      )
        ring({ ...r, occurrence: true })
    }
  if (db.muted) return
  const due = db.tasks.filter(r => !r.todo && alertForMe(r) && !r.done && !r.fired && alertTime(r) <= now)
  if (!due.length) return
  for (const r of due) {
    r.fired = true
    if (family || r.repeat) localStorage.setItem('alarm:' + r.id, String(r.at))
  }
  commit()
  for (const r of due) ring(r)
}
function settings() {
  modal(
    ru('Настройки', 'Settings'),
    '<div class="preferences">' +
      '<div class="profileBlock"><h3>'+ru('Мой аккаунт','My account')+'</h3><details class="identity"><summary id="identitySummary"></summary><div id="quickProfile"></div></details><div id="googleAccess"></div></div>' +
      '<div class="sharingBlock"><h3>'+ru('Семья и общий доступ','Family & sharing')+'</h3>' +
      '<button class="familyOption" id="familyOption">' + scopeGlyph(0) + '<span>' +
      (invite && offer ? ru('Принять владение','Accept ownership') : family ? ru('Списки и участники','Lists & members') : ru('Общий список','Shared list')) +
      '</span>' + chevron + '</button>' +
      (family ? '<div class="prefGroup"><label>' + ru('На главной','Home view') +
        '<select id="startScope"><option value="shared">' + ru('Общее','Shared') +
        '</option><option value="private">' + ru('Личное','Personal') + '</option></select></label></div>' : '') + '</div>' +
      '<div class="prefGroup"><label><input type="checkbox" role="switch" id="alerts">' +
      ru('Напоминания', 'Reminders') +
      '</label>' +
      '<button class="wide" id="permission">' +
      ru('Разрешить уведомления', 'Enable notifications') +
      '</button><small id="status"></small>' +
      '<details><summary>' +
      ru('Сигнал', 'Alarm') +
      '<span id="soundName"></span></summary>' +
      '<label>' +
      ru('Звук', 'Sound') +
      '<select id="sound"><option value="system">Remiby</option>' +
      Object.keys(tones).map((key,i)=>'<option value="'+key+'">'+ru(['Роса','Дерево','Рассвет','Хрусталь'][i],['Dew','Wood','Dawn','Crystal'][i])+'</option>').join('') +
      '<option value="soft">' +
      ru('Мягкий', 'Soft') +
      '</option><option value="silent">' +
      ru('Без звука', 'Silent') +
      '</option></select></label><button class="wide" id="previewTone"></button>' +
      '<label>' +
      ru('Длительность', 'Duration') +
      '<select id="duration"><option value="short">' +
      ru('3 секунды', '3 seconds') +
      '</option><option value="long">' +
      ru('30 секунд', '30 seconds') +
      '</option><option value="loop">' +
      ru('Пока не выключу', 'Until stopped') +
      '</option></select></label>' +
      '<button id="test" class="wide">' +
      ru('Проверить сигнал', 'Test sound') +
      '</button></details></div>' +
      '<div class="prefGroup"><label class="nightLine">' +
      glyph('<path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>') +
      '<span>' +
      ru('Ночной режим', 'Night mode') +
      '</span><input id="nightMode" type="checkbox" role="switch"></label><label>' +
      ru('Язык', 'Language') +
      '<select id="lang"><option value="ru">Русский</option><option value="en">English</option></select></label>' +
      '<details><summary>' +
      ru('Приложение', 'App') +
      '</summary><button class="wide" id="install">' +
      ru('Установить Remiby', 'Install Remiby') +
      '</button><small id="help"></small><small>' +
      ru('Звук Remiby работает в открытом приложении.', 'Remiby sound plays while the app is open.') +
      '</small></details></div></div>'
  )
  sheetRoute(settings)
  quickProfile()
  googleAccess()
  if (family) {
    const start = $('#startScope')
    start.value = localStorage.getItem('remiby.startPrivate') === 'yes' ? 'private' : 'shared'
    start.onchange = () => {
      localStorage.setItem('remiby.startPrivate', start.value === 'private' ? 'yes' : 'no')
      resetListMode()
      render()
    }
  }
  $('#nightMode').checked = document.documentElement.hasAttribute('data-night')
  $('#nightMode').onchange = e => {
    const night = e.target.checked
    displayTheme(night)
    localStorage.setItem('remiby.theme', night ? 'night' : 'day')
  }
  const soundName = () => ($('#soundName').textContent = $('#sound').selectedOptions[0]?.textContent || 'Remiby')
  L10N.bind($('#lang'),()=>sessionStorage.setItem('remiby.openSync','1'))
  $('#duration').value = db.duration || 'loop'
  $('#duration').onchange = e => {
    db.duration = e.target.value
    commit()
  }
  $('#sound').value = db.sound || 'system'
  soundName()
  const previewButton=$('#previewTone')
  let preview
  function endPreview(){
    if(preview){
      preview.onended=null
      preview.stop()
      preview.disconnect()
      preview=null
    }
    previewButton.textContent=ru('Прослушать','Preview')
    previewButton.hidden=db.sound==='silent'
  }
  endPreview()
  previewButton.addEventListener('stop-preview',endPreview)
  dialog.addEventListener('close',endPreview,{once:true})
  previewButton.onclick=async()=>{
    if(preview)return endPreview()
    if(queue.length||!window.AudioContext)return
    audio??=new AudioContext()
    try{
      await audio.resume()
      if(!dialog.open || !previewButton.isConnected || preview || queue.length)return
      preview=audio.createBufferSource()
      preview.buffer=pulse(audio)
      preview.connect(audio.destination)
      preview.onended=endPreview
      preview.start()
      previewButton.textContent=ru('Остановить','Stop')
    }catch{endPreview()}
  }
  $('#sound').onchange = e => {
    db.sound = e.target.value
    endPreview()
    soundName()
    commit()
  }
  $('#familyOption').onclick = () => (family && !invite && connected ? spaceMenu() : family ? familyMenu() : personalFamily())
  $('#alerts').checked = !db.muted
  $('#alerts').onchange = e => {
    db.muted = !e.target.checked
    commit()
  }
  $('#permission').hidden = permitted() || !window.Notification
  $('#permission').onclick = async () => {
    try {
      if (window.Notification && (await Notification.requestPermission()) === 'granted') return settings()
    } catch {}
    $('#status').textContent = ru('Проверьте разрешения браузера.', 'Check site permissions or install the app.')
  }
  $('#test').onclick = async () => {
    endPreview()
    if (window.Notification?.permission === 'default')
      try { await Notification.requestPermission() } catch {}
    if (queue.length || !dialog.open) return
    ring({ id: 'test', name: ru('Проверка напоминания', 'Test reminder') })
    $('#status').textContent = ru('Тестовый сигнал · ', 'Test alert · ') + clock(Date.now())
  }
  $('#install').onclick = async () => {
    if (install) {
      await install.prompt()
      install = null
    } else
      $('#help').textContent = ru('Меню → На главный экран', 'Choose Add to Home Screen in your browser menu.')
  }
}
$('#settings').onclick = settings
navigator.serviceWorker?.addEventListener('message', e => {
  if (e.data?.type !== 'open-reminder' || dialog.open || alarm.open) return
  const id = e.data.id
  if (family) setSection('reminder', personal.tasks.some(t => t.id === id) ? 2 : 0)
  location.hash = 'tasks'
  render()
  requestAnimationFrame(() =>
    document.querySelector('#reminders [data-id="' + CSS.escape(id) + '"]')?.scrollIntoView({ block: 'center' })
  )
})
window.onstorage = e => {
  if(e.key===accountKey && (e.newValue||'')!==activeAccount)return location.reload()
  if (family && e.key === personalCacheKey && e.newValue) {
    personal = JSON.parse(localStorage.getItem(personalCacheKey) || e.newValue)
    privateSnapshot = JSON.stringify(personal)
    render()
  }
  if (!family && e.key === dbKey) {
    db = read()
    en = typeof L10N==='undefined' ? db.lang === 'en' : L10N.lang !== 'ru'
    render()
  }
}
document.onvisibilitychange = () => {
  if (!document.hidden) {
    tick()
    render()
  }
}
view()
reach('opened')
startFamily()
startPersonalSync()
const returnToSync=sessionStorage.getItem('remiby.openSync')==='1'
sessionStorage.removeItem('remiby.openSync')
if(!changingHome && (returnToSync||(!family && location.search==='?account')))settings()
tick()
setInterval(tick, 2000)
setInterval(() => {
  if (!document.hidden && !dialog.open && !down) render()
}, 60000)
if ('serviceWorker' in navigator)
  navigator.serviceWorker
    .register('./sw.js')
    .catch(() => toast(ru('Офлайн-режим недоступен', 'Offline mode unavailable')))

function permitted() {
  return window.Notification?.permission === 'granted'
}
for(const key of ['remiby.gemini','remiby.router','remiby.pkce'])sessionStorage.removeItem(key)
