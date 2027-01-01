const $ = s => document.querySelector(s),
  localLabel = text => typeof L10N==='undefined'?text:L10N.tr(text),
  ru = (a, b) => (en ? localLabel(b) : a)
const inviteKey = 'remiby.invitation'
const localMode = new Set()
const accountKey='remiby.account'
const activeAccount=localStorage.getItem(accountKey)||''
const personalCacheKey=activeAccount?'remiby.user.'+activeAccount:'remiby.1'
let personal = JSON.parse(localStorage.getItem(personalCacheKey) || '{"tasks":[],"goods":[]}')
let privateSnapshot = JSON.stringify(personal)

let selfId = 'owner',
  roster = [],
  joining = null
let access = { scope: 'both', edit: false, remove: false, complete: false },
  pendingInvite = false
let members = [],
  canFinish = false,
  link = '',
  label = '',
  started = false
let invite = null,
  code = null,
  rev = -1,
  busySync = false,
  dirty = false,
  connected = false
let base = { tasks: [], goods: [] }
let changingHome=false
const family = ['/family', '/family.html', '/family/'].includes(location.pathname)
let space = family ? sessionStorage.getItem('remiby.space') || '' : ''
let spaceName = '', hostProfile = { name:'', avatar:0 }
const launchList = ['#tasks', '#goods'].includes(location.hash) ? location.hash : ''
if (family) {
  const fragment = location.hash.slice(1)
  if (fragment === 'own' || fragment === 'import' || fragment === 'manage') {
    if (fragment === 'manage' || fragment === 'import' || location.search.includes('accepted')) sessionStorage.removeItem('remiby.space')
    space = sessionStorage.getItem('remiby.space') || ''
    pendingInvite = fragment === 'manage' || location.search.includes('switch=')
    if (fragment === 'import') pendingInvite = true
    sessionStorage.removeItem(inviteKey)
    const requested = new URLSearchParams(location.search).get('list')
    history.replaceState(null, '', '/family' + (fragment === 'own' && ['tasks','goods'].includes(requested) ? '#' + requested : ''))
  } else if (fragment.startsWith('share=')) {
    link = longKey(fragment.slice(6))
    history.replaceState(null, '', '/family')
  } else if (fragment.startsWith('join=')) {
    sessionStorage.setItem(inviteKey, fragment.slice(5))
    history.replaceState(null, '', '/family')
  }
  invite = sessionStorage.getItem(inviteKey)
}
const shareData = () => ({ tasks: db.tasks.map(({ fired, ...r }) => r), goods: db.goods })
const copyData = () => structuredClone(shareData())
let offer = null,
  filterKey = ''
