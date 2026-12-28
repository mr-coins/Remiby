const $=s=>document.querySelector(s), ru=(a,b)=>en?b:a
const inviteKey='remiby.invitation'
const localMode=new Set()
let personal=JSON.parse(localStorage.getItem('remiby.1')||'{"tasks":[],"goods":[]}')
let privateSnapshot=JSON.stringify(personal)

let selfId='owner',roster=[],joining=null
let access={scope:'both',edit:false,remove:false,complete:false},pendingInvite=false
let registered=false,members=[],canFinish=false,link='',label='',started=false,importing=false
let invite=null,code=null,rev=-1,busySync=false,dirty=false,connected=false
let base={tasks:[],goods:[]}
const family=['/family','/family.html','/family/'].includes(location.pathname)
if(family){
 const fragment=location.hash.slice(1)
 if(fragment==='own'||fragment==='import'||fragment==='manage'){
 pendingInvite=fragment==='manage'
 importing=fragment==='import'
 sessionStorage.removeItem(inviteKey)
 history.replaceState(null,'','/family')
 }else if(fragment.startsWith('share=')){
 link=longKey(fragment.slice(6))
 history.replaceState(null,'','/family')
 }else if(fragment.startsWith('join=')){
 sessionStorage.setItem(inviteKey,fragment.slice(5))
 history.replaceState(null,'','/family')
 }
 invite=sessionStorage.getItem(inviteKey)
}
const shareData=()=>({tasks:db.tasks.map(({fired,...r})=>r),goods:db.goods})
const copyData=()=>structuredClone(shareData())
let offer=null,filterKey=''
function setStatus(t){$('#syncStatus').textContent=t;$('.familyBar').hidden=!/Нет |отказ|удал|Access denied|Not synced|failed/i.test(t)}
async function request(op,extra={}){
 const response=await fetch('/api',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','x-remiby':'1'},body:JSON.stringify({op,invite,rev,scope:access.scope,...extra}),signal:AbortSignal.timeout(12000)})
 if(!response.ok)throw Error(String(response.status))
 return response.json()
}
function mergeRows(before,local,remote){
 const B=new Map(before.map(r=>[r.id,r])),L=new Map(local.map(r=>[r.id,r])),R=new Map(remote.map(r=>[r.id,r]))
 for(const [id,r] of B)if(!L.has(id))R.delete(id)
 for(const [id,r] of L){
 const old=B.get(id),next=R.get(id)
 if(!old){if(!r.done&&[...R.values()].some(x=>!x.done&&norm(x.name)===norm(r.name)&&x.at===r.at)){toast(ru('Уже добавлено другим участником','Already added by another member'));continue}R.set(id,r);continue}
 if(next)for(const k of Object.keys(r))if(JSON.stringify(old[k])!==JSON.stringify(r[k]))next[k]=r[k]
 }
 return [...R.values()]
}
function markFired(){
 for(const r of db.tasks)r.fired=localStorage.getItem('alarm:'+r.id)===String(r.at)
}
async function sync(rotate=false){
 if(!family||busySync||(!dirty&&dialog.open&&!$('#share')&&!invite&&!rotate))return
 busySync=true
 try{
 if(!started){
 if(link){
 const saved='remiby.member.'+link
 const known=localStorage.getItem(saved)
 const result=known?{key:known}:await request('join',{link,...joining})
 joining=null
 invite=result.key||null
 if(invite){localStorage.setItem(saved,invite);sessionStorage.setItem(inviteKey,invite)}
 else sessionStorage.removeItem(inviteKey)
 link=''
 }
 if(!invite)await request('start')
 started=true
 }
 if(dirty&&rev>=0&&!rotate){
 const data=copyData()
 const res=await request('save',{data})
 base=data;rev=res.rev;dirty=JSON.stringify(data)!==JSON.stringify(shareData())
 }else{
 const res=await request(rotate?'rotate':'open')
 const rightsChanged=JSON.stringify(access)!==JSON.stringify(res.rights)
 if(invite&&rightsChanged){dialog.close();picker.close();dirty=false}
 if(res.data&&dialog.open&&!$('#share'))return
 access=res.rights
 document.body.dataset.scope=access.scope
 if(access.scope!=='both'&&location.hash&&location.hash!=='#'+access.scope&&!(access.scope==='goods'&&location.hash==='#frequent'))location.hash=''
 
 const peopleChanged=JSON.stringify(roster)!==JSON.stringify(res.roster)
 selfId=res.self;roster=res.roster||[]
 if(!filterKey){
 filterKey='remiby.filters.'+selfId
 try{const prefs=JSON.parse(localStorage.getItem(filterKey)||'{}');for(const k of sections)setSection(k,prefs[k])}catch{}
 render()
 }
 $('.visibility').hidden=false
 markFilter()
 if(peopleChanged&&connected&&invite&&$('#joinList')===null&&!dialog.open)render()
 const changed=offer!==res.offer||peopleChanged||rightsChanged||code!==res.code||JSON.stringify(members)!==JSON.stringify(res.members||[])||canFinish!==res.finish
 offer=res.offer;registered=res.registered;members=res.members||[];code=res.code;label=res.label;canFinish=res.finish;rev=res.rev
 if(changed){render();if(dialog.open&&$('#share')&&!content.inert)familyMenu()}
 if(res.data){
 const next=structuredClone(res.data)
 for(const k of ['tasks','goods'])db[k]=dirty?mergeRows(base[k],db[k],next[k]):next[k]
 base=res.data;markFired();render()
 }
 }
 connected=true;localStorage.setItem("remiby.home",invite?"guest":"owner")
 if(importing){
 if(window.opener)window.opener.postMessage('remiby-ready',transferOrigin)
 else{importing=false;setStatus(ru('Перенос не удался. Вернитесь в личный список.','Transfer failed. Return to personal list.'));return}
 }
 if(pendingInvite&&!dirty){
 const fresh=pendingInvite==='created'
 pendingInvite=false
 familyMenu(fresh)
 }
 $('.columns').inert=false;$('.intro').inert=false
 setStatus(dirty?ru('Сохраняю…','Saving…'):ru('Синхронизировано','Synced'))
 }catch(e){
 if(invite&&dirty&&['403','412'].includes(e.message)){dirty=false;rev=-1;dialog.close();toast(ru('Права изменились. Действие не сохранено.','Permissions changed. Action was not saved.'))}
 else if(e.message==='409'){rev=-1;setStatus(ru('Объединяю изменения…','Merging…'))}
 else if(['401','403'].includes(e.message)){
 connected=false;db.tasks=[];db.goods=[];dirty=false;render();dialog.close()
 $('.columns').inert=true;$('.intro').inert=true
 setStatus(ru('Нет доступа. Запросите ссылку.','Access denied. Sign in or ask for a new link.'))
 }else setStatus(ru('Нет синхронизации. Не закрывайте страницу.','Not synced. Keep the page open.'))
 }finally{busySync=false}
}
function startFamily(){
 if(!family)return
 $('.fixedTop').insertAdjacentHTML('beforeend','<div class="familyBar" hidden><small id="syncStatus" role="status"></small></div>')
 $('.familyBar').insertAdjacentHTML('afterend','<div class="visibility" hidden><button id="mine">'+ru('Мне','Mine')+'</button><button id="everyone">'+ru('Все','All')+'</button></div>')
 $('.visibility').prepend($('#everyone'))
 $('.visibility').insertAdjacentHTML('beforeend','<button id="onlyLocal">'+ru('Моё','Private')+'</button>')
 $('#everyone').textContent=ru('Общее','Shared')
 $('.visibility').insertAdjacentHTML('beforeend','<button id="resetScope" aria-label="'+ru('Сбросить фильтры','Reset filters')+'">'+glyph('<path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/>')+'</button>')
 $('#resetScope').onclick=()=>{filterMode(false);location.hash='';window.scrollTo(0,0)}
 $('#onlyLocal').onclick=()=>{for(const key of sections)setSection(key,2);render()}
 $('#mine').onclick=()=>filterMode(true)
 $('#everyone').onclick=()=>filterMode(false)
 $('.columns').inert=true;$('.intro').inert=true
 setStatus(ru('Подключение…','Connecting…'))
 let waiting=link&&!localStorage.getItem('remiby.member.'+link)
 if(waiting){
 modal(ru('Ваш профиль','Your profile'),'<div class="profileScroll">'+rolePanel()+'</div><div class="profileActions">'+actionButton('joinList',ru('Присоединиться','Join list'),'primary')+'</div>')
 const selected=bindRoles()
 $('#joinList').onclick=()=>{joining=selected();waiting=false;dialog.close();sync()}
 dialog.addEventListener('close',()=>{if(waiting)location.replace('https://mr-coins.github.io/Remiby/')},{once:true})
 }else sync()
 const repeatSync=async()=>{if(!waiting&&(!document.hidden||dirty))await sync();setTimeout(repeatSync,dirty?2500:document.hasFocus()?7500:30000)}
 setTimeout(repeatSync,7000)
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
}
if(!family&&!new URLSearchParams(location.search).has('code')&&!location.search.includes('account')&&location.search!=='?personal'&&navigator.onLine){
 const home=localStorage.getItem('remiby.home')
 if(home==='guest'&&sessionStorage.getItem(inviteKey))location.replace('/family')
 else if(home==='owner'||localStorage.getItem('remiby.shared')==='yes')location.replace('https://remiby.stenya61.workers.dev/family#own')
}
const transferOrigin=document.referrer.startsWith('https://mr-coins.github.io/')?'https://mr-coins.github.io':location.origin
const familyOrigin='https://remiby.stenya61.workers.dev'
let transfer,deliverLink
window.addEventListener('message',e=>{
 if(family&&e.source===window.opener&&e.origin===transferOrigin&&e.data==='copied'&&$('#copied')){$('#copied').textContent=ru('Ссылка скопирована','Link copied');return}
 if(!family&&e.source===transfer&&e.origin===familyOrigin&&e.data==='remiby-ready'){
 transfer.postMessage({type:'remiby-copy',...copyData(),lang:db.lang},familyOrigin)
 }else if(!family&&transfer&&e.source===transfer&&e.origin===familyOrigin&&e.data?.type==='created'){
 if(typeof e.data.url==='string'&&e.data.url.startsWith(familyOrigin+'/family#share='))deliverLink?.(e.data.url)
 localStorage.setItem('remiby.shared','yes');sharedShortcut()
 setTimeout(()=>{if(transfer===e.source)transfer=null},1200)
 if($('#createFamily'))personalFamily()
 }else if(importing&&family&&connected&&!invite&&e.source===window.opener&&e.origin===transferOrigin&&e.data?.type==='remiby-copy'){
 importing=false
 for(const k of ['tasks','goods'])for(const x of e.data[k])if(!db[k].some(r=>r.id===x.id))db[k].push(x)
 if(e.data.lang){db.lang=e.data.lang;en=db.lang==='en'}
 pendingInvite='created'
 commit()
 if(!dirty){pendingInvite=false;familyMenu(true)}
 }
})
const faces=['👤','👧','👦','👩','👨','👵','👴','👶','🧑‍💼','👩‍🏫','🧑‍🎓','🧑','🧑‍🦱','👩‍🦱','🧔','👱‍♀️','👨‍💼']
const faceNames=()=>en?['Member','Daughter','Son','Mom','Dad','Grandma','Grandpa','Baby','Colleague','Teacher','Student','Friend','Relative','Close friend','Neighbor','Housemate','Manager']:['Участник','Дочь','Сын','Мама','Папа','Бабушка','Дедушка','Малыш','Коллега','Учитель','Студент','Друг','Родственник','Подруга','Сосед','Соседка','Руководитель']
const roleSets=()=>[
 [ru('Семья','Family'),[3,4,1,2,5,6,7,12],'M3 10 12 3l9 7v10H3zM9 20v-7h6v7'],
 [ru('Друзья','Friends'),[11,13,14,15],'M12 20 4 12C-2 5 7 0 12 7c5-7 14-2 8 5Z'],
 [ru('Работа и учёба','Work and study'),[8,16,9,10],'M3 7h18v13H3zM8 7V4h8v3M3 12q9 4 18 0M12 12v3']
]
const lineArt=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'+path+'"/></svg>'
function portrait(n){
 const child=[1,2,7].includes(n),gray=n===5||n===6
 const [paper,shirt]=[['#f0f1f2','#838790'],['#fae8e5','#c27977'],['#e6f0fa','#6183ad'],['#f9e8de','#b66450'],['#e3f1ed','#438273'],['#f2ebf8','#89739f'],['#ecedf8','#69789a'],['#faf0d8','#cc983a']][n%8]
 const hair=gray?'#a6a19d':n%3===0?'#714c38':n%3===1?'#483936':'#363238'
 const styles=[
 '', 'M9 16Q1 12 4 24l4-3v8q6-1 5-10M31 16q8-4 5 8l-4-3v8q-6-1-5-10',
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
 'M10 15Q9 5 20 6l8-1 2 8Z']
 const bangs=n===7?'':n===6?'M11 17Q15 5 25 11l4 6v-7L20 6l-9 5Z':n===1?'M10 16Q12 7 20 7t10 9l-8-2-2-3-1 3Z':'M10 17Q8 5 20 6t10 11q-4-1-6-6-2 4-14 6Z'
 return '<svg viewBox="0 0 40 40" class="portrait" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="'+paper+'"/>'+
 (!n?'<g fill="none" stroke="#70757d" stroke-width="1.8" stroke-linecap="round"><circle cx="20" cy="15" r="5.5"/><path d="M10 31c0-10 20-10 20 0"/></g>':
 '<g transform="'+(child?'translate(2 5) scale(.9)':'translate(0 1)')+'"><path fill="'+hair+'" d="'+styles[n]+'"/><path d="M7 34q2-10 13-10t13 10q-13 10-26 0" fill="'+shirt+'"/><rect x="16.6" y="21" width="6.8" height="8" rx="3" fill="#e8aa83"/><rect x="11" y="8" width="18" height="18.5" rx="8.7" fill="#fac8a4"/><path fill="'+hair+'" d="'+bangs+'"/>'+
 (n===10?'<path fill="#383c49" d="M5 7 20 2l15 5-15 5z"/><path d="M33 8v9" stroke="#af8236" stroke-width="2"/>':'')+
 (n===4||n===14?'<path fill="'+hair+'" d="M11 18q3 5 9 4t9-4q0 9-9 9t-9-9"/>':'')+
 '<g fill="#392d2a"><circle cx="16.5" cy="18" r="1"/><circle cx="23.5" cy="18" r="1"/></g><path d="M18 21q2 2 4 0" stroke="#945a48" stroke-width="1.1" stroke-linecap="round" fill="none"/>'+
 (gray||n===9||n===16?'<g fill="none" stroke="#574f51" stroke-width="1"><circle cx="16" cy="18" r="3"/><circle cx="24" cy="18" r="3"/><path d="M19 18h2"/></g>':'')+
 (n===8||n===16?'<path fill="#fff" d="m14 26 6 3 6-3-6 10z"/>':'')+'</g>')+'</svg>'
}
function rolePanel(){
 return '<div class="identityLine"><span id="profilePicture"></span><label>'+ru('Имя','Name')+'<input type="text" id="memberName" maxlength="50" autocomplete="off" placeholder="'+ru('Как вас называть?','Your name')+'"></label></div><div class="roleGroups"></div>'
}
function bindRoles(initial=0,name=''){
 let chosen=initial
 const field=$('#memberName'),groups=$('.roleGroups'),names=faceNames()
 field.value=name
 groups.innerHTML=roleSets().map(([title,ids,path],i)=>'<details '+(ids.includes(initial)||(!initial&&!i)?'open':'')+'><summary>'+lineArt(path)+title+'<span></span>'+lineArt('m6 9 6 6 6-6')+'</summary><div class="roleChoices">'+ids.map(n=>'<button type="button" data-role-index="'+n+'">'+portrait(n)+'<span>'+names[n]+'</span>'+lineArt('m5 13 4 4L19 7')+'</button>').join('')+'</div></details>').join('')
 for(const d of groups.children)d.querySelector('summary').onclick=e=>{
 e.preventDefault()
 const next=!d.open
 for(const x of groups.children)x.open=x===d&&next
 }
 function repaint(){
 $('#profilePicture').innerHTML=portrait(chosen)
 field.placeholder=chosen?names[chosen]:ru('Как вас называть?','Your name')
 for(const d of groups.children){
 const items=d.querySelectorAll('[data-role-index]')
 let selected=false
 for(const b of items){const is=chosen===+b.dataset.roleIndex;b.setAttribute('aria-pressed',is);selected||=is}
 d.querySelector('summary span').textContent=selected?names[chosen]:''
 }
 }
 groups.onclick=e=>{
 const b=e.target.closest('[data-role-index]');if(!b)return
 if(field.value===names[chosen])field.value=''
 chosen=chosen===+b.dataset.roleIndex?0:+b.dataset.roleIndex
 repaint()
 }
 repaint()
 return ()=>({avatar:chosen,name:field.value.trim()||names[chosen]})
}
const scopeName=k=>({both:ru('Все разделы','Both lists'),tasks:ru('Только напоминания','Reminders only'),goods:ru('Только покупки','Shopping only')})[k]
const actionButton=(id,title,cls='')=>'<button class="wide '+cls+'" id="'+id+'">'+title+'</button>'
function sharedShortcut(){}
function personalFamily(){
 const known=localStorage.getItem('remiby.shared')==='yes'
 modal(ru('Участники и доступ','Members & access'),'<div class="setup"><div class="groupIcon">'+familyIcon+'</div><p>'+ru('В общий список попадут и выполненные записи.','Completed items will also be shared.')+'</p></div>'+
 (known?actionButton('manage',ru('Участники и ссылка','Members and link'),'primary'):'')+
 actionButton('createFamily',known?ru('Перенести записи','Import new personal items'):ru('Создать общий список','Create shared list'),known?'':'primary')+
 (!known?actionButton('manage',ru('Открыть список','Open existing list')):'')+'<small id="creationStatus"></small>')
 $('#manage').onclick=()=>location.href=familyOrigin+'/family#manage'
 $('#createFamily').onclick=()=>{
 if(transfer&&!transfer.closed){$('#creationStatus').textContent=ru('Уже открыто в другой вкладке','Already open in another tab');return}
 if(window.ClipboardItem&&navigator.clipboard?.write){
 try{
 const ready=new Promise((resolve,reject)=>{const timer=setTimeout(reject,25000);deliverLink=url=>{clearTimeout(timer);resolve(new Blob([url],{type:'text/plain'}))}})
 navigator.clipboard.write([new ClipboardItem({'text/plain':ready})]).then(()=>transfer?.postMessage('copied',familyOrigin)).catch(()=>{})
 }catch{}
 }
 transfer=window.open(familyOrigin+'/family#import','_blank')
 $('#creationStatus').textContent=transfer?ru('Создаём общий список…','Preparing your list…'):ru('Разрешите открыть вкладку для создания списка.','Allow a new tab to create the list.')
 }
}
const familyIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M16 5a3.5 3.5 0 0 1 0 7m2 2q4 1 4 6"/></svg>'
async function updateGroup(op,details){
 content.inert=true
 try{
 const out=await request(op,details)
 members=out.members;code=out.code;roster=out.roster;$('.visibility').hidden=false;render()
 familyMenu()
 }catch{alert(ru('Не сохранилось. Повторите.','Could not save changes. Try again.'))}finally{content.inert=false}
}
function memberCard(m){
 const flags=[['complete',ru('Отмечать выполненное','Mark complete')],['edit',ru('Редактировать записи','Edit items')],['remove',ru('Удалять записи','Delete items')]]
 modal(ru('Участник','Member'),'<div class="profileScroll profile"><small>'+escapeHTML(m.device||'')+(m.joined?' · '+ru('С нами с ','Joined ')+fmt(m.joined,{day:'numeric',month:'short',year:'numeric'}):'')+'</small>'+rolePanel()+'<details class="accessOptions"><summary>'+ru('Права доступа','Permissions')+'</summary><h3>'+ru('Что доступно','Visible lists')+'</h3><select id="scope">'+['both','goods','tasks'].map(k=>'<option value="'+k+'">'+scopeName(k)+'</option>').join('')+'</select><small>'+ru('Просмотр и добавление','View and add')+'</small><div class="rights"><label>'+ru('Полный доступ к записям','Full item access')+'<input type="checkbox" id="allRights"></label>'+flags.map(([k,title])=>'<label>'+title+'<input type="checkbox" id="'+k+'"></label>').join('')+'</div><small id="rotation"></small>'+actionButton('offerOwner',offer===m.id?ru('Отменить передачу','Cancel transfer'):ru('Передать владение','Transfer ownership'))+actionButton('disconnect',ru('Отключить участника','Remove member'),'danger')+'</details></div><div class="profileActions">'+actionButton('apply',ru('Сохранить','Save'),'primary')+'</div>')
 const selected=bindRoles(m.avatar,m.name)
 $('#scope').value=m.scope
 $('#scope').onchange=()=>$('#rotation').textContent=$('#scope').value!==m.scope&&$('#scope').value!=='both'?ru('Ссылка для новых участников изменится. Подключённые останутся.','The invitation link will change. Existing members stay connected.'):''
 const all=$('#allRights')
 function check(){const n=flags.filter(([k])=>$('#'+k).checked).length;all.checked=n===3;all.indeterminate=n>0&&n<3}
 for(const [k] of flags){$('#'+k).checked=!!(k==='complete'?m.finish:m[k]);$('#'+k).onchange=check}
 check()
 all.onchange=()=>{for(const [k] of flags)$('#'+k).checked=all.checked}
 $('#apply').onclick=()=>{
 const {avatar,name}=selected()
 if(!name){$('#memberName').focus();return}
 updateGroup('profile',{token:m.id,avatar,name,scope:$('#scope').value,...Object.fromEntries(flags.map(([k])=>[k,$('#'+k).checked]))})
 }
 $('#offerOwner').onclick=async()=>{
 const to=offer===m.id?'':m.id
 if(to&&!confirm(ru('Передать список участнику ','Transfer this list to ')+m.name+ru('? После принятия вы потеряете доступ. Предложение действует сутки.','? You lose access upon acceptance. Offer expires in 24 hours.')))return
 try{await request('offer',{to});offer=to||null;familyMenu()}catch{alert(ru('Ошибка передачи','Transfer failed'))}
 }
 $('#disconnect').onclick=()=>{if(confirm(ru('Отключить участника и заменить ссылку?','Remove member and replace the invitation link?')))updateGroup('remove',{token:m.id})}
}
function familyMenu(fresh=false){
 const host=connected&&!invite&&code
 const title=ru('Участники и доступ','Members & access')
 let body=''
 if(host){
 body='<small>'+ru('Владелец · Вы','Owner · You')+'</small>'+sharePanel()+(members.length?'<h3>'+ru('Участники','Members')+' · '+members.length+'</h3>':'')+
 (members.length?members.map((m,i)=>'<button class="person" data-member="'+i+'"><span>'+portrait(m.avatar)+'</span><span>'+escapeHTML(m.name)+'<small>'+scopeName(m.scope)+'</small></span><i>›</i></button>').join(''):'')
 }else if(invite&&connected){
 body='<h3>'+escapeHTML(label||title)+'</h3><p>'+scopeName(access.scope)+'</p><small>'+[ru('Чтение и добавление','View and add'),access.complete&&ru('Выполнение','Complete'),access.edit&&ru('Правка','Edit'),access.remove&&ru('Удаление','Delete')].filter(Boolean).join(' · ')+'</small>'
 }else body='<p>'+ru('Проверьте подключение или запросите новую ссылку.','Check the connection or request a new link.')+'</p>'
 if(invite&&offer)body+=actionButton('takeOwnership',ru('Принять владение','Accept ownership'))
 modal(title,body)
 if($('#takeOwnership'))$('#takeOwnership').onclick=async()=>{
 if(!confirm(ru('Принять список? Прежний владелец потеряет доступ.','Accept this list? The previous owner loses access.')))return
 try{await request('start');await request('acceptOwner');sessionStorage.removeItem(inviteKey);location.replace('/family?accepted#own')}
 catch(e){alert(e.message==='409'?ru('У вас уже есть список или он изменился','You already own a list or it changed'):ru('Не удалось принять список','Transfer failed'))}
 }
 if(!host)return
 $('#linkPolicy').insertAdjacentHTML('beforeend',actionButton('rotate',ru('Заменить ссылку','Replace link')))
 const url=location.origin+'/family#share='+shortKey(code)
 wireShare(url)
 $('#url').value=url
 $('#url').onclick=e=>e.target.select()
 async function copy(){
 const status=$('#copied')
 try{await navigator.clipboard.writeText(url);status.textContent=ru('Ссылка скопирована','Link copied')}
 catch{status.textContent=ru('Скопируйте ссылку вручную.','Tap Copy link or select the link manually.');$('#url')?.select()}
 }
 $('#share').onclick=copy
 if(fresh===true){
 copy()
 window.opener?.postMessage({type:'created',url},transferOrigin)
 }
 $('#rotate').onclick=()=>{if(confirm(ru('Заменить ссылку? Подключённые устройства останутся.','Replace the link and keep current members?')))updateGroup('rotate',{})}
 content.querySelectorAll('[data-member]').forEach(b=>b.onclick=()=>memberCard(members[Number(b.dataset.member)]))
}
const dbKey=family?'remiby.family.settings':'remiby.1', read=()=>JSON.parse(localStorage.getItem(dbKey)||'{"tasks":[],"goods":[],"sound":"system"}')
let db=read(),en=db.lang==='en',locale=()=>en?'en-US':'ru-RU'
const escapeHTML=s=>String(s).replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';')
const art={
 frequent:'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-1v5l3 2',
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
function modal(title,html){$('.heading .tools')?.remove();$('#modalTitle').textContent=title;content.innerHTML=html;if(!dialog.open)dialog.showModal();dialog.scrollTop=0;if($('.profileScroll')){$('#modalTitle').tabIndex=-1;$('#modalTitle').focus({preventScroll:true})}}
$('#closeModal').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog&&e.clientY<dialog.getBoundingClientRect().top)dialog.close()}
let hide,undo
function toast(msg,action,label=ru('Отменить','Undo')){
 clearTimeout(hide);notice.hidden=false;notice.textContent=msg
 if(action){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{notice.hidden=true;action()};notice.append(b)}
 hide=setTimeout(()=>notice.hidden=true,action?8000:3500)
}
function commit(){
 if(family&&JSON.stringify(personal)!==privateSnapshot){
 try{localStorage.setItem('remiby.1',JSON.stringify(personal));privateSnapshot=JSON.stringify(personal)}catch{alert(ru('Не удалось сохранить на устройстве','Device storage full'))}
 }
 if(family&&connected)for(const k of ['tasks','goods']){
 const old=new Set(base[k].map(x=>x.id))
 for(const x of db[k])if(!old.has(x.id)&&!x.author)x.author=selfId
 }
 if(family&&connected&&JSON.stringify(base)!==JSON.stringify(shareData())){dirty=true;setStatus(ru('Сохраняю…','Saving…'));sync()}
 try{localStorage.setItem(dbKey,JSON.stringify(family?{...db,tasks:[],goods:[]}:db))}catch{alert(ru('Не удалось сохранить. Проверьте свободное место.','Unable to save. Check device storage.'))}
 render()
}
const pad=n=>String(n).padStart(2,'0'), date=(d=0,h=0,m=0)=>{let a=new Date();a.setDate(a.getDate()+d);a.setHours(h,m,0,0);return a}
const clock=t=>pad(new Date(t).getHours())+':'+pad(new Date(t).getMinutes())
const fmt=(t,o)=>new Date(t).toLocaleDateString(locale(),o)
const dayLabel=t=>[0,1,2].map(d=>date(d).toDateString()).includes(new Date(t).toDateString())?[ru('Сегодня','Today'),ru('Завтра','Tomorrow'),ru('Послезавтра','In two days')].find((v,d)=>date(d).toDateString()===new Date(t).toDateString()):fmt(t,{day:'numeric',month:'short',year:'numeric'})
function timeIcon(at){
 const h=new Date(at).getHours()
 const path=at<Date.now()?'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0':at>=+date(2)?'M3 6h18v15H3zM3 10h18M7 3v5m10-5v5M8 15h4':at>=+date(1)?'M3 6h18v15H3zM3 10h18M7 3v5m10-5v5M8 15h8m-3-3 3 3-3 3':h<5||h>=21?'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z':h<11||h>=17?'M2 18h20M6 18a6 6 0 1 1 12 0M3 11l2 2m14 0 2-2M12 2v7'+(h<11?'M9 5l3-3 3 3':'M9 6l3 3 3-3'):'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1'
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
}
const when=r=>dayLabel(r.at)+' · '+clock(r.at)+(r.minutes||r.range?'–'+clock(r.at+(r.minutes||60)*60000):'')
const norm=s=>s.trim().toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ')
const foods=[
 ['🥔','Картошка','Potatoes','картоф|картош|potato'],['🥛','Молоко','Milk','молок|milk'],['🍞','Хлеб','Bread','хлеб|батон|bread'],['🥚','Яйца','Eggs','яйц|egg'],['🧀','Сыр','Cheese','сыр|cheese'],['<svg width="28" height="26" viewBox="0 0 32 30"><path fill="#f5a49a" stroke="#bd6254" d="M3 22Q4 3 18 3C31 2 33 15 24 19L9 26Q2 29 3 22Z"/><path stroke="#ffe2cf" fill="none" stroke-width="2" d="M7 19Q10 6 21 7M11 21L22 15"/></svg>','Куриное филе','Chicken fillet','филе|грудк|fillet|breast'],['🐓','Целая курица','Whole chicken','куриц|курин|chicken'],['🍅','Помидоры','Tomatoes','томат|помид|tomato'],['🥒','Огурцы','Cucumbers','огур|cucumber'],['🥕','Морковь','Carrots','морков|carrot'],['🧅','Лук','Onion','лук|onion'],['🍏','Яблоки','Apples','яблок|apple'],['🍌','Бананы','Bananas','банан|banana'],['🧈','Масло','Butter','масл|butter'],['🥩','Мясо','Meat','мяс|говяд|свинин|beef|meat'],['🐟','Рыба','Fish','рыб|лосос|fish'],['☕','Кофе','Coffee','коф|coffee'],['🍵','Чай','Tea','чай|tea'],['💧','Вода','Water','вод[ау]|water'],['🍚','Рис','Rice','рис|rice'],['🧻','Бумага','Paper towels','бумаг|paper'],['🧼','Мыло','Soap','мыло|soap'],['🍝','Макароны','Pasta','макарон|паста|pasta'],['🍗','Куриные ножки','Chicken legs','голен|legs']]
