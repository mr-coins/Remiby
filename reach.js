// One ephemeral journey per landing tab. No cookies, account ID, text or raw referrer.
function reach(step) {
  try {
    if (window.top !== window || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return
    const key = 'remiby.journey'
    let session = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (!session || Date.now() - session.start >= 1800000) {
      if (step !== 'view') return
      const ref = new URL(document.referrer || location.origin).hostname
      const hint = new URLSearchParams(location.search).get('utm_source')?.toLowerCase()
      const channel = ['instagram','telegram','google'].find(x => x === hint || ref.includes(x+'.')) ||
        (ref === 't.me' ? 'telegram' : ref === location.hostname ? 'direct' : 'other')
      session = { id:crypto.randomUUID(),start:Date.now(),channel,steps:[] }
    }
    if (session.steps.includes(step)) return
    if (step === 'opened' && !session.steps.includes('web')) return
    if (step === 'added' && !session.steps.includes('opened')) return
    session.steps.push(step)
    sessionStorage.setItem(key,JSON.stringify(session))
    fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','x-remiby':'1'},
      keepalive:true,credentials:'omit',referrerPolicy:'origin',
      body:JSON.stringify({op:'traffic',id:session.id,channel:session.channel,step})}).catch(()=>{})
  } catch { /* Analytics never blocks the app. */ }
}
if (typeof window !== 'undefined' && /^\/welcome(?:\.html)?\/?$/.test(location.pathname)) {
  reach('view')
  addEventListener('pageshow',e=>{ if(e.persisted)reach('view') })
  document.addEventListener('click',e=>{
    const a=e.target.closest('a')
    if (a?.id==='install') reach('apk')
    else if (a?.pathname==='/') reach('web')
  },true)
}