function setStatus(t) {
  $('#syncStatus').textContent = t
  $('.familyBar').hidden = !/Нет |отказ|удал|Access denied|Not synced|failed/i.test(t)
}
async function request(op, extra = {}) {
  const response = await fetch('/api', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'x-remiby': '1' },
    body: JSON.stringify({ op, space, invite, rev, expectedCode: !invite && ['open','save'].includes(op) ? code : undefined, scope: access.scope, ...extra }),
    signal: AbortSignal.timeout(12000)
  })
  if (!response.ok) throw Error(String(response.status))
  return response.json()
}
function markFired() {
  for (const r of db.tasks) r.fired = localStorage.getItem('alarm:' + r.id) === String(r.at)
}
// Polling backs off while idle. Writes and conflicts must not wait for the next poll.
let saveRetry, blockedWrite = false, startupRetry, retriedStartup = false
function retrySharedWrite(delay) {
  clearTimeout(saveRetry)
  saveRetry = setTimeout(() => {
    if (dirty) return sync()
  }, delay)
}
async function sync(rotate = false) {
  if (!family || busySync || (!dirty && dialog.open && !$('#share') && !invite && !rotate)) return
  clearTimeout(saveRetry)
  clearTimeout(startupRetry)
  busySync = true
  let retryDelay = 5000
  try {
    if (!started) {
      if (link) {
        const saved = 'remiby.member.' + link
        const known = localStorage.getItem(saved)
        const result = known ? { key: known } : await request('join', { link, ...joining })
        if (result.self) {
          space = result.space || ''
          sessionStorage.setItem('remiby.space',space)
        }
        joining = null
        invite = result.key || null
        if (invite) {
          localStorage.setItem(saved, invite)
          sessionStorage.setItem(inviteKey, invite)
        } else sessionStorage.removeItem(inviteKey)
        link = ''
      }
      if (!invite) await request('start')
      started = true
    }
    if (dirty && rev >= 0 && !rotate) {
      blockedWrite = false
      const data = copyData()
      const res = await request('save', { data })
      base = data
      rev = res.rev
      dirty = JSON.stringify(data) !== JSON.stringify(shareData())
    } else {
      const res = await request(rotate ? 'rotate' : 'open', { create: false })
      if (!invite && dirty && code && res.code !== code) {
        dirty = false
        dialog.close()
        alert(ru('Список изменился. Проверьте записи.', 'List changed. Review items.'))
      }
      const rightsChanged = JSON.stringify(access) !== JSON.stringify(res.rights)
      if (invite && rightsChanged) {
        dialog.close()
        picker.close()
        dirty = false
      }
      if (res.data && dialog.open && !$('#share')) return
      spaceName = res.spaceName || ru('Семья','Family')
      const tone = [...(res.spaceName || '')].reduce((n,c)=>(n*31+c.codePointAt(0))%5,0)
      document.body.dataset.listTone = res.spaceName ? String(tone+1) : '0'
      access = res.rights
      document.body.dataset.scope = access.scope
      if (
        access.scope !== 'both' &&
        location.hash &&
        location.hash !== '#' + access.scope &&
        !(access.scope === 'goods' && location.hash === '#frequent')
      )
        location.hash = ''

      const peopleChanged = JSON.stringify(roster) !== JSON.stringify(res.roster) || JSON.stringify(hostProfile) !== JSON.stringify(res.hostProfile)
      hostProfile = res.hostProfile || { name:'', avatar:0 }
      selfId = res.self
      roster = res.roster || []
      if (!filterKey) {
        filterKey = 'remiby.filters.' + (invite ? '' : space) + selfId
        resetListMode()
        render()
      }
      $('.visibility').hidden = false
      markFilter()
      const changed =
        offer !== res.offer ||
        peopleChanged ||
        rightsChanged ||
        code !== res.code ||
        JSON.stringify(members) !== JSON.stringify(res.members || []) ||
        canFinish !== res.finish
      offer = res.offer
      members = res.members || []
      code = res.code
      label = res.label
      canFinish = res.finish
      rev = res.rev
      if (changed) {
        if (!res.data) render()
        if (dialog.open && $('#share') && !content.inert) familyMenu()
      }
      if (res.data) {
        const next = structuredClone(res.data)
        for (const k of ['tasks', 'goods']) db[k] = dirty ? mergeRows(base[k], db[k], next[k]) : next[k]
        base = res.data
        markFired()
        render()
      }
    }
    retryDelay = 100
    const firstOpen = !connected
    connected = true
    showStartup('ready')
    localStorage.setItem('remiby.home', invite ? 'guest' : 'owner')
    if (pendingInvite && !dirty) {
      localStorage.setItem('remiby.shared','yes')
      pendingInvite = false
      familyMenu()
    }
    if (firstOpen) restoreSettings()
    $('.columns').inert = false
    $('.intro').inert = false
    setStatus(dirty ? ru('Сохраняю…', 'Saving…') : ru('Синхронизировано', 'Synced'))
  } catch (e) {
    if (!invite && !link && e.message === '410') {
      dirty = false
      return await returnToLists(!!pendingInvite)
    }
    if (!connected && !['401','403','410'].includes(e.message)) {
      rev = -1
      const temporary = ['TimeoutError','AbortError','TypeError'].includes(e.name) || /^5\d\d$/.test(e.message)
      if (temporary && !retriedStartup && navigator.onLine && started) {
        retriedStartup = true
        startupRetry = setTimeout(() => sync(), 1000)
      } else showStartup('error')
      return
    }
    if (dirty && (e.message === '412' || (invite && e.message === '403'))) {
      dirty = false
      rev = -1
      dialog.close()
      setTimeout(() => sync(), 0)
      toast(ru('Права изменились. Действие не сохранено.', 'Permissions changed. Action was not saved.'))
    } else if (e.message === '413' || e.message === '400') {
      blockedWrite = true
      retryDelay = 0
      const message = e.message === '413'
        ? ru('Список слишком большой для синхронизации','List too large to sync')
        : ru('Не удалось сохранить. Проверьте записи.', 'Unable to save. Check items.')
      $('#syncStatus').textContent = message
      $('.familyBar').hidden = false
    } else if (e.message === '409') {
      retryDelay = 500
      rev = -1
      setStatus(ru('Объединяю изменения…', 'Merging…'))
    } else if (!invite && space && !dirty && ['401','403'].includes(e.message)) {
      sessionStorage.removeItem('remiby.space')
      location.replace('/family?resume='+Date.now()+'#own')
    } else if (['401', '403', '410'].includes(e.message)) {
      connected = false
      showStartup('denied')
      db.tasks = []
      db.goods = []
      dirty = false
      render()
      dialog.close()
      $('.columns').inert = true
      $('.intro').inert = true
      setStatus(ru('Нет доступа. Запросите ссылку.', 'Access denied. Sign in or ask for a new link.'))
    } else setStatus(ru('Нет синхронизации. Не закрывайте страницу.', 'Not synced. Keep the page open.'))
  } finally {
    busySync = false
    if (dirty && navigator.onLine && retryDelay) retrySharedWrite(retryDelay)
  }
}
function showStartup(state) {
  const panel=$('#startup'),retry=panel.querySelector('button')
  panel.hidden=state==='ready'
  $('main').inert=!panel.hidden
  $('main').setAttribute('aria-busy',String(state==='loading'))
  if(panel.hidden)return
  panel.querySelector('.loader').hidden=state!=='loading'
  panel.querySelector('span').textContent=state==='loading'?ru('Загружаем списки…','Loading lists…'):
    state==='denied'?ru('Нет доступа к списку','List unavailable'):ru('Не удалось загрузить списки','Could not load lists')
  retry.hidden=state==='loading'
  const personalLink=panel.querySelector('a')
  personalLink.hidden=state!=='error'
  personalLink.textContent=ru('Открыть личное','Open private list')
  retry.textContent=state==='denied'?ru('Открыть личное','Open private list'):ru('Повторить','Retry')
  retry.onclick=()=>{
    if(state==='denied'){location.assign('/?personal');return}
    retriedStartup=false
    showStartup('loading')
    sync()
  }
}
function startFamily() {
  if (!family) {if(!changingHome)showStartup('ready'); return}
  showStartup('loading')
  $('.fixedTop').insertAdjacentHTML(
    'beforeend',
    '<div class="familyBar" hidden><small id="syncStatus" role="status"></small></div>'
  )
  $('.familyBar').insertAdjacentHTML(
    'afterend',
    '<div class="visibility" hidden><button id="mine">' +
      ru('Мне', 'Mine') +
      '</button><button id="everyone">' +
      ru('Все', 'All') +
      '</button></div>'
  )
  $('.visibility').prepend($('#everyone'))
  $('.visibility').insertAdjacentHTML('beforeend', '<button id="onlyLocal">' + ru('Моё', 'Private') + '</button>')
  $('#everyone').textContent = ru('Общее', 'Shared')
  $('.visibility').insertAdjacentHTML(
    'beforeend',
    '<button id="resetScope" aria-label="' +
      ru('Сбросить фильтры', 'Reset filters') +
      '">' +
      glyph('<path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/>') +
      '</button>'
  )
  $('#resetScope').onclick = () => {
    searchOpen(false)
    resetListMode()
    render()
    location.hash = ''
    window.scrollTo(0, 0)
  }
  $('#onlyLocal').onclick = () => {
    for (const key of sections) setSection(key, 2)
    render()
  }
  $('#mine').onclick = () => filterMode(true)
  $('#everyone').onclick = () => filterMode(false)
  $('.columns').inert = true
  $('.intro').inert = true
  setStatus(ru('Подключение…', 'Connecting…'))
  let waiting = link && !localStorage.getItem('remiby.member.' + link)
  if (waiting) {
    modal(
      ru('Ваш профиль', 'Your profile'),
      '<div class="profileScroll">' +
        rolePanel() +
        '</div><div class="profileActions">' +
        actionButton('joinList', ru('Присоединиться', 'Join list'), 'primary') +
        '</div>'
    )
    const selected = bindRoles(localAvatar(), localStorage.getItem('remiby.nickname') || '')
    $('#joinList').onclick = () => {
      joining = selected()
      const nickname = $('#memberName').value.trim()
      if (!nickname && !joining.avatar) joining.name = ''
      if (nickname) localStorage.setItem('remiby.nickname',nickname)
      waiting = false
      dialog.close()
      sync()
    }
    dialog.addEventListener(
      'close',
      () => {
        if (waiting) location.replace('/?personal')
      },
      { once: true }
    )
  } else sync()
  window.addEventListener('online', () => {
    if (!waiting) sync()
  })
  document.addEventListener('visibilitychange', () => {
    if (!waiting && !document.hidden) {idleDelay=10000;sync()}
  })
  let idleDelay=10000
  const repeatSync = async () => {
    const previous=rev
    if (!waiting && !blockedWrite && navigator.onLine && (!document.hidden || dirty)) await sync()
    idleDelay = previous!==rev ? 10000 : Math.min(idleDelay*2,90000)
    setTimeout(repeatSync, dirty ? 5000 : document.hasFocus() ? idleDelay : 90000)
  }
  setTimeout(repeatSync, 7000)
  window.addEventListener('beforeunload', e => {
    if (dirty) {
      e.preventDefault()
      e.returnValue = true
    }
  })
}
if (
  !family &&
  !new URLSearchParams(location.search).has('code') &&
  !location.search.includes('account') &&
  location.search !== '?personal' &&
  navigator.onLine
) {
  const home = localStorage.getItem('remiby.home')
  if (location.search==='?lists')window.addEventListener('load',()=>spaceMenu(),{once:true})
  else if (home === 'guest' && sessionStorage.getItem(inviteKey)) {changingHome=true;location.replace('/family'+launchList)}
  else if (home === 'owner' || localStorage.getItem('remiby.shared') === 'yes')
    {changingHome=true;location.replace('https://remiby.stenya61.workers.dev/family'+(launchList?'?list='+launchList.slice(1):'')+'#own')}
}
const familyOrigin =
  location.hostname === 'mr-coins.github.io' ? 'https://remiby.stenya61.workers.dev' : location.origin
