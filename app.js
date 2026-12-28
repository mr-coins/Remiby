const $=s=>document.querySelector(s), ru=(a,b)=>en?b:a
const dbKey='remiby.1', read=()=>JSON.parse(localStorage.getItem(dbKey)||'{"tasks":[],"goods":[],"sound":"system"}')
let db=read(),en=db.lang==='en',locale=()=>en?'en-US':'ru-RU'
const escapeHTML=s=>String(s).replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';')
const art={
 plus:'M12 5v14M5 12h14',
 bell:'M5 10a7 7 0 0 1 14 0v4l2 4H3l2-4zM10 21h4',
 bag:'M4 7h16l1 14H3zM8 10V6a4 4 0 1 1 8 0v4',
 tune:'M3 7h4m5 0h9M3 17h10m5 0h3M7 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M13 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+art[k]+'"/></svg>'
const drawing=shop=>`<svg viewBox="0 0 150 100" aria-hidden="true"><ellipse cx="75" cy="88" rx="50" ry="5" fill="#edefF5"/><g stroke="#343957" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">
${shop?'<path fill="#ffbe74" d="M51 61 29 25Q24 9 40 15L69 56M35 33l8-5M42 45l8-5"/><path fill="#9bd5ac" d="M89 59Q74 3 100 12Q108 17 99 40Q117 12 125 27Q130 42 89 59Z"/><circle cx="71" cy="38" r="15" fill="#ff968b"/><path fill="#bec5ff" d="M33 43h83l-9 41H44z"/><path d="M56 55l3 17m15-17v17m17-17-2 17M30 43h89"/>':'<path d="M52 76l-7 10m51-10 8 10M40 37Q23 24 43 13Q56 6 62 20M91 19Q105 4 116 21Q121 32 111 36" fill="#a2adff"/><circle cx="76" cy="49" r="36" fill="#b6bfff"/><circle cx="76" cy="49" r="28" fill="white"/><path d="M76 31v18l14 7" fill="none"/><circle cx="76" cy="49" r="3" fill="#343957"/>'}
<path d="M16 44v10m-5-5h10m109 8v12m-6-6h12" stroke="#929bea"/><circle cx="22" cy="72" r="3" fill="#ffbf60" stroke="none"/></g></svg>`
const dialog=$('dialog'), content=$('#content'), product=$('#product'), notice=$('#notice')
function modal(title,html){$('#modalTitle').textContent=title;content.innerHTML=html;if(!dialog.open)dialog.showModal();dialog.scrollTop=0}
$('#closeModal').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog&&e.clientY<dialog.getBoundingClientRect().top)dialog.close()}
let hide,undo
function toast(msg,action,label=ru('Отменить','Undo')){
 clearTimeout(hide);notice.hidden=false;notice.textContent=msg
 if(action){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{notice.hidden=true;action()};notice.append(b)}
 hide=setTimeout(()=>notice.hidden=true,action?8000:3500)
}
function commit(){
 try{localStorage.setItem(dbKey,JSON.stringify(db))}catch{alert(ru('Не удалось сохранить. Проверьте свободное место.','Unable to save. Check device storage.'))}
 render()
}
const pad=n=>String(n).padStart(2,'0'), date=(d=0,h=0,m=0)=>{let a=new Date();a.setDate(a.getDate()+d);a.setHours(h,m,0,0);return a}
const clock=t=>pad(new Date(t).getHours())+':'+pad(new Date(t).getMinutes())
const fmt=(t,o)=>new Date(t).toLocaleDateString(locale(),o)
const dayLabel=t=>[0,1,2].map(d=>date(d).toDateString()).includes(new Date(t).toDateString())?[ru('Сегодня','Today'),ru('Завтра','Tomorrow'),ru('Послезавтра','In two days')].find((v,d)=>date(d).toDateString()===new Date(t).toDateString()):fmt(t,{day:'numeric',month:'short',year:'numeric'})
const when=r=>dayLabel(r.at)+' · '+clock(r.at)+(r.range?'–'+clock(r.at+3600000):'')
const norm=s=>s.trim().toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ')
const foods=[
 ['🥔','Картошка','Potatoes','картоф|картош|potato'],['🥛','Молоко','Milk','молок|milk'],['🍞','Хлеб','Bread','хлеб|батон|bread'],['🥚','Яйца','Eggs','яйц|egg'],['🧀','Сыр','Cheese','сыр|cheese'],['🍗','Куриное филе','Chicken fillet','филе|ножк|окороч|грудк|бедр|fillet|drumstick'],['🐓','Целая курица','Whole chicken','куриц|курин|chicken'],['🍅','Помидоры','Tomatoes','томат|помид|tomato'],['🥒','Огурцы','Cucumbers','огур|cucumber'],['🥕','Морковь','Carrots','морков|carrot'],['🧅','Лук','Onion','лук|onion'],['🍏','Яблоки','Apples','яблок|apple'],['🍌','Бананы','Bananas','банан|banana'],['🧈','Масло','Butter','масл|butter'],['🥩','Мясо','Meat','мяс|говяд|свинин|beef|meat'],['🐟','Рыба','Fish','рыб|лосос|fish'],['☕','Кофе','Coffee','коф|coffee'],['🍵','Чай','Tea','чай|tea'],['💧','Вода','Water','вод[ау]|water'],['🍚','Рис','Rice','рис|rice'],['🧻','Бумага','Paper towels','бумаг|paper'],['🧼','Мыло','Soap','мыло|soap'],['🍝','Макароны','Pasta','макарон|паста|pasta'],['🍗','Куриные ножки','Chicken legs','голен|legs']]
