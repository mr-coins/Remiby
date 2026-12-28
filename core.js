const pad = n => String(n).padStart(2, '0'),
  date = (d = 0, h = 0, m = 0) => {
    let a = new Date()
    a.setDate(a.getDate() + d)
    a.setHours(h, m, 0, 0)
    return a
  }
const clock = t => pad(new Date(t).getHours()) + ':' + pad(new Date(t).getMinutes())
const norm = s => s.trim().toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ')
function productName(s) {
  return s
    .trim()
    .replace(
      /^(?:(?:мне |нам )?(?:надо |нужно )?)?(?:купи(?:ть|те)?|докупить|взять|добавь(?:те)?(?: в (?:список(?: покупок)?|корзину))?|(?:please )?buy|add)[,:\s]+(?:пожалуйста[, ]+)?/iu,
      ''
    )
    .trim()
}
const units = ['day', 'week', 'month', 'year']
const weekNames = [
  'воскресенье',
  'понедельник',
  'вторник',
  'среда',
  'четверг',
  'пятница',
  'суббота',
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday'
]
const weekdayIndex = word =>
  weekNames.indexOf(
    {
      среду: 'среда',
      пятницу: 'пятница',
      субботу: 'суббота',
      средам: 'среда',
      пятницам: 'пятница',
      субботам: 'суббота',
      понедельникам: 'понедельник',
      вторникам: 'вторник',
      четвергам: 'четверг',
      воскресеньям: 'воскресенье'
    }[word] || word
  ) % 7