const faces = [
  '👤',
  '👧',
  '👦',
  '👩',
  '👨',
  '👵',
  '👴',
  '👶',
  '🧑‍💼',
  '👩‍🏫',
  '🧑‍🎓',
  '🧑',
  '🧑‍🦱',
  '👩‍🦱',
  '🧔',
  '👱‍♀️',
  '👨‍💼'
]
const faceNames = () =>
  en
    ? [
        'Member',
        'Daughter',
        'Son',
        'Mom',
        'Dad',
        'Grandma',
        'Grandpa',
        'Baby',
        'Colleague',
        'Teacher',
        'Student',
        'Friend',
        'Relative',
        'Close friend',
        'Neighbor',
        'Housemate',
        'Manager'
      ].map(localLabel) : [
        'Участник',
        'Дочь',
        'Сын',
        'Мама',
        'Папа',
        'Бабушка',
        'Дедушка',
        'Малыш',
        'Коллега',
        'Учитель',
        'Студент',
        'Друг',
        'Родственник',
        'Подруга',
        'Сосед',
        'Соседка',
        'Руководитель'
      ]
const roleSets = () => [
  [ru('Семья', 'Family'), [3, 4, 1, 2, 5, 6, 7, 12], 'M3 10 12 3l9 7v10H3zM9 20v-7h6v7'],
  [ru('Друзья', 'Friends'), [11, 13, 14, 15], 'M12 20 4 12C-2 5 7 0 12 7c5-7 14-2 8 5Z'],
  [ru('Учёба', 'Study'), [9,10], 'M2 9l10-5 10 5-10 5zM6 12v5q6 4 12 0v-5M22 9v7'],
  [ru('Другое','Other'), [0], 'M12 5v14M5 12h14'],
  [ru('Работа', 'Work'), [8,16], 'M3 7h18v13H3zM8 7V4h8v3M3 12q9 4 18 0M12 12v3']
]
const lineArt = path =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="' +
  path +
  '"/></svg>'