foods.push(['🥩','Свинина','Pork','свинин|pork'])
foods.push(['🥣','Каша','Porridge','каш[аиу]|porridge'],['🌾','Овсянка','Oats','овся|геркулес|oat'],['🌰','Гречка','Buckwheat','греч|buckwheat'],['🌾','Пшено','Millet','пшен|millet'],['🥣','Хлопья','Cereal','хлопь|cereal'],['🥛','Кефир','Kefir','кефир|kefir'],['🥣','Творог','Cottage cheese','творог|cottage'],['🥣','Сметана','Sour cream','сметан|sour cream'],['🥛','Йогурт','Yogurt','йогур|yogurt'],['🥬','Капуста','Cabbage','капуст|cabbage'],['🥬','Зелень','Greens','зелень|укроп|greens'],['🧄','Чеснок','Garlic','чеснок|garlic'],['🫘','Фасоль','Beans','фасол|bean'],['🥫','Горошек','Peas','горош|peas'],['🧂','Соль','Salt','соль|salt'],['🧊','Сахар','Sugar','сахар|sugar'],['🌾','Мука','Flour','мука|flour'],['🍊','Апельсины','Oranges','апельс|orange'],['🫗','Растительное масло','Cooking oil','растительн|cooking oil'],['🧃','Сок','Juice','сок|juice'],['🧴','Шампунь','Shampoo','шампун|shampoo'],['🧽','Губки','Sponges','губк|sponge'])
foods.push(['🫙','Майонез','Mayonnaise','майонез|mayo'],['🍅','Кетчуп','Ketchup','кетчуп|ketchup'])
const extraFoods=[
 ['🍋','Лимон','Lemon','лимон|lemon'],['🍊','Мандарины','Tangerines','мандарин|tangerine'],['🍐','Груши','Pears','груш|pear'],['🍇','Виноград','Grapes','виноград|grapes'],['🍓','Клубника','Strawberries','клубник|strawberr'],['🫐','Голубика','Blueberries','голубик|черник|blueberr'],['🥑','Авокадо','Avocado','авокад|avocado'],['🥦','Брокколи','Broccoli','броккол|broccoli'],['🫑','Сладкий перец','Bell pepper','перец|перц|pepper'],['🍄','Грибы','Mushrooms','гриб|шампиньон|mushroom'],['🍆','Баклажаны','Eggplant','баклажан|eggplant'],['🌽','Кукуруза','Corn','кукуруз|corn'],['🥬','Салат','Lettuce','салат|шпинат|lettuce|spinach'],['🍠','Свёкла','Beetroot','свекл|beet'],['🥒','Кабачки','Zucchini','кабач|zucchini'],
 ['🥓','Бекон','Bacon','бекон|bacon'],['🌭','Сосиски','Sausages','сосис|колбас|сардель|sausage'],['🥩','Фарш','Minced meat','фарш|mince'],['🦃','Индейка','Turkey','индей|индюш|turkey'],['🍤','Креветки','Shrimp','кревет|shrimp'],['🥟','Пельмени','Dumplings','пельмен|вареник|dumpling'],['🥫','Тунец','Tuna','тунец|тунца|tuna'],['🥛','Сливки','Cream','сливки|cream$'],['🥯','Булочки','Rolls','булоч|булк|rolls'],['🥖','Багет','Baguette','багет|baguette'],['🫓','Лаваш','Flatbread','лаваш|flatbread'],['🥜','Орехи','Nuts','орех|миндал|арахис|nuts'],['🍯','Мёд','Honey','мед$|honey'],['🍪','Печенье','Cookies','печень[ея]|cookies'],['🍫','Шоколад','Chocolate','шоколад|chocolate'],['🍬','Конфеты','Candy','конфет|candy'],['🍦','Мороженое','Ice cream','морожен|ice cream'],['🥤','Газировка','Soda','газиров|кола|лимонад|soda'],['🧊','Лёд','Ice','лед$|^ice$'],
 ['🪥','Зубная паста','Toothpaste','зубн|tooth'],['🧴','Гель для душа','Shower gel','гель для душа|shower gel'],['🧻','Туалетная бумага','Toilet paper','туалетн|toilet paper'],['🧻','Салфетки','Wipes','салфет|wipes'],['🗑️','Мусорные пакеты','Trash bags','мусор|trash bag'],['🫧','Стиральный порошок','Laundry detergent','стиральн|стирки|порошок|laundry'],['🧽','Средство для посуды','Dish soap','посуд|dish soap'],['🔋','Батарейки','Batteries','батарей|batteries'],['💡','Лампочки','Light bulbs','лампоч|light bulb'],['🐈','Корм для кошки','Cat food','кош[ке]|кота|cat food'],['🐕','Корм для собаки','Dog food','собак|dog food'],['🍼','Детская смесь','Baby formula','смесь|formula'],['👶','Подгузники','Diapers','подгуз|памперс|diaper']
]
foods.push(...extraFoods)
const pantry=[
 ['Молочное','Dairy','🥛 Ряженка/Ryazhenka|🧈 Сливочное масло/Butter|🧀 Моцарелла/Mozzarella|🧀 Фета/Feta|🧀 Пармезан/Parmesan|🥛 Сгущёнка/Condensed milk|🥛 Овсяное молоко/Oat milk|🧀 Сырки/Curd bars|🥚 Перепелиные яйца/Quail eggs'],
 ['Овощи','Produce','🥬 Шпинат/Spinach|🌿 Укроп/Dill|🌿 Петрушка/Parsley|🥬 Пекинская капуста/Chinese cabbage|🥦 Цветная капуста/Cauliflower|🫚 Имбирь/Ginger|🍠 Батат/Sweet potato|🥝 Киви/Kiwi|🍑 Персики/Peaches|🍉 Арбуз/Watermelon|🫐 Ягоды/Berries|🍍 Ананас/Pineapple|🥭 Манго/Mango|🍒 Вишня/Cherries|🫒 Оливки/Olives|🌶️ Чили/Chili'],
 ['Мясо и рыба','Meat & fish','🥩 Говядина/Beef|🍖 Рёбра/Ribs|🍗 Крылья/Wings|🥩 Стейки/Steaks|🥓 Ветчина/Ham|🌭 Колбаса/Sausage|🐟 Лосось/Salmon|🐟 Сельдь/Herring|🦑 Кальмары/Squid|🍣 Крабовые палочки/Crab sticks|🥟 Вареники/Dumplings|🥩 Котлеты/Patties'],
 ['Бакалея','Pantry','🥣 Манка/Semolina|🥣 Булгур/Bulgur|🥣 Перловка/Barley|🥣 Кускус/Couscous|🫘 Чечевица/Lentils|🫘 Нут/Chickpeas|🍝 Спагетти/Spaghetti|🍜 Лапша/Noodles|🥫 Томатная паста/Tomato paste|🧂 Перец чёрный/Black pepper|🧂 Специи/Spices|🥫 Горчица/Mustard|🥫 Соевый соус/Soy sauce|🫙 Уксус/Vinegar|🥖 Дрожжи/Yeast|🫙 Варенье/Jam|🥜 Арахис/Peanuts|🥨 Сухарики/Croutons|🍟 Чипсы/Chips|🍫 Какао/Cocoa|🥤 Минералка/Sparkling water'],
 ['Для дома','Home','🧻 Полотенца/Paper towels|🧽 Тряпки/Cloths|🧴 Кондиционер для белья/Fabric softener|🧼 Капсулы для стирки/Laundry pods|🧴 Чистящее средство/Cleaner|🧴 Жидкое мыло/Liquid soap|🪥 Зубная щётка/Toothbrush|🧴 Дезодорант/Deodorant|🪒 Бритва/Razor|🧻 Влажные салфетки/Wet wipes|🩹 Пластыри/Bandages|🧻 Прокладки/Pads|🧴 Крем/Cream lotion|🧻 Фольга/Foil|🧤 Перчатки/Gloves|🐈 Наполнитель для кота/Cat litter|🧼 Таблетки для посудомойки/Dishwasher tablets']
]
const groups=[/молоко|сыр|йогурт|сметан|творог|яйца|сливк|кефир|^масло$/, /картош|морков|помидор|огур|капуст|лук|банан|яблок|зелень|чеснок|апельс|лимон|мандари|груш|виноград|клубник|голубик|авокад|брокк|перец|гриб|баклаж|кукуруз|салат|свекл|кабач/, /кури|мясо|рыба|свин|бекон|сосиск|фарш|индей|кревет|пельмен|тунец/,null,/бумаг|мыл|шампун|губк|зубн|душ|салфет|пакет|стиральн|посуд|батарей|лампоч|корм|детск|подгуз/]
for(const f of foods){const i=groups.findIndex(re=>re?.test(norm(f[1])));f[4]=i<0?3:i}
pantry.forEach(([, ,list],i)=>list.split('|').forEach(line=>{
 const [title,english]=line.split('/'),space=title.indexOf(' '),name=title.slice(space+1)
 foods.push([title.slice(0,space),name,english,norm(name)+'|'+norm(english),i])
}))

