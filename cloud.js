async function requestPlan(payload, signal) {
  const response = await fetch(familyOrigin + '/plan', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.any([signal, AbortSignal.timeout(55000)])
  })
  if (!response.ok) throw Object.assign(new Error('Plan unavailable'), { status: response.status })
  return response.json()
}
async function planDraft(text, signal) {
  const result = await requestPlan({ text, now: stamp(Date.now()) }, signal)
  return normalizeAI(result.items, text)
}
async function transcribeAudio(blob, signal) {
  const ac = new OfflineAudioContext(1, 1, 16000)
  const decoded = await ac.decodeAudioData(await blob.arrayBuffer())
  const samples = decoded.getChannelData(0),
    size = 2 * samples.length,
    buf = new ArrayBuffer(44 + size),
    view = new DataView(buf)
  for (const [offset, str] of [
    [0, 'RIFF'],
    [8, 'WAVEfmt '],
    [36, 'data']
  ])
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i))
  for (const [offset, n] of [
    [4, size + 36],
    [16, 16],
    [24, 16000],
    [28, 32000],
    [40, size]
  ])
    view.setUint32(offset, n, true)
  for (const [offset, n] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16]
  ])
    view.setUint16(offset, n, true)
  for (let i = 0; i < samples.length; i++)
    view.setInt16(44 + 2 * i, Math.max(-1, Math.min(1, samples[i])) * 32767, true)
  const data = await new Promise((ok, no) => {
    const f = new FileReader()
    f.onload = () => ok(f.result.split(',')[1])
    f.onerror = no
    f.readAsDataURL(new Blob([buf]))
  })
  const result = await requestPlan({ audio: data, lang: en ? 'en' : 'ru' }, signal)
  return result.text
}
function checkWeekdays(items, text, now) {
  const names = weekNames
  const clauses = text.toLowerCase().split(/[;.!?\n]+|,\s*|\s+(?:а |и |and )(?=в |на |on |завтра|tomorrow)/)
  const candidates = clauses.flatMap((part) => {
    const tokens = part.match(/\p{L}+/gu) || []
    const rel = tokens
      .map((t) => ['сегодня', 'завтра', 'послезавтра', 'today', 'tomorrow'].indexOf(t))
      .filter((n) => n >= 0)
    if (rel.length === 1)
      return [{ day: -1, relative: part.includes('day after tomorrow') ? 2 : rel[0] % 3, part }]
    const days = tokens
      .map((t) => names.indexOf({ среду: 'среда', пятницу: 'пятница', субботу: 'суббота' }[t] || t))
      .filter((i) => i >= 0)
    if (
      days.length !== 1 ||
      /\d{1,2}\s+(?:янв|фев|мар|апр|мая|июн|июл|авг|сен|окт|ноя|дек)|\d[./-]\d|через \d|следующ|next |прошл|кажд|every /.test(
        part
      )
    )
      return []
    return [{ day: days[0] % 7, relative: -1, part }]
  })
  for (const item of items) {
    if (!item || item.op || item.repeat || !item.name || !/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(item.at))
      continue
    const words =
      String(item.name)
        .toLowerCase()
        .match(/\p{L}{4,}/gu) || []
    const matches = candidates.filter((c) => words.some((w) => c.part.includes(w.slice(0, 5))))
    if (matches.length !== 1) continue
    const date = new Date(now.slice(0, 10) + 'T00:00:00Z')
    const offset = (matches[0].day - date.getUTCDay() + 7) % 7
    date.setUTCDate(
      date.getUTCDate() +
        (matches[0].relative >= 0
          ? matches[0].relative
          : offset || (item.at.slice(11) <= now.slice(11) ? 7 : 0))
    )
    item.at = date.toISOString().slice(0, 10) + item.at.slice(10)
  }
}
function normalizeAI(items, text) {
  if (!Array.isArray(items) || !items.length || items.length > 150) throw Error()
  checkWeekdays(items, text, stamp(Date.now()))
  const seen = new Map()
  for (const x of items) {
    if (!x || typeof x !== 'object') throw Error()
    if (x.op) continue
    if (x.kind === 'event') {
      x.event = true
      x.kind = 'reminder'
    }
    if (x.event) x.kind = 'reminder'
    if (x.kind === 'reminder') {
      const parent = seen.get(x.after)
      if (parent && !x.exact) {
        const start =
          Date.parse(parent.at) +
          (Math.min(720, Math.max(1, Number(parent.minutes) || 30)) +
            Math.min(240, Math.max(0, Number(x.gap) || 0))) *
            60000
        if (Number.isFinite(start) && (!x.at || Date.parse(x.at) < start)) x.at = stamp(start)
      }
      if (x.id) seen.set(x.id, x)
      if (
        !x.at &&
        x.repeat &&
        units.includes(x.repeat.unit) &&
        Number.isInteger(x.repeat.n) &&
        x.repeat.n > 0
      )
        x.at = stamp(nextTime(+date(0, 10), x.repeat))
    }
  }
  const rows = modelPlan(items)
  for (const row of rows) {
    if (row.op || row.kind !== 'todo' || row.event) continue
    const product = spokenPurchase(row.name)
    if (product) Object.assign(row, product, { kind: 'good', qty: row.qty || product.qty })
  }
  for (const [i, r] of rows.entries()) {
    if (r.op) continue
    if (items[i].uncertain) r.name = '⚠ ' + r.name
    if (r.event) r.uid = crypto.randomUUID()
  }
  for (const r of rows)
    if (r.kind === 'good' && r.group) {
      const event = rows.find((t) => t.event && t.group === r.group && t.private === r.private)
      if (event) r.parent = event.uid
    }
  return rows
}