function portrait(n) {
  const child = [1, 2, 7].includes(n),
    gray = n === 5 || n === 6
  const [paper, shirt] = [
    ['#f0f1f2', '#838790'],
    ['#fae8e5', '#c27977'],
    ['#e6f0fa', '#6183ad'],
    ['#f9e8de', '#b66450'],
    ['#e3f1ed', '#438273'],
    ['#f2ebf8', '#89739f'],
    ['#ecedf8', '#69789a'],
    ['#faf0d8', '#cc983a']
  ][n % 8]
  const hair = gray ? '#a6a19d' : n % 3 === 0 ? '#714c38' : n % 3 === 1 ? '#483936' : '#363238'
  const styles = [
    '',
    'M9 16Q1 12 4 24l4-3v8q6-1 5-10M31 16q8-4 5 8l-4-3v8q-6-1-5-10',
    'M10 14Q19 3 31 14L29 9 16 7Z',
    'M9 27V15C9 1 31 1 31 15v12Z',
    'M10 15q-4-7 6-8l11-2-1 3q6 0 4 10Z',
    'M14 9a6 5 0 1 1 12 0L20 13Z',
    'M10 15Q9 5 20 6t10 9Z',
    'M20 10q-6-7 1-7 5 2 0 4',
    'M10 15Q11 5 19 6L30 5l-2 4 3 5Z',
    'M9 28V14Q9 5 20 5t11 10v13Z',
    'M6 8 20 3l14 5-14 6Z',
    'M10 14Q6 6 14 8q4-6 10-2 10-1 6 11Z',
    'M8 18Q4 9 11 10 10 3 17 6q4-6 8 0 9-1 7 8l-2 6Z',
    'M7 27Q4 20 8 15 7 6 15 6q5-5 10 0 9 1 8 11 4 9-3 12Z',
    'M10 12Q12 3 20 6q10-2 10 9Z',
    'M8 26V13q1-10 13-8 11 0 10 14l2 8Z',
    'M10 15Q9 5 20 6l8-1 2 8Z'
  ]
  const bangs =
    n === 7
      ? ''
      : n === 6
        ? 'M11 17Q15 5 25 11l4 6v-7L20 6l-9 5Z'
        : n === 1
          ? 'M10 16Q12 7 20 7t10 9l-8-2-2-3-1 3Z'
          : 'M10 17Q8 5 20 6t10 11q-4-1-6-6-2 4-14 6Z'
  return (
    '<svg viewBox="0 0 40 40" class="portrait" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="' +
    paper +
    '"/>' +
    (!n
      ? '<g fill="none" stroke="#70757d" stroke-width="1.8" stroke-linecap="round"><circle cx="20" cy="15" r="5.5"/><path d="M10 31c0-10 20-10 20 0"/></g>'
      : '<g transform="' +
        (child ? 'translate(2 5) scale(.9)' : 'translate(0 1)') +
        '"><path fill="' +
        hair +
        '" d="' +
        styles[n] +
        '"/><path d="M7 34q2-10 13-10t13 10q-13 10-26 0" fill="' +
        shirt +
        '"/><rect x="16.6" y="21" width="6.8" height="8" rx="3" fill="#e8aa83"/><rect x="11" y="8" width="18" height="18.5" rx="8.7" fill="#fac8a4"/><path fill="' +
        hair +
        '" d="' +
        bangs +
        '"/>' +
        (n === 10
          ? '<path fill="#383c49" d="M5 7 20 2l15 5-15 5z"/><path d="M33 8v9" stroke="#af8236" stroke-width="2"/>'
          : '') +
        (n === 4 || n === 14 ? '<path fill="' + hair + '" d="M11 18q3 5 9 4t9-4q0 9-9 9t-9-9"/>' : '') +
        '<g fill="#392d2a"><circle cx="16.5" cy="18" r="1"/><circle cx="23.5" cy="18" r="1"/></g><path d="M18 21q2 2 4 0" stroke="#945a48" stroke-width="1.1" stroke-linecap="round" fill="none"/>' +
        (gray || n === 9 || n === 16
          ? '<g fill="none" stroke="#574f51" stroke-width="1"><circle cx="16" cy="18" r="3"/><circle cx="24" cy="18" r="3"/><path d="M19 18h2"/></g>'
          : '') +
        (n === 8 || n === 16 ? '<path fill="#fff" d="m14 26 6 3 6-3-6 10z"/>' : '') +
        '</g>') +
    '</svg>'
  )
}
function rolePanel() {
  return (
    '<div class="identityLine"><span id="profilePicture"></span><label>' +
    ru('Имя', 'Name') +
    '<input type="text" id="memberName" maxlength="50" autocomplete="off" placeholder="' +
    ru('Как вас называть?', 'Your name') +
    '"></label></div><div class="roleGroups"></div>'
  )
}
function bindRoles(initial = 0, name = '') {
  let chosen = initial
  const field = $('#memberName'),
    groups = $('.roleGroups'),
    names = faceNames()
  field.value = name
  groups.innerHTML = roleSets()
    .map(
      ([title, ids, path], i) =>
        '<details ' +
        ((initial ? ids.includes(initial) : !i) ? 'open' : '') +
        '><summary>' +
        lineArt(path) +
        title +
        '<span></span>' +
        lineArt('m6 9 6 6 6-6') +
        '</summary><div class="roleChoices">' +
        ids
          .map(
            n =>
              '<button type="button" data-role-index="' +
              n +
              '">' +
              portrait(n) +
              '<span>' +
              names[n] +
              '</span>' +
              lineArt('m5 13 4 4L19 7') +
              '</button>'
          )
          .join('') +
        '</div></details>'
    )
    .join('')
  for (const d of groups.children)
    d.querySelector('summary').onclick = e => {
      e.preventDefault()
      const next = !d.open
      for (const x of groups.children) x.open = x === d && next
    }
  function repaint() {
    $('#profilePicture').innerHTML = portrait(chosen)
    field.placeholder = chosen ? names[chosen] : ru('Как вас называть?', 'Your name')
    for (const d of groups.children) {
      const items = d.querySelectorAll('[data-role-index]')
      let selected = false
      for (const b of items) {
        const is = chosen === +b.dataset.roleIndex
        b.setAttribute('aria-pressed', is)
        selected ||= is
      }
      d.querySelector('summary span').textContent = selected ? names[chosen] : ''
    }
  }
  groups.onclick = e => {
    const b = e.target.closest('[data-role-index]')
    if (!b) return
    if (field.value === names[chosen]) field.value = ''
    chosen = chosen === +b.dataset.roleIndex ? 0 : +b.dataset.roleIndex
    repaint()
  }
  repaint()
  return () => ({ avatar: chosen, name: field.value.trim() || names[chosen] })
}
const scopeName = k =>
  ({
    both: ru('Все разделы', 'Both lists'),
    tasks: ru('Только напоминания', 'Reminders only'),
    goods: ru('Только покупки', 'Shopping only')
  })[k]