const food=s=>foods.find(f=>norm(f[1])===norm(s)||norm(f[2])===norm(s))?.[0]||extraFoods.find(f=>new RegExp(f[3]).test(norm(s)))?.[0]||basicFood(s)
const basicFood=s=>/ножк|окороч|голен|бедр|legs|drumstick|thigh/.test(norm(s))?'🍗':foods.find(f=>new RegExp(f[3]).test(norm(s)))?.[0]||'🛍️'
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
 const row=(b.closest('section')?.querySelector('.scopePick')?.dataset.private==='true'?[...personal.tasks,...personal.goods]:[...db.tasks,...db.goods]).find(x=>x.id===key)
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
 if(!picker.open)setLevel(b,Number(b.dataset.level)?0:1)
},true)
document.addEventListener('keydown',e=>{const b=e.target.closest('.fire');if(b&&e.key==='ArrowDown'){e.preventDefault();chooseLevel(b)}})
function drawBasketFire(){
 $('#add .fire')?.remove()
 $('.plus').insertAdjacentHTML('beforebegin',fire(shoppingLevel,'basket',ru('Покупка','Item')))
}
function view(){
 if(location.hash==='#todos')history.replaceState(null,'','#tasks')
 const mode=location.hash.slice(1)
 document.body.dataset.view=mode
 $('#back').hidden=!['tasks','goods','frequent','todos'].includes(mode)
 $('#add').hidden=true
 if(mode!=='goods'){product.value='';shoppingLevel=0;drawBasketFire()}
 render();window.scrollTo(0,0)
}
window.onhashchange=view
$('#back').onclick=()=>location.hash=''
$('#buyNow').onclick=()=>localMode.has('good')?reviewPlan([seed('good')]):buyModal()
$('.columns').addEventListener('click',e=>{
 const section=e.target.closest('section')
 if(section&&!location.hash&&(!e.target.closest('button,details,.food')||e.target.closest('[data-list]')))location.hash=section.querySelector('[data-list]').dataset.list
})
function suggest(){
 if($('#add').hidden||location.hash!=='#goods'){$('#suggest').innerHTML='';return}

 const q=norm(product.value),busy=new Set(db.goods.filter(g=>!g.done).map(g=>norm(g.name)))
 const history=db.goods.filter(x=>x.done).sort((a,b)=>b.used-a.used||b.done-a.done)
 const recent=[...history].sort((a,b)=>b.done-a.done)
 const chip=(g)=>'<button data-buy="'+escapeHTML(g.name)+'">'+food(g.name)+' '+escapeHTML(g.name)+'</button>'
 const list=(title,items)=>items.length?'<h3>'+title+'</h3><div class="wrap">'+items.map(chip).join('')+'</div>':''
 const candidates=[...history,...foods.map(f=>({name:f[en?2:1]}))].filter(g=>{
 const k=norm(g.name);if(busy.has(k)||!k.split(' ').some(w=>w.startsWith(q)))return false;busy.add(k);return true})
 $('#suggest').innerHTML=q?list(ru('Подсказки','Suggestions'),candidates.slice(0,6)):history.length?list(ru('Недавно','Recent'),recent.slice(0,4))+list(ru('Часто покупаете','Frequent'),history.filter(g=>g.used>1&&!recent.slice(0,4).includes(g)).slice(0,5)):list(ru('Быстро добавить','Quick add'),candidates.slice(0,5))
}
function productName(s){
 return s.trim().replace(/^(?:(?:мне |нам )?(?:надо |нужно )?)?(?:купи(?:ть|те)?|докупить|взять|добавь(?:те)?(?: в (?:список(?: покупок)?|корзину))?|(?:please )?buy|add)[,:\s]+(?:пожалуйста[, ]+)?/iu,'').trim()
}
function eligible(shop){
 return members.filter(m=>m.scope==='both'||m.scope===(shop?'goods':'tasks'))
}
function person(id){
 if(!id)return {avatar:0,name:ru('Автор неизвестен','Unknown author')}
 if(id==='owner')return {avatar:0,name:ru('Владелец','Owner')}
 return roster.find(x=>x.id===id)||{avatar:0,name:ru('Бывший участник','Former member')}
}
function displayName(id){
 const p=person(id)
 return faces[p.avatar]+' '+escapeHTML(p.name)+(id===selfId?ru(' (вы)',' (you)'):'')
}
function assigneeOptions(r,shop){
 const choices=[{id:'owner'},...eligible(shop)]
 return '<label>'+ru('Кто отвечает','Assigned to')+'<select id="toPerson"><option value="">'+ru('Без назначения','Unassigned')+'</option>'+choices.map(m=>'<option value="'+escapeHTML(m.id)+'" '+(r.assignee===m.id?'selected':'')+'>'+displayName(m.id)+'</option>').join('')+'</select></label>'
}
function peopleButtons(r,shop){
 if(!family)return ''
 const other=r.author
 const author=other?'<button data-people aria-label="'+ru('Автор','Requested by')+' '+escapeHTML(person(r.author).name)+'">'+portrait(person(r.author).avatar)+'</button>':''
 const assigned=r.assignee?'<button data-people class="assigned" aria-label="'+ru('Отвечает','Assigned to')+' '+escapeHTML(person(r.assignee).name)+'">'+portrait(person(r.assignee).avatar)+'</button>':!invite&&!r.done&&eligible(shop).length?'<button data-people class="assign" aria-label="'+ru('Назначить','Assign')+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="9" cy="7" r="3.5"/><path d="M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m0-11h6m-3-3v6"/></svg></button>':''
 return author+assigned
}
function assignmentMenu(r,shop){
 const author=person(r.author)
 modal(ru('Участники','People'),'<h3 class="itemName">'+escapeHTML(r.name)+'</h3><small>'+ru('Автор','Requested by')+'</small><p>'+displayName(r.author)+'</p>'+
 (invite||r.done?'<small>'+ru('Отвечает','Assigned to')+'</small><p>'+(r.assignee?displayName(r.assignee):ru('Без назначения','Unassigned'))+'</p>':assigneeOptions(r,shop)+
 (!shop&&signalMode(r)!=='off'?'<small>'+ru('Сигнал получит ответственный.','Only the assignee gets the alert.')+'</small>':'')+actionButton('assignSave',ru('Сохранить','Save'),'primary'))+
 (!invite&&roster.includes(author)?actionButton('openPerson',ru('Карточка участника','Member profile')):''))
 if($('#assignSave'))$('#assignSave').onclick=()=>{r.assignee=$('#toPerson').value;dialog.close();commit()}
 if($('#openPerson'))$('#openPerson').onclick=()=>memberCard(members.find(m=>m.id===r.author))
}
const assignedMode=new Set()
const scopeGlyph=n=>glyph([
 '<circle cx="9" cy="8" r="3.4"/><path d="M2 20v-1a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v1m0-15a3.4 3.4 0 0 1 0 6.5m2 3q4 1 4 5"/>',
 '<circle cx="9" cy="8" r="3.4"/><path d="M2 20v-1a6 5 0 0 1 6-5h2q2 0 3 1m2-4 2 2 5-6"/>',
 '<circle cx="12" cy="7" r="4"/><path d="M4 21v-1a8 6 0 0 1 16 0v1"/>'
 ][n])
