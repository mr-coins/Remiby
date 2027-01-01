// Run with node --test checks.mjs. No phone, account or remote AI calls required.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
const scripts = Array.from(read('index.html').matchAll(/<script src="([a-z-]+\.js)\?v=\d+"/g), (m) => m[1])
const source = scripts.map(read).join('\n')
const app = read('app.js')
function extract(first, last) {
  const i = app.indexOf('function ' + first + '('),
    j = app.indexOf('function ' + last + '(', i)
  assert.ok(i >= 0 && j > i)
  return app.slice(i, j)
}
const model =
  ['core.js', 'groceries.js', 'cloud.js', 'planner.js'].map(read).join('\n') +
  '\n' +
  extract('alertForMe', 'settings')
function run(body) {
  const ctx = {
    db: { tasks: [], goods: [] },
    family: false,
    invite: null,
    localMode: new Set(),
    crypto: globalThis.crypto,
    URL,
    ru: (a) => a,
    assert,
    console,
    en: false,
    faceNames: () => [],
    toast() {}
  }
  return vm.runInNewContext(model + '\n' + body, ctx, { timeout: 2500 })
}
test('Assignment is limited to another member with access to the section', () =>
  run(`
    ${extract('eligible', 'person')}
    ${extract('peopleButtons', 'assignmentMenu')}
    family = true
    const selfId = 'owner', members = [{id:selfId,scope:'both'}], roster = []
    assert.equal(peopleButtons({author:selfId,assignee:selfId},false), '')
    members.push({id:'guest',scope:'goods'})
    assert.equal(peopleButtons({},false), '')
    assert.match(peopleButtons({},true), /class="assign"/)
    assert.equal(peopleButtons({done:1},true), '')
  `))
test('Test and real alerts persist after sound timeout, including permission denial', async () => {
  await run(`
    ${app.slice(app.indexOf('async function clearNotification'), app.indexOf('function alertForMe'))}
    ${extract('stopAudio', 'stopAlarm')}
    const queue = [], notices = [], alarmActions = () => {}, msg = {}
    const alarm = { showModal(){this.open=true}, querySelector:()=>msg }
    let source, timer, audio, allowed = true
    const permitted=()=>allowed, alarmDetails=()=>'', clearTimeout=()=>{}, setTimeout=fn=>{timer=fn;return fn}
    const navigator={serviceWorker:{ready:Promise.resolve({scope:'https://example.org/',showNotification:(name,options)=>notices.push(options)})}}
    ;(async()=>{
      db.duration='short'
      source={stop(){},disconnect(){}}
      await ring({id:'test',name:'Test'})
      assert.equal(notices[0].requireInteraction,true)
      timer()
      assert.equal(source,null)
      assert.equal(alarm.open,true)
      queue.length=0
      await ring({id:'real',name:'Call',signal:'quiet'})
      assert.equal(notices[1].silent,true)
      queue.length=0
      allowed=false
      await ring({id:'other'})
      assert.ok(msg.textContent)
      assert.equal(queue.length,1)
    })()
  `)
})
test('All browser scripts parse together', () => {
  new vm.Script(source)
  for (const script of scripts) assert.ok(read('sw.js').includes("'" + script.split('.')[0] + "'"))
})
test('Shopping quantities and aisle lookup', () =>
  run(
    "const items=parseGoods('купить молоко, 2 кг риса; хлеб и яйца');assert.equal(items.length,4);assert.equal(items[1].qty,'2 кг');assert.equal(foodInfo('Молоко')[4],0);assert.equal(foodInfo('Лобстер')[4],2);assert.equal(foodInfo('Хлеб')[4],3)"
  ))
test('Month ends, weekday and invalid period', () =>
  run(
    "const jan=+new Date(2032,0,31,8);const rule={n:1,unit:'month',anchor:31};const feb=nextTime(jan,rule,jan);assert.equal(new Date(feb).getDate(),29);assert.equal(new Date(nextTime(feb,rule,feb)).getDate(),31);assert.throws(()=>nextTime(jan,{n:0,unit:'day'})); const weekly=extractRepeat('каждую среду в 14:00 бассейн');assert.equal(weekly.rule.unit,'week');const parsed=parseTime(weekly.text);assert.equal(new Date(parsed.at).getDay(),3);assert.equal(clock(parsed.at),'14:00')"
  ))
test('Merge keeps independent edits and explicit removals', () =>
  run(
    "const old={id:'a',name:'item',lead:10};const [next]=mergeRows([old],[{id:'a',name:'item'}],[{...old,priority:2}]);assert.equal(next.priority,2);assert.equal(next.lead,undefined);assert.equal(mergeRows([old],[],[old]).length,0)"
  ))
test('Alert modes, timing and snooze do not change the event', () =>
  run(
    "let sent=[],mem=new Map(),localStorage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)},ring=r=>sent.push(r.id),commit=()=>{};db.tasks=[{id:1,at:Date.now()+720000,lead:15},{id:2,at:Date.now()-20,signal:'off'},{id:3,todo:true,at:0},{id:4,at:Date.now()-10,signal:'quiet'}];tick();tick();assert.equal(sent.join(','),'1,4');const start=db.tasks[0].at;localStorage.setItem('snooze:1',JSON.stringify({at:start,until:Date.now()-2}));tick();tick();assert.equal(sent.join(','),'1,4,1');assert.equal(db.tasks[0].at,start)"
  ))
