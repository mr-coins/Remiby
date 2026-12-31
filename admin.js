const $ = selector => document.querySelector(selector)
let key = location.hash.slice(1), page = 0, search = '', until, version = 0, exporting = false
history.replaceState(null, '', location.pathname)
const number = n => Number(n).toLocaleString('ru-RU')
const percent = (n,d) => d ? (100*n/d).toLocaleString('ru-RU',{maximumFractionDigits:1})+'%' : '—'
const date = t => t ? new Date(t).toLocaleDateString('ru-RU',{timeZone:'UTC'}) : '—'
const day = n => new Date(Date.now()-n*86400000).toISOString().slice(0,10)
function add(node,tag,text,cls) {
  const el=document.createElement(tag)
  if(text!==undefined)el.textContent=text
  if(cls)el.className=cls
  node.append(el)
  return el
}
function row(table,values) {
  const tr=add(table,'tr')
  for(const value of values)add(tr,'td',value)
}
function bar(node,label,value,total,note) {
  const box=add(node,'div','','row'),head=add(box,'div','','line')
  add(head,'b',label)
  add(head,'span',number(value)+' · '+percent(value,total))
  const track=add(box,'progress')
  track.max=total||1
  track.value=value
  track.setAttribute('aria-label',label)
  if(note)add(box,'small',note)
}
function overview({stats:s,channels,history,retention}) {
  for(const id of ['summary','funnel','returns','graph','range','channels','activation','daily'])$('#'+id).replaceChildren()
  const sum=k=>channels.reduce((a,r)=>a+r[k],0)
  const start=channels.map(c=>c.since).sort()[0]
  for(const [label,value,note] of [
    ['Визиты на сайт',start?number(sum('views')):'—','За 30 дней'],
    ['Аккаунты',number(s.total),'Новых за неделю · '+number(s.new7)],
    ['Активны сегодня',number(s.dau),'За 7 дней · '+number(s.wau)],
    ['Активны за 30 дней',number(s.mau),'Визитов · '+number(s.visits)]
  ]){
    const tile=add($('#summary'),'div','','tile')
    add(tile,'small',label);add(tile,'strong',value);add(tile,'small',note)
  }
  if(!start)add($('#funnel'),'p','Ждём первых визитов')
  else {
    let last=sum('views')
    for(const [k,label] of [['views','Зашли на сайт'],['web','Выбрали веб-версию'],['opened','Открыли приложение'],['added','Добавили запись']]){
      const n=sum(k),lost=last-n
      bar($('#funnel'),label,n,sum('views'),k==='views'||!last?'':'Потеря на переходе · '+lost+' ('+percent(lost,last)+')')
      last=n
    }
  }
  $('#downloads').textContent='Отдельный путь · нажали «Скачать APK» — '+sum('downloads')+'. Установка не подтверждается.'
  for(const r of retention)bar($('#returns'),'День '+r.n,r.returned,r.eligible,'Вернулись '+r.returned+' из '+r.eligible)
  const max=Math.max(1,...history.map(r=>r.people))
  for(let i=29;i>=0;i--){
    const d=day(i),r=history.find(x=>x.day===d)
    const box=add($('#graph'),'div')
    box.title=date(d)+' · '+(r?.people||0)
    add(box,'i').style.height=(100*(r?.people||0)/max)+'%'
    row($('#daily'),[date(d),r?.people||0,r?.visits||0])
  }
  for(const i of [29,14,0])add($('#range'),'small',date(day(i)))
  $('#since').textContent=start?'За 30 дней · первый визит в периоде '+date(start):'История появится после первого визита'
  const sources={direct:'Прямые',other:'Другие',instagram:'Instagram',telegram:'Telegram',google:'Google'}
  for(const c of channels)row($('#channels'),[sources[c.channel]||'Другие',c.views,c.opened,c.added,c.downloads])
  bar($('#activation'),'Сохранили список в облаке',s.activated,s.total,'Из всех аккаунтов · '+s.total)
  $('#referral').textContent='Новых подключений к общим спискам за 30 дней · '+s.joined+'. Учитываются оставшиеся участники.'
}
async function request(params) {
  const response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','x-remiby':'1'},
    credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',body:JSON.stringify({op:'report',key,...params})})
  if(!response.ok)throw Error(String(response.status))
  return response.json()
}
const values=u=>[u.email||(u.registered?'Google':'По коду'),date(u.created),u.activated?'Да':'Нет',date(u.last_seen),u.days,u.visits]
async function load(n,listOnly=false){
  const current=++version
  $('#message').textContent='Загрузка…'
  try{
    const result=await request({page:n,search,until:listOnly?until:undefined,listOnly})
    if(version!==current)return
    if(!listOnly)overview(result)
    until=result.until
    page=n
    $('#people').replaceChildren()
    for(const user of result.users)row($('#people'),values(user))
    $('#page').textContent=(page+1)+' / '+Math.max(1,Math.ceil(result.matched/50))
    $('#count').textContent='Найдено · '+number(result.matched)
    $('#prev').disabled=page===0
    $('#next').disabled=(page+1)*50>=result.matched
    $('#export').disabled=exporting||!result.matched
    $('#message').textContent='Обновлено '+new Date().toLocaleTimeString('ru-RU')+' · даты в UTC'
    $('#unlock').hidden=true
    $('main').hidden=$('#lock').hidden=$('#refresh').hidden=false
  }catch(e){
    if(version!==current)return
    if(e.message==='403'){
      key=''
      $('main').hidden=true
      $('#unlock').hidden=false
    }
    $('#message').textContent=e.message==='403'?'Проверьте ключ':e.message==='429'?'Повторите через минуту':'Не удалось обновить данные'
  }
}
function csvCell(value){
  const s=String(value??'').replace(/[\r\n\t]/g,' ')
  return '"'+(/^\s*[=+@\-＝＋＠－]/u.test(s)?"'":'')+s.replaceAll('"','""')+'"'
}
$('#export').onclick=async()=>{
  if(exporting)return
  exporting=true
  $('#export').disabled=true
  const params={search,until,export:true}
  try{
    const rows=[['Email','Регистрация UTC','Синхронизация','Активность UTC (30 дней)','Активных дней','Визитов']]
    let p=0,expected
    do{
      const result=await request({...params,page:p++})
      expected??=result.matched
      if(result.matched!==expected||!result.users.length)throw Error()
      for(const u of result.users)rows.push(values(u))
      $('#export').textContent=(rows.length-1)+' / '+expected
    }while(rows.length-1<expected)
    const file=new Blob(['\uFEFF',rows.map(r=>r.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'})
    const a=document.createElement('a')
    a.href=URL.createObjectURL(file)
    a.download='Remiby-'+day(0)+'.csv'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }catch{$('#message').textContent='Экспорт прерван. Обновите список и повторите.'}
  finally{exporting=false;$('#export').disabled=false;$('#export').textContent='Скачать CSV'}
}
function tab(users){
  $('#overviewTab').setAttribute('aria-pressed',String(!users))
  $('#usersTab').setAttribute('aria-pressed',String(users))
  $('#accounts').hidden=!users
  $('#overview').hidden=users
}
$('#usersTab').onclick=()=>tab(true)
$('#overviewTab').onclick=()=>tab(false)
$('#unlock').onsubmit=e=>{e.preventDefault();key=$('#unlock input').value.trim();$('#unlock').reset();load(0)}
$('#lock').onclick=()=>location.reload()
$('#search').onsubmit=e=>{e.preventDefault();search=$('#search input').value.trim();load(0,true)}
$('#refresh').onclick=()=>load(0)
$('#prev').onclick=()=>load(page-1,true)
$('#next').onclick=()=>load(page+1,true)
addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
if(key)load(0)
else $('#unlock').hidden=false