async function aiAccount(action, credential) {
  const response = await fetch('/api', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json', 'x-remiby': '1' },
    body: JSON.stringify({ op: 'ai-session', action, credential })
  })
  if (!response.ok) throw Error('Session unavailable')
  return response.json()
}

async function beginPlan(text = '') {
  if (familyOrigin !== location.origin) {
    if (!text) return openPlan()
    modal(
      ru('AI план', 'AI plan'),
      '<textarea id="copyPlan" readonly></textarea><a class="plain" target="_blank" rel="noopener noreferrer" href="' +
        familyOrigin +
        '">' +
        ru('Открыть Remiby', 'Open Remiby') +
        '</a>'
    )
    $('#copyPlan').value = text
    return
  }
  const trigger = $('#plan')
  if (trigger.disabled) return
  trigger.disabled = true
  const previous = content.firstChild
  let state
  try {
    state = await aiAccount('status')
  } catch {
    return openPlan(text)
  } finally {
    trigger.disabled = false
  }
  if (previous !== content.firstChild || (text && !dialog.open)) return
  if (!state.enabled || state.active) return openPlan(text)
  modal(ru('AI план', 'AI plan'), '<div id="googleLogin" role="status"></div>')
  const box = $('#googleLogin')
  const visible = () => box.isConnected && dialog.open
  const retry = () => {
    if (!visible()) return
    box.innerHTML = '<button class="plain">' + ru('Повторить вход', 'Retry sign-in') + '</button>'
    box.firstChild.onclick = () => beginPlan(text)
  }
  try {
    const { client, nonce } = await aiAccount('start')
    if (!visible()) return
    if (!window.google?.accounts?.id)
      await new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = 'https://accounts.google.com/gsi/client'
        script.referrerPolicy = 'strict-origin'
        script.onload = resolve
        script.onerror = reject
        document.head.append(script)
      })
    if (!visible()) return
    const g = window.google.accounts.id
    g.initialize({
      client_id: client,
      nonce,
      auto_select: false,
      callback: async ({ credential }) => {
        if (!visible()) return
        try {
          await aiAccount('login', credential)
          if (visible()) openPlan(text)
        } catch {
          retry()
        }
      }
    })
    g.renderButton(box, {
      theme: document.documentElement.hasAttribute('data-night') ? 'filled_black' : 'outline',
      size: 'large',
      shape: 'pill',
      text: 'continue_with',
      locale: en ? 'en' : 'ru'
    })
  } catch {
    retry()
  }
}

async function showPlanSignOut() {
  const root = $('.preferences')
  if (familyOrigin !== location.origin || !root) return
  const state = await aiAccount('status').catch(() => null)
  if (!state?.active || !root.isConnected) return
  const exit = document.createElement('button')
  exit.className = 'plain'
  exit.textContent = ru('Выйти из AI плана', 'Sign out of AI plan')
  exit.onclick = async () => {
    try {
      await aiAccount('logout')
      window.google?.accounts?.id?.disableAutoSelect()
      exit.remove()
    } catch {
      exit.textContent = ru('Повторить выход', 'Retry sign-out')
    }
  }
  root.append(exit)
}