test('Local and AI planner constraints', () =>
  run(
    "assert.equal(detectOp('мне надо купить молоко')?.op,undefined);assert.equal(detectOp('молоко не надо').op,'remove');assert.equal(speechSignal('завтра без звука за 15 минут').lead,15);const plan=normalizeAI([{kind:'event',id:'a',group:'g',name:'Meeting',at:stamp(+date(1,10)),minutes:45},{kind:'good',name:'Pens',group:'g'},{kind:'reminder',name:'Call',at:stamp(+date(1,10)),after:'a'}],'Meeting then call');assert.equal(plan[1].parent,plan[0].uid);assert.equal(clock(plan[2].at),'10:45');assert.equal(modelPlan([{kind:'todo',name:'task',priority:3}])[0].priority,0)"
  ))

test('Restocking, trailing purchase verb, purpose and non-shopping cases', () =>
  run(`
    const phrase='Так у нас закончились памперсы и надо ещё будет для фонаря батарейки купить'
    const plan=enrichPlan(localPlan(cleanSpeech(phrase)),phrase)
    assert.deepEqual(plan.map(x=>[x.kind,x.name]),[['good','Памперсы'],['good','Батарейки для фонаря']])
    assert.equal(spokenPurchase('молоко закончилось').name,'Молоко')
    assert.equal(spokenPurchase('закончилась тренировка'),undefined)
    assert.equal(spokenPurchase('батарейки не надо покупать'),undefined)
    assert.equal(spokenPurchase('для пульта две батарейки купить').qty,'2')
    assert.equal(food('Батарейки для игрушки'),'🔋')
    assert.equal(normalizeAI([{kind:'todo',name:'закончился хлеб'}],'закончился хлеб')[0].kind,'good')
  `))

test('Manual stop, explicit send, automatic pause and cancellation', () => {
  const script = read('planner.js')
  const controls = {}
  let timer,
    current,
    sent = 0
  function element() {
    return {
      value: '',
      isConnected: true,
      classList: { add() {}, remove() {} },
      blur() {},
      focus() {},
      append(...items) {
        for (const x of items) controls[x.id] = x
      },
      after() {},
      closest() {
        return this
      },
      setAttribute(k, v) {
        this[k] = v
      },
      removeAttribute(k) {
        delete this[k]
      }
    }
  }
  const field = element(),
    mic = element(),
    info = element(),
    abort = new AbortController()
  class Speech {
    start() {
      current = this
      this.onstart()
    }
    stop() {
      this.onend()
    }
    abort() {}
    say(transcript) {
      this.onresult({ results: [[{ transcript }]] })
    }
  }
  const context = {
    field,
    mic,
    info,
    signal: abort.signal,
    window: { SpeechRecognition: Speech },
    dialog: { open: true },
    aiKey: () => null,
    hasPlanner: () => false,
    locale: () => 'ru-RU',
    document: { createElement: element },
    $: element,
    voiceGlyph: '',
    glyph: () => '',
    ru: (a) => a,
    setTimeout: (fn, ms) => {
      timer = { fn, ms }
      return timer
    },
    clearTimeout: () => {
      timer = null
    },
    submit: () => sent++
  }
  vm.runInNewContext(
    script.slice(script.indexOf('function bindVoice('), script.indexOf('function cleanSpeech(')) +
      'bindVoice(field,mic,info,()=>{},signal,submit)',
    context
  )
  current.say('текст')
  mic.onclick()
  assert.equal(sent, 0)
  assert.equal(field.readOnly, false)
  assert.equal(field.value, 'текст')
  controls.autoPlan.onclick()
  current.say('дальше')
  assert.equal(timer.ms, 3000)
  timer.fn()
  assert.equal(sent, 1)
  assert.equal(field.value, 'текст дальше')
  controls.autoPlan.onclick()
  timer.fn()
  assert.equal(sent, 1)
  controls.autoPlan.onclick()
  current.say('вручную')
  mic.onclick()
  assert.equal(sent, 1)
  controls.autoPlan.onclick()
  current.say('отмена')
  abort.abort()
  current.onend()
  assert.equal(sent, 1)
})

test('Gemini receives only the draft and instructions, links supplies and preserves quota errors', async () => {
  await run(`
    ${read('plan-service.js').replace('export async function createPlan', 'async function createPlan')}
    const geminiPlan=async(text,signal,key)=>normalizeAI((await createPlan({GEMINI_API_KEY:key},text,stamp(Date.now()),signal)).items,text)
    const AbortSignal={any:a=>a[0],timeout:()=>null}, sent=[]
    let status=200, finish='STOP'
    const fetch=async (url,options)=>{
      sent.push({url,options})
      return {ok:status===200,status,json:async()=>({candidates:[{finishReason:finish,content:{parts:[
        {thought:true,text:'internal'},
        {text:JSON.stringify({items:[
          {kind:'reminder',name:'Написать коллеге',at:stamp(+date(1,7))},
          {kind:'event',name:'Поездка',at:stamp(+date(1,14)),group:'trip',signal:'off'},
          {kind:'good',name:'Вода',qty:'2 л',group:'trip'},
          {kind:'good',name:'Батарейки',group:'trip'}
        ]})}
      ]}}]})}
    }
    ;(async()=>{
      const draft='Проверка плана', key='test-token'
      const rows=await geminiPlan(draft,null,key)
      assert.equal(rows.length,4)
      assert.equal(rows[1].signal,'off')
      assert.ok(rows[1].uid)
      assert.equal(rows[2].parent,rows[1].uid)
      assert.equal(rows[3].parent,rows[1].uid)
      const {url,options}=sent[0], body=JSON.parse(options.body)
      assert.equal(new URL(url).hostname,'generativelanguage.googleapis.com')
      assert.equal(options.headers['x-goog-api-key'],key)
      assert.ok(!(url+options.body).includes(key))
      assert.equal(body.contents[0].parts[0].text,draft)
      assert.ok(body.generationConfig.responseJsonSchema.properties.items)
      for(status of [403,429])await assert.rejects(geminiPlan(draft,null,key),e=>e.status===status)
      status=200;finish='MAX_TOKENS'
      await assert.rejects(geminiPlan(draft,null,key))
      assert.equal(sent.length,4)
    })()
  `)
})