const scopeLabel=n=>[ru('Общее','Shared'),ru('Мне','Assigned'),ru('Моё','Mine')][n]
const modeOf=k=>localMode.has(k)?2:assignedMode.has(k)?1:0
function setSection(k,n){
 k=listKind(k)
 localMode.delete(k);assignedMode.delete(k)
 if(n===1)assignedMode.add(k)
 if(n===2)localMode.add(k)
 if(filterKey)try{localStorage.setItem(filterKey,JSON.stringify(Object.fromEntries(sections.map(key=>[key,modeOf(key)]))))}catch{}
}
function markFilter(){
 if(!family||!$('#mine'))return
 ;['everyone','mine','onlyLocal'].forEach((id,n)=>{
 const b=$('#'+id);b.innerHTML=scopeGlyph(n)+scopeLabel(n)
 b.setAttribute('aria-pressed',sections.every(k=>modeOf(k)===n))
 })
 $('#resetScope').disabled=!localMode.size&&!assignedMode.size&&!location.hash
}
function filterMode(next){
 for(const k of sections)setSection(k,next?1:0)
 render()
}
function scopeMenu(kind){
 modal(kindTitle(kind),[0,1,2].map(i=>'<button class="scopeChoice" aria-pressed="'+(modeOf(kind)===i)+'" data-scope-choice="'+i+'">'+scopeGlyph(i)+scopeLabel(i)+(modeOf(kind)===i?'<b>✓</b>':'')+'</button>').join(''))
 for(const b of content.querySelectorAll('[data-scope-choice]'))b.onclick=()=>{setSection(kind,+b.dataset.scopeChoice);dialog.close();render()}
}
function shortKey(s){
 if(!/^[0-9a-f-]{36}$/i.test(s))return s
 return btoa(String.fromCharCode(...s.replaceAll('-','').match(/../g).map(v=>parseInt(v,16)))).replaceAll('+','-').replaceAll('/','_').slice(0,22)
}
function longKey(s){
 if(!/^[A-Za-z0-9_-]{22}$/.test(s))return s
 const h=Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')+'=='),c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('')
 return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-')
}
function sharePanel(){
 return '<div class="inviteCard"><div class="linkBar"><input readonly id="url" aria-label="'+ru('Приглашение','Invitation')+'"><button id="share" aria-label="'+ru('Копировать ссылку','Copy link')+'">'+glyph('<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5V4a2 2 0 0 0-2-2H5a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2h1"/>')+'</button></div><small id="copied" role="status"></small><div class="networks"><button id="telegram" aria-label="Telegram"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#249fd8"/><path fill="white" d="M5 11.6 18.4 6q1-.3.7 1l-2 11q-.2 1-1.4.4l-5-3.7q-.5-.4.1-1l5-4.8q.4-.5-.2-.2l-6.7 4.5q-.6.4-1.3.2l-2.7-.9q-1-.4.1-.9"/></svg>Telegram</button><button id="whatsapp" aria-label="WhatsApp"><svg viewBox="0 0 24 24"><path fill="#21b967" d="M2 22l1.5-5A10.6 10.6 0 1 1 7 20.8Z"/><path fill="white" d="M7 6q1-.8 2 .2l1.4 3q.2.6-1.2 1.9 1.5 3 4.3 3.8l1.4-1.6q.3-.4 1-.1l2.6 1.4q.5 2.6-2.9 3.4Q8 16.7 5.9 9.8 5.4 7.5 7 6"/></svg>WhatsApp</button><button id="sendOther">'+glyph('<path d="M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2"/>')+ru('Ещё','More')+'</button><button id="linkHelp" aria-label="'+ru('О доступе','About access')+'" aria-expanded="false">'+glyph('<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.5"/>')+'</button></div><p id="linkPolicy" hidden>'+ru('Любой со ссылкой видит общие записи и может добавлять свои.','Anyone with the link can view and add shared items.')+'</p></div>'
}
function wireShare(url){
 const encoded=encodeURIComponent(url)
 $('#telegram').onclick=()=>window.open('https://t.me/share/url?url='+encoded+'&text=Remiby','_blank','noopener,noreferrer')
 $('#whatsapp').onclick=()=>window.open('https://wa.me/?text='+encoded,'_blank','noopener,noreferrer')
 $('#sendOther').hidden=!navigator.share
 $('#sendOther').onclick=async()=>{try{await navigator.share({title:'Remiby',url})}catch(e){if(e.name!=='AbortError')$('#copied').textContent=ru('Скопируйте ссылку вручную','Copy the link manually')}}
 $('#linkHelp').onclick=e=>{const info=$('#linkPolicy');info.hidden=!info.hidden;e.currentTarget.setAttribute('aria-expanded',!info.hidden)}
}
function frequencies(){
 const map=new Map()
 for(const g of db.goods){
 const k=norm(g.name),row=map.get(k)||{name:g.name,used:0,last:0,active:false}
 row.used+=g.used||1;row.active||=!g.done;row.last=Math.max(row.last,g.done||g.added||0)
 map.set(k,row)
 }
 return [...map.values()].sort((a,b)=>b.used-a.used||b.last-a.last)
}
function buy(s,repeat=null,assignee='',qty=''){
 const name=productName(s);if(!name)return
 const match=db.goods.find(g=>!g.done&&norm(g.name)===norm(name))||db.goods.find(g=>norm(g.name)===norm(name))
 if(match&&!match.done)return toast(ru('Уже в списке','Already on your list'))
 if(match&&(!invite||access.edit&&access.complete)){if(!invite)match.assignee=assignee;match.qty=qty;match.repeat=repeat;match.priority=shoppingLevel;match.done=0;match.used++;match.added=Date.now()}
 else db.goods.push({qty,assignee,repeat,priority:shoppingLevel,name,id:crypto.randomUUID(),done:0,used:1,added:Date.now()})
 shoppingLevel=0;product.value='';commit()
}
$('#add').onsubmit=e=>{e.preventDefault();buy(product.value);product.focus()}
product.oninput=suggest
$('#suggest').onclick=e=>{const b=e.target.closest('[data-buy]');if(b)buy(b.dataset.buy)}
function render(){
 markFilter()
 drawBasketFire()
 document.documentElement.lang=en?'en':'ru'
 $('#settings').innerHTML=icon('tune');$('#settings').ariaLabel=ru('Настройки','Settings')
 $('#today').textContent=fmt(Date.now(),{weekday:'long',day:'numeric',month:'long'})
 $('#create').innerHTML=icon('bell')+ru('Напомнить','Remind');$('#buyNow').innerHTML=icon('bag')+ru('Покупки','Shopping');$('#back').textContent=ru('‹  На главную','‹  Back')
 product.placeholder=ru('Добавить покупку','Add an item');product.ariaLabel=product.placeholder
 $('.plus').innerHTML=icon('plus');$('.plus').ariaLabel=ru('Добавить','Add')
 $('#plan').innerHTML=planGlyph+ru('Ai Спланировать','Ai Plan')
 $('#plan').onclick=()=>openPlan()
 for(const kind of sections){
 const shop=kind==='good',priv=family&&localMode.has(kind)
 const source=priv?personal:db,guest=invite&&!priv
 const list=shop?'goods':'tasks'
 const title=$(shop?'#st':'#rt')
 const data=shop?source.goods:source.tasks,visible=family&&!priv&&assignedMode.has(kind)?data.filter(r=>r.assignee===selfId):data,active=visible.filter(r=>!r.done).sort((a,b)=>(b.priority||0)-(a.priority||0)||(shop?b.added-a.added:(a.at||Infinity)-(b.at||Infinity))),done=visible.filter(r=>r.done).sort((a,b)=>b.done-a.done)
 const holder=$(shop?'#shopping':'#reminders'),opened=holder.querySelector('details')?.open
 title.innerHTML='<button data-list="'+list+'">'+(icon(shop?'bag':'bell'))+kindTitle(kind)+'<span>'+active.length+'</span><i>›</i></button>'
 if(family){
 const filter=modeOf(kind)
 title.insertAdjacentHTML('beforeend','<button class="scopePick" data-private="'+priv+'" aria-label="'+kindTitle(kind)+' · '+scopeLabel(filter)+'">'+scopeGlyph(filter)+'</button>')
 title.lastChild.onclick=()=>scopeMenu(kind)
 }
 const row=r=>`<div class="row" data-id="${r.id}"><button data-check ${guest&&(!canFinish||r.done&&!access.edit)?'disabled':''} aria-label="${r.done?ru('Вернуть','Restore'):ru('Отметить','Complete')} ${escapeHTML(r.name)}">${r.done?'✓':'<i class="circle"></i>'}</button>${shop?'<span class="food">'+food(r.name)+'</span>':''}<button class="item" ${guest&&(!access.edit&&!access.remove||r.done)?'disabled':''}>${escapeHTML(r.name)}${r.todo?'<small>'+signalLabel(r)+'</small>':shop?(shop&&r.qty?'<small>'+escapeHTML(r.qty)+'</small>':''):'<small class="'+(!r.done&&r.at<Date.now()?'late':'')+'">'+timeIcon(r.at)+[planTime(r),signalLabel(r)].filter(Boolean).join(" · ")+'</small>'}${linkedLabel(r,source)?'<small>'+escapeHTML(linkedLabel(r,source))+'</small>':''}${r.repeat?'<small>↻ '+repeatText(r.repeat)+'</small>':''}</button>${priv?'':peopleButtons(r,shop)}${guest&&!access.edit?'':r.done&&guest&&!canFinish?'':r.done?'<button class="again" aria-label="'+ru('Повторить','Repeat')+'"><svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 4 9l5 5M4 9h10a5 5 0 0 1 0 10h-3"/></svg></button>':fire(r.priority,r.id,r.name)}</div>`
 const empty=shop?ru('Список пуст','Your list is empty'):ru('Всё спокойно','All clear')
 if(shop&&!priv&&location.hash==='#frequent'){
 const all=frequencies()
 $('#st').innerHTML='<button>'+icon('frequent')+ru('Мои покупки','My staples')+'</button>'
 holder.innerHTML=all.length?all.map(g=>'<button class="favorite" data-buy="'+escapeHTML(g.name)+'" '+(g.active?'disabled':'')+'><span class="food">'+food(g.name)+'</span><span>'+escapeHTML(g.name)+'</span><i>'+(g.active?'✓':'+')+'</i></button>').join(''):'<div class="empty">'+ru('Пока пусто','No purchases yet')+'</div>'
 holder.onclick=e=>{const b=e.target.closest('[data-buy]');if(b&&!b.disabled)buy(b.dataset.buy)}
 continue
 }
 const shown=shop||location.hash==='#'+list?active:active.slice(0,5)
 holder.innerHTML=(active.length?shown.map(row).join(''):`<div class="empty">${drawing(shop)}<div><b>${empty}</b></div></div>`)+(shown.length<active.length?'<button class="more" data-list="'+list+'">'+ru('Ещё','More')+' '+(active.length-shown.length)+' ›</button>':'')+(done.length?'<details '+(opened?'open':'')+'><summary>'+(shop?ru('Куплено','Bought'):ru('Выполнено','Completed'))+' · '+done.length+'</summary>'+done.map(row).join('')+'</details>':'')
 if(shop&&!priv){
 const button=document.createElement('button')
 button.className='favoritesLink'
 button.innerHTML=icon('frequent')+ru('Мои частые покупки','My staples')+'<i>›</i>'
 button.onclick=()=>location.hash='frequent'
 holder.querySelector('details')?holder.querySelector('details').before(button):holder.append(button)

 }
 holder.onclick=e=>{
 const r=data.find(x=>x.id===e.target.closest('.row')?.dataset.id);if(!r)return
 if(e.target.closest('[data-people]')){assignmentMenu(r,shop);return}
 if(r.done&&r.todo){if(!guest||canFinish&&access.edit){r.done=0;commit()}return}
 if(r.done){
 if(guest&&(!canFinish||!access.edit))return
 if(shop){if(data.some(g=>!g.done&&norm(g.name)===norm(r.name)))return toast(ru('Уже в списке','Already listed'));r.done=0;r.used++;r.added=Date.now();commit()}
 else{
 const d=new Date(r.at)
 if(+d<=Date.now()){
 const t=date(0,d.getHours(),d.getMinutes())
 if(+t<=Date.now())t.setDate(t.getDate()+1)
 r.at=+t
 }
 if(data.some(x=>!x.done&&x.at===r.at&&norm(x.name)===norm(r.name)))return toast(ru('Уже в списке','Already listed'))
 r.done=0;r.fired=false;r.priority=0
 localStorage.removeItem('alarm:'+r.id)
 commit();toast(when(r),()=>priv?reviewPlan([{...seed(kind),...r,private:true}],r):edit(r),ru('Изменить','Edit'))
 }
 return
 }
 if(guest&&!e.target.closest('[data-check]')&&!access.edit){
 if(access.remove)deleteOnly(r,shop?'goods':'tasks')
 return
 }
 if(guest&&!canFinish&&e.target.closest('[data-check]'))return
 if(e.target.closest('[data-check]')){
 if(!shop&&!r.todo&&r.repeat&&!r.done){const before={...r};r.at=nextTime(r.at,r.repeat);r.fired=false;commit();if(guest)return;toast(when(r),()=>{Object.assign(r,before);commit()});return}
 const old=r.done;r.done=old?0:Date.now();if((shop||r.todo)&&r.done&&r.repeat)r.next=nextTime(r.done,r.repeat);commit()
 if(guest)return
 toast(old?ru('Возвращено','Restored'):shop?ru('Куплено','Bought'):ru('Готово','Done'),()=>{r.done=old;commit()})
 }else if(e.target.closest('button,.food')){if(priv||r.todo||r.event||r.minutes||r.parent)reviewPlan([{...seed(r.todo?'todo':kind),...r,private:priv}],r);else if(shop)buyModal(r);else edit(r)}
 }
 }
 suggest()
}
function deleteOnly(r,key){
 modal(ru('Удалить запись?','Delete item?'),'<p>'+escapeHTML(r.name)+'</p><button id="drop" class="wide danger">'+ru('Удалить','Delete')+'</button>')
 $('#drop').onclick=()=>remove(r,key)
}
function remove(r,key){
 if(invite&&!access.remove)return
 db[key]=db[key].filter(x=>x!==r);dialog.close();commit();if(invite)return;toast(ru('Удалено','Deleted'),()=>{db[key].push(r);commit()})}