const actionButton = (id, title, cls = '') =>
  '<button class="wide ' + cls + '" id="' + id + '">' + title + '</button>'

async function updateGroup(op, details) {
  content.inert = true
  try {
    const out = await request(op, details)
    hostProfile = out.hostProfile || hostProfile
    members = out.members
    code = out.code
    roster = out.roster
    $('.visibility').hidden = false
    render()
    familyMenu()
  } catch {
    alert(ru('Не сохранилось. Повторите.', 'Could not save changes. Try again.'))
  } finally {
    content.inert = false
  }
}
function memberCard(m) {
  const flags = [
    ['complete', ru('Отмечать выполненное', 'Mark complete')],
    ['edit', ru('Редактировать записи', 'Edit items')],
    ['remove', ru('Удалять записи', 'Delete items')]
  ]
  modal(
    ru('Участник', 'Member'),
    '<div class="profileScroll profile"><small>' +
      escapeHTML(m.device || '') +
      (m.joined
        ? ' · ' + ru('С нами с ', 'Joined ') + fmt(m.joined, { day: 'numeric', month: 'short', year: 'numeric' })
        : '') +
      '</small>' +
      rolePanel() +
      '<details class="accessOptions"><summary>' +
      ru('Права доступа', 'Permissions') +
      '</summary><h3>' +
      ru('Что доступно', 'Visible lists') +
      '</h3><select id="scope">' +
      ['both', 'goods', 'tasks'].map(k => '<option value="' + k + '">' + scopeName(k) + '</option>').join('') +
      '</select><small>' +
      ru('Просмотр и добавление', 'View and add') +
      '</small><div class="rights"><label>' +
      ru('Полный доступ к записям', 'Full item access') +
      '<input type="checkbox" id="allRights"></label>' +
      flags.map(([k, title]) => '<label>' + title + '<input type="checkbox" id="' + k + '"></label>').join('') +
      '</div><small id="rotation"></small>' +
      actionButton(
        'offerOwner',
        offer === m.id ? ru('Отменить передачу', 'Cancel transfer') : ru('Передать владение', 'Transfer ownership')
      ) +
      actionButton('disconnect', ru('Отключить участника', 'Remove member'), 'danger') +
      '</details></div><div class="profileActions">' +
      actionButton('apply', ru('Сохранить', 'Save'), 'primary') +
      '</div>'
  )
  sheetRoute(settings, spaceMenu, familyMenu, () => memberCard(m))
  const selected = bindRoles(m.avatar, m.name)
  $('#scope').value = m.scope
  $('#scope').onchange = () =>
    ($('#rotation').textContent =
      $('#scope').value !== m.scope && $('#scope').value !== 'both'
        ? ru(
            'Ссылка для новых участников изменится. Подключённые останутся.',
            'The invitation link will change. Existing members stay connected.'
          )
        : '')
  const all = $('#allRights')
  function check() {
    const n = flags.filter(([k]) => $('#' + k).checked).length
    all.checked = n === 3
    all.indeterminate = n > 0 && n < 3
  }
  for (const [k] of flags) {
    $('#' + k).checked = !!(k === 'complete' ? m.finish : m[k])
    $('#' + k).onchange = check
  }
  check()
  all.onchange = () => {
    for (const [k] of flags) $('#' + k).checked = all.checked
  }
  $('#apply').onclick = () => {
    const { avatar, name } = selected()
    if (!name) {
      $('#memberName').focus()
      return
    }
    updateGroup('profile', {
      token: m.id,
      avatar,
      name,
      scope: $('#scope').value,
      ...Object.fromEntries(flags.map(([k]) => [k, $('#' + k).checked]))
    })
  }
  $('#offerOwner').onclick = async () => {
    const to = offer === m.id ? '' : m.id
    if (
      to &&
      !confirm(
        ru('Передать список участнику ', 'Transfer this list to ') +
          m.name +
          ru(
            '? После принятия вы потеряете доступ. Предложение действует сутки.',
            '? You lose access upon acceptance. Offer expires in 24 hours.'
          )
      )
    )
      return
    try {
      await request('offer', { to })
      offer = to || null
      familyMenu()
    } catch {
      alert(ru('Ошибка передачи', 'Transfer failed'))
    }
  }
  $('#disconnect').onclick = () => {
    if (confirm(ru('Отключить участника и заменить ссылку?', 'Remove member and replace the invitation link?')))
      updateGroup('remove', { token: m.id })
  }
}
async function returnToLists(show = true) {
  const result = await request('spaces', { invite: null, space: '' }).catch(() => null)
  if (!result || !Array.isArray(result.spaces)) {
    if (!connected) return showStartup('error')
    return location.replace('/?personal')
  }
  const { primary, spaces } = result
  sessionStorage.removeItem(inviteKey)
  sessionStorage.removeItem('remiby.space')
  if (primary || spaces?.length) {
    if (!primary) sessionStorage.setItem('remiby.space', spaces[0].id)
    localStorage.setItem('remiby.shared','yes')
    localStorage.setItem('remiby.home','owner')
    location.replace('/family?'+(show?'switch':'resume')+'='+Date.now()+'#own')
  } else {
    localStorage.removeItem('remiby.home')
    if (spaces) localStorage.removeItem('remiby.shared')
    location.replace('/?personal')
  }
}
function listExit(host) {
  const button = $('#exitList')
  const title = spaceName || ru('Семья','Family')
  const expected = { code, rev }
  button.onclick = async () => {
    if (dirty) return toast(ru('Идёт сохранение','Saving changes'))
    const warning = host
      ? ru('Удалить список для всех без возможности восстановления?', 'Permanently delete this list for everyone?')
      : ru('Выйти из списка? Для возврата понадобится приглашение.', 'Leave this list? You’ll need an invitation to rejoin.')
    if (!confirm(title + '\n\n' + warning)) return
    button.disabled = true
    try {
      await request(host ? 'deleteSpace' : 'leaveSpace', host ? expected : {})
      if (!host) {
        for (const key of Object.keys(localStorage))
          if (key.startsWith('remiby.member.') && localStorage.getItem(key) === invite) localStorage.removeItem(key)
      }
      await returnToLists()
    } catch (error) {
      button.disabled = false
      if (error.message === '409') {
        dialog.close()
        rev = -1
        sync()
        toast(ru('Список изменился. Проверьте записи.', 'List changed. Review items.'))
      } else toast(ru('Нет связи','Offline'))
    }
  }
}
function familyMenu() {
  const host = connected && !invite && code
  const title = spaceName || ru('Семья и общий доступ', 'Family & sharing')
  let body = ''
  if (host) {
    body =
      '<small>' +
      ru('Пригласить участников', 'Invite members') +
      '</small>' +
      sharePanel() +
      '<h3 class="peopleTitle">' + ru('Участники', 'Members') + ' · ' + (members.length+1) + '</h3><div id="ownerRow"></div>' +
      (members.length
        ? members
            .map(
              (m, i) =>
                '<button class="person" data-member="' +
                i +
                '"><span>' +
                portrait(m.avatar) +
                '</span><span>' +
                escapeHTML(m.name) +
                '<small>' +
                scopeName(m.scope) +
                '</small></span><i>›</i></button>'
            )
            .join('')
        : '')
  } else if (invite && connected) {
    body =
      '<p>' +
      scopeName(access.scope) +
      '</p><small>' +
      [
        ru('Чтение и добавление', 'View and add'),
        access.complete && ru('Выполнение', 'Complete'),
        access.edit && ru('Правка', 'Edit'),
        access.remove && ru('Удаление', 'Delete')
      ]
        .filter(Boolean)
        .join(' · ') +
      '</small>'
  } else
    body =
      '<p>' +
      ru('Проверьте подключение или запросите новую ссылку.', 'Check the connection or request a new link.') +
      '</p>'
  if (invite && offer) body += actionButton('takeOwnership', ru('Принять владение', 'Accept ownership'))
  const profile = invite ? roster.find(m => m.id === selfId) : hostProfile
  const myCard = profile && connected ? '<button class="person selfCard" id="editSelf"><span>' +
    portrait(profile.avatar) + '</span><span>' + escapeHTML(profile.name || ru('Мой профиль','My profile')) +
    '<small>' + (invite ? ru('Вы','You') : ru('Владелец','Owner')) + '</small></span>' + chevron + '</button>' : ''
  const exit = connected ? actionButton('exitList', host ? ru('Удалить список','Delete list') : ru('Выйти из списка','Leave list'), 'danger') : ''
  modal(title, (connected ? '<div id="listActions" hidden>'+exit+'</div>' : '') + (host ? body : myCard + body))
  if (host) $('#ownerRow').innerHTML = myCard
  if (connected) {
    listExit(host)
    const tools=document.createElement('div')
    tools.className='tools'
    tools.innerHTML='<button id="moreList" aria-expanded="false" aria-controls="listActions" aria-label="'+ru('Ещё','More')+'">'+
      glyph('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5" stroke-linecap="round"/>')+'</button>'
    $('#closeModal').before(tools)
    $('#moreList').onclick=e=>{
      const actions=$('#listActions')
      actions.hidden=!actions.hidden
      e.currentTarget.setAttribute('aria-expanded',String(!actions.hidden))
      content.scrollTop=0
    }
  }
  const path = host ? [settings,spaceMenu,familyMenu] : [settings,familyMenu]
  sheetRoute(...path)
  if ($('#editSelf')) $('#editSelf').onclick=()=>editSelf(profile,path)
  if ($('#takeOwnership'))
    $('#takeOwnership').onclick = async () => {
      if (
        !confirm(
          ru(
            'Принять список? Прежний владелец потеряет доступ.',
            'Accept this list? The previous owner loses access.'
          )
        )
      )
        return
      try {
        await request('start')
        await request('acceptOwner')
        sessionStorage.removeItem(inviteKey)
        location.replace('/family?accepted#own')
      } catch (e) {
        alert(
          e.message === '409'
            ? ru('У вас уже есть список или он изменился', 'You already own a list or it changed')
            : ru('Не удалось принять список', 'Transfer failed')
        )
      }
    }
  if (!host) return
  $('#linkPolicy').insertAdjacentHTML('beforeend', actionButton('rotate', ru('Заменить ссылку', 'Replace link')))
  const url = location.origin + '/family#share=' + shortKey(code)
  wireShare(url)
  $('#url').value = url
  $('#url').onclick = e => e.target.select()
  async function copy() {
    const status = $('#copied')
    try {
      await navigator.clipboard.writeText(url)
      status.textContent = ru('Ссылка скопирована', 'Link copied')
    } catch {
      status.textContent = ru('Скопируйте ссылку вручную.', 'Tap Copy link or select the link manually.')
      $('#url')?.select()
    }
  }
  $('#share').onclick = copy
  $('#rotate').onclick = () => {
    if (
      confirm(
        ru('Заменить ссылку? Подключённые устройства останутся.', 'Replace the link and keep current members?')
      )
    )
      updateGroup('rotate', {})
  }
  content
    .querySelectorAll('[data-member]')
    .forEach(b => (b.onclick = () => memberCard(members[Number(b.dataset.member)])))
}