const food=s=>foods.find(f=>new RegExp(f[3]).test(norm(s)))?.[0]||'🛍️'
const priorityName=n=>[ru('Без срочности','Normal'),ru('Срочно','Urgent'),ru('Очень срочно','Very urgent'),ru('В первую очередь','Top priority')][n]
const flame=n=>'<svg viewBox="0 0 24 24" fill="'+(n?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 22C5 22 2 15 6 9c0 2 1 3 2 3C7 7 13 5 11 2c5 2 6 6 5 9 1-1 2-2 2-4 6 9 1 15-6 15Z"/>'+(n?'<path stroke="none" fill="white" d="M12 20q-4-1 0-7 5 6 0 7Z"/>':'')+'</svg>'+(n?'<sup>'+n+'</sup>':'')
function fire(n=0,id='',name=''){
 const title=priorityName(n)+' · '+ru('Удерживайте для выбора','Hold to choose')
 return '<button type="button" class="fire level'+n+'" data-key="'+id+'" data-level="'+n+'" title="'+title+'" aria-label="'+escapeHTML(name)+' · '+title+'">'+flame(n)+'</button>'
}
let shoppingLevel=0,taskLevel=0,goodLevel=0
const picker=document.createElement('dialog')
picker.className='priorityPicker'
document.body.append(picker)
function setLevel(b,n){
 const key=b.dataset.key
 if(key==='basket'){shoppingLevel=n;b.outerHTML=fire(n,key,ru('Покупка','Item'));return}
 if(key==='task'||key==='good'){
 if(key==='task')taskLevel=n;else goodLevel=n
 b.outerHTML=fire(n,key,ru('Срочность','Priority'));return
 }
 const row=[...db.tasks,...db.goods].find(x=>x.id===key)
 if(!row)return
 row.priority=n;commit()
 const moved=document.querySelector('.fire[data-key="'+key+'"]')
 if(moved){
 const box=moved.closest('.row').parentElement
 if(box.scrollHeight>box.clientHeight)box.scrollTop=moved.getBoundingClientRect().top-box.getBoundingClientRect().top+box.scrollTop-8
 moved.focus({preventScroll:true})
 }
 toast(priorityName(n))
}
function chooseLevel(b){
 if(picker.open)return
 picker.innerHTML='<div class="heading"><h2>'+ru('Срочность','Priority')+'</h2><button type="button">×</button></div>'+[0,1,2,3].map(n=>'<button class="wide priorityOption" data-n="'+n+'" aria-pressed="'+(Number(b.dataset.level)===n)+'"><span class="level'+n+'">'+flame(n)+'</span>'+priorityName(n)+'</button>').join('')
 picker.onclick=e=>{
 const choice=e.target.closest('[data-n]')
 if(choice){picker.close();setLevel(b,Number(choice.dataset.n))}
 else if(e.target.closest('button'))picker.close()
 }
 picker.showModal()
}
let hold,down
function cancelHold(){clearTimeout(hold);down=null}
document.addEventListener('pointerdown',e=>{
 const b=e.target.closest('.fire');if(!b||e.button!==0)return
 cancelHold();down=[e.clientX,e.clientY]
 hold=setTimeout(()=>{cancelHold();if(b.isConnected)chooseLevel(b)},480)
},true)
document.addEventListener('pointermove',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>10)cancelHold()},true)
for(const ev of ['pointerup','pointercancel'])document.addEventListener(ev,cancelHold,true)
document.addEventListener('contextmenu',e=>{const b=e.target.closest('.fire');if(b){e.preventDefault();cancelHold();chooseLevel(b)}},true)
document.addEventListener('click',e=>{
 const b=e.target.closest('.fire');if(!b)return
 e.stopPropagation();e.preventDefault()
 if(!picker.open)setLevel(b,(Number(b.dataset.level)+1)%4)
},true)
document.addEventListener('keydown',e=>{const b=e.target.closest('.fire');if(b&&e.key==='ArrowDown'){e.preventDefault();chooseLevel(b)}})
function drawBasketFire(){
 $('#add .fire')?.remove()
 $('.plus').insertAdjacentHTML('beforebegin',fire(shoppingLevel,'basket',ru('Покупка','Item')))
}
function view(){
 const mode=location.hash.slice(1)
 document.body.dataset.view=mode
 $('#back').hidden=!['tasks','goods'].includes(mode)
 $('#add').hidden=mode!=='goods'
 if(mode!=='goods'){product.value='';shoppingLevel=0;drawBasketFire()}
 suggest();window.scrollTo(0,0)
}
window.onhashchange=view
$('#back').onclick=()=>location.hash=''
$('#buyNow').onclick=()=>{location.hash='goods';view();product.focus()}
$('.columns').addEventListener('click',e=>{
 const section=e.target.closest('section')
 if(section&&!location.hash&&(!e.target.closest('button,details,.food')||e.target.closest('[data-list]')))location.hash=section.querySelector('[data-list]').dataset.list
})
function suggest(){
 if(location.hash!=='#goods'){$('#suggest').innerHTML='';return}

 const q=norm(product.value),busy=new Set(db.goods.filter(g=>!g.done).map(g=>norm(g.name)))
 const history=db.goods.filter(x=>x.done).sort((a,b)=>b.used-a.used||b.done-a.done)
 const recent=[...history].sort((a,b)=>b.done-a.done)
 const chip=(g)=>'<button data-buy="'+escapeHTML(g.name)+'">'+food(g.name)+' '+escapeHTML(g.name)+'</button>'
 const list=(title,items)=>items.length?'<h3>'+title+'</h3><div class="wrap">'+items.map(chip).join('')+'</div>':''
 const candidates=[...history,...foods.map(f=>({name:f[en?2:1]}))].filter(g=>{
 const k=norm(g.name);if(busy.has(k)||!k.split(' ').some(w=>w.startsWith(q)))return false;busy.add(k);return true})
 $('#suggest').innerHTML=q?list(ru('Подсказки','Suggestions'),candidates.slice(0,6)):history.length?list(ru('Недавно','Recent'),recent.slice(0,4))+list(ru('Часто покупаете','Frequent'),history.filter(g=>g.used>1&&!recent.slice(0,4).includes(g)).slice(0,5)):list(ru('Быстро добавить','Quick add'),candidates.slice(0,5))
}
function buy(s){
 const name=s.trim();if(!name)return
 const match=db.goods.find(g=>norm(g.name)===norm(name))
 if(match&&!match.done)return toast(ru('Уже в списке','Already on your list'))
 if(match){match.priority=shoppingLevel;match.done=0;match.used++;match.added=Date.now()}
 else db.goods.push({priority:shoppingLevel,name,id:crypto.randomUUID(),done:0,used:1,added:Date.now()})
 shoppingLevel=0;product.value='';commit()
}
$('#add').onsubmit=e=>{e.preventDefault();buy(product.value);product.focus()}
product.oninput=suggest
$('#suggest').onclick=e=>{const b=e.target.closest('[data-buy]');if(b)buy(b.dataset.buy)}
function render(){
 drawBasketFire()
 document.documentElement.lang=en?'en':'ru'
 $('#settings').innerHTML=icon('tune');$('#settings').ariaLabel=ru('Настройки','Settings')
 $('#today').textContent=fmt(Date.now(),{weekday:'long',day:'numeric',month:'long'})
 $('#create').innerHTML=icon('bell')+ru('Напомнить','Remind');$('#buyNow').innerHTML=icon('bag')+ru('Купить','Buy');$('#back').textContent=ru('‹  На главную','‹  Back')
 product.placeholder=ru('Добавить покупку','Add an item');product.ariaLabel=product.placeholder
 $('.plus').innerHTML=icon('plus');$('.plus').ariaLabel=ru('Добавить','Add')
 for(const shop of [false,true]){
 const data=shop?db.goods:db.tasks,active=data.filter(r=>!r.done).sort((a,b)=>(b.priority||0)-(a.priority||0)||(shop?b.added-a.added:a.at-b.at)),done=data.filter(r=>r.done).sort((a,b)=>b.done-a.done)
 const holder=$(shop?'#shopping':'#reminders'),opened=holder.querySelector('details')?.open
 $(shop?'#st':'#rt').innerHTML='<button data-list="'+(shop?'goods':'tasks')+'">'+icon(shop?'bag':'bell')+(shop?ru('Покупки','Shopping'):ru('Напоминания','Reminders'))+'<span>'+active.length+'</span><i>›</i></button>'
 const row=r=>`<div class="row" data-id="${r.id}"><button data-check aria-label="${r.done?ru('Вернуть','Restore'):ru('Отметить','Complete')} ${escapeHTML(r.name)}">${r.done?'✓':'<i class="circle"></i>'}</button>${shop?'<span class="food">'+food(r.name)+'</span>':''}<button class="item">${escapeHTML(r.name)}${shop?'':'<small class="'+(!r.done&&r.at<Date.now()?'late':'')+'">'+when(r)+'</small>'}</button>${fire(r.priority,r.id,r.name)}</div>`
 const empty=shop?ru('Список пуст','Your list is empty'):ru('Всё спокойно','All clear')
 holder.innerHTML=(active.length?active.map(row).join(''):`<div class="empty">${drawing(shop)}<div><b>${empty}</b><small>${shop?ru('Отмечайте покупки прямо в магазине.','Check things off as you shop.'):ru('Здесь появятся ближайшие дела.','Upcoming reminders will appear here.')}</small></div></div>`)+(done.length?'<details '+(opened?'open':'')+'><summary>'+(shop?ru('Куплено','Bought'):ru('Выполнено','Completed'))+' · '+done.length+'</summary>'+done.map(row).join('')+'</details>':'')
 holder.onclick=e=>{
 const r=data.find(x=>x.id===e.target.closest('.row')?.dataset.id);if(!r)return
 if(e.target.closest('[data-check]')){
 const old=r.done;r.done=old?0:Date.now();commit()
 toast(old?ru('Возвращено','Restored'):shop?ru('Куплено','Bought'):ru('Готово','Done'),()=>{r.done=old;commit()})
 }else if(e.target.closest('button,.food')){if(shop)editGood(r);else edit(r)}
 }
 }
 suggest()
}
function remove(r,key){db[key]=db[key].filter(x=>x!==r);dialog.close();commit();toast(ru('Удалено','Deleted'),()=>{db[key].push(r);commit()})}
function editGood(r){
 modal(ru('Покупка','Shopping item'),'<input class="wide" id="rename"><button id="renameOk" class="primary wide">'+ru('Сохранить','Save')+'</button><button id="remove" class="danger wide">'+ru('Удалить','Delete')+'</button>')
 goodLevel=r.priority||0;$('#rename').insertAdjacentHTML('afterend',fire(goodLevel,'good',ru('Срочность','Priority')));$('#rename').value=r.name
 $('#renameOk').onclick=()=>{const name=$('#rename').value.trim();if(!name||db.goods.some(g=>g!==r&&norm(g.name)===norm(name)))return $('#rename').focus();r.priority=goodLevel;r.name=name;dialog.close();commit()}
 $('#remove').onclick=()=>remove(r,'goods')
}
const later=m=>Math.ceil((Date.now()+m*60000)/60000)*60000
function parseTime(raw){
 let name=raw.trim().replace(/^(?:напомни(?:ть)?(?: мне)?|remind me(?: to)?)\s*[, ]*/i,'').replace(/[.!?]+$/,'')
 const take=re=>{let v=name.match(re);if(v)name=name.replace(re,' ');return v}
 const rel=take(/(?:^|\s)(?:через|in)\s+(?:(\d+|один|два|пять|десять|пятнадцать|пол)\s*)?(час(?:а|ов)?|минут(?:у|ы)?|мин|hours?|minutes?)(?=$|[\s,])/i)
 let at
 if(rel){
 const n=Number(rel[1])||({два:2,пять:5,десять:10,пятнадцать:15,пол:.5}[rel[1]?.toLowerCase()]||1)
 at=later(n*(/час|hour/i.test(rel[2])?60:1))
 }else{
 const day=take(/(?:^|[\s,])(послезавтра|завтра|сегодня|day after tomorrow|tomorrow|today)(?=$|[\s,])/i)?.[1].toLowerCase()
 const part=take(/(?:^|[\s,])(с утра|утром|дн[её]м|в обед|вечером|ночью|morning|afternoon|evening|tonight)(?=$|[\s,])/i)?.[1].toLowerCase()
 const time=take(/(?:^|\s)(?:в|at)\s+([01]?\d|2[0-3])(?:[:.]([0-5]\d))?(?=$|[\s,])/i)
 if(!day&&!part&&!time)return null
 let h=time?+time[1]:/утр|morning/.test(part)?9:/вечер|evening/.test(part)?19:/ноч|tonight/.test(part)?22:part?13:10
 if(time&&h<12&&/вечер|evening|дн/.test(part))h+=12
 const offset=/после|day after/.test(day)?2:/завтра|tomorrow/.test(day)?1:0
 at=+date(offset,h,Number(time?.[2]||0))
 if(!day&&at<=Date.now())at=+date(1,h,Number(time?.[2]||0))
 if(day&&!offset&&!part&&!time&&at<=Date.now())at=later(60)
 }
 return {at,name:name.replace(/^[\s,]+|[\s,]+$/g,'').replace(/\s+/g,' ')}
}
function edit(r){
 const presets=[[ru('Через 5 мин','In 5 min'),later(5)],[ru('Через 30 мин','In 30 min'),later(30)],[ru('Через 15 минут','In 15 minutes'),later(15)],[ru('Через час','In an hour'),later(60)],[ru('Сегодня в обед','Today at lunch'),+date(0,13)],[ru('Сегодня вечером','This evening'),+date(0,19)],[ru('Завтра утром','Tomorrow morning'),+date(1,9)],[ru('Завтра в обед','Tomorrow at lunch'),+date(1,13)],[ru('Завтра вечером','Tomorrow evening'),+date(1,19)],[ru('Послезавтра в обед','Lunch in two days'),+date(2,13)],[ru('Через 2 часа','In 2 hours'),later(120)],[ru('Сегодня ночью','Tonight'),+date(0,22)],[ru('Послезавтра утром','In two days, AM'),+date(2,9)]].filter(x=>x[1]>Date.now()).sort((a,b)=>a[1]-b[1])
 let shownMonth=null,at=r?.at||later(60),range=r?.range||false,month=new Date(at),custom=false
 month.setDate(1)
 modal(r?ru('Изменить','Edit reminder'):ru('Новое напоминание','New reminder'),`<textarea id="task" rows="2" placeholder="${ru('О чём напомнить?','Remind me to…')}"></textarea><div id="choices"></div><small id="timing"></small><button class="primary wide" id="save">${r?ru('Сохранить','Save'):ru('Создать','Create')}</button><small id="hint"></small>${r?'<button id="export" class="wide">'+ru('В календарь телефона','Add to calendar')+'</button><button class="wide danger" id="erase">'+ru('Удалить','Delete')+'</button>':''}`)
  const input=$('#task');input.value=r?.name||''
 let manual=false,parsed=null,typed='',rec,baseTime=at
 input.insertAdjacentHTML('afterend','<button id="mic" aria-label="'+ru('Голосовой ввод','Voice input')+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6"/></svg></button><small id="speech"></small>')
 taskLevel=r?.priority||0;input.insertAdjacentHTML('afterend',fire(taskLevel,'task',ru('Срочность','Priority')));const mic=$('#mic'),status=$('#speech')
 function understand(spoken){
 parsed=parseTime(typed)
 if(parsed){at=parsed.at;range=false;custom=false;if(spoken&&parsed.name)input.value=parsed.name;draw()}
 else if(!manual&&at!==baseTime){at=baseTime;draw()}
 }
 const Recognizer=window.SpeechRecognition||window.webkitSpeechRecognition
 mic.onclick=()=>{
 if(rec){rec.stop();return}
 const fallback=()=>{status.textContent=ru('Голосовой ввод недоступен. Используйте микрофон клавиатуры.','Use the microphone on your keyboard.');input.focus()}
 if(!Recognizer)return fallback()
 try{
 rec=new Recognizer();rec.lang=locale()
 rec.onresult=e=>{if(!dialog.open||!input.isConnected)return;typed=input.value=e.results[0][0].transcript;manual=false;understand(true);refresh();status.textContent=''}
 rec.onerror=fallback
 rec.onend=()=>{rec=null;mic.classList.remove('picked');if(status.textContent.endsWith('…'))status.textContent=''}
 rec.start();mic.classList.add('picked');status.textContent=ru('Слушаю…','Listening…')
 }catch{rec=null;fallback()}
 }
 dialog.addEventListener('close',()=>{if(rec){rec.onerror=null;rec.abort()}},{once:true})
 function refresh(){
 $('#timing').textContent=when({at,range})
 $('#hint').textContent=at<=Date.now()?ru('Выберите время в будущем','Choose a future time'):range?ru('Сигнал в начале интервала','Alert at the start of the hour'):ru('При закрытом приложении используйте календарь телефона.','Use your calendar for alerts when the app is closed.')
 $('#save').disabled=!input.value.trim()||at<=Date.now()
 }
 function draw(){
 const choices=$('#choices');month=new Date(at);month.setDate(1);if(custom&&shownMonth)month=shownMonth
 if(!custom){
 choices.innerHTML='<div class="grid">'+presets.map(([t,a])=>'<button data-at="'+a+'" aria-pressed="'+(a===at&&!range)+'">'+t+'<small>'+clock(a)+'</small></button>').join('')+'</div><button class="wide" id="custom">'+icon('clock')+' '+ru('Выбрать дату и время','Pick date and time')+'</button>'
 choices.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>{manual=true;at=+b.dataset.at;range=false;draw()})
  choices.insertAdjacentHTML('afterbegin','<div class="scale"><output></output><input type="range" min="0" max="1435" step="5" aria-label="'+ru('Время суток','Time of day')+'"><div><span>'+ru('Ночь','Night')+'</span><span>'+ru('Утро','Morning')+'</span><span>'+ru('День','Day')+'</span><span>'+ru('Вечер','Evening')+'</span></div></div>')
 const slider=$('.scale input'),tip=$('.scale output')
 slider.value=new Date(at).getHours()*60+new Date(at).getMinutes()
 function paint(){
 const n=Number(slider.value),p=n/1435
 tip.textContent=(n<330||n>=1260?'🌙':n<600?'🌅':n<1020?'☀️':'🌇')+' '+clock(at)
 tip.style.left='clamp(44px,'+p*100+'%,calc(100% - 44px))'
 slider.setAttribute('aria-valuetext',clock(at))
 }
 paint()
 const anchor=new Date(at),auto=anchor.toDateString()===date().toDateString()
 slider.oninput=()=>{
 manual=true;range=false
 const n=Number(slider.value)
 at=new Date(anchor).setHours(0,n,0,0)
 if(auto&&at<=Date.now())at=+date(1,0,n)
 choices.querySelectorAll('[data-at]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.at===String(at)))
 paint();refresh()
 }
 $('#custom').onclick=()=>{custom=true;shownMonth=null;draw()}
 }else{
 const y=month.getFullYear(),m=month.getMonth(),selected=new Date(at)
 const days=Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>new Date(y,m,i+1))
 const week=ru('Пн Вт Ср Чт Пт Сб Вс','Mo Tu We Th Fr Sa Su').split(' ')
 choices.innerHTML=`<div class="bar"><button id="prev" aria-label="${ru('Назад','Previous')}" ${new Date(y,m+1,0)<date()?'disabled':''}>‹</button><b>${fmt(month,{month:'long',year:'numeric'})}</b><button id="next" aria-label="${ru('Далее','Next')}">›</button></div>
 <div class="calendar">${week.map(x=>'<small>'+x+'</small>').join('')}${'<i></i>'.repeat((days[0].getDay()+6)%7)}${days.map(d=>'<button data-day="'+(+d)+'" aria-pressed="'+(d.toDateString()===selected.toDateString())+'" '+(d<date()?'disabled':'')+'>'+d.getDate()+'</button>').join('')}</div>
 <div class="bar"><b>${dayLabel(at)}</b><input type="time" id="exact" aria-label="${ru('Точное время','Exact time')}" value="${clock(at)}"></div>
 <div class="wrap">${[8,9,12,13,17,18,19,20].map(h=>{const start=new Date(at).setHours(h,0,0,0);return '<button data-slot="'+start+'" aria-pressed="'+(range&&at===start)+'" '+(start<=Date.now()?'disabled':'')+'>'+h+'–'+(h+1)+'</button>'}).join('')}</div>
 <button id="quick" class="wide">${ru('Быстрый выбор','Quick picks')}</button>`
 $('#prev').onclick=()=>{shownMonth=month;month.setMonth(m-1);draw()}
 $('#next').onclick=()=>{shownMonth=month;month.setMonth(m+1);draw()}
 $('#quick').onclick=()=>{custom=false;draw()}
 choices.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{manual=true;at=new Date(+b.dataset.day).setHours(selected.getHours(),selected.getMinutes(),0,0);draw()})
 choices.querySelectorAll('[data-slot]').forEach(b=>b.onclick=()=>{manual=true;at=+b.dataset.slot;range=true;draw()})
 $('#exact').onchange=e=>{if(e.target.value){manual=true;at=selected.setHours(...e.target.value.split(':').map(Number),0,0);range=false;draw()}}
 }
 refresh()
 }
 input.oninput=()=>{typed=input.value;if(!manual)understand(false);refresh()}
 draw()
 if(!r)input.focus()
 if(r){$('#erase').onclick=()=>remove(r,'tasks');$('#export').onclick=()=>calendar({...r,at,range,name:input.value})}
 $('#save').onclick=()=>{
 if(!input.value.trim()||at<=Date.now())return refresh()
 const entry=r||{id:crypto.randomUUID()}
 Object.assign(entry,{priority:taskLevel,at,range,name:(!manual&&parsed?.name||input.value.trim()),done:0,fired:false})
 if(!r)db.tasks.push(entry)
 dialog.close();commit()
 toast(when(entry),()=>calendar(entry),ru('В календарь','Calendar'))
 }
}
$('#create').onclick=()=>edit()
function calendar(r){
 const utc=t=>new Date(t).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
 const safe=r.name.replace(/[\\,;]/g,c=>'\\'+c).replace(/\r?\n/g,'\\n')
 const text=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Remiby//PWA//EN','BEGIN:VEVENT','UID:'+r.id+'@remiby','DTSTAMP:'+utc(Date.now()),'DTSTART:'+utc(r.at),'DTEND:'+utc(r.at+(r.range?60:5)*60000),'SUMMARY:'+safe,'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:'+safe,'END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/calendar;charset=utf-8'}));a.download='Remiby.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
let audio,install
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();install=e})
document.addEventListener('pointerdown',()=>{if(window.AudioContext){audio??=new AudioContext();if(audio.state==='suspended')audio.resume()}},{passive:true})
let source,timer,queue=[]
const alarm=document.createElement('dialog')
document.body.append(alarm);alarm.className='alarm'
function stopAlarm(){
 clearTimeout(timer);if(source){source.stop();source.disconnect();source=null}
 alarm.close();queue=[]
}
alarm.oncancel=stopAlarm
function pulse(ctx){
 const rate=ctx.sampleRate,b=ctx.createBuffer(1,3*rate,rate),x=b.getChannelData(0)
 const soft=db.sound==='soft'
 // Two distinct calls, with a longer final pulse and a short quiet gap.
 for(const [start,duration,gain] of [[0,.39,.77],[.44,.39,.91],[1.12,.32,.88],[1.49,.32,.94],[1.87,.76,1]]){
  const startSample=Math.round(rate*start)
  for(let i=0;i<duration*rate;i++){
   const t=i/rate,u=t/duration
   const f=soft?487:675
   const p=2*Math.PI*(f*t+(soft?1.1:3.5)*(1-Math.exp(-24*t))+.045*Math.sin(2*Math.PI*5*t))
   const env=Math.sin(Math.PI/2*Math.min(1,t/.022,(duration-t)/.09))**2
   const wave=.6*Math.sin(p)+.26*Math.sin(p*1.503)+.14*Math.sin(p*2.01)
   x[startSample+i]=(soft?.48:.94)*gain*env*(1-.26*u)*wave
  }
 }
 return b
}
async function ring(r){
 if(queue[0]?.id==='test')stopAlarm()
 queue.push(r)
 if(audio?.state==='suspended')audio.resume().catch(()=>{})
 const seconds=({short:3,long:30,loop:0})[db.duration]??30
 if(audio&&db.sound!=='silent'&&!source){
 source=audio.createBufferSource();source.buffer=pulse(audio);source.loop=true;source.connect(audio.destination);source.start()
 }
 alarm.innerHTML='<div class="alertSymbol">'+icon('bell')+'</div><small>'+clock(Date.now())+'</small><h2></h2><p></p><button class="primary wide" id="silence">'+ru('Остановить','Stop')+'</button>'+(r.id==='test'?'':'<button class="wide" id="snooze">'+ru('Отложить на 10 минут','Snooze 10 min')+'</button>')
 alarm.querySelector('h2').textContent=queue.map(x=>x.name).join(' · ')
 alarm.querySelector('p').textContent=!source?ru('Без звука','Silent'):seconds?seconds+ru(seconds===3?' секунды':' секунд',' seconds'):ru('Пока не выключите','Until stopped')
 $('#silence').onclick=stopAlarm
 if($('#snooze'))$('#snooze').onclick=()=>{for(const x of queue){x.at=later(10);x.fired=false;x.range=false}stopAlarm();commit()}
 if(!alarm.open)alarm.showModal()
 clearTimeout(timer)
 if(seconds||!source)timer=setTimeout(stopAlarm,source?seconds*1000:6000)
 if(permitted()&&navigator.serviceWorker)try{
 const sw=await navigator.serviceWorker.getRegistration('./')
 if(sw?.active)await sw.showNotification('Remiby',{body:r.name,tag:r.id,icon:'192.png',silent:db.sound==='silent'||audio?.state==='running'})
 }catch{}
}
function tick(){
 const due=db.tasks.filter(r=>!r.done&&!r.fired&&r.at<=Date.now())
 if(!due.length)return
 for(const r of due)r.fired=true
 commit();for(const r of due)ring(r)
}
function settings(){
 modal(ru('Настройки','Settings'),`<label>Язык / Language<select id="lang"><option value="ru">Русский</option><option value="en">English</option></select></label>
 <button class="wide" id="permission">${permitted()?ru('Уведомления включены','Notifications enabled'):ru('Включить уведомления','Enable notifications')}</button>
 <label>${ru('Звук','Sound')}<select id="sound"><option value="system">${'Remiby'}</option><option value="soft">${ru('Мягкий звон','Soft chime')}</option><option value="silent">${ru('Без звука','Silent')}</option></select></label>
 <label>${ru('Длительность','Duration')}<select id="duration"><option value="short">${ru('Короткий · 3 секунды','Short · 3 seconds')}</option><option value="long">${ru('Длинный · 30 секунд','Long · 30 seconds')}</option><option value="loop">${ru('Пока не выключу','Until stopped')}</option></select></label><button id="test" class="wide">${ru('Проверить сигнал','Test alert')}</button>
 <p id="status"></p><p>${ru('Напоминания срабатывают, пока приложение активно. Для сигнала при закрытом приложении откройте напоминание и добавьте его в календарь телефона. При изменении проверьте событие в календаре отдельно.','Alerts run while the app is active. Add reminders to your calendar for alerts when closed. Check calendar events separately after edits.')}</p>
 <p>${ru('Списки и история хранятся в этом браузере.','Lists and history are stored in this browser.')}</p>
 <button class="wide" id="install">${ru('Установить Remiby','Install Remiby')}</button><small id="help"></small>`)
 $('#lang').value=en?'en':'ru';$('#lang').onchange=e=>{db.lang=e.target.value;en=db.lang==='en';commit();settings()}
 $('#duration').value=db.duration||'long';$('#duration').onchange=e=>{db.duration=e.target.value;commit()};$('#sound').value=db.sound;$('#sound').onchange=e=>{db.sound=e.target.value;commit()}
 $('#permission').disabled=permitted()
 $('#permission').onclick=async()=>{
 try{if(window.Notification&&await Notification.requestPermission()==='granted')return settings()}catch{}
 $('#status').textContent=ru('Проверьте разрешения сайта в браузере или установите приложение.','Check site permissions or install the app.')
 }
 $('#test').onclick=()=>{ring({id:'test',name:ru('Проверка напоминания','Test reminder')});$('#status').textContent=ru('Тестовый сигнал · ','Test alert · ')+clock(Date.now())}
 $('#install').onclick=async()=>{if(install){await install.prompt();install=null}else $('#help').textContent=ru('В меню браузера выберите «Добавить на главный экран».','Choose Add to Home Screen in your browser menu.')}
}
$('#settings').onclick=settings
window.onstorage=e=>{if(e.key===dbKey){db=read();en=db.lang==='en';render()}}
document.onvisibilitychange=()=>{if(!document.hidden){tick();render()}}
render();view();tick();setInterval(tick,2000);setInterval(render,60000)
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>toast(ru('Офлайн-режим недоступен','Offline mode unavailable')))

function permitted(){return window.Notification?.permission==='granted'}