test('Anonymous planner uses server inference without keys or family data', async () => {
  const { createPlan } = await import('./plan-service.js')
  const env = {
    AI: {
      async run(model, body) {
        assert.match(model, /llama/)
        assert.equal(body.messages[1].content, 'Buy rice')
        return { response: JSON.stringify({ items: [{ kind: 'good', name: 'Rice' }] }) }
      }
    }
  }
  const plan = await createPlan(env, 'Buy rice', '2030-01-01T11:00')
  assert.equal(plan.items[0].name, 'Rice')
  assert.doesNotMatch(source, /personalKey|aiSettings|geminiEndpoint|OpenRouter/)
})

test('Server rejects guessed quantities and advance alerts', async () => {
  const { createPlan } = await import('./plan-service.js')
  const env = {
    AI: {
      run: async () => ({
        response: {
          items: [
            { kind: 'good', name: 'Вода', qty: '1 л' },
            { kind: 'reminder', name: 'Встреча', lead: 15 }
          ]
        }
      })
    }
  }
  const parse = async (text) => (await createPlan(env, text, '2030-02-02T10:00')).items
  const implicit = await parse('Купить воду и напомнить про встречу')
  assert.equal(implicit[0].qty, undefined)
  assert.equal(implicit[1].lead, undefined)
  const explicit = await parse('Купить литр воды и напомнить за 15 минут до встречи')
  assert.equal(explicit[0].qty, '1 л')
  assert.equal(explicit[1].lead, 15)
})

test('Google identity stays stable across sessions and rejects invalid credentials', async () => {
  const { DatabaseSync } = await import('node:sqlite')
  const { SignJWT, generateKeyPair } = await import('jose')
  const { authSchema, googleSession, sessionOwner } = await import('./ai-auth.js')
  const sql = new DatabaseSync(':memory:')
  authSchema.forEach((s) => sql.exec(s))
  sql.exec('CREATE TABLE verified_emails(owner TEXT PRIMARY KEY,email TEXT NOT NULL)')
  const db = {
    prepare: (s) => ({
      bind: (...args) => ({
        run: () => sql.prepare(s).run(...args),
        first: (key) => {
          const row = sql.prepare(s).get(...args)
          return key ? row?.[key] : row
        }
      })
    }),
    batch: (statements) => statements.forEach((s) => s.run())
  }
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const req = (cookie) => new Request('https://example.com/api', { headers: { cookie } })
  const call = (cookie, action, credential) =>
    googleSession(req(cookie), db, 'client', { action, credential }, publicKey)
  const start = await call('', 'start')
  const { nonce } = await start.json()
  const challenge = start.headers.get('set-cookie').split(';')[0]
  const sign = (n, a = 'client') =>
    new SignJWT({ nonce: n, email_verified: true, email: 'test@example.org' })
      .setProtectedHeader({ alg: 'RS256' })
      .setSubject('123')
      .setIssuer('https://accounts.google.com')
      .setAudience(a)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey)
  for (const invalid of [await sign('wrong'), await sign(nonce, 'other'), 'invalid'])
    assert.equal((await call(challenge, 'login', invalid)).status, 401)
  const session = async () => {
    const s = await call('', 'start')
    const login = await call(
      s.headers.get('set-cookie').split(';')[0],
      'login',
      await sign((await s.json()).nonce)
    )
    assert.equal(login.status, 200)
    return login.headers.getSetCookie()[0].split(';')[0]
  }
  const one = await session(),
    two = await session()
  const user = await sessionOwner(req(one), db)
  assert.ok(user)
  assert.equal(await sessionOwner(req(two), db), user)
  assert.equal(sql.prepare('SELECT email FROM verified_emails').get().email, 'test@example.org')
  const handoff = await googleSession(
    req(''),
    db,
    'client',
    { action: 'handoff', nonce, credential: await sign(nonce) },
    publicKey
  )
  const { receipt } = await handoff.json()
  assert.ok(receipt)
  assert.equal(
    (await call((await call('', 'start')).headers.get('set-cookie').split(';')[0], 'finish', receipt)).status,
    401
  )
  const returned = await call(challenge, 'finish', receipt)
  assert.equal(returned.status, 200)
  assert.equal(await sessionOwner(req(returned.headers.getSetCookie()[0].split(';')[0]), db), user)
  assert.equal((await call(challenge, 'finish', receipt)).status, 401)
  await call(one, 'logout')
  assert.ok(!(await sessionOwner(req(one), db)))
  assert.equal(await sessionOwner(req(two), db), user)
  sql.exec('UPDATE sessions SET expires=0')
  assert.ok(!(await sessionOwner(req(two), db)))
  sql.close()
})

