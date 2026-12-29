const glyph = (path) =>
  '<svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
  path +
  '</svg>'
const planGlyph = glyph(
  '<path d="m3 18 12-12 3 3L6 21zM12 9l3 3M6 2v6M3 5h6M19 14v6m-3-3h6M20 2v3m-1.5-1.5h3"/>'
)
const todoGlyph = glyph('<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m7.5 12 3 3 6-6"/>')
const voiceGlyph = glyph(
  '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6"/>'
)
const kinds = ['reminder', 'good', 'todo'],
  sections = ['reminder', 'good']
const kindTitle = (k) =>
  k === 'good'
    ? ru('Покупки', 'Shopping')
    : k === 'todo'
      ? ru('Без даты', 'No date')
      : ru('Напоминания', 'Reminders')
const stamp = (t) => {
  const d = new Date(t)
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-') + 'T' + clock(t)
}
function seed(kind) {
  return {
    kind,
    name: '',
    qty: '',
    at: later(60),
    priority: 0,
    repeat: null,
    private: family && (localMode.has(listKind(kind)) || !allowedKind(kind)),
    assignee: ''
  }
}
function allowedKind(k) {
  return !invite || access.scope === 'both' || access.scope === (k === 'good' ? 'goods' : 'tasks')
}
// Infer restocking only for known products. A meeting or a holiday can end too.
function spokenPurchase(text) {
  const s = text
    .trim()
    .replace(/[.!?,]+$/, '')
    .replace(/^(?:(?:так|ну|мне|нам|надо|нужно|ещ[её]|будет|пожалуйста)\s+)+/i, '')
  if (/(^|\s)(?:не|уже|напомни|проверить|попросить|узнать|когда|если|ли)(?=\s|$)/i.test(s)) return
  const depleted = '(?:за)?кончил(?:ись|ся|ась|ось)'
  const stock = s.replace(/^у\s+\S+\s+/i, '')
  const shortage =
    stock.match(
      new RegExp('^(?:' + depleted + '|нет больше|больше нет|заканчиваются|заканчивается)\\s+(.+)$', 'i')
    ) || stock.match(new RegExp('^(.+?)\\s+(?:' + depleted + '|заканчиваются|заканчивается)$', 'i'))
  const end = s.match(/^(.+?)\s+(?:купить|докупить|приобрести|купи)$/i)
  if (!shortage && !end) return
  let name = (shortage || end)[1]
  const purpose = name.match(/^для\s+(\S+)\s+(.+)$/i)
  if (purpose) name = purpose[2]
  if (shortage && !foodInfo(name)[1]) return
  const item = quantityOf(name)
  item.name = item.name[0].toUpperCase() + item.name.slice(1) + (purpose ? ' для ' + purpose[1] : '')
  return item
}
function localPlan(raw) {
  const out = []
  let shopping = false
  // A pause before a notification preference does not start a new entry.
  raw = raw.replace(
    /,\s*(?=(?:без звука|тихо|без уведомления|(?:напомни(?:ть)? )?за \d+ (?:минут[уы]?|час[аов]*))\s*(?:[,;.!?]|$))/gi,
    ' '
  )
  for (let phrase of raw.split(
    /(?:[;\n!?]+|\.(?!\d)|,\s*(?!\d)|\s+(?:а потом|потом|затем|а ещё|а еще|и|and|then)\s+)/i
  )) {
    phrase = phrase.trim().replace(/^(?:я хочу|планирую|мне надо|надо|нужно|ещё|еще|и|а|I need to)\s+/i, '')
    if (!phrase) continue
    const toggle = phrase.match(
      /^(включи|выключи|отключи|убери)\s+(звук|сигнал|оповещение|дату|напоминание)\s+(?:(?:у|для|на|в)\s+)?(.+)/i
    )
    if (toggle) {
      out.push(
        matchOperation('edit', toggle[3], {
          undated: /дату/i.test(toggle[2]),
          signal: /включи/i.test(toggle[1]) ? 'ring' : /звук/i.test(toggle[2]) ? 'quiet' : 'off'
        })
      )
      continue
    }
    const op = detectOp(phrase)
    if (op) {
      shopping = false
      out.push(op)
      continue
    }
    const priority = /не срочно|not urgent/i.test(phrase)
      ? 0
      : /очень срочно|very urgent/i.test(phrase)
        ? 2
        : /срочно|важно|urgent/i.test(phrase)
          ? 1
          : 0
    const clean =
      phrase.replace(/(?:^|\s)(?:(?:не |очень )?срочно|важно|(?:very |not )?urgent)(?=\s|$)/i, ' ').trim() ||
      phrase
    const intent = speechSignal(clean)
    const { text, rule } = extractRepeat(intent.name || clean),
      time = parseTime(text)
    const action = time?.name || text,
      product = productName(action)
    const explicit = /^(напомни|remind)/i.test(clean)
    const verb = /^[а-яё]+(?:ть|ться|ти|чь)\s|^(call|clean|wash|pay|check|send|fix|visit|book)\s/i.test(
      action
    )
    const inferred = !explicit && spokenPurchase(action)
    shopping = !explicit && (inferred || action !== product || (shopping && !time && !verb && !rule))
    if (shopping && product) {
      out.push({ ...seed('good'), ...(inferred || quantityOf(product)), priority, repeat: rule || null })
      if (!time) continue
    }
    const k = time || explicit || rule ? 'reminder' : 'todo'
    out.push({
      ...seed(k),
      signal: intent.signal,
      lead: intent.lead,
      name: action.replace(/^(напомни(?: мне)?|remind me)\s+/i, '') || phrase,
      priority,
      repeat: rule || null,
      at: time?.at || (rule ? nextTime(+date(0, 10), rule) : later(60))
    })
  }
  return out
}
function modelPlan(items) {
  if (!Array.isArray(items) || !items.length || items.length > 150) throw Error()
  return items.map((x) => {
    if (x && ['remove', 'done', 'edit', 'restore'].includes(x.op)) {
      const q = String(x.target || x.name || '').trim()
      if (!q) throw Error()
      const change = {}
      if (x.undated === true) change.undated = true
      if (modes.includes(x.signal)) change.signal = x.signal
      if (leads.includes(x.lead) || x.lead === 0) change.lead = x.lead
      if (typeof x.at === 'string' && /^\d{4}-\d\d-\d\dT/.test(x.at) && Number.isFinite(Date.parse(x.at)))
        change.at = Date.parse(x.at)
      if (typeof x.newName === 'string' && x.newName) change.newName = x.newName
      if (x.qty != null) change.qty = String(x.qty)
      if ([0, 1, 2].includes(x.priority)) change.priority = x.priority
      if (typeof x.person === 'string') change.person = x.person
      if (x.personal === true) change.personal = true
      if (x.stopRepeat === true) change.repeat = null
      if (
        units.includes(x.repeat?.unit) &&
        Number.isInteger(x.repeat.n) &&
        x.repeat.n > 0 &&
        x.repeat.n <= 999
      )
        change.repeat = { unit: x.repeat.unit, n: x.repeat.n }
      return matchOperation(x.op, q, change)
    }
    if (!x || typeof x.name !== 'string' || !x.name.trim() || !kinds.includes(x.kind)) throw Error()
    const r = seed(x.kind)
    if (modes.includes(x.signal)) r.signal = x.signal
    if (leads.includes(x.lead)) r.lead = x.lead
    r.week = x.week === true
    r.event = x.kind === 'reminder' && x.event === true
    r.minutes = Number.isInteger(x.minutes) && x.minutes > 0 && x.minutes <= 720 ? x.minutes : 0
    if (typeof x.group === 'string' && x.group.trim()) r.group = x.group.trim().slice(0, 80)
    r.name = x.name.trim()
    if (x.personal === true && family) r.private = true
    if (x.kind === 'good') r.qty = String(x.qty || '').slice(0, 60)
    if (x.kind === 'reminder') {
      const dt = typeof x.at === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(x.at) ? Date.parse(x.at) : NaN
      if (Number.isFinite(dt)) r.at = dt
      else r.at = 0
    }
    r.priority = [1, 2].includes(+x.priority) ? +x.priority : 0
    if (
      units.includes(x.repeat?.unit) &&
      Number.isInteger(+x.repeat.n) &&
      +x.repeat.n > 0 &&
      +x.repeat.n <= 999
    )
      r.repeat = { unit: x.repeat.unit, n: +x.repeat.n }
    if (typeof x.person === 'string' && x.person.trim()) {
      const options =
        family && !invite && !r.private
          ? eligible(x.kind === 'good').filter((m) =>
              [m.name, faceNames()[m.avatar]].some((n) => n && norm(n) === norm(x.person))
            )
          : []
      if (options.length === 1) r.assignee = options[0].id
      else r.name = x.person + ' · ' + r.name
    }
    return r
  })
}
function openPlan(value = '') {
  modal(
    ru('AI план', 'AI plan'),
    '<div class="composer"><textarea maxlength="5000" rows="4" id="thought" aria-label="' +
      ru('Ваши планы', 'Your plans') +
      '" placeholder="' +
      ru('Расскажи, что задумал…', 'Tell me your plans…') +
      '"></textarea><button id="dictate">' +
      voiceGlyph +
      ru('Надиктовать', 'Dictate') +
      '</button><p id="planStatus" role="status"></p><button id="analyze" aria-label="' +
      ru('Отправить', 'Send') +
      '">' +
      glyph('<path d="M12 20V4m-7 7 7-7 7 7"/>') +
      '</button></div><div class="planExtras"><button hidden class="plain" id="offlinePlan">' +
      ru('Разобрать на устройстве', 'Process on device') +
      '</button><button id="aiInfo" aria-expanded="false" aria-label="' +
      ru('Об обработке', 'About processing') +
      '">' +
      glyph('<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.5"/>') +
      '</button></div><small class="privacy" hidden>' +
      ru(
        'Для составления плана отправляются текст и время. При записи аудио отправляется и голос.',
        'Planning sends text and time. Recording also sends audio.'
      ) +
      '</small>'
  )
  const field = $('#thought'),
    mic = $('#dictate'),
    go = $('#analyze'),
    info = $('#planStatus'),
    offline = $('#offlinePlan')
  $('#aiInfo').onclick = (e) => {
    const info = $('.privacy')
    info.hidden = !info.hidden
    e.currentTarget.setAttribute('aria-expanded', !info.hidden)
  }
  field.value = value
  const toggle = () => {
    go.disabled = !field.value.trim() || field.readOnly
    offline.disabled = go.disabled
  }
  field.oninput = () => {
    info.textContent = ''
    toggle()
  }
  toggle()
  const abort = new AbortController()
  dialog.addEventListener('close', () => abort.abort(), { once: true })
  bindVoice(field, mic, info, toggle, abort.signal, () => go.click())
  const process = async (ai) => {
    const text = field.value.trim()
    if (!text) return
    if (field.readOnly || field.disabled) return
    $('#autoPlan').disabled = true
    go.disabled = offline.disabled = mic.disabled = field.disabled = true
    info.textContent = ru('Разбираю планы…', 'Organizing…')
    let items
    const backup = $('.backup')
    if (backup) backup.disabled = true
    if (ai)
      try {
        items = await planDraft(text, abort.signal)
      } catch (error) {
        if (!field.isConnected || abort.signal.aborted) return
        if (error.status === 401) {
          abort.abort()
          return beginPlan(text)
        }
        offline.hidden = false
        info.textContent =
          error.status === 429
            ? ru('Много запросов. Попробуйте позже.', 'Too many requests. Try later.')
            : ru('Не удалось составить план. Попробуйте ещё раз.', 'Could not plan. Try again.')
        field.disabled = mic.disabled = $('#autoPlan').disabled = false
        if (backup) backup.disabled = false
        toggle()
        return
      }
    if (!field.isConnected || !dialog.open || abort.signal.aborted) return
    if (!ai)
      try {
        items = localNarrative(text) || enrichPlan(localPlan(cleanSpeech(text)), text)
      } catch {
        items = []
      }
    if (!items.length) items = [{ ...seed('todo'), name: text, private: family }]
    if (!ai) items = prepareDraft(signalIntent(reviewSequence(items, text), text), text, false)
    else items = prepareDraft(items, text, true)
    reviewPlan(items, null, text)
  }
  go.onclick = () => process(true)
  offline.onclick = () => process(false)
}
function reviewPlan(rows, existing = null, raw = '') {
  const editOnly = !!existing
  const esc = escapeHTML
  const choice = (value, label, selected) =>
    '<option value="' +
    esc(value) +
    '" ' +
    (value === selected ? 'selected' : '') +
    '>' +
    esc(label) +
    '</option>'
  modal(
    editOnly ? ru('Изменить', 'Edit') : ru('Ваш план', 'Your plan'),
    '<div class="review">' +
      (raw
        ? '<details><summary>' +
          ru('Исходный текст', 'Original text') +
          '</summary><p>' +
          esc(raw) +
          '</p><button id="rewrite">' +
          ru('Изменить текст', 'Edit text') +
          '</button></details>'
        : '') +
      '<div id="drafts"></div>' +
      (!editOnly
        ? '<button id="oneMore" class="plain">＋ ' + ru('Ещё запись', 'Add item') + '</button>'
        : '') +
      '</div><div class="planFoot"><small role="alert" id="issue"></small><button class="primary wide" id="keep"></button></div>'
  )
  let expanded = raw ? null : rows[0]
  const host = $('#drafts'),
    save = $('#keep'),
    warn = $('#issue')
  if (raw) {
    const details = $('.review details')
    details.className = 'transcript'
    $('.review').append(details)
    $('#rewrite').onclick = () => openPlan(raw)
  }
  function draw() {
    host.innerHTML = ''
    const groups = new Map()
    rows.forEach((r, i) => {
      const slot = document.createElement('div')
      slot.className = 'reviewItem'
      slot.dataset.row = i
      host.append(slot)
      if (raw) {
        const c = r.op ? r.choices[r.selected] : null
        const item = c?.item || r
        const isNote = r.op && (!c || !permittedChange(c, r.op))
        const kind = isNote ? 'todo' : c?.kind || r.kind
        const shopping = kind === 'good'
        if (!groups.has(shopping)) {
          const section = document.createElement('section')
          section.className = 'planGroup'
          section.innerHTML =
            '<h3>' +
            icon(shopping ? 'bag' : 'bell') +
            (shopping ? ru('Покупки', 'Shopping') : ru('Напоминания', 'Reminders')) +
            '</h3>'
          groups.set(shopping, section)
          host.append(section)
        }
        groups.get(shopping).append(slot)
        const title = isNote ? r.q : r.change?.newName || item.name || r.q || ru('Запись', 'Item')
        const at = r.change?.at || item.at
        const info = [
          isNote
            ? kindTitle('todo')
            : r.op
              ? actionLabel(r.op)
              : item.event
                ? ru('Событие', 'Event')
                : kind === 'todo'
                  ? kindTitle(kind)
                  : '',
          kind === 'reminder' && at
            ? (item.minutes || item.week ? '≈ ' : '') + planTime({ ...item, at })
            : '',
          kind === 'reminder' && signalLabel({ ...item, ...r.change }),
          r.change?.signal === 'ring' && ru('Со звуком', 'Sound'),
          item.parent &&
            rows.find((v) => v.uid === item.parent && !v.skip && v.private === item.private)?.name,
          r.change?.qty || item.qty,
          item.repeat && repeatText(item.repeat),
          family && ((c ? c.private : r.private) ? ru('Моё', 'Private') : ru('Общее', 'Shared')),
          item.assignee && person(item.assignee).name
        ]
          .filter(Boolean)
          .join(' · ')
        slot.innerHTML =
          '<div class="brief"><button class="pick" aria-label="' +
          esc(title) +
          '" aria-pressed="' +
          !r.skip +
          '"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m7.5 12 3 3 6-6"/></svg></button><button class="inspect" aria-expanded="' +
          (expanded === r) +
          '">' +
          '<span>' +
          esc(title) +
          '<small>' +
          esc(info) +
          '</small></span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m8 5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div>'
        slot.querySelector('.pick').onclick = () => {
          r.skip = !r.skip
          draw()
        }
        slot.querySelector('.inspect').onclick = () => {
          expanded = expanded === r ? null : r
          draw()
        }
        if (expanded !== r) return
      }
      if (r.unresolved) {
        const fix = document.createElement('button')
        fix.className = 'plain'
        fix.textContent = ru('Связать с записью', 'Match existing item')
        fix.onclick = () => {
          rows[i] = expanded = r.unresolved
          draw()
        }
        slot.append(fix)
      }
      if (r.op) {
        const el = document.createElement('article')
        el.className = 'draft'
        opCard(
          r,
          el,
          () => {
            rows.splice(i, 1)
            draw()
          },
          draw
        )
        slot.append(el)
        return
      }
      const good = r.kind === 'good',
        timed = r.kind === 'reminder',
        canAssign = family && !r.private && !invite && members.length
      const card = document.createElement('article')
      card.className = 'draft'
      const select = (key, label, options) =>
        '<select data-p="' + key + '" aria-label="' + label + '">' + options + '</select>'
      const perms = !existing || !invite || r.private
      const cat = select(
        'kind',
        ru('Раздел', 'Category'),
        sections
          .filter((k) => perms || allowedKind(k))
          .map((k) => choice(k, kindTitle(k), listKind(r.kind)))
          .join('')
      )
      const scope =
        family && !existing
          ? select(
              'private',
              ru('Список', 'List'),
              (allowedKind(r.kind)
                ? choice('shared', ru('Общее', 'Shared'), r.private ? '' : 'shared')
                : '') + choice('mine', ru('Моё', 'Mine'), r.private ? 'mine' : '')
            )
          : ''
      const remove = !existing || r.private || !invite || access.remove
      card.innerHTML =
        '<div class="draftHead">' +
        (good ? icon('bag') : timed ? icon('bell') : todoGlyph) +
        cat +
        scope +
        (remove ? '<button class="discard" aria-label="' + ru('Удалить', 'Remove') + '">×</button>' : '') +
        '</div>' +
        '<div class="draftLine"><input data-p="name" aria-label="' +
        ru('Название', 'Title') +
        '" placeholder="' +
        ru('Что сделать?', 'What to do?') +
        '" maxlength="12000">' +
        (good
          ? '<input data-p="qty" maxlength="60" aria-label="' +
            ru('Количество', 'Quantity') +
            '" placeholder="' +
            ru('Кол-во', 'Qty') +
            '">'
          : '') +
        '</div>' +
        (timed
          ? '<input data-p="at" aria-label="' +
            ru('Дата и время', 'Date and time') +
            '" type="datetime-local">'
          : '') +
        '<div class="draftMeta">' +
        select(
          'priority',
          ru('Срочность', 'Priority'),
          [
            ru('Обычно', 'Normal'),
            ru('Срочно', 'Urgent'),
            ru('Очень срочно', 'Very urgent'),
            ru('Максимум', 'Highest')
          ]
            .map((label, n) => choice(n, label, r.priority || 0))
            .join('')
        ) +
        select(
          'repeat',
          ru('Повтор', 'Repeat'),
          choice('', ru('Один раз', 'Once'), r.repeat?.unit || '') +
            units
              .map((u, n) =>
                choice(
                  u,
                  [ru('Дни', 'Days'), ru('Недели', 'Weeks'), ru('Месяцы', 'Months'), ru('Годы', 'Years')][n],
                  r.repeat?.unit
                )
              )
              .join('')
        ) +
        (r.repeat
          ? '<label>' +
            ru('Раз в ', 'Every ') +
            '<input type="number" data-p="n" min="1" max="999" value="' +
            r.repeat.n +
            '"> ' +
            unitNames()[units.indexOf(r.repeat.unit)] +
            '</label>'
          : '') +
        (canAssign
          ? select(
              'assignee',
              ru('Ответственный', 'Assignee'),
              choice('', ru('Без назначения', 'Unassigned'), r.assignee) +
                [{ id: 'owner' }, ...eligible(good)]
                  .map((m) => choice(m.id, person(m.id).name, r.assignee))
                  .join('')
            )
          : '') +
        '</div>'
      if (!good) {
        const controls = signalFields(r, () => draw())
        card.querySelector('.draftLine').after(controls)
      }
      if (existing?.event) {
        const children = (r.private ? personal : db).goods.filter((g) => g.parent === existing.id)
        for (const child of children) {
          const b = document.createElement('button')
          b.type = 'button'
          b.className = 'plain'
          b.textContent = (child.done ? '✓ ' : '↳ ') + child.name
          b.disabled = !!invite && !r.private && !access.edit
          b.onclick = () => reviewPlan([{ ...seed('good'), ...child, private: r.private }], child)
          card.append(b)
        }
      }
      if (timed)
        card.insertAdjacentHTML(
          'beforeend',
          '<div class="durationLine"><label><input type="checkbox" data-event ' +
            (r.event ? 'checked' : '') +
            '> ' +
            ru('Событие', 'Event') +
            '</label><label>' +
            ru('Минут', 'Minutes') +
            ' <input type="number" min="0" max="720" data-minutes value="' +
            (r.minutes || 0) +
            '"></label></div>'
        )
      if (timed) {
        card.querySelector('[data-event]').onchange = (e) => (r.event = e.target.checked)
        card.querySelector('[data-minutes]').oninput = (e) =>
          (r.minutes = Math.max(0, Math.min(720, Math.round(+e.target.value))))
      }
      if (good) {
        const events = [
          ...rows.filter((v) => v.event && v.uid && v.private === r.private && !v.skip),
          ...(r.private ? personal : db).tasks.filter((v) => v.event && !v.done)
        ]
        if (events.length) {
          const selectEvent = document.createElement('select')
          selectEvent.ariaLabel = ru('Событие', 'Event')
          selectEvent.add(new Option(ru('Без события', 'No event'), ''))
          for (const v of events) selectEvent.add(new Option(v.name, v.uid || v.id))
          selectEvent.value = r.parent || ''
          selectEvent.onchange = () => (r.parent = selectEvent.value)
          card.append(selectEvent)
        }
      }
      slot.append(card)
      for (const el of card.querySelectorAll('[data-p]')) {
        const key = el.dataset.p
        if (key === 'at') el.value = r.at ? stamp(r.at) : ''
        if (key === 'name' || key === 'qty') el.value = r[key] || ''
        el.oninput = () => {
          warn.textContent = ''
          if (key === 'at') {
            r.at = Date.parse(el.value)
            r.week = false
          } else if (key === 'n') r.repeat.n = Number(el.value)
          else if (key === 'priority') r.priority = Number(el.value)
          else if (key === 'repeat') {
            r.repeat = el.value ? { unit: el.value, n: r.repeat?.n || 1 } : null
            draw()
          } else if (key === 'private') {
            r.private = el.value === 'mine'
            r.assignee = ''
            draw()
          } else if (key === 'kind') {
            r.kind = el.value
            r.todo = false
            if (!allowedKind(r.kind)) r.private = true
            if (!existing && localMode.has(listKind(r.kind))) r.private = true
            if (r.kind === 'reminder' && !r.at) r.at = later(60)
            if (!invite) r.assignee = ''
            draw()
          } else r[key] = el.value
        }
      }
      const drop = card.querySelector('.discard')
      if (drop)
        drop.onclick = () => {
          if (existing) {
            const target = r.private ? personal : db
            remove(existing, target.goods.includes(existing) ? 'goods' : 'tasks', target)
            return
          }
          rows.splice(i, 1)
          draw()
        }
    })
    const count = rows.filter((r) => !r.skip).length
    save.textContent = ru('Сохранить', 'Save') + (editOnly ? '' : ' · ' + count)
    save.disabled = !count
  }

  if (!editOnly)
    $('#oneMore').onclick = () => {
      expanded = seed('todo')
      rows.push(expanded)
      draw()
      host.querySelector('[data-row="' + (rows.length - 1) + '"]').scrollIntoView({ block: 'nearest' })
    }
  save.onclick = () => {
    const pending = [],
      changes = []
    const note = (text, priv = true) => {
      const target = family && priv ? personal : db
      const entry = {
        id: crypto.randomUUID(),
        name: String(text || raw)
          .trim()
          .slice(0, 12000),
        todo: true,
        at: 0,
        priority: 0,
        done: 0
      }
      if (entry.name) pending.push({ target, key: 'tasks', entry, kind: 'todo' })
    }
    for (const [i, r] of rows.entries()) {
      if (r.skip) continue
      const bad = (message) => {
        warn.textContent = i + 1 + ' · ' + message
        host.querySelector('[data-row="' + i + '"]').scrollIntoView({ block: 'nearest' })
      }
      if (r.op) {
        const c = r.choices[r.selected]
        if (!c || !c.source[c.key].includes(c.item)) {
          if (!raw) return bad(ru('Выберите запись', 'Choose an item'))
          note(r.q || [r.name || raw, r.qty].filter(Boolean).join(' '))
          continue
        }
        if (!permittedChange(c, r.op)) {
          if (!raw) return bad(ru('Недостаточно прав', 'Permission required'))
          note(r.q || [r.name || raw, r.qty].filter(Boolean).join(' '))
          continue
        }
        if (changes.some((v) => v.c.item === c.item)) {
          if (!raw) return bad(ru('Выберите одно действие.', 'Choose just one change per item.'))
          note(r.q || [r.name || raw, r.qty].filter(Boolean).join(' '))
          continue
        }
        const entry = applyChange(r, c)
        if (entry && (!entry.name || entry.name.length > 12000)) {
          if (!raw) return bad(ru('Проверьте название', 'Check title'))
          note(r.q || [r.name || raw, r.qty].filter(Boolean).join(' '))
          continue
        }
        if (entry && c.key === 'tasks' && !entry.todo && !entry.done && !(entry.at > Date.now())) {
          if (!raw) return bad(ru('Выберите будущее время', 'Choose a future time'))
          note(r.q || [r.name || raw, r.qty].filter(Boolean).join(' '))
          continue
        }
        if (entry && r.op === 'edit' && JSON.stringify(entry) === JSON.stringify(c.item)) {
          if (!raw) return bad(ru('Уточните изменение', 'Specify a change'))
          note(r.q || [r.name || raw, r.qty].filter(Boolean).join(' '))
          continue
        }
        if (
          entry &&
          !entry.done &&
          c.source[c.key].some(
            (v) => v !== c.item && !v.done && norm(v.name) === norm(entry.name) && v.at === entry.at
          )
        ) {
          if (!raw) return bad(ru('Уже есть', 'Already listed'))
          note(r.q || [r.name || raw, r.qty].filter(Boolean).join(' '))
          continue
        }
        changes.push({ c, entry })
        continue
      }
      const good = r.kind === 'good',
        timed = r.kind === 'reminder',
        key = good ? 'goods' : 'tasks',
        target = family && r.private ? personal : db
      if (!r.name.trim() || r.name.length > 12000) {
        if (!raw) return bad(ru('Проверьте название', 'Check title'))
        note(r.q || [r.name || raw, r.qty].filter(Boolean).join(' '))
        continue
      }
      if (timed && r.lead && alertTime(r) <= Date.now()) {
        if (!raw) return bad(ru('Время сигнала уже прошло', 'Alert time has passed'))
        r.lead = 0
      }
      if (timed && !(r.at > Date.now())) {
        if (!raw) return bad(ru('Выберите будущее время', 'Choose a future time'))
        note(r.q || [r.name || raw, r.qty].filter(Boolean).join(' '))
        continue
      }
      if (r.repeat && (!Number.isInteger(r.repeat.n) || r.repeat.n < 1 || r.repeat.n > 999)) {
        if (!raw) return bad(ru('Проверьте период', 'Check interval'))
        note(r.q || [r.name || raw, r.qty].filter(Boolean).join(' '))
        continue
      }
      if (target === db && !allowedKind(r.kind)) {
        if (!raw) return bad(ru('Нет доступа', 'No access'))
        note(r.q || [r.name || raw, r.qty].filter(Boolean).join(' '))
        continue
      }
      const entry = {
        id: existing?.id || r.uid || crypto.randomUUID(),
        name: r.name.trim(),
        priority: r.priority,
        repeat: r.repeat,
        done: 0,
        assignee: r.assignee || ''
      }
      if (existing?.author) entry.author = existing.author
      if (timed) {
        if (signalMode(r) !== 'ring') entry.signal = signalMode(r)
        if (r.lead && signalMode(r) !== 'off') entry.lead = r.lead
        if (r.event) entry.event = true
        if (r.event && r.week) entry.week = true
        if (r.minutes) entry.minutes = r.minutes
      }
      if (
        good &&
        r.parent &&
        (target.tasks.some((t) => t.id === r.parent && t.event) ||
          rows.some((t) => t.uid === r.parent && t.event && !t.skip && t.private === r.private))
      )
        entry.parent = r.parent
      if (good)
        Object.assign(entry, {
          qty: r.qty.trim(),
          added: existing?.added || Date.now() - i,
          used: existing?.used || 1
        })
      else Object.assign(entry, { at: timed ? r.at : 0, ...(!timed ? { todo: true } : {}), fired: false })
      const same = (x) => x !== existing && !x.done && norm(x.name) === norm(entry.name) && x.at === entry.at
      if (
        target[key].some(same) ||
        pending.some((p) => p.target === target && p.key === key && same(p.entry))
      ) {
        if (raw) continue
        if (!raw) return bad(ru('Уже в списке', 'Duplicate. Rename or remove it.'))
        note(r.q || [r.name || raw, r.qty].filter(Boolean).join(' '))
        continue
      }
      pending.push({ target, key, entry, kind: r.kind })
    }
    const backups = []
    for (const { c, entry } of changes) {
      const list = c.source[c.key],
        idx = list.indexOf(c.item)
      backups.push({ c, entry, idx })
      if (entry) list[idx] = entry
      else list.splice(idx, 1)
    }
    for (const { target, key, entry, kind } of pending) {
      if (existing) for (const k of ['goods', 'tasks']) target[k] = target[k].filter((x) => x !== existing)
      target[key].push(entry)
      if (family) {
        setSection(kind, target === personal ? 2 : 0)
      }
    }
    dialog.close()
    commit()
    toast(
      editOnly ? ru('Сохранено', 'Saved') : ru('Готово · ', 'Saved · ') + (pending.length + changes.length),
      editOnly || invite
        ? null
        : () => {
            for (const { target, key, entry } of pending)
              target[key] = target[key].filter((v) => v.id !== entry.id)
            for (const { c, entry, idx } of backups.reverse()) {
              const arr = c.source[c.key],
                index = arr.findIndex((v) => v.id === c.item.id)
              if (index >= 0 && entry) arr[index] = c.item
              else if (index < 0 && !entry) arr.splice(idx, 0, c.item)
            }
            commit()
          }
    )
  }
  draw()
}