const units=['day','week','month','year']
const unitNames=()=>en?['days','weeks','months','years']:['дн.','нед.','мес.','г.']
function repeatText(rule){
 if(!rule)return ru('Без повтора','Once')
 const i=units.indexOf(rule.unit)
 return rule.n===1?(en?['Daily','Weekly','Monthly','Yearly']:['Ежедневно','Еженедельно','Ежемесячно','Ежегодно'])[i]:ru('Раз в ','Every ')+rule.n+' '+unitNames()[i]
}
function extractRepeat(text){
 const pattern=/(?:^|[\s,])((?:кажд(?:ые|ый|ую|ое|ых)|раз в|every)\s+(?:(\d{1,3}|один|одну|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|двенадцать|two|three|four|five|six)\s+)?(день|дня|дней|неделю|недели|недель|месяц|месяца|месяцев|год|года|лет|days?|weeks?|months?|years?)|ежедневно|еженедельно|ежемесячно|ежегодно|daily|weekly|monthly|yearly)(?=$|[\s,.!?])/i
 const m=text.match(pattern)
 if(!m)return {text}
 const word=m[2]?.toLowerCase()
 const n=+word||({один:1,одну:1,два:2,две:2,три:3,четыре:4,пять:5,шесть:6,семь:7,восемь:8,девять:9,десять:10,двенадцать:12,two:2,three:3,four:4,five:5,six:6}[word]||1)
 const t=(m[3]||m[1]).toLowerCase()
 const unit=/недел|week/.test(t)?'week':/меся|month/.test(t)?'month':/год|лет|year/.test(t)?'year':'day'
 return {text:text.replace(pattern,' ').trim().replace(/[, .!?]+$/,''),rule:{unit,n}}
}
function nextTime(start,rule,now=Date.now()){
 const d=new Date(start),day=rule.anchor||d.getDate()
 do{
 if(rule.unit==='day'||rule.unit==='week')d.setDate(d.getDate()+rule.n*(rule.unit==='week'?7:1))
 else{
 d.setMonth(d.getMonth()+rule.n*(rule.unit==='month'?1:12),1)
 d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()))
 }
 }while(+d<=now)
 return +d
}
function headerTools(r,shop,onRepeat,again){
 let rule=r?.repeat||null
 const key=shop?'good':'task'
 $('#closeModal').insertAdjacentHTML('beforebegin','<div class="tools"><button id="cycle" aria-label="'+ru('Повтор','Repeat')+'"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6m10-6v6M3 10h18M9 12v3h3M9 15a3.5 3.5 0 1 1 1 4" stroke-linejoin="round" stroke-linecap="round"/></svg></button>'+fire(shop?goodLevel:taskLevel,key,ru('Срочность','Priority'))+'</div>')
 const box=document.createElement('div')
 box.className='cycleBox';box.hidden=true
 box.innerHTML='<div class="grid">'+[null,...units.map(unit=>({unit,n:1}))].map((v,i)=>'<button data-rule="'+i+'">'+repeatText(v)+'</button>').join('')+'</div><div class="period"><input type="number" min="1" max="999" aria-label="'+ru('Интервал','Interval')+'" value="'+(rule?.n||1)+'"><select aria-label="'+ru('Период','Unit')+'">'+units.map((u,i)=>'<option value="'+u+'">'+unitNames()[i]+'</option>').join('')+'</select><button>'+ru('Готово','Apply')+'</button></div>'
 $('#speech').after(box)
 const summary=document.createElement('button')
 summary.className='cycleSummary'
 box.after(summary)
 function display(v){
 rule=v
 $('#cycle').setAttribute('aria-pressed',!!v)
 summary.hidden=!v;summary.textContent='↻ '+repeatText(v)
 if(v){box.querySelector('select').value=v.unit;box.querySelector('input').value=v.n}
 }
 const toggle=()=>{box.hidden=!box.hidden}
 $('#cycle').onclick=toggle;summary.onclick=toggle
 box.querySelector('select').value=rule?.unit||'month'
 box.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const idx=b.dataset.rule
 const input=box.querySelector('input')
 if(idx===undefined&&(!input.value||!input.reportValidity()))return
 display(idx===undefined?{unit:box.querySelector('select').value,n:Number(input.value)}:+idx?{unit:units[+idx-1],n:1}:null)
 box.hidden=true;onRepeat(rule)
 }
 display(rule)
 if(r?.id&&!shop){
 const b=document.createElement('button')
 b.className='wide';b.textContent=r.done?ru('Возобновить','Resume'):ru('Через час','In an hour')
 b.onclick=again;$('#save').before(b)
 }
 if(family&&!invite&&members.length){
 const field=$(shop?'#rename':'#task')
 const control=document.createElement('div')
 control.className='assignField'
 control.innerHTML=assigneeOptions(r||{},shop)
 field.parentElement.querySelector('#speech').after(control)
 }
 return {display,get:()=>rule,who:()=>$('#toPerson')?.value||($('#toPerson')?'':r?.assignee||'')}
}
function pages(grid,head,size,index=0){
 const items=Array.from(grid.children),count=Math.ceil(items.length/size)
 head.querySelector('.dots')?.remove()
 grid.classList.add('pages')
 for(let i=0;i<count;i++){
 const group=document.createElement('div')
 group.className='sheet'
 group.append(...items.slice(size*i,size*(i+1)))
 grid.append(group)
 }
 grid.onscroll=null
 if(count<2){grid.scrollLeft=0;return}
 const dots=document.createElement('span')
 dots.className='dots'
 head.append(dots)
 for(let i=0;i<count;i++){
 const b=document.createElement('button')
 b.setAttribute('aria-label',ru('Страница ','Page ')+(i+1))
 b.onclick=()=>grid.scrollTo({left:i*(grid.clientWidth+8),behavior:'smooth'})
 dots.append(b)
 }
 const mark=i=>Array.from(dots.children).forEach((b,n)=>b.setAttribute('aria-current',i===n?'page':'false'))
 grid.onscroll=()=>mark(Math.round(grid.scrollLeft/(grid.clientWidth+8)))
 index=Math.min(count-1,index)
 mark(index)
 grid.scrollLeft=index*(grid.clientWidth+8)
}
function sky(n){
 const phase=Math.max(0,Math.sin(Math.PI*(n-300)/960))
 const y=16-5*phase,hue=24+28*phase
 const moon='<path fill="#bddbff" d="M20 16A10 10 0 0 1 8 3a10 10 0 1 0 12 13"/><path fill="#fff4bd" d="m16 2 1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>'
 const sun='<g transform="translate(12 '+y+')" fill="hsl('+hue+' 100% 65%)"><circle r="'+(4+phase*1.6)+'"/>'+Array.from({length:8},(_,i)=>'<rect x="-0.9" y="-10" width="1.8" height="3" rx=".9" transform="rotate('+45*i+')"/>').join('')+'</g>'
 return '<svg aria-hidden="true" viewBox="0 0 24 24">'+(n<300||n>=1260?moon:sun+(phase<.65?'<path d="M2 18H22M7 21H17" stroke="#ffc792" stroke-width="1.6" stroke-linecap="round"/>':''))+'</svg>'
}
function buyModal(r){
 goodLevel=r?.priority||0
 modal(ru('Купить','Buy'),'<textarea id="rename" rows="1" placeholder="'+ru('Что купить?','What to buy?')+'"></textarea><div class="bar orderHead"><b id="popular"></b>' + '</div><div class="grid grocery"></div><small id="warning"></small><button id="save" class="primary wide">'+ru(r?'Сохранить':'Добавить',r?'Save':'Add')+'</button>'+(r?'<button class="wide danger" id="remove">'+ru('Удалить','Delete')+'</button>':''))
 const field=$('#rename')
 field.value=r?.name||''
 field.insertAdjacentHTML('afterend','<input id="quantity" maxlength="60" placeholder="'+ru('Кол-во','Qty')+'" aria-label="'+ru('Количество','Quantity')+'">')
 $('#quantity').value=r?.qty||''
 let group=-1
 $('.orderHead').insertAdjacentHTML('beforebegin','<div class="foodTabs">'+[ru('Частые','Frequent'),...pantry.map(f=>f[en?1:0])].map((v,i)=>'<button data-cat="'+(i-1)+'">'+v+'</button>').join('')+'</div>')
 $('.foodTabs').onclick=e=>{const b=e.target.closest('[data-cat]');if(b){group=Number(b.dataset.cat);field.value='';fill()}}
 const picks=[2,1,3,0,25,5,7,11,6,24,4,23,8,12,10,13,15,16,18,19,22]
 const old=frequencies().filter(g=>!g.active)
 const options=[...old.slice(0,4),...picks.map(i=>({name:foods[i][en?2:1]})),...old,...foods.map(f=>({name:f[en?2:1]}))]
 function fill(){
 const q=norm(productName(field.value)),seen=new Set(db.goods.filter(g=>!g.done&&g!==r).map(g=>norm(g.name)))
 $('#popular').textContent=q?ru('Подсказки','Suggestions'):ru('Частые покупки','Popular items')
 for(const b of content.querySelectorAll('[data-cat]'))b.setAttribute('aria-pressed',!q&&+b.dataset.cat===group)
 const list=group<0||q?options:foods.filter(f=>f[4]===group).map(f=>({name:f[en?2:1]}))
 const shown=list.filter(g=>{let k=norm(g.name);if(seen.has(k)||!k.split(' ').some(w=>w.startsWith(q)))return false;seen.add(k);return true}).slice(0,54)
 $('.grocery').scrollLeft=0;$('.grocery').innerHTML=shown.map(g=>'<button data-name="'+escapeHTML(g.name)+'"><span>'+food(g.name)+'</span>'+escapeHTML(g.name)+'</button>').join('')
 pages($('.grocery'),$('.orderHead'),6)
 $('#popular').textContent=shown.length?(group>=0&&!q?pantry[group][en?1:0]:$('#popular').textContent):''
 $('#warning').textContent=''
 $('#save').disabled=!q
 }
 const submit=()=>{
 const parsedGood=quantityOf(productName(field.value)),name=parsedGood.name,qty=$('#quantity').value.trim()||parsedGood.qty
 if(!name)return
 if(db.goods.some(g=>g!==r&&norm(g.name)===norm(name)&&(r||!g.done))){$('#warning').textContent=ru('Уже в списке','Already listed');return}
 const repeat=cycle.get()
 if(r){r.name=name;r.qty=qty;r.assignee=cycle.who();r.priority=goodLevel;r.repeat=repeat;if(r.done&&repeat)r.next=nextTime(r.done,repeat);commit()}else{shoppingLevel=goodLevel;buy(name,repeat,cycle.who(),qty)}
 dialog.close()
 }
 $('.grocery').onclick=e=>{const b=e.target.closest('button');if(b){field.value=b.dataset.name;fill()}}
 $('#save').onclick=submit
 field.oninput=fill
 field.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();submit()}}
 if(r&&invite&&!access.remove)$('#remove').hidden=true
 if(r)$('#remove').onclick=()=>remove(r,'goods')
 fill()
 field.insertAdjacentHTML('afterend','<button id="mic" aria-label="'+ru('Голосовой ввод','Voice input')+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6"/></svg></button><small id="speech"></small>')
 const cycle=headerTools(r,true,()=>{},()=>{r.done=0;r.added=Date.now();r.used++;dialog.close();commit()})
 const mic=$('#mic'),info=$('#speech')
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
 let rec
 mic.onclick=()=>{
 const fallback=()=>{info.textContent=ru('Используйте микрофон клавиатуры','Use your keyboard microphone');field.focus()}
 if(!Recognition)return fallback()
 if(rec)return rec.stop()
 try{
 rec=new Recognition();rec.lang=locale()
 rec.onresult=e=>{field.value=productName(e.results[0][0].transcript);fill();info.textContent=''}
 rec.onerror=fallback
 rec.onend=()=>{rec=null;if(info.textContent.endsWith('…'))info.textContent=''}
 rec.start();info.textContent=ru('Слушаю…','Listening…')
 }catch{rec=null;fallback()}
 }
 dialog.addEventListener('close',()=>{if(rec){rec.onerror=null;rec.abort()}},{once:true})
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
 modal(ru('Напоминание','Reminder'),`<textarea id="task" rows="2" placeholder="${ru('О чём напомнить?','Remind me to…')}"></textarea><div id="choices"></div><small id="timing"></small><button class="primary wide" id="save">${r?.id?ru('Сохранить','Save'):ru('Создать','Create')}</button><small id="hint"></small>${r?.id?'<button class="wide danger" id="erase">'+ru('Удалить','Delete')+'</button>':''}`)
  const input=$('#task');input.value=r?.name||''
 const prefs={kind:'reminder',signal:signalMode(r||{}),lead:r?.lead||0,at}
 const controls=()=>signalFields(prefs,refresh)
 $('#choices').before(controls())
 let manual=false,parsed=null,typed='',rec,baseTime=at
 input.insertAdjacentHTML('afterend','<button id="mic" aria-label="'+ru('Голосовой ввод','Voice input')+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6"/></svg></button><small id="speech"></small>')
 taskLevel=r?.priority||0;const mic=$('#mic'),status=$('#speech')
 let autoRule=false
 const cycle=headerTools(r,false,()=>{autoRule=false;refresh()},()=>{
 const copy={...r,done:0,fired:false,at:r.at>Date.now()?r.at:later(60)}
 if(!r.done)copy.at=later(60)
 edit(copy)
 })
 function understand(spoken){
 const intent=speechSignal(typed)
 if(intent.signal||intent.lead||intent.undated){
 prefs.kind=intent.undated?'todo':'reminder';prefs.todo=intent.undated;prefs.signal=intent.signal||'ring';prefs.lead=intent.lead||0
 $('.signalFields').replaceWith(controls())
 }
 const found=extractRepeat(intent.name)
 if(found.rule||autoRule){cycle.display(found.rule||null);autoRule=!!found.rule}
 parsed=parseTime(found.text)
 if(!parsed&&found.rule)parsed={at:baseTime,name:found.text.replace(/^(напомни мне|напомни|remind me to)\s+/i,'')}
 if(manual)return
 if(parsed){adaptive=false;at=parsed.at;range=false;custom=false;if(spoken&&parsed.name)input.value=parsed.name;draw()}
 else if(!manual&&at!==baseTime){at=baseTime;draw()}
 }
 const Recognizer=window.SpeechRecognition||window.webkitSpeechRecognition
 mic.onclick=()=>{
 if(rec){rec.stop();return}
 const fallback=()=>{status.textContent=ru('Используйте микрофон клавиатуры.','Use the microphone on your keyboard.');input.focus()}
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
 $('#choices').hidden=!!prefs.todo
 $('#timing').textContent=prefs.todo?'':when({at,range})
 if(prefs.todo){$('#hint').textContent='';$('#save').disabled=!input.value.trim();return}
 $('#hint').textContent=at<=Date.now()?ru('Выберите время в будущем','Choose a future time'):prefs.lead&&at-prefs.lead*60000<=Date.now()?ru('Время сигнала уже прошло','Alert time has passed'):''
 $('#save').disabled=!input.value.trim()||at-(prefs.lead||0)*60000<=Date.now()
 }
 let adaptive=false,page=0
 function near(){
 const grid=$('#choices .grid')
 const quarter=900000,mid=Math.round(at/quarter)*quarter
 const options=new Set([at])
 for(let i=-5;i<=6;i++){
 const v=mid+i*quarter
 if(v>Date.now()&&new Date(v).toDateString()===new Date(at).toDateString())options.add(v)
 }
 const ordered=[...options].sort((x,y)=>Math.abs(x-at)-Math.abs(y-at)).slice(0,6).sort((x,y)=>x-y)
 function label(t){
 const mins=Math.max(1,Math.ceil((t-Date.now())/60000)),h=Math.floor(mins/60),m=mins%60
 if(h>=24)return dayLabel(t)
 return ru('Через ','In ')+(h?h+ru(' ч ','h '):'')+(m?m+ru(' мин','m'):'')
 }
 grid.innerHTML=ordered.map(t=>'<button data-at="'+t+'" aria-pressed="'+(t===at)+'">'+clock(t)+'<small>'+label(t)+'</small></button>').join('')+presets.filter(([,a])=>!ordered.includes(a)).slice(0,6).map(([t,a])=>'<button data-at="'+a+'">'+t+'<small>'+clock(a)+'</small></button>').join('')
 pages(grid,$('.timeHead'),6,page)
 grid.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>{page=Math.round(grid.scrollLeft/(grid.clientWidth+8));at=Number(b.dataset.at);manual=true;range=false;draw()})

 }
 function draw(){
 const choices=$('#choices');month=new Date(at);month.setDate(1);if(custom&&shownMonth)month=shownMonth
 if(!custom){
 choices.innerHTML='<div class="timeHead"></div><div class="grid">'+presets.slice(0,12).map(([t,a])=>'<button data-at="'+a+'" aria-pressed="'+(a===at&&!range)+'">'+t+'<small>'+clock(a)+'</small></button>').join('')+'</div><button class="wide" id="custom">'+icon('clock')+' '+ru('Выбрать дату и время','Pick date and time')+'</button>'
 choices.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>{page=Math.round($('#choices .grid').scrollLeft/($('#choices .grid').clientWidth+8));manual=true;at=+b.dataset.at;range=false;draw()})
  choices.insertAdjacentHTML('afterbegin','<div class="scale"><output></output><input type="range" min="0" max="1435" step="5" aria-label="'+ru('Время суток','Time of day')+'"><div><span>'+ru('Ночь','Night')+'</span><span>'+ru('Утро','Morning')+'</span><span>'+ru('День','Day')+'</span><span>'+ru('Вечер','Evening')+'</span></div></div>')
 if(adaptive)near();else pages($('#choices .grid'),$('.timeHead'),6,page)
 const slider=$('.scale input'),tip=$('.scale output')
 slider.value=new Date(at).getHours()*60+new Date(at).getMinutes()
 function paint(){
 const n=Number(slider.value),p=n/1435
 tip.innerHTML=sky(n)+' '+clock(at)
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
 adaptive=true;page=0;near();paint();refresh()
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
 input.oninput=()=>{typed=input.value;understand(false);refresh()}
 draw()
 if(!r){
 const recent=[...new Set([...db.tasks].reverse().map(x=>x.name))].slice(0,5)
 if(recent.length){
 const group=document.createElement('div')
 group.innerHTML='<h3>'+ru('Недавние','Recent')+'</h3><div class="wrap">'+recent.map(t=>'<button>'+escapeHTML(t)+'</button>').join('')+'</div>'
 group.onclick=e=>{if(e.target.closest('button')){input.value=e.target.textContent;input.oninput();dialog.scrollTop=0}}
 content.append(group)
 }
 }
 if(r?.id){if(invite&&!access.remove)$('#erase').hidden=true;$('#erase').onclick=()=>remove(r,'tasks')}
 $('#save').onclick=()=>{
 if($('#save').disabled||!input.value.trim())return refresh()
 const duplicate=db.tasks.find(x=>!x.done&&x.id!==r?.id&&x.at===(prefs.todo?0:at)&&norm(x.name)===norm(parsed?.name||input.value))
 if(duplicate){$('#hint').textContent=ru('Уже есть на это время','Already scheduled at this time');return}
 const entry=db.tasks.find(x=>x.id===r?.id)||{id:crypto.randomUUID()}
 Object.assign(entry,{assignee:cycle.who(),repeat:cycle.get()?{...cycle.get(),anchor:new Date(at).getDate()}:null,priority:taskLevel,at:prefs.todo?0:at,range:!prefs.todo&&range,name:(parsed?.name||speechSignal(input.value).name||input.value.trim()),done:0,fired:false})
 delete entry.todo;delete entry.lead;delete entry.signal
 if(prefs.todo)entry.todo=true
 else{if(prefs.signal!=='ring')entry.signal=prefs.signal;if(prefs.lead&&prefs.signal!=='off')entry.lead=prefs.lead}
 localStorage.removeItem('alarm:'+entry.id)
 if(!db.tasks.includes(entry))db.tasks.push(entry)
 dialog.close();commit()
 toast(entry.todo?ru('Сохранено','Saved'):when(entry))
 }
}
$('#create').onclick=()=>localMode.has('reminder')?reviewPlan([seed('reminder')]):edit()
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
 const rate=ctx.sampleRate,b=ctx.createBuffer(1,Math.round(3.6*rate),rate),x=b.getChannelData(0)
 const soft=db.sound==='soft'
 for(const [start,len,hz] of [[0,.46,625],[.51,.46,820],[1.08,.7,700],[2,.38,820],[2.45,.78,740]]){
 for(let i=0;i<len*rate;i++){
 const t=i/rate,f=soft?490:hz
 const phase=2*Math.PI*(f*t+1.8*(1-Math.exp(-32*t))+.22*Math.sin(30*t))
 const shape=Math.sin(Math.PI/2*Math.min(1,t/.013,(len-t)/.085))**2
 const wave=Math.sin(phase)+.36*Math.sin(2.012*phase)+.18*Math.sin(1.5*phase)
 x[Math.round(start*rate)+i]=shape*(soft?.55*Math.tanh(1.2*wave):.96*Math.tanh(2.2*wave))
 }
 }
 return b
}
function alarmDetails(r){
 return [clock(r.occurrence?r.last:r.at||Date.now()),r.priority?priorityName(r.priority):'',r.repeat?repeatText(r.repeat):'',family&&r.author?person(r.author).name:''].filter(Boolean).join(' · ')
}
function alarmActions(){
 const r=queue[0],test=r.id==='test',privateItem=r.isPrivate||personal.tasks.includes(r)
 const current=()=>((privateItem?personal:db).tasks.find(x=>x.id===r.id))
 const done=!test&&!r.occurrence&&(!invite||privateItem||canFinish)
 const shopping=!test&&access.scope!=='tasks'&&((privateItem?personal:db).goods.some(g=>g.parent===r.id&&!g.done)||/покуп|купи|магазин|shopping|buy|grocery/i.test(r.name))
 const canAssign=!test&&family&&!privateItem&&!invite&&eligible(false).length
 const next=()=>{const rest=queue.slice(1);stopAlarm();for(const item of rest)ring(item,true)}
 alarm.innerHTML='<div class="alertSymbol">'+icon(shopping?'bag':'bell')+'</div><small>'+escapeHTML(alarmDetails(r))+'</small><h2>'+escapeHTML(r.name)+'</h2><p>'+escapeHTML(queue.length>1?ru('Ещё · ','More · ')+(queue.length-1):test?ru('Проверка сигнала','Test alert'):r.occurrence?ru('Следующий повтор · ','Next · ')+when(r):'')+'</p>'+
 (shopping?actionButton('goShopping',ru('Открыть покупки','Open shopping'),'primary'):'')+
 (done?actionButton('finishAlert',ru('Выполнено','Done'),shopping?'':'primary'):'')+
 (!test?actionButton('snooze',ru('Через 10 минут','In 10 minutes')):'')+
 (canAssign?actionButton('passAlert',ru('Передать','Assign')):'')+
 actionButton('silence',ru('Остановить','Stop'),test||!shopping&&!done?'primary':'plain')
 $('#silence').onclick=next
 if(done)$('#finishAlert').onclick=()=>{const x=current();if(x&&!x.done){if(x.repeat){x.at=nextTime(x.at,x.repeat);x.fired=false}else x.done=Date.now();commit()}next()}
 if(shopping)$('#goShopping').onclick=()=>{next();if(dialog.open)dialog.close();if(family)setSection('good',privateItem?2:0);location.hash='goods';render()}
 if(canAssign)$('#passAlert').onclick=()=>{const x=current();next();if(x)assignmentMenu(x,false)}
 if(!test)$('#snooze').onclick=()=>{
 const x=current()
 if(x)localStorage.setItem('snooze:'+x.id,JSON.stringify({at:x.at,until:later(10),occurrence:!!r.occurrence}))
 next()
 }
}
async function ring(r,resuming=false){
 if(queue[0]?.id==='test')stopAlarm()
 queue.push(r)
 if(audio?.state==='suspended')audio.resume().catch(()=>{})
 const seconds=({short:3,long:30,loop:0})[db.duration]??0
 if(audio&&signalMode(queue[0])==='ring'&&db.sound!=='silent'&&!source){
 source=audio.createBufferSource();source.buffer=pulse(audio);source.loop=true;source.connect(audio.destination);source.start()
 }
 alarmActions()
 if(!alarm.open)alarm.showModal()
 clearTimeout(timer)
 if(seconds||!source)timer=setTimeout(stopAlarm,source?seconds*1000:6000)
 if(!resuming&&r.id!=='test'&&permitted()&&navigator.serviceWorker)try{
 const sw=await navigator.serviceWorker.getRegistration('./')
 if(sw?.active)await sw.showNotification(r.name,{body:'Remiby · '+alarmDetails(r),tag:r.id,icon:'192.png',silent:signalMode(r)==='quiet'||db.sound==='silent'||audio?.state==='running'})
 }catch{}
}
function alertForMe(r){
 return !family||!r.assignee||r.assignee===selfId||(!invite&&!eligible(false).some(m=>m.id===r.assignee))
}
function tick(){
 if(!db.muted)for(const r of (family?[...db.tasks,...personal.tasks]:db.tasks)){
 const key='snooze:'+r.id
 const cached=localStorage.getItem(key)
 if(!cached)continue
 const delay=JSON.parse(cached)
 if(r.done||signalMode(r)==='off'||(r.at!==delay.at&&r.last!==delay.at)||family&&!personal.tasks.includes(r)&&!alertForMe(r)){localStorage.removeItem(key);continue}
 if(delay.until<=Date.now()){localStorage.removeItem(key);ring({...r,isPrivate:family&&personal.tasks.includes(r),occurrence:delay.occurrence||r.last===delay.at})}
 }
 if(family){
 let changed=false
 for(const r of [...personal.tasks,...personal.goods]){
 if(r.done&&r.repeat&&r.next&&r.next<=Date.now()){r.done=0;changed=true}
 if(r.todo||!r.at||r.done)continue
 if(r.repeat&&r.at<=Date.now()&&(r.fired||signalMode(r)==='off'||db.muted)){r.at=nextTime(r.at,r.repeat);r.fired=false;changed=true;continue}
 if(r.fired||alertTime(r)>Date.now()||db.muted)continue
 r.fired=true;changed=true
 ring({...r,isPrivate:true})
 }
 if(changed)commit()
 }
 if(family&&!connected)return
 let changed=false
 if(!invite)for(const g of [...db.goods,...db.tasks.filter(x=>x.todo)])if(g.done&&g.repeat&&g.next&&g.next<=Date.now()){g.done=0;g.added=Date.now();changed=true}
 if(!invite)for(const r of db.tasks)if(!r.todo&&!r.done&&r.at&&r.repeat&&r.at<=Date.now()){
 const last=r.at
 r.at=nextTime(last,r.repeat);r.last=last;r.fired=false;changed=true
 }
 if(changed)commit()
 for(const r of db.tasks)if(!r.todo&&alertForMe(r)&&r.repeat&&r.last&&!r.done&&localStorage.getItem('repeat:'+r.id)!==String(r.last)){
 localStorage.setItem('repeat:'+r.id,String(r.last))
 if(signalMode(r)!=='off'&&!db.muted&&Date.now()-r.last<86400000&&localStorage.getItem('alarm:'+r.id)!==String(r.last))ring({...r,occurrence:true})
 }
 if(db.muted)return
 const due=db.tasks.filter(r=>!r.todo&&alertForMe(r)&&!r.done&&!r.fired&&alertTime(r)<=Date.now())
 if(!due.length)return
 for(const r of due){r.fired=true;if(family||r.repeat)localStorage.setItem('alarm:'+r.id,String(r.at))}
 commit();for(const r of due)ring(r)
}
function settings(){
 modal(ru('Настройки','Settings'),'<div class="preferences">'+
 '<button class="familyOption" id="aiSettings">'+planGlyph+'<span>'+ru('Личный AI','Personal AI')+'</span><i>›</i></button>'+
 '<button class="familyOption" id="familyOption">'+scopeGlyph(0)+'<span>'+(invite&&offer?ru('Принять владение','Accept ownership'):ru('Участники и доступ','Members & access'))+'</span><i>›</i></button>'+
 '<div class="prefGroup"><label><input type="checkbox" role="switch" id="alerts">'+ru('Напоминания','Reminders')+'</label>'+
 '<button class="wide" id="permission">'+ru('Разрешить уведомления','Enable notifications')+'</button><small id="status"></small>'+
 '<details><summary>'+ru('Сигнал','Alarm')+'<span id="soundName"></span></summary>'+
 '<label>'+ru('Звук','Sound')+'<select id="sound"><option value="system">Remiby</option><option value="soft">'+ru('Мягкий','Soft')+'</option><option value="silent">'+ru('Без звука','Silent')+'</option></select></label>'+
 '<label>'+ru('Длительность','Duration')+'<select id="duration"><option value="short">'+ru('3 секунды','3 seconds')+'</option><option value="long">'+ru('30 секунд','30 seconds')+'</option><option value="loop">'+ru('Пока не выключу','Until stopped')+'</option></select></label>'+
 '<button id="test" class="wide">'+ru('Проверить сигнал','Test sound')+'</button></details></div>'+
 '<div class="prefGroup"><label class="nightLine">'+glyph('<path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>')+'<span>'+ru('Ночной режим','Night mode')+'</span><input id="nightMode" type="checkbox" role="switch"></label><label>'+ru('Язык','Language')+'<select id="lang"><option value="ru">Русский</option><option value="en">English</option></select></label>'+
 '<details><summary>'+ru('Приложение','App')+'</summary><button class="wide" id="install">'+ru('Установить Remiby','Install Remiby')+'</button><small id="help"></small><small>'+ru('Звук Remiby работает в открытом приложении.','Remiby sound plays while the app is open.')+'</small></details></div></div>')
 if(family&&connected&&!invite){
 $('#install').insertAdjacentHTML('afterend',registered?actionButton('logout',ru('Выйти','Sign out')):actionButton('account',ru('Аккаунт','Account')))
 if($('#logout'))$('#logout').onclick=async()=>{sessionStorage.removeItem(personalAI);await request('logout');localStorage.removeItem('remiby.home');localStorage.removeItem('remiby.shared');location.replace('/?account')}
 if($('#account'))$('#account').onclick=()=>location.href='/account'
 }
 $('#nightMode').checked=document.documentElement.hasAttribute('data-night')
 $('#nightMode').onchange=e=>{const night=e.target.checked;displayTheme(night);localStorage.setItem('remiby.theme',night?'night':'day')}
 const soundName=()=>$('#soundName').textContent=$('#sound').selectedOptions[0]?.textContent||'Remiby'
 $('#lang').value=en?'en':'ru';$('#lang').onchange=e=>{db.lang=e.target.value;en=db.lang==='en';commit();settings()}
 $('#duration').value=db.duration||'loop';$('#duration').onchange=e=>{db.duration=e.target.value;commit()};$('#sound').value=db.sound||'system';soundName();$('#sound').onchange=e=>{db.sound=e.target.value;soundName();commit()}
 $('#aiSettings').onclick=aiSettings
 $('#familyOption').onclick=()=>family?familyMenu():personalFamily()
 $('#alerts').checked=!db.muted;$('#alerts').onchange=e=>{db.muted=!e.target.checked;commit()}
 $('#permission').hidden=permitted()||!window.Notification
 $('#permission').onclick=async()=>{
 try{if(window.Notification&&await Notification.requestPermission()==='granted')return settings()}catch{}
 $('#status').textContent=ru('Проверьте разрешения браузера.','Check site permissions or install the app.')
 }
 $('#test').onclick=()=>{ring({id:'test',name:ru('Проверка напоминания','Test reminder')});$('#status').textContent=ru('Тестовый сигнал · ','Test alert · ')+clock(Date.now())}
 $('#install').onclick=async()=>{if(install){await install.prompt();install=null}else $('#help').textContent=ru('Меню → На главный экран','Choose Add to Home Screen in your browser menu.')}
}
$('#settings').onclick=settings
window.onstorage=e=>{if(family&&e.key==='remiby.1'&&e.newValue){personal=JSON.parse(e.newValue);privateSnapshot=JSON.stringify(personal);render()}if(!family&&e.key===dbKey){db=read();en=db.lang==='en';render()}}
document.onvisibilitychange=()=>{if(!document.hidden){tick();render()}}
render();view();startFamily();sharedShortcut();tick();setInterval(tick,2000);setInterval(render,60000)
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>toast(ru('Офлайн-режим недоступен','Offline mode unavailable')))

function permitted(){return window.Notification?.permission==='granted'}
finishAI()