test('Search marks literal, overlapping, multiword and escaped matches', () => {
  const highlight = vm.runInNewContext(
    read('core.js') + '\n' + extract('highlightMatches', 'listMatches') + '\nhighlightMatches',
    { escapeHTML: (s) => s.replaceAll('<', '&lt;') }
  )
  assert.equal(highlight('Ёж еЖ', 'еж'), '<mark>Ёж</mark> <mark>еЖ</mark>')
  assert.equal(highlight('banana', 'ana'), 'b<mark>anana</mark>')
  assert.equal(highlight('Рис 2 кг', 'ри кг'), '<mark>Ри</mark>с 2 <mark>кг</mark>')
  assert.equal(highlight('<[', '['), '&lt;<mark>[</mark>')
})
test('Account import restores private entries without replacing local edits or sending membership data', () => {
  const { personalRows, restoreRows } = vm.runInNewContext(
    read('storage.js') + '\n;({personalRows,restoreRows})'
  )
  const id = crypto.randomUUID()
  const local = {
    tasks: [],
    goods: [{ id, name: 'Rice', author: 'owner', assignee: 'person' }],
    token: 'secret'
  }
  const saved = personalRows(local)
  assert.equal(JSON.stringify(saved), JSON.stringify({ tasks: [], goods: [{ id, name: 'Rice' }] }))
  saved.version = 1
  local.goods[0].name = 'Brown rice'
  assert.equal(restoreRows(local, saved).goods[0].name, 'Brown rice')
  assert.equal(restoreRows({ tasks: [], goods: [] }, saved).goods[0].name, 'Rice')
  assert.throws(() => restoreRows(local, { ...saved, version: 2 }))
})

test('Icons respect product context, language and the action in reminders', () =>
  run(`
    assert.equal(food('масло для машины'),'🛢️')
    assert.equal(food('сливочное масло'),'🧈')
    assert.equal(food('купить запчасти'),'⚙️')
    assert.equal(food('батарейки для игрушки'),'🔋')
    assert.equal(food('Тормозные колодки'),'🛞')
    assert.equal(food('игрушка'),'🧸')
    assert.equal(food('USB cable'),'🔌')
    assert.equal(foodInfo('неизвестный предмет')[4],pantry.length)
    assert.equal(reminderIcon('принять душ'),'🚿')
    assert.equal(reminderIcon('позвонить в банк'),'📞')
    assert.equal(reminderIcon('вернуть деньги'),'💸')
    assert.equal(reminderIcon('полить цветы'),'🪴')
    assert.equal(reminderIcon('Call Alex'),'📞')
    assert.equal(reminderIcon('проверить идею'),'🔔')
  `))

test('Four native chimes have finite samples, headroom and silent boundaries', () => {
  const { chime, tones } = vm.runInNewContext(
    app.slice(app.indexOf('const tones ='), app.indexOf('function pulse(')) + '\n;({chime,tones})'
  )
  const ctx = {
    sampleRate: 24000,
    createBuffer: (_, size) => {
      const signal = new Float32Array(size)
      return { getChannelData: () => signal }
    }
  }
  const shapes = new Set()
  for (const key of Object.keys(tones)) {
    const signal = chime(ctx, key).getChannelData(0)
    let peak = 0
    for (const v of signal) peak = Math.max(peak, Math.abs(v))
    assert.ok(peak > 0.85 && peak < 0.91)
    assert.equal(signal[0], 0)
    assert.equal(signal.at(-1), 0)
    shapes.add(signal[1234])
  }
  assert.equal(shapes.size, 4)
})
test('Opening a family never sends personal rows to an invitation window', () => {
  assert.doesNotMatch(read('sharing.js'), /remiby-copy|remiby-ready/)
})

test('Completion controls use explicit selectors instead of sizing the first button', () => {
  assert.doesNotMatch(read('style.css'), /\.row button:first-child/)
})

test('Brands, bilingual aliases, suggestions and everyday actions', () =>
  run(`
    for (const [title,expected] of [
      ['Кока кола зеро','🥤'],['Coca-Cola 2 л','🥤'],['шоколад','🍫'],
      ['Поляна Квасова 1,5 л','💧'],['газированная вода','💧'],['газировка','🥤'],
      ['пральний порошок Ariel','🫧'],['Туалетний папір Zewa','🧻'],
      ['Туалетная бумага','🧻'],['стиральный порошок','🫧'],['Duracell AA','🔋'],
      ['Філе куряче',food('Куриное филе')],['Shell Helix 5W30','🛢️']
    ]) assert.equal(food(title),expected,title)
    assert.ok(brandSuggestions('кока ко').some(x=>x.name==='Кока-Кола'))
    assert.equal(reminderIcon('Забрать ребёнка из школы'),'🎒')
    assert.equal(reminderIcon('Вигуляти собаку'),'🐕')
    assert.equal(reminderIcon('Оплатить стрижку'),'💸')
    assert.equal(reminderIcon('Собрать чемодан'),'🧳')
    assert.equal(reminderIcon('Сходить на плавание'),'🏊')
  `))

