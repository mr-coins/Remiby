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
// Store a single portable quantity string, including older free-form values.
const measures = [
 ['шт','pcs','штук[аиу]?|одиниц[яіь]|pieces?|pcs?'],
 ['кг','kg','кило(?:грамм?(?:а|ов|ів|и)?)?|кілограм(?:а|и|ів)?|kilograms?|kilos?|kgs?'],
 ['г','g','грамм?(?:а|ов|и|ів)?|гр|grams?'],
 ['л','l','литр(?:а|ы|ов)?|літр(?:а|и|ів)?|lit(?:er|re)s?'],
 ['мл','ml','миллилитр(?:а|ов)?|мілілітр(?:и|ів)?|millilit(?:er|re)s?'],
 ['уп','packs','упаков(?:ка|ки|ку|ок)|упак|пач(?:ка|ки|ку|ек|ок)|pack(?:age)?s?'],
 ['бут','bottles','бутыл(?:ка|ки|ку|ок)|пляш(?:ка|ки|ку|ок)|bottles?'],
 ['бан','cans','бан(?:ка|ки|ку|ок)|cans?|jars?'],
 ['рул','rolls','рулон(?:а|ов|и|ів)?|rolls?'],
 ['пар','pairs','пар[аыуи]?|pairs?'],
 ['пуч','bunches','пуч(?:ок|ка|ков)|bunch(?:es)?'],
 ['бух','loaves','бухан(?:ка|ки|ку|ок)|loaf|loaves'],
 ['дес','doz','десят(?:ок|ка|ков)|dozen'],
 ['м','m','метр(?:а|ов|и|ів)?|met(?:er|re)s?'],
 ['см','cm','сантиметр(?:а|ов|и|ів)?|centimet(?:er|re)s?'],
 ['lb','lb','pounds?|lbs'],['oz','oz','ounces?']
]
const unitRules=measures.map(([ru,en,re])=>new RegExp('^(?:'+[ru,en,re].join('|')+')$','iu'))
const unitPattern=measures.map(row=>row.join('|')).join('|')
const counts={один:1,одна:1,одно:1,одну:1,два:2,две:2,дві:2,три:3,четыре:4,чотири:4,пять:5,шесть:6,семь:7,восемь:8,девять:9,десять:10,двенадцать:12,сорок:40,шестьдесят:60,семьдесят:70,восемьдесят:80,девяносто:90,шестьсот:600,семьсот:700,восемьсот:800,девятьсот:900,двадцать:20,тридцать:30,пятьдесят:50,сто:100,двести:200,триста:300,четыреста:400,пятьсот:500,полтора:1.5,полторы:1.5,півтора:1.5,пол:0.5,пів:0.5,половина:0.5,четверть:0.25,one:1,two:2,three:3,four:4,five:5,six:6,half:0.5}
const amountPattern='(\\d+(?:[.,]\\d+)?|1/2|1/4|3/4|'+Object.keys(counts).join('|')+')(\\s+с половиной)?(?:\\s*('+unitPattern+')\\.?)?'
const beforeAmount=new RegExp('^'+amountPattern+'\\s+','iu')
const afterAmount=new RegExp('\\s+'+amountPattern+'$','iu')
function spokenNumbers(input) {
  const words=input.replace(/(пол|пів)[-‑](?=литр|літр|кило|кіло)/giu,'$1 ').split(/\s+/)
  const result=[]
  for(let i=0;i<words.length;i++){
    let n=counts[words[i].toLowerCase()]
    if(!n||n<20){result.push(words[i]);continue}
    const start=i
    let part=counts[words[i+1]?.toLowerCase()]
    if(n>=100 && part>=20 && part<100){n+=part;i++;part=counts[words[i+1]?.toLowerCase()]}
    if(Number.isInteger(part)&&part>0&&part<(n%100===0?20:10)){n+=part;i++}
    result.push(start===i?words[i]:String(n))
  }
  return result.join(' ')
}
function quantityOf(input) {
  const s=spokenNumbers(input.trim())
  const m=s.match(beforeAmount)||s.match(afterAmount)
  if(!m)return {name:s,qty:''}
  const name=s.replace(m[0],'').trim()
  if(!m[3] && (m[1]==='пол'|| /^(?:iphone|айфон|galaxy|windows|поляна квасова|обух[іо]в|mobil|витамин d|омега|ps)$/iu.test(name)))return {name:s,qty:''}
  const part=m[1].toLowerCase()
  let n=counts[part]??(part.includes('/')?Number(part[0])/Number(part[2]):part)
  if(m[2])n=Number(String(n).replace(',','.'))+0.5
  const unit=m[3]?.toLowerCase()
  const i=unit?unitRules.findIndex(re=>re.test(unit)):-1
  const tag=i<0?'':measures[i][/[a-z]/i.test(unit)?1:0]
  const qty=String(n)+(tag?' '+tag:'')
  const pack=name.match(/^(.+?)\s+(?:по|x|×)\s+(.+)$/iu)
  if(pack && m.index===0 && (i===-1||i===0||i>=5)){
    const size=quantityOf(pack[2]+' товар')
    if(size.name==='товар' && size.qty)return {name:pack[1],qty:qty+' × '+size.qty}
  }
  return {name,qty}
}
function quantityParts(text) {
  const raw=String(text||'').trim()
  const parsed=quantityOf(raw+' товар')
  if(!parsed.qty||parsed.name!=='товар')return [raw,-1]
  const [n,u]=parsed.qty.split(' ')
  return [n,u?unitRules.findIndex(re=>re.test(u)):0]
}
function mergeRows(before, local, remote) {
  const B = new Map(before.map(r => [r.id, r])),
    L = new Map(local.map(r => [r.id, r])),
    R = new Map(remote.map(r => [r.id, { ...r }]))
  for (const [id, r] of B) if (!L.has(id)) R.delete(id)
  for (const [id, r] of L) {
    const old = B.get(id),
      next = R.get(id)
    if (!old) {
      const duplicate = !r.done && [...R.values()].some(x =>
        x.id !== id && !x.done && norm(x.name) === norm(r.name) && x.at === r.at &&
        ['qty','assignee','parent'].every(key => (x[key] || '') === (r[key] || '')) &&
        JSON.stringify(x.repeat || null) === JSON.stringify(r.repeat || null)
      )
      if (duplicate) {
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
    .split(/(?:;|(?<!\d),|,(?!\d)|\n|\s+(?:и|і|та|and)\s+(?=[\p{L}\d]))/iu)
    .map(part => quantityOf(productName(part)))
    .filter(item => item.name)
}