function extractRepeat(text) {
  const weekly = text.match(/(?:^|\s)(?:кажд(?:ый|ую|ое)|по|every)\s+([а-яёa-z]+)(?=\s|[,!.?]|$)/i)
  if (weekly && weekdayIndex(norm(weekly[1])) >= 0)
    return { text: text.replace(weekly[0], ' ' + weekly[1]).trim(), rule: { n: 1, unit: 'week' } }

  const pattern =
    /(?:^|[\s,])((?:кажд(?:ые|ый|ую|ое|ых)|раз в|every)\s+(?:(\d{1,3}|один|одну|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|двенадцать|two|three|four|five|six)\s+)?(день|дня|дней|неделю|недели|недель|месяц|месяца|месяцев|год|года|лет|days?|weeks?|months?|years?)|ежедневно|еженедельно|ежемесячно|ежегодно|daily|weekly|monthly|yearly)(?=$|[\s,.!?])/i
  const m = text.match(pattern)
  if (!m) return { text }
  const word = m[2]?.toLowerCase()
  const n =
    +word ||
    {
      один: 1,
      одну: 1,
      два: 2,
      две: 2,
      три: 3,
      четыре: 4,
      пять: 5,
      шесть: 6,
      семь: 7,
      восемь: 8,
      девять: 9,
      десять: 10,
      двенадцать: 12,
      two: 2,
      three: 3,
      four: 4,
      five: 5,
      six: 6
    }[word] ||
    1
  const t = (m[3] || m[1]).toLowerCase()
  const unit = /недел|week/.test(t)
    ? 'week'
    : /меся|month/.test(t)
      ? 'month'
      : /год|лет|year/.test(t)
        ? 'year'
        : 'day'
  return {
    text: text
      .replace(pattern, ' ')
      .trim()
      .replace(/[, .!?]+$/, ''),
    rule: { unit, n }
  }
}
function nextTime(start, rule, now = Date.now()) {
  if (!Number.isSafeInteger(rule?.n) || rule.n < 1 || !units.includes(rule.unit))
    throw new RangeError('Invalid repeat interval')
  const d = new Date(start),
    day = rule.anchor || d.getDate()
  do {
    if (rule.unit === 'day' || rule.unit === 'week')
      d.setDate(d.getDate() + rule.n * (rule.unit === 'week' ? 7 : 1))
    else {
      d.setMonth(d.getMonth() + rule.n * (rule.unit === 'month' ? 1 : 12), 1)
      d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
    }
  } while (+d <= now)
  return +d
}
const later = m => Math.ceil((Date.now() + m * 60000) / 60000) * 60000
function parseTime(raw) {
  let name = raw
    .trim()
    .replace(/^(?:напомни(?:ть)?(?: мне)?|remind me(?: to)?)\s*[, ]*/i, '')
    .replace(/[.!?]+$/, '')
  const take = re => {
    let v = name.match(re)
    if (v) name = name.replace(re, ' ')
    return v
  }
  const rel = take(
    /(?:^|\s)(?:через|in)\s+(?:(\d+|один|два|пять|десять|пятнадцать|пол)\s*)?(час(?:а|ов)?|минут(?:у|ы)?|мин|hours?|minutes?)(?=$|[\s,])/i
  )
  let at
  if (rel) {
    const n =
      Number(rel[1]) || { два: 2, пять: 5, десять: 10, пятнадцать: 15, пол: 0.5 }[rel[1]?.toLowerCase()] || 1
    at = later(n * (/час|hour/i.test(rel[2]) ? 60 : 1))
  } else {
    const day = take(
      /(?:^|[\s,])(послезавтра|завтра|сегодня|day after tomorrow|tomorrow|today)(?=$|[\s,])/i
    )?.[1].toLowerCase()
    const weekday =
      !day &&
      take(
        /(?:^|[\s,])(?:(?:во?|on)\s+)?(понедельник(?:ам)?|вторник(?:ам)?|сред[ау]|средам|четверг(?:ам)?|пятниц[ау]|пятницам|суббот[ау]|субботам|воскресень[ея]м?|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?=$|[\s,])/i
      )?.[1]
    const part = take(
      /(?:^|[\s,])(с утра|утром|дн[её]м|в обед|вечером|ночью|morning|afternoon|evening|tonight)(?=$|[\s,])/i
    )?.[1].toLowerCase()
    const time = take(/(?:^|\s)(?:в|at)\s+([01]?\d|2[0-3])(?:[:.]([0-5]\d))?(?=$|[\s,])/i)
    if (!day && !part && !time && !weekday) return null
    let h = time
      ? +time[1]
      : /утр|morning/.test(part)
        ? 9
        : /вечер|evening/.test(part)
          ? 19
          : /ноч|tonight/.test(part)
            ? 22
            : part
              ? 13
              : 10
    if (time && h < 12 && /вечер|evening|дн/.test(part)) h += 12
    const offset = weekday
      ? (weekdayIndex(norm(weekday)) - new Date().getDay() + 7) % 7
      : /после|day after/.test(day)
        ? 2
        : /завтра|tomorrow/.test(day)
          ? 1
          : 0
    at = +date(offset, h, Number(time?.[2] || 0))
    if (!day && at <= Date.now()) at = +date(weekday ? 7 : 1, h, Number(time?.[2] || 0))
    if (day && !offset && !part && !time && at <= Date.now()) at = later(60)
  }
  return { at, name: name.replace(/^[\s,]+|[\s,]+$/g, '').replace(/\s+/g, ' ') }
}
function quantityOf(input) {
  const words = {
    один: 1,
    одна: 1,
    одну: 1,
    два: 2,
    две: 2,
    три: 3,
    четыре: 4,
    пять: 5,
    шесть: 6,
    семь: 7,
    восемь: 8,
    девять: 9,
    десять: 10,
    полтора: 1.5,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5
  }
  const q =
    '(\\d+(?:[.,]\\d+)?|' +
    Object.keys(words).join('|') +
    ')(?:\\s*(кг|килограмм[а-я]*|грамм[а-я]*|г|мл|л|литр[а-я]*|шт|штук[а-я]*|пач[а-я]+|упаков[а-я]+|бутыл[а-я]+|бан[ок][а-я]*|десят[а-я]+|бухан[а-я]+|kg|g|l|ml|packs?|bottles?|pcs))?'
  const s = input.trim(),
    m = s.match(new RegExp('^' + q + '\\s+', 'i')) || s.match(new RegExp('\\s+' + q + '$', 'i'))
  if (!m) return { name: s, qty: '' }
  return {
    name: s.replace(m[0], '').trim(),
    qty: String(words[m[1].toLowerCase()] || m[1]) + (m[2] ? ' ' + m[2] : '')
  }
}
function mergeRows(before, local, remote) {
  const B = new Map(before.map(r => [r.id, r])),
    L = new Map(local.map(r => [r.id, r])),
    R = new Map(remote.map(r => [r.id, r]))
  for (const [id, r] of B) if (!L.has(id)) R.delete(id)
  for (const [id, r] of L) {
    const old = B.get(id),
      next = R.get(id)
    if (!old) {
      if (!r.done && [...R.values()].some(x => !x.done && norm(x.name) === norm(r.name) && x.at === r.at)) {
        toast(ru('Уже добавлено другим участником', 'Already added by another member'))
        continue
      }
      R.set(id, r)
      continue
    }
    if (next)
      for (const k of new Set([...Object.keys(old), ...Object.keys(r)])) {
        if (k === 'fired' || JSON.stringify(old[k]) === JSON.stringify(r[k])) continue
        if (Object.hasOwn(r, k)) next[k] = r[k]
        else delete next[k]
      }
  }
  return [...R.values()]
}

function parseGoods(value) {
  return productName(value)
    .split(/(?:[,;](?!\d)|\n|\s+(?:и|and)\s+(?=(?:купи(?:ть)?\s+)?(?:[\dа-яёa-z]+)))/iu)
    .map(part => quantityOf(productName(part)))
    .filter(item => item.name)
}