test('Spoken amounts survive shopping, decimals, packaging and editing', () =>
  run(`
    const rows=parseGoods('купить три килограмма картошки, молоко 1,5 литра и двести пятьдесят граммов сыра')
    assert.equal(rows.length,3)
    assert.equal(rows[0].qty,'3 кг')
    assert.equal(rows[0].name,'картошки')
    assert.equal(rows[1].qty,'1,5 л')
    assert.equal(rows[2].qty,'250 г')
    for(const [input,expected] of [
      ['пол-литра воды','0.5 л'],['дві упаковки кави','2 уп'],['чай 100г','100 г'],
      ['two bottles water','2 bottles'],['полкило риса','0.5 кг'],['сыр двести пятьдесят грамм','250 г'],
      ['3 бутылки воды по 1,5 л','3 бут × 1,5 л'],['Поляна Квасова 8',''],['iPhone 15','']
    ])assert.equal(quantityOf(input).qty,expected,input)
    assert.equal(quantityParts('3 килограмма')[1],1)
    assert.equal(quantityParts('2')[1],0)
    assert.equal(quantityParts('2 уп × 100 г')[0],'2 уп × 100 г')
    assert.equal(quantityParts('любая фасовка')[0],'любая фасовка')
  `))

test('Section actions preserve other scopes, completed rows and recurring schedules', () =>
  run(`
    ${extract('finishEntry', 'sectionActions')}
    const now=Date.now()
    const rows=Array.from({length:9},(_,id)=>({id,done:0}))
    rows[0].done=1
    rows[2].repeat={unit:'day',n:1}
    rows[2].at=now
    const subset=rows.slice(0,8)
    applySection(rows,subset,false,false,now)
    assert.equal(rows[0].done,1)
    assert.equal(rows[7].done,now)
    assert.equal(rows[8].done,0)
    assert.ok(rows[2].at>now)
    assert.equal(rows[2].done,0)
    assert.deepEqual(applySection(rows,subset,false,true,now),[rows[8]])
    const milk={id:'milk',repeat:{unit:'day',n:1}}
    applySection([milk],[milk],true,false,now)
    assert.equal(milk.done,now)
    assert.ok(milk.next>now)
  `))

test('Home keeps daily reminders and separates longer intervals by next date', () =>
  run(`
    ${extract('homeReminders', 'finishEntry')}
    const daily={repeat:{unit:'day',n:1}}
    const once={at:20}
    const all=[{repeat:{unit:'year',n:1},at:90,priority:3},daily,once,
      {repeat:{unit:'day',n:2},at:12},{repeat:{unit:'month',n:6},at:60},
      {repeat:{unit:'week',n:1},at:30},{repeat:{unit:'month',n:1},at:45}]
    const result=homeReminders(all)
    assert.deepEqual(result.current,[daily,once])
    assert.deepEqual(result.scheduled.map(r=>r.at),[12,30,45,60,90])
    assert.equal(all[0].at,90)
    assert.equal(schedulePanel([],null,false),'')
    const chevron=''
    const html=schedulePanel(result.scheduled,()=>'<article></article>',false)
    assert.ok(html.includes('По расписанию'))
    assert.equal(html.includes(' open'),false)
    assert.equal(html.match(/<article>/g).length,5)
  `))

test('Offline sync merges field changes and keeps deletions on both devices', () => {
  const merge = vm.runInNewContext(read('storage.js') + '\nreconcilePersonal')
  const list = (...goods) => ({ tasks: [], goods })
  const a = { id: 'a', name: 'Rice', qty: '1 kg', done: 0 }
  const b = { id: 'b', name: 'Juice' },
    c = { id: 'c', name: 'Soap' }
  const result = merge(
    list(a, b, c),
    list({ ...a, qty: '2 kg' }, c),
    list({ ...a, done: 42 }, b, { id: 'd', name: 'Tea' })
  )
  assert.equal(
    JSON.stringify(result),
    JSON.stringify(list({ ...a, qty: '2 kg', done: 42 }, { id: 'd', name: 'Tea' }))
  )
})

test('D1 private lists isolate owners, reject stale updates and omit unchanged payloads', async () => {
  const { DatabaseSync } = await import('node:sqlite')
  const { privateSchema, syncPrivate } = await import('./private-sync.js')
  const sql = new DatabaseSync(':memory:')
  sql.exec(privateSchema)
  const db = {
    prepare: (s) => ({
      bind: (...args) => ({
        first: () => sql.prepare(s).get(...args),
        run: () => ({ meta: sql.prepare(s).run(...args) })
      })
    })
  }
  const save = (user, rev, goods) =>
    syncPrivate(db, user, { privateRev: rev, data: { tasks: [], goods } }, (x) => x)
  const load = async (user, rev) => (await syncPrivate(db, user, { privateRev: rev })).json()
  const item = { id: 'x', name: 'Tea', author: 'other', assignee: 'owner' }
  assert.equal((await save('a', 0, [item])).status, 200)
  assert.deepEqual((await load('b', -1)).data.goods, [])
  assert.deepEqual((await load('a', -1)).data.goods, [{ id: 'x', name: 'Tea' }])
  assert.deepEqual(await load('a', 1), { rev: 1 })
  assert.equal((await save('a', 0, [])).status, 409)
  assert.equal((await save('a', 1, [item, item])).status, 400)
  assert.equal((await save('a', 1, [])).status, 200)
  assert.equal((await save('a', 1, [item])).status, 409)
  assert.deepEqual((await load('a', 1)).data.goods, [])
  sql.close()
})

