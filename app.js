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
function suggest(){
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
 if(match){match.done=0;match.used++;match.added=Date.now()}
 else db.goods.push({name,id:crypto.randomUUID(),done:0,used:1,added:Date.now()})
 product.value='';commit()
}
$('#add').onsubmit=e=>{e.preventDefault();buy(product.value);product.focus()}
product.oninput=suggest
$('#suggest').onclick=e=>{const b=e.target.closest('[data-buy]');if(b)buy(b.dataset.buy)}
function render(){
 document.documentElement.lang=en?'en':'ru'
 $('#settings').innerHTML=icon('tune');$('#settings').ariaLabel=ru('Настройки','Settings')
 $('#today').innerHTML=ru('Сегодня','Today')+'<small>'+fmt(Date.now(),{weekday:'long',day:'numeric',month:'long'})+'</small>'
 $('#create').innerHTML=icon('plus')+ru('Создать новое','Create new')
 product.placeholder=ru('Добавить покупку','Add an item');product.ariaLabel=product.placeholder
 $('.plus').innerHTML=icon('plus');$('.plus').ariaLabel=ru('Добавить','Add')
 for(const shop of [false,true]){
 const data=shop?db.goods:db.tasks,active=data.filter(r=>!r.done).sort((a,b)=>shop?b.added-a.added:a.at-b.at),done=data.filter(r=>r.done).sort((a,b)=>b.done-a.done)
 const holder=$(shop?'#shopping':'#reminders'),opened=holder.querySelector('details')?.open
 $(shop?'#st':'#rt').innerHTML=icon(shop?'bag':'bell')+(shop?ru('Покупки','Shopping'):ru('Напоминания','Reminders'))+'<span>'+active.length+'</span>'+(shop?'':'<button aria-label="'+ru('Новое напоминание','New reminder')+'" onclick="edit()">'+icon('plus')+'</button>')
 const row=r=>`<div class="row" data-id="${r.id}"><button data-check aria-label="${r.done?ru('Вернуть','Restore'):ru('Отметить','Complete')} ${escapeHTML(r.name)}">${r.done?'✓':'<i class="circle"></i>'}</button>${shop?'<span class="food">'+food(r.name)+'</span>':''}<button class="item">${escapeHTML(r.name)}${shop?'':'<small class="'+(!r.done&&r.at<Date.now()?'late':'')+'">'+when(r)+'</small>'}</button></div>`
 const empty=shop?ru('Список пуст','Your list is empty'):ru('Всё спокойно','All clear')
 holder.innerHTML=(active.length?active.map(row).join(''):`<div class="empty">${drawing(shop)}<div><b>${empty}</b><small>${shop?ru('Отмечайте покупки прямо в магазине.','Check things off as you shop.'):ru('Здесь появятся ближайшие дела.','Upcoming reminders will appear here.')}</small></div></div>`)+(done.length?'<details '+(opened?'open':'')+'><summary>'+(shop?ru('Куплено','Bought'):ru('Выполнено','Completed'))+' · '+done.length+'</summary>'+done.map(row).join('')+'</details>':'')
 holder.onclick=e=>{
 const r=data.find(x=>x.id===e.target.closest('.row')?.dataset.id);if(!r)return
 if(e.target.closest('[data-check]')||shop&&!r.done&&e.target.closest('.food')){
 const old=r.done;r.done=old?0:Date.now();commit()
 toast(old?ru('Возвращено','Restored'):shop?ru('Куплено','Bought'):ru('Готово','Done'),()=>{r.done=old;commit()})
 }else if(shop)editGood(r);else edit(r)
 }
 }
 suggest()
}
function remove(r,key){db[key]=db[key].filter(x=>x!==r);dialog.close();commit();toast(ru('Удалено','Deleted'),()=>{db[key].push(r);commit()})}
function editGood(r){
 modal(ru('Покупка','Shopping item'),'<input class="wide" id="rename"><button id="renameOk" class="primary wide">'+ru('Сохранить','Save')+'</button><button id="remove" class="danger wide">'+ru('Удалить','Delete')+'</button>')
 $('#rename').value=r.name
 $('#renameOk').onclick=()=>{const name=$('#rename').value.trim();if(!name||db.goods.some(g=>g!==r&&norm(g.name)===norm(name)))return $('#rename').focus();r.name=name;dialog.close();commit()}
 $('#remove').onclick=()=>remove(r,'goods')
}
const later=m=>Math.ceil((Date.now()+m*60000)/60000)*60000
function edit(r){
 const presets=[[ru('Через 15 минут','In 15 minutes'),later(15)],[ru('Через час','In an hour'),later(60)],[ru('Сегодня в обед','Today at lunch'),+date(0,13)],[ru('Сегодня вечером','This evening'),+date(0,19)],[ru('Завтра утром','Tomorrow morning'),+date(1,9)],[ru('Завтра в обед','Tomorrow at lunch'),+date(1,13)],[ru('Завтра вечером','Tomorrow evening'),+date(1,19)],[ru('Послезавтра в обед','Lunch in two days'),+date(2,13)]].filter(x=>x[1]>Date.now())
 let at=r?.at||presets[1][1],range=r?.range||false,month=new Date(at),custom=false
 month.setDate(1)
 modal(r?ru('Изменить','Edit reminder'):ru('Новое напоминание','New reminder'),`<textarea id="task" rows="2" placeholder="${ru('О чём напомнить?','Remind me to…')}"></textarea><div id="choices"></div><small id="timing"></small><button class="primary wide" id="save">${r?ru('Сохранить','Save'):ru('Создать','Create')}</button><small id="hint"></small>${r?'<button id="export" class="wide">'+ru('В календарь телефона','Add to calendar')+'</button><button class="wide danger" id="erase">'+ru('Удалить','Delete')+'</button>':''}`)
 const input=$('#task');input.value=r?.name||''
 function refresh(){
 $('#timing').textContent=when({at,range})
 $('#hint').textContent=at<=Date.now()?ru('Выберите время в будущем','Choose a future time'):range?ru('Сигнал в начале интервала','Alert at the start of the hour'):ru('При закрытом приложении используйте календарь телефона.','Use your calendar for alerts when the app is closed.')
 $('#save').disabled=!input.value.trim()||at<=Date.now()
 }
 function draw(){
 const choices=$('#choices')
 if(!custom){
 choices.innerHTML='<div class="grid">'+presets.map(([t,a])=>'<button data-at="'+a+'" aria-pressed="'+(a===at&&!range)+'">'+t+'<small>'+clock(a)+'</small></button>').join('')+'</div><button class="wide" id="custom">'+icon('clock')+' '+ru('Выбрать дату и время','Pick date and time')+'</button>'
 choices.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>{at=+b.dataset.at;range=false;draw()})
 $('#custom').onclick=()=>{custom=true;draw()}
 }else{
 const y=month.getFullYear(),m=month.getMonth(),selected=new Date(at)
 const days=Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>new Date(y,m,i+1))
 const week=ru('Пн Вт Ср Чт Пт Сб Вс','Mo Tu We Th Fr Sa Su').split(' ')
 choices.innerHTML=`<div class="bar"><button id="prev" aria-label="${ru('Назад','Previous')}" ${new Date(y,m+1,0)<date()?'disabled':''}>‹</button><b>${fmt(month,{month:'long',year:'numeric'})}</b><button id="next" aria-label="${ru('Далее','Next')}">›</button></div>
 <div class="calendar">${week.map(x=>'<small>'+x+'</small>').join('')}${'<i></i>'.repeat((days[0].getDay()+6)%7)}${days.map(d=>'<button data-day="'+(+d)+'" aria-pressed="'+(d.toDateString()===selected.toDateString())+'" '+(d<date()?'disabled':'')+'>'+d.getDate()+'</button>').join('')}</div>
 <div class="bar"><b>${dayLabel(at)}</b><input type="time" id="exact" aria-label="${ru('Точное время','Exact time')}" value="${clock(at)}"></div>
 <div class="wrap">${[8,9,12,13,17,18,19,20].map(h=>{const start=new Date(at).setHours(h,0,0,0);return '<button data-slot="'+start+'" aria-pressed="'+(range&&at===start)+'" '+(start<=Date.now()?'disabled':'')+'>'+h+'–'+(h+1)+'</button>'}).join('')}</div>
 <button id="quick" class="wide">${ru('Быстрый выбор','Quick picks')}</button>`
 $('#prev').onclick=()=>{month.setMonth(m-1);draw()}
 $('#next').onclick=()=>{month.setMonth(m+1);draw()}
 $('#quick').onclick=()=>{custom=false;draw()}
 choices.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{at=new Date(+b.dataset.day).setHours(selected.getHours(),selected.getMinutes(),0,0);draw()})
 choices.querySelectorAll('[data-slot]').forEach(b=>b.onclick=()=>{at=+b.dataset.slot;range=true;draw()})
 $('#exact').onchange=e=>{if(e.target.value){at=selected.setHours(...e.target.value.split(':').map(Number),0,0);range=false;draw()}}
 }
 refresh()
 }
 input.oninput=refresh
 draw()
 if(!r)input.focus()
 if(r){$('#erase').onclick=()=>remove(r,'tasks');$('#export').onclick=()=>calendar({...r,at,range,name:input.value})}
 $('#save').onclick=()=>{
 if(!input.value.trim()||at<=Date.now())return refresh()
 const entry=r||{id:crypto.randomUUID()}
 Object.assign(entry,{at,range,name:input.value.trim(),done:0,fired:false})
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
function chime(){
 if(db.sound==='silent'||!audio)return
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 o.type='sine';o.frequency.value=db.sound==='soft'?523:880;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.0001,t+.9);o.connect(g).connect(audio.destination);o.start();o.stop(t+1)
}
const permitted=()=>window.Notification?.permission==='granted'
async function ring(r){
 let shown=false
 if(permitted()&&navigator.serviceWorker){
 try{const sw=await navigator.serviceWorker.getRegistration('./');if(sw?.active){await sw.showNotification('Remiby',{body:r.name,tag:r.id,icon:'192.png',silent:db.sound!=='system'});shown=true}}catch{}
 }
 if(!shown||db.sound==='soft')chime()
 toast(r.name)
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
 <label>${ru('Звук','Sound')}<select id="sound"><option value="system">${ru('Системный сигнал','System notification')}</option><option value="soft">${ru('Мягкий звон','Soft chime')}</option><option value="silent">${ru('Без звука','Silent')}</option></select></label>
 <button id="test" class="wide">${ru('Проверить сигнал','Test alert')}</button>
 <p id="status"></p><p>${ru('Напоминания срабатывают, пока приложение активно. Для сигнала при закрытом приложении откройте напоминание и добавьте его в календарь телефона. При изменении проверьте событие в календаре отдельно.','Alerts run while the app is active. Add reminders to your calendar for alerts when closed. Check calendar events separately after edits.')}</p>
 <p>${ru('Списки и история хранятся в этом браузере.','Lists and history are stored in this browser.')}</p>
 <button class="wide" id="install">${ru('Установить Remiby','Install Remiby')}</button><small id="help"></small>`)
 $('#lang').value=en?'en':'ru';$('#lang').onchange=e=>{db.lang=e.target.value;en=db.lang==='en';commit();settings()}
 $('#sound').value=db.sound;$('#sound').onchange=e=>{db.sound=e.target.value;commit();chime()}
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
render();tick();setInterval(tick,2000);setInterval(render,60000)
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>toast(ru('Офлайн-режим недоступен','Offline mode unavailable')))