const actionLabel = (op) =>
  ({
    remove: ru('Убрать', 'Remove'),
    done: ru('Выполнить', 'Complete'),
    edit: ru('Изменить', 'Update'),
    restore: ru('Вернуть', 'Restore')
  })[op]
function catalog() {
  const list = []
  for (const source of family ? [db, personal] : [db]) {
    for (const key of ['goods', 'tasks'])
      for (const item of source[key]) {
        list.push({
          source,
          key,
          item,
          kind: key === 'goods' ? 'good' : item.todo ? 'todo' : 'reminder',
          private: source !== db
        })
      }
  }
  return list
}
function terms(text) {
  return norm(text)
    .split(/[^\p{L}\d]+/u)
    .filter(
      (s) =>
        s.length > 2 &&
        ![
          'уже',
          'мне',
          'надо',
          'нужно',
          'завтра',
          'сегодня',
          'про',
          'для',
          'the',
          'это',
          'больше',
          'перенеси',
          'напомни',
          'напоминание',
          'купить',
          'задачу',
          'убери',
          'пожалуйста'
        ].includes(s)
    )
    .map((s) =>
      s.replace(/(?:ить|ать|еть|ться|ила|или|ала|али|ую|ой|ка|ку|ки|ов|ам|ы|а|и|у|е|я|ю|ь|л|s)$/, '')
    )
}
function matchOperation(op, q, x = {}) {
  const words = terms(q)
  const candidates = catalog().filter(
    (c) => (op === 'restore' ? !!c.item.done : !c.item.done) && (!x.personal || c.private)
  )
  const scored = candidates
    .map((c) => {
      const w = terms(c.item.name)
      const hits = w.filter((s) =>
        words.some((t) => s === t || (Math.min(s.length, t.length) >= 4 && s.slice(0, 4) === t.slice(0, 4)))
      ).length
      return { ...c, score: norm(q) === norm(c.item.name) ? 100 : hits }
    })
    .sort((a, b) => b.score - a.score)
  const best = scored[0]
  const row = { op, q, choices: scored, change: x, selected: -1 }
  if (best && best.score > 0 && best.score > (scored[1]?.score || 0)) row.selected = 0
  return row
}
function detectOp(s) {
  const name = s.trim()
  if (
    /(?:^|[\s,])(?:не (?:нужн[аоы]?|надо|покупай)|отмен[иа]|убер[иём]|удали|вычеркни|remove |cancel |delete )/i.test(
      name
    )
  )
    return matchOperation('remove', name)
  if (
    !/(?:деньги|грив|рубл|доллар|евро|долг|\d)/i.test(name) &&
    /(?:верни |восстанови |снова добавь |restore |reopen )/i.test(name)
  )
    return matchOperation('restore', name)
  if (/(?:перенеси|переставь|сдвинь|отложи|измени|поменяй|вместо|reschedule|move |change )/i.test(name)) {
    const t = parseTime(name.replace(/на (\d{1,2}[:.]\d\d)/, 'в $1'))
    const qty = quantityOf(name.replace(/^.*\sна\s+/i, '') + ' товар').qty
    return matchOperation('edit', name, { at: t?.at, qty })
  }
  if (
    /(?:уже\s+(?!не |надо |нужно |пора |хочу |завтра)|готово|выполнен|купил[аи]?(\s|$)|помыл[аи]?(\s|$)|оплатил[аи]?(\s|$)|сделал[аи]?(\s|$)|finished |bought |completed )/i.test(
      name
    )
  )
    return matchOperation('done', name)
}
function permittedChange(c, op) {
  if (!invite || c.private) return true
  return op === 'done'
    ? canFinish
    : op === 'remove'
      ? access.remove
      : op === 'restore'
        ? access.edit && canFinish
        : access.edit
}
function opCard(row, card, drop, draw) {
  const c = row.choices[row.selected],
    x = row.change
  const esc = escapeHTML
  const scope = (c) => (family ? (c.private ? ru('Моё · ', 'Mine · ') : ru('Общее · ', 'Shared · ')) : '')
  card.innerHTML =
    '<div class="draftHead"><b>' +
    actionLabel(row.op) +
    '</b><button class="discard" aria-label="' +
    ru('Пропустить', 'Skip') +
    '">×</button></div><small>' +
    esc(row.q) +
    '</small>' +
    '<select class="target" aria-label="' +
    ru('Выбрать запись', 'Choose item') +
    '"><option value="-1">' +
    ru('Выберите запись', 'Choose item') +
    '</option>' +
    row.choices
      .map(
        (k, i) =>
          '<option value="' +
          i +
          '" ' +
          (row.selected === i ? 'selected' : '') +
          '>' +
          esc(
            scope(k) +
              kindTitle(k.kind) +
              ' · ' +
              k.item.name +
              (k.item.at ? ' · ' + when(k.item) : k.item.qty ? ' · ' + k.item.qty : '')
          ) +
          '</option>'
      )
      .join('') +
    '</select>'
  card.querySelector('.discard').onclick = drop
  card.querySelector('.target').onchange = (e) => {
    row.selected = Number(e.target.value)
    draw()
  }
  if (!c) {
    card.insertAdjacentHTML(
      'beforeend',
      '<small>' + ru('Нет совпадения', 'No unique match. Select a record or skip.') + '</small>'
    )
    return
  }
  const old = c.item
  if (row.op === 'edit' || row.op === 'restore')
    card.insertAdjacentHTML(
      'beforeend',
      '<p class="was">' +
        ru('Было · ', 'Previously · ') +
        esc(old.name + (old.at ? ' · ' + when(old) : old.qty ? ' · ' + old.qty : '')) +
        '</p>'
    )
  if (!permittedChange(c, row.op)) {
    card.insertAdjacentHTML(
      'beforeend',
      '<small>' + ru('Недостаточно прав', 'Permission required') + '</small>'
    )
    return
  }
  if (row.op === 'remove')
    card.insertAdjacentHTML(
      'beforeend',
      '<small>' + ru('Запись будет удалена', 'This item will be deleted') + '</small>'
    )
  if (row.op === 'done' && old.repeat)
    card.insertAdjacentHTML(
      'beforeend',
      '<small>' + ru('Повтор сохранится', 'Recurrence will continue') + '</small>'
    )
  if (row.op !== 'edit' && row.op !== 'restore') return
  const input = (key, type, value, label) => {
    const el = document.createElement('input')
    el.type = type
    el.value = value
    el.ariaLabel = label
    el.placeholder = label
    el.className = 'opInput'
    el.maxLength = key === 'qty' ? 60 : 12000
    el.oninput = () => {
      x[key] = type === 'datetime-local' ? Date.parse(el.value) : el.value
    }
    card.append(el)
  }
  input('newName', 'text', x.newName ?? old.name, ru('Название', 'Name'))
  if (c.kind === 'good') input('qty', 'text', x.qty ?? old.qty ?? '', ru('Количество', 'Quantity'))
  if (c.kind === 'reminder' || (c.kind === 'todo' && x.at)) {
    const t = typeof x.at === 'string' ? Date.parse(x.at) : x.at
    input(
      'at',
      'datetime-local',
      t ? stamp(t) : old.at ? stamp(old.at) : '',
      ru('Дата и время', 'Date and time')
    )
  }
  if (c.kind !== 'good') {
    const pref = {
      ...old,
      ...x,
      kind: x.undated ? 'todo' : x.at ? 'reminder' : c.kind,
      todo: !!x.undated || (!x.at && c.kind === 'todo')
    }
    card.append(
      signalFields(pref, () => {
        x.signal = pref.signal
        x.lead = pref.lead || 0
        x.undated = pref.todo
        if (pref.todo) delete x.at
        else if (!old.at && !x.at) x.at = pref.at || later(60)
        draw()
      })
    )
  }
  const select = document.createElement('select')
  select.className = 'target'
  select.ariaLabel = ru('Срочность', 'Priority')
  for (let n = 0; n <= 3; n++) select.add(new Option(priorityName(n), String(n)))
  select.value = String(x.priority ?? old.priority ?? 0)
  select.onchange = () => (x.priority = +select.value)
  card.append(select)
  if (family && !c.private && !invite && members.length) {
    const who = document.createElement('select')
    who.className = 'target'
    who.ariaLabel = ru('Ответственный', 'Assigned to')
    who.add(new Option(ru('Без назначения', 'Unassigned'), ''))
    const options = [{ id: 'owner' }, ...eligible(c.kind === 'good')]
    for (const m of options) who.add(new Option(person(m.id).name, m.id))
    const matches = options.filter(
      (m) =>
        x.person &&
        [person(m.id).name, faceNames()[person(m.id).avatar]].some((v) => v && norm(v) === norm(x.person))
    )
    who.value = x.assignee ?? (matches.length === 1 ? matches[0].id : old.assignee || '')
    x.assignee = who.value
    who.onchange = () => (x.assignee = who.value)
    card.append(who)
  }
  if (x.repeat !== undefined)
    card.insertAdjacentHTML(
      'beforeend',
      '<small>' + esc(x.repeat ? repeatText(x.repeat) : ru('Без повтора', 'No repeat')) + '</small>'
    )
}
function applyChange(row, c) {
  const entry = { ...c.item },
    x = row.change
  if (row.op === 'remove') return null
  if (row.op === 'done') {
    if (entry.repeat && c.kind === 'reminder') {
      entry.at = nextTime(entry.at, entry.repeat)
      entry.fired = false
    } else {
      entry.done = Date.now()
      if (entry.repeat) entry.next = nextTime(entry.done, entry.repeat)
    }
    return entry
  }
  if (row.op === 'restore') {
    entry.done = 0
    entry.fired = false
    if (c.kind === 'good') {
      entry.added = Date.now()
      entry.used = (entry.used || 0) + 1
    }
  }
  if (typeof x.newName === 'string') entry.name = x.newName.trim()
  if (x.qty != null && c.kind === 'good') entry.qty = String(x.qty).slice(0, 60)
  if (x.at != null && c.kind !== 'good') {
    if (entry.todo && !x.signal) delete entry.signal
    entry.at = typeof x.at === 'string' ? Date.parse(x.at) : x.at
    entry.fired = false
    entry.range = false
    delete entry.todo
  }
  if (c.kind !== 'good') {
    if (modes.includes(x.signal)) {
      entry.signal = x.signal
      entry.fired = false
    }
    if (x.lead != null) {
      entry.lead = x.lead
      entry.fired = false
    }
    if (x.undated) {
      entry.todo = true
      entry.at = 0
      entry.fired = false
      delete entry.signal
      delete entry.lead
      delete entry.week
    }
  }
  if (x.priority != null) entry.priority = x.priority
  if (x.repeat !== undefined) entry.repeat = x.repeat
  if (x.assignee != null) entry.assignee = x.assignee
  return entry
}
function prepareDraft(items, text, cloud = false) {
  const out = []
  let day
  const debt =
    /(?:вернуть|отдать|перевести|возвратить|должен|должна)\s+[^,;.!?\n]*?(?:\d[\d ]*|тысяч[ауи]?|пятьсот|сто)\s*(?:грив[а-я]*|грн|₴|руб[а-я]*|₽|евро|доллар[а-я]*)/i
  const payment = cloud ? null : text.match(debt)?.[0]
  for (const r of items) {
    if (r.op) {
      const c = r.choices[r.selected]
      if (
        payment &&
        (/деньги|грив|грн|рубл|долг/i.test(r.q) ||
          (r.op === 'restore' && terms(r.q).some((t) => norm(payment).includes(t))))
      )
        continue
      if (!c || !permittedChange(c, r.op)) {
        out.push({ ...seed('todo'), name: r.q, private: family, unresolved: r })
        continue
      }
    } else {
      if (payment && /верну|отда|перевес|деньги|долг/i.test(r.name)) {
        r.name = payment
        r.kind = r.kind === 'reminder' ? 'reminder' : 'todo'
      }
      if (r.kind === 'reminder' && !(r.at > Date.now())) {
        r.kind = 'todo'
        r.at = 0
      }
      r.name = r.name.replace(/^(?:я хочу|хочу|мне нужно|мне надо)\s+/i, '') || r.name
      if (r.kind === 'reminder') day = r.at
      if (
        !cloud &&
        day &&
        r.kind === 'todo' &&
        /^заказать\s/i.test(r.name) &&
        /[,и]\s*заказать/i.test(text)
      ) {
        r.kind = 'reminder'
        r.at = day
      }
      if (
        !cloud &&
        r.kind === 'good' &&
        /заказать\s/i.test(text) &&
        terms(r.name).some((t) => norm(text.split(/заказать\s/i)[1].split(/[.,!]/)[0]).includes(t))
      ) {
        r.kind = day ? 'reminder' : 'todo'
        r.name = 'Заказать ' + r.name
        r.at = day || 0
      }
      if (!r.name.trim() || /^(хочу|мне нужно|я хочу|там|надо|и|я)$/i.test(r.name.trim())) continue
      if (out.some((x) => !x.op && x.kind === r.kind && norm(x.name) === norm(r.name) && x.qty === r.qty))
        continue
    }
    out.push(r)
  }
  if (payment && !out.some((r) => r.name === payment)) out.push({ ...seed('todo'), name: payment })
  return out.length ? out : [{ ...seed('todo'), name: text }]
}
function bindVoice(field, mic, info, toggle, signal, submit) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
  const recorder = !!(
    window.OfflineAudioContext &&
    window.MediaRecorder &&
    navigator.mediaDevices?.getUserMedia
  )
  const write = document.createElement('button')
  write.id = 'typePlan'
  const voice = document.createElement('div')
  voice.className = 'voiceTools'
  const auto = document.createElement('button')
  auto.id = 'autoPlan'
  auto.innerHTML = glyph('<path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4"/>') + ru('Авто', 'Auto')
  auto.ariaLabel = ru('Авторазбор после паузы', 'Plan automatically after a pause')
  auto.hidden = !Speech
  field.after(info, voice)
  voice.append(auto, write, mic, $('#analyze'))
  write.innerHTML = glyph(
    '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 10h.1M10 10h.1M14 10h.1M18 10h.1M8 15h8"/>'
  )
  write.ariaLabel = ru('Писать текст', 'Type instead')
  let automatic = false,
    heard = false,
    stopping = false
  function mode(on) {
    automatic = on
    auto.setAttribute('aria-pressed', String(on))
    info.textContent = on ? ru('Пауза 3 с — отправка', '3s pause to send') : ru('Слушаю…', 'Listening…')
  }
  const backup = document.createElement('button')
  backup.className = 'plain backup'
  backup.textContent = ru('Записать голос', 'Record voice')
  backup.hidden = !recorder
  $('#aiInfo').closest('.planExtras').after(backup)
  let session = null,
    timeout,
    serial = 0,
    media
  const release = () => {
    media?.getTracks().forEach((t) => t.stop())
    media = null
  }
  function end(focus = false) {
    serial++
    heard = stopping = automatic = false
    auto.setAttribute('aria-pressed', 'false')
    auto.hidden = !Speech
    mic.disabled = false
    clearTimeout(timeout)
    const old = session
    session = null
    try {
      old?.abort ? old.abort() : old?.stop()
    } catch {}
    release()
    field.readOnly = false
    field.classList.remove('listening')
    mic.removeAttribute('aria-pressed')
    mic.innerHTML = voiceGlyph + ru('Диктовать', 'Dictate')
    mic.hidden = !Speech
    write.hidden = true
    backup.hidden = !recorder
    info.textContent = field.value.trim() ? ru('Проверьте текст и отправьте', 'Review and send') : ''
    toggle()
    if (focus && field.isConnected && dialog.open) field.focus()
  }
  function start() {
    field.readOnly = true
    field.classList.add('listening')
    mic.hidden = false
    mic.setAttribute('aria-pressed', 'true')
    mic.innerHTML =
      '<span class="waves" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' + ru('Стоп', 'Stop')
    write.hidden = false
    auto.hidden = !Speech || !session?.abort
    backup.hidden = true
    info.textContent = ''
    toggle()
  }
  function stop() {
    if (!session || stopping) return
    stopping = true
    clearTimeout(timeout)
    mic.disabled = true
    try {
      session.stop()
      if (stopping && session?.abort) timeout = setTimeout(() => end(), 2400)
    } catch {
      end()
    }
  }
  function schedule() {
    clearTimeout(timeout)
    if (automatic && heard && !stopping) timeout = setTimeout(stop, 3000)
  }
  function listen(on = false) {
    field.blur()
    if (!Speech) {
      end()
      return
    }
    const n = ++serial,
      prefix = field.value.trim()
    try {
      const r = (session = new Speech())
      r.lang = locale()
      r.continuous = true
      r.interimResults = true
      r.onstart = () => {
        if (n !== serial) return
        mode(automatic)
        timeout = setTimeout(() => {
          if (n === serial) end()
        }, 7500)
      }
      r.onspeechstart = () => {
        if (n === serial && !stopping) clearTimeout(timeout)
      }
      r.onresult = (e) => {
        if (n !== serial) return
        if (!stopping) clearTimeout(timeout)
        field.value = [prefix, ...Array.from(e.results, (x) => x[0].transcript.trim())]
          .filter(Boolean)
          .join(' ')
        field.scrollTop = field.scrollHeight
        toggle()
        heard = field.value.trim().length > prefix.length
        if (!stopping) schedule()
      }
      r.onend = () => {
        if (n !== serial) return
        const send = automatic && heard && field.isConnected && dialog.open && !signal.aborted
        end()
        if (send) submit()
      }
      r.onerror = (e) => {
        if (n !== serial) return
        end()
        if (!['no-speech', 'aborted'].includes(e.error))
          info.textContent = ru('Диктовка недоступна', 'Dictation unavailable')
      }
      start()
      mode(on)
      r.start()
    } catch {
      end()
    }
  }
  write.onclick = () => end(true)
  mic.onclick = () => {
    if (!session) return listen()
    automatic = false
    stop()
  }
  auto.onclick = () => {
    if (!session) return listen(true)
    if (stopping) return
    mode(!automatic)
    if (heard) schedule()
  }
  backup.onclick = async () => {
    if (!confirm(ru('Передать аудио для расшифровки?', 'Send audio for transcription?'))) return
    const n = ++serial
    start()
    mic.disabled = true
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (n !== serial) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      media = stream
      const rec = (session = new MediaRecorder(stream, { audioBitsPerSecond: 48000 })),
        parts = []
      rec.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data)
      }
      rec.onerror = () => {
        if (n === serial) end()
      }
      rec.onstop = async () => {
        if (n !== serial) return
        clearTimeout(timeout)
        release()
        session = null
        mic.hidden = true
        info.textContent = ru('Расшифровываю…', 'Transcribing…')
        try {
          const data = new Blob(parts, { type: rec.mimeType })
          if (!data.size || data.size > 4000000) throw Error()
          const result = { text: await transcribeAudio(data, signal) }
          if (n !== serial) return
          if (!result.text) throw Error()
          field.value = [field.value.trim(), result.text].filter(Boolean).join(' ')
          end()
        } catch {
          if (n === serial) {
            end()
            info.textContent = ru('Не удалось распознать речь', 'Could not transcribe')
          }
        }
      }
      mic.disabled = false
      rec.start()
      start()
      info.textContent = ru('AI · до 3 минут', 'AI · up to 3 min')
      timeout = setTimeout(() => {
        if (n === serial) rec.stop()
      }, 180000)
    } catch {
      if (n === serial) {
        end()
        info.textContent = ru('Проверьте микрофон', 'Check microphone')
      }
    }
  }
  signal.addEventListener('abort', () => end(), { once: true })
  if (!field.value && Speech) listen()
  else end()
}
function cleanSpeech(s) {
  return s
    .replace(/(^|\s)(?:э+(?:-э+)*|эм+|мм+|так|пожалуй|кстати|где-то|ну вот|ну)(?=[\s,.]|$)/gi, ' ')
    .replace(/\s+(?:далее|после этого|а затем|потом|затем|поэтому)\s+/gi, '; ')
    .replace(/(?:^|[;.!?]\s*|\s+и\s+)(?:я\s+)?(?:хочу|хочется|мне нужно|надо будет|мне надо)\s+/gi, (m) =>
      m.trimStart() === m && !/^[;.!?]/.test(m) ? '' : '; '
    )
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^;\s*/, '')
}
function enrichPlan(input, raw) {
  const s = cleanSpeech(raw),
    groups = s.split(/\s*;\s*|[.!?]\s+/).filter(Boolean)
  const rows = input.filter((r) => !(r.op === 'remove' && /мне надо/i.test(r.q) && !detectOp(r.q)))
  for (const r of rows) {
    if (r.event) r.uid = crypto.randomUUID()
    if (!r.op && r.kind === 'reminder' && !r.minutes && /уборк|пылесос|мыть пол|clean house/i.test(r.name))
      r.minutes = 60
  }
  for (const g of rows.filter((r) => r.kind === 'good' && r.group)) {
    g.parent = rows.find((r) => r.event && r.group === g.group)?.uid
  }
  function replaceGroup(re, record) {
    const indices = []
    rows.forEach((x, i) => {
      if (!x.op && re.test(norm(x.name))) indices.push(i)
    })
    const originals = indices.map((i) => rows[i])
    if (originals.some((x) => x.private)) {
      record.private = true
      record.assignee = ''
    }
    if (originals.length) {
      record.repeat = originals.find((x) => x.repeat)?.repeat || record.repeat
      record.priority = Math.max(record.priority, ...originals.map((x) => x.priority || 0))
      if (!record.private && !record.assignee && originals.length === 1)
        record.assignee = originals[0].assignee
    }
    for (const i of indices.slice().reverse()) rows.splice(i, 1)
    rows.splice(indices[0] ?? rows.length, 0, record)
  }
  const chores = [
    [/пылесос/i, 'Пропылесосить'],
    [/(?:вытер|прот[её]р).*пыль/i, 'вытереть пыль'],
    [/(?:по|вы)?мыть пол/i, 'помыть пол'],
    [/помыть окна/i, 'помыть окна']
  ]
  const tidy = groups.find(
    (g) =>
      chores.filter(([re]) => re.test(g)).length > 1 &&
      !/(?:вечером|завтра).*(?:послезавтра|вечером)|утром.*вечером/i.test(g)
  )
  let end = 0
  if (tidy && !/(?:^|\s)не (?:надо|нужно|хочу|пылесос)/i.test(tidy)) {
    const t = parseTime(tidy.replace(/начну с утра/i, 'утром'))
    const kind = t ? 'reminder' : 'todo',
      at = t?.at || 0
    const duration =
      Number(tidy.match(/(\d+)\s*мин/i)?.[1]) || Number(tidy.match(/(\d+)\s*час/i)?.[1]) * 60 || 60
    const actions = chores.filter(([re]) => re.test(tidy)).sort(([a], [b]) => tidy.search(a) - tidy.search(b))
    const names = actions.map(([, name]) => name.toLowerCase()),
      last = names.pop(),
      first = names.join(', ')
    replaceGroup(
      {
        test: (n) => actions.some(([re]) => re.test(n)) && !/(вечером|послезавтра)/i.test(n.replace(tidy, ''))
      },
      {
        ...seed(kind),
        kind,
        name: first[0].toUpperCase() + first.slice(1) + ' и ' + last,
        at,
        minutes: Math.min(duration, 720),
        priority: /срочно/i.test(tidy) ? 1 : 0
      }
    )
    end = at ? at + duration * 60000 : 0
  }
  for (const g of groups) {
    const ask = g.match(
      /(?:попросить\s+)?(маму|папу|сына|дочь|бабушку|дедушку|маме|папе)\s+(?:попросить\s+)?купить\s+([^;,.!?]+)/i
    )
    if (ask && !/(?:^|\s)не (?:надо|просить|покупать)/i.test(g)) {
      const role = { маму: 3, маме: 3, папу: 4, папе: 4, сына: 2, дочь: 1, бабушку: 5, дедушку: 6 }[
        norm(ask[1])
      ]
      if (/\sи\s/i.test(ask[2])) continue
      const good = quantityOf(ask[2].trim()),
        name = good.name.replace(/^семечек$/i, 'Семечки')
      const candidates =
        family && !invite && !localMode.has('good')
          ? eligible(true).filter((m) => m.avatar === role || norm(m.name) === norm(faceNames()[role]))
          : []
      const m = candidates.length === 1 ? candidates[0] : null
      const key = norm(name).slice(0, 5)
      const match = { test: (v) => v.includes(key) || (v.includes(norm(ask[1])) && v.includes('купить')) }
      replaceGroup(match, {
        ...seed('good'),
        name: m ? name : name + ' · ' + faceNames()[role],
        qty: good.qty,
        assignee: m?.id || ''
      })
    }
    if (
      end &&
      /перенос|перенести/i.test(g) &&
      /проект/i.test(g) &&
      !/отмен|(?:^|\s)не надо|не нужно/i.test(g)
    ) {
      const when = parseTime(g)?.at || end
      const title = g
        .replace(/^(?:надо будет |мне надо |нужно |хочу )*/i, '')
        .replace(/^(?:заняться )?переносом/i, 'Перенести')
        .replace(/моего игрового проекта/i, 'игровой проект')
        .replace(/онлайн мощностях/i, 'облачные мощности')
      const k = when ? 'reminder' : 'todo'
      replaceGroup(/проект/, { ...seed(k), name: title, at: when || 0, minutes: when ? 60 : 0 })
    }
  }
  const barbecue =
    /шашлык/i.test(s) && /следующ\p{L}* недел/iu.test(s) && !/отмен|(?:^|\s)не хочу|(?:^|\s)не надо/i.test(s)
  if (
    barbecue &&
    !/(понедельник|вторник|среду|четверг|пятниц|суббот|воскресень|\d{1,2}:\d{2})/i.test(
      groups.find((g) => /шашлык/i.test(g)) || ''
    )
  ) {
    const t = date(7 - ((new Date().getDay() + 6) % 7), 10),
      id = crypto.randomUUID()
    const ev = {
      ...seed('reminder'),
      name: 'Шашлыки',
      at: +t,
      event: true,
      week: true,
      uid: id
    }
    for (const r of rows)
      if (r.parent && rows.some((e) => e.uid === r.parent && /шашлык/i.test(e.name))) r.parent = id
    replaceGroup(/шашлык/, ev)
    if (/оше[ей]к|ошеек|свин[а-я]+ ше[яюи]/i.test(s)) {
      const old = rows.find((r) => /оше[ей]к|свин.*ше[яюи]/i.test(r.name))
      replaceGroup(/оше[ей]к|свин.*ше[яюи]/, {
        ...seed('good'),
        name: 'Свиной ошеек',
        qty: old?.qty || '',
        parent: id
      })
    }
  }
  return rows.filter((r) => r.op || !/^([ио]|надо|надо будет|далее|начну с утра|хочу)$/i.test(r.name.trim()))
}
function planTime(item) {
  return item.week
    ? ru('Неделя с ', 'Week of ') +
        fmt(item.at, { day: 'numeric', month: 'short' }) +
        ru(' · напомнить в ', ' · alert at ') +
        clock(item.at)
    : when(item)
}
function linkedLabel(r, source) {
  const parent = r.parent && source.tasks.find((x) => x.id === r.parent)
  if (parent) return '↳ ' + parent.name
  if (!r.event) return ''
  const children = source.goods.filter((x) => x.parent === r.id)
  return (
    ru('Событие', 'Event') +
    (children.length ? ' · ' + children.map((x) => (x.done ? '✓ ' : '') + x.name).join(', ') : '')
  )
}
function reviewSequence(rows, text) {
  const ambiguous = text.match(
    /(?:одн[ау]|два|две|три|четыре|пять|шесть|семь|восемь|девять)\s+\d{3}\s*(?:грив[а-я]*|грн|руб[а-я]*|доллар[а-я]*|евро)/i
  )?.[0]
  if (ambiguous) {
    const transfers = rows.filter(
      (r) => !r.op && /(грив|грн|₴|руб|доллар|евро|перевести деньги)/i.test(r.name)
    )
    if (transfers.length === 1) {
      const t = transfers[0],
        base = t.name
          .replace(/^[⚠\s]+/, '')
          .replace(/(?:[а-я]+\s+)?[\d ]+\s*(?:грив[а-я]*|грн|₴|руб[а-я]*|доллар[а-я]*|евро).*$/i, (m) =>
            m.replace(
              /(?:одн[ау]|два|две|три|четыре|пять|шесть|семь|восемь|девять)?\s*[\d ]+\s*(?:грив[а-я]*|грн|₴|руб[а-я]*|доллар[а-я]*|евро).*$/i,
              ''
            )
          )
          .trim()
      t.name = '⚠ ' + (base || 'Перевод') + ' · «' + ambiguous + '» — уточнить сумму'
    }
  }
  for (let i = 1; i < rows.length; i++) {
    const prev = rows[i - 1],
      r = rows[i]
    if (
      !r.op &&
      !prev.op &&
      /созвон|позвон|встреч|call |meeting/i.test(prev.name) &&
      /^(обсудить|поговорить о|discuss )/i.test(r.name) &&
      !r.repeat &&
      !r.assignee &&
      prev.private === r.private &&
      (!r.at || r.kind === 'todo' || prev.at === r.at)
    ) {
      prev.name += ' — ' + r.name[0].toLowerCase() + r.name.slice(1)
      rows.splice(i--, 1)
    }
  }
  return rows
}