async function spaceMenu(){
  if(location.hostname==='mr-coins.github.io')return location.assign(familyOrigin+'/?lists')
  modal(ru('Семья и общий доступ','Family & sharing'),'<div class="spaceMenu" id="spaces"></div>')
  sheetRoute(settings,spaceMenu)
  const root=$('#spaces')
  root.setAttribute('aria-busy','true')
  const choose=id=>{
    if(dirty) return toast(ru('Идёт сохранение','Saving changes'))
    sessionStorage.setItem('remiby.space',id)
    location.replace('/family?switch='+Date.now()+'#own')
  }
  const row=({id,name})=>{
    const button=document.createElement('button')
    button.setAttribute('aria-current',String(family && space===id))
    button.innerHTML=scopeGlyph(0)+'<span>'+escapeHTML(name)+'</span>'+chevron
    button.onclick=()=>family && space===id?familyMenu():choose(id)
    root.append(button)
  }
  try {
    const {spaces,primary}=await request('spaces')
    if(!root.isConnected || !dialog.open)return
    root.removeAttribute('aria-busy')
    if (primary) row({id:'',name:ru('Семья','Family')})
    spaces.forEach(row)
    root.insertAdjacentHTML('beforeend',actionButton('newSpace',icon('plus')+ru('Создать список','Create list')))
    function openForm(){
      modal(ru('Новый список','New list'),'<form id="spaceForm"><input autocomplete="off" required maxlength="40" aria-label="'+ru('Название','Name')+'" placeholder="'+ru('Название списка','List name')+'"><small role="alert"></small><button type="submit" class="primary" disabled>'+ru('Создать','Create')+'</button></form>')
      sheetRoute(...(primary || spaces.length ? [settings,spaceMenu,openForm] : [settings,openForm]))
      const form=$('#spaceForm'), field=form.querySelector('input'), submit=form.querySelector('button')
      const presets=document.createElement('div')
      presets.className='spacePresets'
      const familyName=ru('Семья','Family')
      const names=[familyName,ru('Друзья','Friends'),ru('Работа','Work'),ru('Коллеги','Colleagues'),ru('Учёба','Study')]
      const taken=[...(primary?[familyName]:[]),...spaces.map(s=>s.name)].map(norm)
      const refresh=()=>{
        const value=field.value.trim()
        submit.disabled=!value
        form.querySelector('small').textContent=''
        for(const b of presets.children)b.setAttribute('aria-pressed',String(norm(value)===norm(b.textContent)))
      }
      for(const name of names.filter(n=>!taken.includes(norm(n)))){
        const button=document.createElement('button')
        button.type='button'
        button.textContent=name
        button.onclick=()=>{field.value=name;refresh()}
        presets.append(button)
      }
      if(presets.childElementCount)field.after(presets)
      field.oninput=refresh
      refresh()
      form.onsubmit=async e=>{
        e.preventDefault()
        const name=field.value.trim()
        if(!name || submit.disabled)return
        if(dirty)return toast(ru('Идёт сохранение','Saving changes'))
        if(taken.includes(norm(name))){
          form.querySelector('small').textContent=ru('Такой список уже есть','List already exists')
          return
        }
        submit.disabled=true
        try{
          if(!family) await request('start')
          if(!form.isConnected || !dialog.open)return
          if(!primary && norm(name)===norm(familyName)){
            await request('open',{space:'',create:true})
            return choose('')
          }
          const {id}=await request('newSpace',{name})
          if(form.isConnected&&dialog.open)choose(id)
        }catch{
          form.querySelector('small').textContent=ru('Не удалось создать список','Could not create list')
          submit.disabled=false
        }
      }
    }
    $('#newSpace').onclick=openForm
    if(!primary && !spaces.length)openForm()
  }catch{root.removeAttribute('aria-busy');root.textContent=ru('Нет связи','Offline')}
}