test('personal sync preserves offline changes and refuses late data after account switch', async () => {
  const local = new Map([['account', 'A']])
  const db = { tasks: [], goods: [{ id: 'local', name: 'Milk' }] }
  let mode = 'offline',
    writes = 0
  const run = vm.runInNewContext(read('storage.js') + '\nexchangePersonal', {
    localStorage: { getItem: (k) => local.get(k), setItem: (k, v) => local.set(k, v) },
    accountKey: 'account',
    personalCacheKey: 'cache',
    activeAccount: 'A',
    family: false,
    db,
    dialog: { open: false },
    render() {},
    structuredClone,
    request: async (op, b) => {
      assert.equal(op, 'privateSync')
      if (mode === 'offline') throw Error('offline')
      if (mode === 'switch') local.set('account', 'B')
      if (b.data) {
        writes++
        assert.equal(b.data.goods.length, 2)
        return { rev: 2 }
      }
      return { rev: 1, data: { tasks: [], goods: [{ id: 'remote', name: 'Rice' }] } }
    }
  })
  await assert.rejects(run(), /offline/)
  mode = 'switch'
  assert.equal(await run(), false)
  assert.equal(db.goods.length, 1)
  local.set('account', 'A')
  mode = 'online'
  assert.equal(await run(), true)
  assert.equal(writes, 1)
  assert.equal(JSON.parse(local.get('cache.base')).rev, 2)
})

test('Android launch shortcuts stay within scope and preserve installed identity', () => {
  const manifest = JSON.parse(read('app.webmanifest'))
  for (const root of ['https://example.org/', 'https://example.org/Remiby/']) {
    assert.equal(new URL(manifest.id, root).href, new URL(manifest.start_url, root).href)
    assert.deepEqual(
      manifest.shortcuts.map((item) => new URL(item.url, root).href),
      [root + '#tasks', root + '#goods']
    )
  }
  for (const icon of manifest.icons) {
    const png = readFileSync(new URL(icon.src, import.meta.url))
    assert.equal(png.toString('ascii', 1, 4), 'PNG')
    assert.equal(icon.sizes, png.readUInt32BE(16) + 'x' + png.readUInt32BE(20))
  }
})
test('guest mode never requests identity or sync on boot', () => {
  const start = vm.runInNewContext(read('storage.js') + '\nstartPersonalSync', { activeAccount: '' })
  assert.doesNotThrow(() => start())
})

test('Invalid snoozes cannot suppress other due alarms', () => run(`
  const sent=[], mem=new Map([['snooze:a','{'],['snooze:b','null'],['snooze:c','{}']])
  const localStorage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)}
  const ring=r=>sent.push(r.id),commit=()=>{}
  db.tasks=['a','b','c','d'].map(id=>({id,at:Date.now()-1000}))
  tick(); tick()
  assert.equal(sent.join(''),'abcd')
  assert.equal(mem.size,0)
`))

test('A delayed cloud reply cannot overwrite another tab’s personal changes', async () => {
  for (const field of ['cache','cache.base']) {
    const storage = new Map([['account','A']])
    const changed={tasks:[],goods:[{id:'new',name:'Coffee'}]}
    const ctx = {
      activeAccount:'A', accountKey:'account', personalCacheKey:'cache',
      localStorage:{getItem:k=>storage.get(k),setItem:()=>assert.fail('stale write')},
      db:{tasks:[],goods:[]}, family:false, dialog:{open:false},
      request:async()=>{
        storage.set(field,JSON.stringify(field==='cache'?changed:{rev:2,data:changed}))
        return {rev:1,data:{tasks:[],goods:[]}}
      }
    }
    const exchange=vm.runInNewContext(read('storage.js')+'\nexchangePersonal',ctx)
    assert.equal(await exchange(),false)
  }
})

test('Visit accounting coalesces taps during pending requests', async () => {
  const {promise,resolve}=Promise.withResolvers()
  let calls=0
  const ctx={
    navigator:{onLine:true},document:{hidden:false},activeAccount:'a',personalCacheKey:'key',
    localStorage:{getItem:()=>null,setItem(){}},request:()=>{calls++;return promise}
  }
  const count=vm.runInNewContext(read('storage.js')+'\ncountVisit',ctx)
  for(let i=0;i<20;i++)count()
  resolve()
  await promise
  count()
  assert.equal(calls,1)
})

test('Edits made during a shared save are sent promptly using the new revision',async()=>{
  const code=read('sharing.js')
  const saves=[],timers=[]
  const ctx={
    db:{goods:[],tasks:[{name:'A'}]},family:true,invite:null,dirty:true,busySync:false,
    rev:5,started:true,connected:true,pendingInvite:false,base:{},navigator:{onLine:true},
    clearTimeout(){},setTimeout(fn,delay){timers.push({fn,delay})},structuredClone,
    ru:x=>x,setStatus(){},showStartup(){},localStorage:{setItem(){}},$:()=>({}),
    request:async(op,{data})=>{
      assert.equal(op,'save')
      saves.push([ctx.rev,data.tasks[0].name])
      if(saves.length===1)ctx.db.tasks[0].name='B'
      return {rev:ctx.rev+1}
    }
  }
  const sync=vm.runInNewContext(code.slice(code.indexOf('const shareData'),code.indexOf('let offer'))+
    code.slice(code.indexOf('let saveRetry'),code.indexOf('function showStartup'))+'\nsync',ctx)
  await sync()
  assert.equal(timers.length,1)
  assert.ok(timers[0].delay<=500)
  await timers[0].fn()
  assert.deepEqual(saves,[[5,'A'],[6,'B']])
  assert.equal(ctx.dirty,false)
})

test('Stale personal account never sends requests',async()=>{
 const run=vm.runInNewContext(read('storage.js')+'\nexchangePersonal',{
  accountKey:'account',personalCacheKey:'cache',activeAccount:'old',localStorage:{getItem:()=> 'new'},
  request:()=>assert.fail('unexpected network call')
 })
 assert.equal(await run(),false)
})