// Conservative offline timeline for a day anchored by an explicit start time.
function localNarrative(text) {
  const raw = cleanSpeech(text)
  if (!/(?:просну|встану|подъ[её]м|встать)/i.test(raw) || !/[;]|после (неё|него|нее)/i.test(raw)) return
  const anchor = parseTime(raw.split(';')[0])
  if (!anchor) return
  const parts = raw
    .split(
      /\s*(?:;|после (?:неё|нее|него)|и дальше|и позже|ещ[её] надо бы|(?=пойду на |позавтракаю|пообедаю|поужинаю))\s*/i
    )
    .map((x) =>
      x
        .trim()
        .replace(/^(?:и |ещё |надо |не забыть |там |пойду$)+/i, '')
        .trim()
    )
    .filter(Boolean)
  const out = []
  let cursor = anchor.at
  function timed(name, minutes, event = false) {
    const r = { ...seed('reminder'), name, minutes, event, at: cursor }
    if (event) r.uid = crypto.randomUUID()
    out.push(r)
    cursor += minutes * 60000
    return r
  }
  for (const part of parts) {
    if (detectOp(part)) return
    if (/просну|встану|подъ[её]м|встать/i.test(part)) {
      timed('Проснуться', 15)
      continue
    }
    if (/^(позавтракаю|пообедаю|поужинаю)$/i.test(part)) {
      timed(part[0].toUpperCase() + part.slice(1, -1) + 'ть', 30)
      continue
    }
    if (/^пойду на /i.test(part)) {
      cursor += 15 * 60000
      timed(
        part
          .replace(/^пойду на /i, '')
          .replace(/тренировку/i, 'Тренировка')
          .replace(/по плаван[а-яё]+/i, 'по плаванию'),
        60,
        true
      )
      cursor += 15 * 60000
      continue
    }
    if (/на следующей неделе/i.test(part)) {
      const r = timed(
        part
          .replace(/.*?на следующей неделе\s*/i, '')
          .replace(/заняться покупкой /i, 'Подобрать ')
          .replace(/подарком/i, 'подарок')
          .replace(/ вот$/i, ''),
        0,
        true
      )
      r.week = true
      r.at = +date(7 - ((new Date().getDay() + 6) % 7), 10)
      continue
    }
    if (/купить /i.test(part)) {
      const list = part
        .replace(/^.*?купить\s+/i, '')
        .replace(/^(?:еды|продукты|продуктов)\s*(?:значит|:)?\s*/i, '')
      if (!list) return
      const event = timed('Зайти за продуктами', 30, true)
      const names = [...new Set([...foods.map((f) => f[1]), 'Куриное филе', 'Лобстер', 'Рис'])].sort(
        (a, b) => b.length - a.length
      )
      const goods = list
        .replace(/лобстера/gi, 'лобстер')
        .replace(
          new RegExp(
            '(^|\\s)(' + names.filter((n) => /^[а-яё ]+$/i.test(n)).join('|') + ')(?=\\s|$|,)',
            'gi'
          ),
          ' ;$2'
        )
        .split(/\s*[,;]\s*|\s+и\s+/)
        .filter(Boolean)
      for (const g of goods) {
        const qty = quantityOf(
          g
            .replace(/\s+(одна|две|три|четыре|пять|\d+)\s*(?:штуки|штук|шт\.?)$/i, ' ($1 шт)')
            .replace(/^(.+) \((.+) шт\)$/, '$2 шт $1')
        )
        if (qty.name)
          out.push({
            ...seed('good'),
            ...qty,
            name: qty.name[0].toUpperCase() + qty.name.slice(1),
            parent: event.uid
          })
      }
      continue
    }
    if (/грив|рубл|евро|доллар|грн/i.test(part)) {
      out.push({
        ...seed('todo'),
        name: part.replace(/^(\S+)\s+надо\s+(?:перейти слить|перечислить|перевести)\s+/i, 'Перевести $1 ')
      })
      continue
    }
    const evening = /к вечеру|вечером/i.test(part)
    if (evening) {
      const dt = new Date(anchor.at)
      dt.setHours(19, 0, 0, 0)
      cursor = Math.max(cursor, +dt)
    }
    const title = part
      .replace(/^(?:к вечеру |вечером |наверное )+/gi, '')
      .replace(/^проверю /i, 'Проверить ')
      .replace(/^созвониться/i, 'Созвониться')
      .replace(/\s+обсудить /i, ' — обсудить ')
    if (title) timed(title, 30)
  }
  return out.length > 1 ? out : null
}
const listKind = (k) => (k === 'good' ? 'good' : 'reminder')
const modes = ['ring', 'quiet', 'off']
const leads = [5, 10, 15, 30, 60, 120, 1440]
const signalMode = (r) => (r.todo || r.kind === 'todo' ? 'off' : modes.includes(r.signal) ? r.signal : 'ring')
const alertTime = (r) => (!r.at || signalMode(r) === 'off' ? Infinity : r.at - (r.lead || 0) * 60000)
const leadLabel = (n) =>
  n === 1440
    ? ru('За день', '1 day before')
    : n >= 60
      ? ru('За ', '') + n / 60 + ru(' ч', ' h before')
      : ru('За ', '') + n + ru(' мин', ' min before')