function editSelf(profile,path) {
  modal(ru('Мой профиль','My profile'),'<div class="profileScroll">'+rolePanel()+'</div><div class="profileActions">'+
    actionButton('saveSelf',ru('Сохранить','Save'),'primary')+'</div>')
  sheetRoute(...path,()=>editSelf(profile,path))
  const readProfile=bindRoles(profile.avatar,profile.name || localStorage.getItem('remiby.nickname') || '')
  const button=$('#saveSelf')
  button.onclick=async()=>{
    const value=readProfile()
    const nickname=$('#memberName').value.trim()
    if(!nickname && !value.avatar) value.name=''
    button.disabled=true
    try{
      const out=await request('myProfile',value)
      hostProfile=out.hostProfile
      roster=out.roster
      label=out.label
      localStorage.setItem('remiby.nickname',nickname)
      render()
      if(button.isConnected && dialog.open)history.back()
    }catch{
      button.disabled=false
      button.textContent=ru('Повторить','Retry')
    }
  }
}

function localAvatar(){
 const n=Number(localStorage.getItem('remiby.avatar'))
 return Number.isInteger(n)&&n>=0&&n<faces.length?n:0
}
function quickProfile(){
 const root=$('#quickProfile')
 const live=family && connected
 const member=live && (invite?roster.find(m=>m.id===selfId):hostProfile)
 const names=faceNames()
 let avatar=member?member.avatar:localAvatar()
 let name=member?member.name:localStorage.getItem('remiby.nickname')||''
 if(name===names[avatar])name=''
 root.innerHTML='<div class="profileLine"><span class="currentFace"></span><input autocomplete="off" maxlength="50" aria-label="'+ru('Имя','Name')+'" placeholder="'+ru('Ваше имя','Your name')+'"></div>'+
 '<details class="rolePicker"><summary><span>'+ru('Роль','Role')+'</span><span class="roleValue"></span></summary><div class="roleStrip" role="group" aria-label="'+ru('Кто вы?','Your role')+'">'+[2,1,4,3,5,6,12,9,10,16].map(i=>'<button data-face="'+i+'">'+portrait(i)+'<span>'+names[i]+'</span></button>').join('')+'</div></details><small role="status"></small>'
 const field=root.querySelector('input'),strip=root.querySelector('.roleStrip'),status=root.querySelector('small')
 field.value=name
 function paint(){
   const summary=$('#identitySummary')
   if(summary)summary.innerHTML=portrait(avatar)+'<span><b>'+escapeHTML(field.value.trim()||ru('Ваше имя','Your name'))+'</b><span>'+ru('Роль','Role')+' · '+(avatar?names[avatar]:ru('Выбрать','Choose'))+'</span></span>'
   root.querySelector('.currentFace').innerHTML=portrait(avatar)
   root.querySelector('.roleValue').innerHTML=avatar?portrait(avatar)+names[avatar]:ru('Выбрать','Choose')
   for(const b of strip.children)b.setAttribute('aria-pressed',String(avatar!==0 && Number(b.dataset.face)===avatar))
 }
 paint()
 root.querySelector('details').ontoggle=e=>{
   const chosen=strip.querySelector('[aria-pressed=true]')
   if(chosen&&e.target.open)strip.scrollLeft=Math.max(0,chosen.offsetLeft-strip.offsetLeft-12)
 }
 let serial=Promise.resolve()
 function save(){
   paint()
   const nickname=field.value.trim()
   const value={avatar,name:nickname || (avatar?names[avatar]:'')}
   status.textContent=''
   serial=serial.then(async()=>{
     if(live){
       const out=await request('myProfile',value)
       hostProfile=out.hostProfile
       roster=out.roster
       label=out.label
       render()
     }
     localStorage.setItem('remiby.nickname',nickname)
     localStorage.setItem('remiby.avatar',String(value.avatar))
   }).catch(()=>{status.textContent=ru('Не удалось сохранить профиль','Could not save profile')})
 }
 field.onchange=save
 field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
 strip.onclick=e=>{
   const button=e.target.closest('[data-face]')
   if(!button)return
   const next=Number(button.dataset.face)
   avatar=avatar===next?0:next
   root.querySelector('details').open=false
   paint()
   save()
 }
}