test('Google sign-in challenge preserves account status and is uncached', async()=>{
 const {withGoogleChallenge}=await import('./ai-auth.js')
 const status={client:'web',subject:null,linked:false}
 const response=withGoogleChallenge(status)
 const {nonce,...rest}=await response.json()
 assert.deepEqual(rest,status)
 assert.equal(response.headers.get('cache-control'),'no-store')
 assert.match(response.headers.get('set-cookie'),new RegExp('__Host-remiby-nonce='+nonce+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=300'))
 assert.notEqual((await withGoogleChallenge(status).json()).nonce,nonce)
})


test('Guest lists stay isolated through first login, second device, identical names and invite rotation', async () => {
  const { DatabaseSync } = await import('node:sqlite')
  const { buildSync } = await import('esbuild')
  const { createRequire } = await import('node:module')
  const require = createRequire(import.meta.url)
  const sql = new DatabaseSync(':memory:')
  function prepare(query, args = []) {
    const statement = () => sql.prepare(query)
    return {
      bind: (...values) => prepare(query, values),
      first: key => {
        const row = statement().get(...args)
        return key ? row?.[key] : row
      },
      raw: () => {
        const stmt = statement()
        stmt.setReturnArrays(true)
        return stmt.all(...args)
      },
      all: () => ({ results: statement().all(...args) }),
      run: () => ({ meta: statement().run(...args) })
    }
  }
  const DB = { prepare, async batch(statements) {
    sql.exec('BEGIN')
    try {
      const result = statements.map(s => s.run())
      sql.exec('COMMIT')
      return result
    } catch (error) {
      sql.exec('ROLLBACK')
      throw error
    }
  }}
  const bundle = buildSync({ entryPoints: ['worker.ts'], bundle:true, write:false,
    platform:'node', format:'cjs', external:['cloudflare:workers'] })
  const mod = { exports: {} }
  new Function('require','module','exports', bundle.outputFiles[0].text)(
    id => id === 'cloudflare:workers' ? { env:{ DB, GOOGLE_CLIENT_ID:'test' } } : require(id), mod, mod.exports)
  const api = async (cookie, op, params = {}, expected = 200) => {
    const response = await mod.exports.default.fetch(new Request('https://example.org/api', {
      method:'POST', headers:{ cookie, 'x-remiby':'1' }, body:JSON.stringify({op,...params})
    }))
    assert.equal(response.status, expected, op + ' ' + response.status)
    return { ...await response.json(), cookie:response.headers.get('set-cookie')?.split(';')[0] }
  }
  async function login(cookie, subject, expected = 200) {
    const nonce = crypto.randomUUID(), credential = crypto.randomUUID()
    sql.prepare('INSERT INTO google_returns VALUES(?,?,?,?,?)').run(credential,nonce,subject,null,Date.now()+60000)
    return (await api(cookie+'; __Host-remiby-nonce='+nonce,'google',{action:'finish',credential},expected)).cookie
  }
  const guest = async () => (await api('', 'start')).cookie
  assert.deepEqual((await api('','spaces')).spaces,[])
  assert.equal(sql.prepare('SELECT count(*) n FROM families').get().n,0)
  const a = await guest(), b = await guest(), c = await guest()
  const init = async (cookie, name, space = '') => {
    const { code, rev } = await api(cookie,'open',{space,create: !space})
    await api(cookie,'save',{space,rev,data:{tasks:[],goods:[{id:crypto.randomUUID(),name}]}})
    return code
  }
  const workOnly = await guest()
  await api(workOnly,'open',{},410)
  const work = await api(workOnly,'newSpace',{name:'Work'})
  await init(workOnly,'Work item',work.id)
  await api(workOnly,'open',{create:false},410)
  const owned = await api(workOnly,'spaces')
  assert.equal(owned.primary,false)
  assert.deepEqual(owned.spaces.map(row=>row.name),['Work'])
  const first = await init(a,'A'), second = await init(b,'B'), third = await init(c,'C')
  assert.equal(new Set([first,second,third]).size,3)
  const list = async cookie => (await api(cookie,'newSpace',{name:'Work'})).id
  const x = await list(a), y = await list(b)
  const xCode = await init(a,'X',x), yCode = await init(b,'Y',y)
  await api(a,'open',{space:y},403)
  await api(b,'open',{space:x},403)
  const {key:invite} = await api(c,'join',{link:second,name:'Guest'})
  const check = async (cookie, params, name) => {
    const row = await api(cookie,'open',params)
    assert.deepEqual(row.data.goods.map(g=>g.name),[name])
    return row
  }
  await api(b,'myProfile',{name:'Host B',avatar:2})
  const original = await login(a,'one')
  assert.equal((await check(original,{},'A')).code,first)
  await api(a,'open',{},401)
  const merged = await login(b,'one')
  await api(b,'open',{},401)
  await login(merged,'different',409)
  const returning = await login('','one')
  assert.equal((await api(returning,'accountStatus')).ownedLists,4)
  const spaces = (await api(returning,'spaces')).spaces
  assert.equal(spaces.length,3)
  assert.equal(new Set(spaces.map(s=>s.name)).size,3)
  const migrated = spaces.find(s=>s.id!==x && s.id!==y).id
  const moved = await check(returning,{space:migrated},'B')
  assert.equal(moved.code,second)
  assert.equal(moved.hostProfile.name,'Host B')
  assert.equal(moved.members.length,1)
  assert.equal((await api(returning,'join',{link:second})).space,migrated)
  await api(c,'rotate',{invite},403)
  await api(c,'open',{space:y},403)
  assert.equal((await check(returning,{space:x},'X')).code,xCode)
  assert.equal((await check(returning,{space:y},'Y')).code,yCode)
  assert.equal((await check(returning,{},'A')).code,first)
  assert.equal((await check(c,{invite},'B')).code,undefined)
  await api(c,'spaces',{invite},403)
  await api(c,'open',{space:migrated},403)
  await check(c,{},'C')
  await api(merged,'rotate',{space:migrated})
  await api(c,'join',{link:second},403)
  await check(c,{invite},'B')
  const other = await login('','two')
  assert.deepEqual((await api(other,'spaces')).spaces,[])
  await api(other,'open',{space:y},403)
  const adopted = await login(c,'two')
  assert.equal((await check(adopted,{},'C')).code,third)
  await check(adopted,{invite},'B')
  const deletion = {space:migrated, rev:moved.rev, code:moved.code}
  await api(adopted,'deleteSpace',{...deletion,invite},403)
  await api(adopted,'deleteSpace',deletion,403)
  await api(merged,'deleteSpace',deletion,409)
  await api(merged,'leaveSpace',{},403)
  await api(adopted,'leaveSpace',{invite})
  await api(adopted,'open',{invite},403)
  const current = await check(merged,{space:migrated},'B')
  assert.equal(current.members.length,0)
  const rejoined = await api(adopted,'join',{link:current.code})
  await api(merged,'deleteSpace',{...deletion, code:current.code,rev:0},409)
  await api(merged,'deleteSpace',{...deletion, code:current.code})
  await api(adopted,'open',{invite:rejoined.key},403)
  await api(adopted,'join',{link:current.code},403)
  await api(merged,'open',{space:migrated},403)
  assert.equal((await api(merged,'spaces')).spaces.length,2)
  const primary = await check(merged,{},'A')
  await api(merged,'deleteSpace',{rev:primary.rev,code:primary.code})
  await api(returning,'open',{},410)
  assert.equal((await api(returning,'spaces')).primary,false)
  await check(returning,{space:y},'Y')
  await check(adopted,{},'C')
  const fresh = await api(merged,'open',{create:true})
  await api(merged,'save',{rev:0,expectedCode:first,data:primary.data},412)
  const stale = await api(returning,'open',{rev:0,expectedCode:first})
  assert.deepEqual(stale.data.goods,[])
  const unchanged = await api(returning,'open',{rev:0,expectedCode:fresh.code})
  assert.equal(unchanged.data,undefined)
  assert.notEqual(fresh.code,first)
  assert.deepEqual(fresh.data.goods,[])
  await api(returning,'deleteSpace',{code:first,rev:0},409)
  const recipient = await guest()
  const accepted = await api(recipient,'join',{link:fresh.code,name:'Recipient'})
  const joined = await api(recipient,'open',{invite:accepted.key})
  const newItem = {id:crypto.randomUUID(),name:'Milk'}
  await api(recipient,'save',{rev:joined.rev,invite:accepted.key,data:{tasks:[],goods:[newItem]}})
  await api(merged,'offer',{to:joined.self})
  await api(recipient,'acceptOwner',{invite:accepted.key})
  await check(recipient,{},'Milk')
  await api(merged,'open',{},410)
  assert.equal((await api(merged,'accountStatus')).ownedLists,2)
  await check(returning,{space:x},'X')
  await check(merged,{space:y},'Y')
  await api(merged,'join',{link:fresh.code},403)
  sql.close()
})

test('Opening sharing never creates a list before submit', async () => {
  const src = read('sharing.js')
  const menu = src.slice(src.indexOf('async function spaceMenu'),src.indexOf('function editSelf'))
  for(const primary of [true,false]){
    const calls=[], elements={}
    const node=()=>({isConnected:true,children:[],setAttribute(){},removeAttribute(){},insertAdjacentHTML(){},
      querySelector(){return node()},value:'',append(el){this.children.push(el)},after(){}})
    const ctx={location:{hostname:"localhost"},settings(){},sheetRoute(){},dialog:{open:true},family:false,space:'',dirty:false,
      document:{createElement:node},$:id=>elements[id]??=node(),modal(){},icon(){},actionButton(){},
      ru:a=>a,scopeGlyph(){},escapeHTML:a=>a,chevron:'',norm:a=>a.toLowerCase(),
      request:async op=>{calls.push(op);return {primary,spaces:[]}}}
    await vm.runInNewContext(menu+'\nspaceMenu()',ctx)
    assert.deepEqual(calls,['spaces'])
    assert.equal(!!elements['#spaceForm'],!primary)
    if(primary)elements['#newSpace'].onclick()
    assert.equal(typeof elements['#spaceForm'].onsubmit,'function')
  }
})

test('Concurrent shared edits preserve distinct quantities and do not mutate the server snapshot',()=>{
  const merge=vm.runInNewContext(read('core.js')+'\nmergeRows',{toast(){},ru:x=>x})
  const remote = [{id:'a',name:'Rice',qty:'1 kg',priority:2}]
  const local = [{id:'a',name:'Rice',qty:'1 kg',priority:3},{id:'b',name:'Rice',qty:'2 kg'}]
  const merged = merge([{...remote[0],priority:0}],local,remote)
  assert.equal(merged.length,2)
  assert.equal(merged[0].priority,3)
  assert.equal(remote[0].priority,2)
})
