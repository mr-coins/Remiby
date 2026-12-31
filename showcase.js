// Storefront only. No audio, requests or persistent data.
const tomorrow = (hour,minute=0) => {
  const date = new Date()
  date.setDate(date.getDate()+1)
  return date.setHours(hour,minute,0,0)
}
const make = (name,fields) => ({id:crypto.randomUUID(),name,done:false,priority:0,...fields})
const initial = {
  tasks:[make(L10N.site[18],{at:tomorrow(8,30)}),make(L10N.site[19],{at:tomorrow(18)})],
  goods:[make(L10N.site[20],{qty:''})],muted:true
}
const demo = new Map([['remiby.1',JSON.stringify(initial)]])
const memory = {getItem:k=>demo.get(k)??null,setItem:(k,v)=>demo.set(k,v),removeItem:k=>demo.delete(k)}
function displayExample(){
  const call = make(L10N.site[21],{at:tomorrow(13)})
  const milk = make(L10N.site[22],{qty:L10N.site[24]})
  const fruit = make(L10N.site[23],{qty:L10N.site[25]})
  const phrase = L10N.site[7]
  const row = item => document.querySelector('[data-id="'+item.id+'"]')
  const css = document.createElement('style')
  css.textContent = `*{scrollbar-width:none;outline:none!important}*::-webkit-scrollbar{display:none}
    dialog::backdrop{backdrop-filter:none!important;background:rgba(20,26,51,.32)!important}
    #thought{font-size:21px!important;line-height:1.36!important}
    #planStatus{color:#4251d8;font-weight:600}
    .meter{display:inline-flex;gap:3px;height:22px;align-items:center;margin-right:10px}
    .meter i{background:currentColor;border-radius:5px;height:20px;width:3px;animation:meter .47s ease-in-out infinite alternate}
    @keyframes meter{from{transform:scaleY(.17)}to{transform:scaleY(1)}}`
  document.head.append(css)
  const send = (text,step) => parent.postMessage({demo:'remiby',text,step},'*')
  const pop = (el,delay=0) => el?.animate([
    {opacity:0,transform:'translateY(15px) scale(.96)',background:'#dce4ff'},
    {opacity:1,transform:'translateY(0) scale(1)',background:'transparent'}
  ],{duration:580,delay,fill:'backwards',easing:'cubic-bezier(.2,.8,.2,1)'})
  function tap(el){
    if(!el)return
    const dot = document.createElement('span')
    const box=el.getBoundingClientRect(), host=dialog.open?dialog:document.body
    const origin=dialog.open?dialog.getBoundingClientRect():{x:0,y:0}
    dot.style.cssText='position:absolute;z-index:5000;pointer-events:none;width:34px;height:34px;border:3px solid white;background:#5367ffab;box-shadow:0 0 0 8px #7181ff40;border-radius:50%;left:'+(box.x+box.width/2-origin.x-17)+'px;top:'+(box.y+box.height/2-origin.y-17)+'px'
    host.append(dot)
    dot.animate([{opacity:0,transform:'scale(1.4)'},{opacity:1,transform:'scale(.8)',offset:.42},{opacity:0,transform:'scale(1.25)'}],{duration:460}).onfinish=()=>dot.remove()
  }
  const events=[]
  const at=(t,fn)=>events.push([t,fn])
  at(0,()=>{db=structuredClone(initial);render();send(L10N.site[13],0)})
  at(950,()=>tap($('#plan')))
  at(1360,()=>{
    openPlan(' ')
    $('#thought').value=''
    $('#dictate').hidden=false
    pop(content)
    send(L10N.site[14],1)
  })
  at(2010,()=>tap($('#dictate')))
  at(2420,()=>{
    $('#dictate').setAttribute('aria-pressed','true')
    $('#dictate').innerHTML='<span class="meter">'+Array.from({length:13},(_,i)=>'<i style="animation-delay:-'+(i*173%900)+'ms"></i>').join('')+'</span>'+L10N.word('Стоп','Stop')
    $('#planStatus').textContent=L10N.word('Слушаю…','Listening…')
  })
  const sep=['zh','ja'].includes(L10N.lang)?'':' ',words=phrase.split(sep)
  words.forEach((word,i)=>at(2600+i*2900/words.length,()=>{$('#thought').value=words.slice(0,i+1).join(sep)}))
  at(5720,()=>tap($('#dictate')))
  at(6120,()=>{
    $('#dictate').setAttribute('aria-pressed','false')
    $('#dictate').innerHTML=voiceGlyph+L10N.word('Надиктовать','Record')
    $('#planStatus').textContent=L10N.word('Проверьте текст и отправьте','Check the text and send')
    $('#analyze').disabled=false
  })
  at(6550,()=>tap($('#analyze')))
  at(6980,()=>{
    reviewPlan([call,milk,fruit].map(item=>({...seed(item.at?'reminder':'good'),...item})),null,phrase)
    Array.from($('#drafts').children).forEach((el,i)=>pop(el,i*170))
    send(L10N.site[15],2)
  })
  at(8860,()=>tap($('#keep')))
  at(9280,()=>{
    dialog.close()
    db.tasks.push(call)
    db.goods.unshift(milk,fruit)
    render()
    ;[call,milk,fruit].forEach((item,i)=>pop(row(item),i*210))
    send(L10N.site[16],3)
  })
  at(11150,()=>tap(row(milk)?.querySelector('[data-check]')))
  at(11500,()=>{
    const el=row(milk)
    if(!el)return
    el.querySelector('[data-check]').textContent='✓'
    el.style.background='#d3f8e6'
    el.animate([{opacity:1},{opacity:0,transform:'translateX(52px)'}],{delay:320,duration:320,fill:'forwards'})
    send(L10N.site[17],4)
  })
  at(12150,()=>{
    db.goods=db.goods.filter(item=>item!==milk)
    render()
    pop(row(fruit))
  })
  at(13400,()=>document.querySelector('main').animate([{opacity:1},{opacity:.18},{opacity:1}],{duration:620}))
  let playing=false,elapsed=0,previous=0,index=0,handle
  function frame(now){
    elapsed+=previous?Math.min(80,now-previous):0
    previous=now
    if(elapsed>=13710){elapsed=0;index=0}
    while(index<events.length&&events[index][0]<=elapsed)events[index++][1]()
    handle=requestAnimationFrame(frame)
  }
  addEventListener('message',e=>{
    if(e.source!==parent||e.data?.demo!=='playback'||playing===e.data.play)return
    playing=e.data.play
    previous=0
    document.getAnimations().forEach(a=>playing?a.play():a.pause())
    if(playing)handle=requestAnimationFrame(frame)
    else cancelAnimationFrame(handle)
  })
  send(L10N.site[13],0)
}