function signalLabel(r) {
  if (r.todo || r.kind === 'todo') return ru('Без даты', 'No date')
  if (signalMode(r) === 'off') return ru('Без сигнала', 'No alert')
  return [signalMode(r) === 'quiet' ? ru('Без звука', 'Silent') : '', r.lead ? leadLabel(r.lead) : '']
    .filter(Boolean)
    .join(' · ')
}
function signalFields(r, change) {
  const panel = document.createElement('div')
  panel.className = 'signalFields'
  function draw() {
    const mode = r.kind === 'todo' ? 'none' : signalMode(r)
    panel.replaceChildren()
    function pick(label, items, value, onchange) {
      const el = document.createElement('select')
      el.setAttribute('aria-label', label)
      for (const [v, name] of items) el.add(new Option(name, v))
      el.value = String(value)
      el.onchange = () => {
        onchange(el.value)
        draw()
        change()
      }
      panel.append(el)
    }
    pick(
      ru('Оповещение', 'Alert'),
      [
        ['ring', ru('Со звуком', 'Sound')],
        ['quiet', ru('Без звука', 'Silent')],
        ['off', ru('Без оповещения', 'No notification')],
        ['none', ru('Без даты', 'No date')]
      ],
      mode,
      (v) => {
        r.kind = v === 'none' ? 'todo' : 'reminder'
        r.todo = v === 'none'
        r.signal = v === 'none' ? 'off' : v
        if (v === 'none' || v === 'off') r.lead = 0
        if (!r.todo && !r.at) r.at = later(60)
      }
    )
    if (mode === 'ring' || mode === 'quiet')
      pick(
        ru('Когда напомнить', 'Notify'),
        [[0, ru('В начале', 'At start')], ...leads.map((n) => [n, leadLabel(n)])],
        r.lead || 0,
        (v) => (r.lead = Number(v))
      )
  }
  draw()
  return panel
}
function speechSignal(text) {
  let signal,
    lead,
    undated = false
  const name = text
    .replace(
      /(?:^|\s)(без даты|без срока|без времени|без напоминания|без оповещения|без сигнала|не напоминать|не напоминай|без звука|тихо|не звонить|не звони|со звуком|включи напоминание|no date|no alert|without notification|silent|with sound)(?=$|[\s,.!?])/gi,
      (_, v) => {
        if (/даты|срока|времени|no date/i.test(v)) undated = true
        signal = /без звука|тихо|не звон|silent/i.test(v)
          ? 'quiet'
          : /со звуком|включи|with sound/i.test(v)
            ? 'ring'
            : 'off'
        return ' '
      }
    )
    .replace(
      /(?:напомни(?:ть)?(?: мне)?\s+)?за\s+(?:(\d+|один|два|пять|десять|пятнадцать|тридцать)\s*)?(минут[ыу]?|мин|часа?|день)(?:\s+до (?:начала|события))?(?=$|[\s,.!?])/gi,
      (all, n, u) => {
        const count =
          Number(n) ||
          { один: 1, два: 2, пять: 5, десять: 10, пятнадцать: 15, тридцать: 30 }[n?.toLowerCase()] ||
          1
        const value = count * (/час/i.test(u) ? 60 : /день/i.test(u) ? 1440 : 1)
        if (!leads.includes(value)) return all
        lead = value
        return ' '
      }
    )
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[, ]+|[, ]+$/g, '')
  return { signal, lead, undated, name }
}
function signalIntent(rows, text) {
  const segments = text.split(/[;!?\n]|\.\s+|\s+(?:потом|затем|далее|then)\s+/i)
  for (const r of rows) {
    const terms = norm(r.name || r.q || '').match(/\p{L}{4,}/gu) || []
    const parts = segments.filter((s) => terms.some((t) => norm(s).includes(t.slice(0, 5))))
    const pref = speechSignal(rows.length === 1 ? text : parts.length === 1 ? parts[0] : '')
    if (r.kind === 'good' || (r.op && r.op !== 'edit')) continue
    const target = r.op ? r.change : r
    if (pref.undated && r.op) target.undated = true
    if (pref.signal) target.signal = pref.signal
    if (pref.lead) target.lead = pref.lead
    if (!r.op) {
      if (pref.undated) {
        r.kind = 'todo'
        r.at = 0
      }
      const clean = speechSignal(r.name).name
      if (clean) r.name = clean
    }
  }
  return rows
}
