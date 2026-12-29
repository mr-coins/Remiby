// Only personal rows go to Drive. Credentials stay in memory in this tab.
const driveScope = 'https://www.googleapis.com/auth/drive.appdata'
let driveSession, driveTimer, driveLoading
function personalRows(source) {
  return Object.fromEntries(
    ['tasks', 'goods'].map((key) => [key, source[key].map(({ fired, author, assignee, ...item }) => item)])
  )
}
function restoreRows(local, saved) {
  const result = {}
  if (saved.version !== 1) throw Error('Version')
  for (const key of ['tasks', 'goods']) {
    const rows = new Map(local[key].map((r) => [r.id, r]))
    for (const item of saved[key]) {
      if (
        !/^[a-f0-9-]{36}$/.test(item.id) ||
        typeof item.name !== 'string' ||
        !item.name.trim() ||
        (key === 'tasks' && !Number.isSafeInteger(item.at)) ||
        (item.repeat &&
          (!['day', 'week', 'month', 'year'].includes(item.repeat.unit) ||
            !Number.isInteger(item.repeat.n) ||
            item.repeat.n < 1 ||
            item.repeat.n > 999))
      )
        throw Error('Invalid backup')
      if (!rows.has(item.id)) rows.set(item.id, item)
    }
    result[key] = [...rows.values()]
  }
  return result
}
async function driveCall(session, path, options = {}) {
  if (session !== driveSession || session.expires <= Date.now()) throw Error('Expired')
  const res = await fetch('https://www.googleapis.com/' + path, {
    ...options,
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    credentials: 'omit',
    signal: AbortSignal.timeout(20000),
    headers: { ...options.headers, Authorization: 'Bearer ' + session.token }
  })
  if (!res.ok || session !== driveSession) throw Error('Drive')
  return res.json()
}
async function saveDrive(session) {
  if (session.busy) {
    session.again = true
    return
  }
  session.busy = true
  try {
    const rows = JSON.stringify(personalRows(family ? personal : db))
    if (rows === session.last) return
    const body = '{"version":1,' + rows.slice(1)
    if (session.file) {
      await driveCall(
        session,
        'upload/drive/v3/files/' + encodeURIComponent(session.file) + '?uploadType=media',
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body
        }
      )
    } else {
      const boundary = crypto.randomUUID()
      const metadata = JSON.stringify({ name: session.name, parents: ['appDataFolder'] })
      const part = (value) =>
        '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + value + '\r\n'
      const file = await driveCall(session, 'upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
        body: part(metadata) + part(body) + '--' + boundary + '--'
      })
      session.file = file.id
    }
    session.last = rows
  } finally {
    session.busy = false
    if (session.again) {
      session.again = false
      scheduleDrive()
    }
  }
}
function scheduleDrive() {
  const session = driveSession
  if (!session?.ready) return
  clearTimeout(driveTimer)
  driveTimer = setTimeout(
    () =>
      saveDrive(session).catch(() => {
        if (session !== driveSession) return
        driveSession = null
        toast(ru('Копия только на устройстве', 'Saved on device only'))
      }),
    650
  )
}
async function connectDrive(token) {
  let device = localStorage.getItem('remiby.backup.id')
  if (!device) {
    device = crypto.randomUUID()
    localStorage.setItem('remiby.backup.id', device)
  }
  const session = (driveSession = {
    token: token.access_token,
    expires: Date.now() + Number(token.expires_in) * 1000,
    name: 'remiby-' + device + '.json'
  })
  const params = new URLSearchParams({
    spaces: 'appDataFolder',
    q: "trashed=false and name contains 'remiby-'",
    fields: 'files(id,name,modifiedTime)',
    orderBy: 'modifiedTime desc'
  })
  const { files } = await driveCall(session, 'drive/v3/files?' + params)
  const own = files.find((f) => f.name === session.name)
  session.file = own?.id
  if (!own && files.length) {
    const backup = await driveCall(
      session,
      'drive/v3/files/' + encodeURIComponent(files[0].id) + '?alt=media'
    )
    const target = family ? personal : db
    const merged = restoreRows(target, backup)
    localStorage.setItem('remiby.1', JSON.stringify({ ...target, ...merged }))
    Object.assign(target, merged)
    if (family) privateSnapshot = JSON.stringify(target)
    render()
  }
  await saveDrive(session)
  session.ready = true
  scheduleDrive()
}
function loadGoogle() {
  if (!driveLoading)
    driveLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.referrerPolicy = 'strict-origin'
      script.onload = resolve
      script.onerror = () => {
        driveLoading = null
        reject(Error('Google'))
      }
      document.head.append(script)
    })
  return driveLoading
}
// The Google button authenticates only. Drive authorization is a separate user choice.
async function googleAccess(){
 const root=$('#googleAccess')
 if(familyOrigin!==location.origin){
   root.innerHTML='<a class="accountLink" href="'+familyOrigin+'/?account">'+ru('Войти через Google','Sign in with Google')+'</a>'
   return
 }
 let state
 root.setAttribute('aria-busy','true')
 try{state=await request('accountStatus')}catch{state=null}
 if(!root.isConnected)return
 root.removeAttribute('aria-busy')
 if(!state?.client){
   root.innerHTML='<details class="googleInfo"><summary>'+ru('Регистрация через Google','Sign up with Google')+'<span>'+ru(state?'Скоро':'Нет сети',state?'Soon':'Offline')+'</span></summary><small>'+ru('После входа можно будет подключить Google Диск для резервных копий.','After signing in, you can connect Google Drive for backups.')+'</small></details>'
   return
 }
 const warn=document.createElement('small')
 warn.setAttribute('role','alert')
 root.append(warn)
 const error=()=>{warn.textContent=ru('Не удалось подключиться. Попробуйте ещё раз.','Could not connect. Try again.')}
 if(!state.subject){
   const slot=document.createElement('div')
   root.prepend(slot)
   try{
     const [challenge]=await Promise.all([request('google',{action:'start'}),loadGoogle()])
     if(!root.isConnected||!dialog.open)return
     const id=google.accounts.id
     id.initialize({client_id:state.client,nonce:challenge.nonce,auto_select:false,ux_mode:'popup',callback:async response=>{
       if(!slot.isConnected||!dialog.open||dirty)return
       try{
         await request('google',{action:'login',credential:response.credential})
         const status=await request('accountStatus')
         if(!status.subject)return error()
         if(status.hasList&&!family)location.replace('/family#own')
         else settings()
       }catch(e){
         if(e.message==='409')warn.textContent=ru('К этому аккаунту привязан другой список.','Another list is linked to this account.')
         else error()
       }
     }})
     id.renderButton(slot,{type:'standard',theme:document.documentElement.hasAttribute('data-night')?'filled_black':'outline',size:'large',shape:'pill',text:'signup_with',locale:en?'en':'ru',width:Math.min(360,Math.floor(root.getBoundingClientRect().width))})
   }catch{error()}
   return
 }
 const on=driveSession?.ready && driveSession.expires>Date.now()
 root.insertAdjacentHTML('afterbegin','<div class="driveLine">'+actionButton('connectDrive',on?ru('Отключить Диск','Disconnect Drive'):ru('Подключить Google Диск','Connect Google Drive'))+actionButton('signOut',ru('Выйти','Sign out'),'plain')+'</div><small>'+ru('Личные записи — в скрытой папке Remiby. Остальные файлы недоступны.','Personal backups use only the hidden Remiby folder.')+'</small>')
 $('#signOut').onclick=async()=>{
   if(dirty)return toast(ru('Идёт сохранение','Saving changes'))
   try{
     await request('logout')
     driveSession=null
     clearTimeout(driveTimer)
     window.google?.accounts?.id?.disableAutoSelect()
     localStorage.removeItem('remiby.home')
     localStorage.removeItem('remiby.shared')
     sessionStorage.removeItem('remiby.space')
     sessionStorage.removeItem(inviteKey)
     location.replace('/?personal')
   }catch{error()}
 }
 await setupStorage(on,state)
}
async function setupStorage(connected,config) {
  const btn = $('#connectDrive')
  if (connected) {
    btn.onclick = () => {
      driveSession = null
      clearTimeout(driveTimer)
      settings()
    }
    return
  }
  btn.disabled = true
  const retry = () => {
    driveSession = null
    btn.disabled = false
    btn.textContent = ru('Повторить', 'Try again')
  }
  try {
    await loadGoogle()
    const client = google.accounts.oauth2.initTokenClient({
      client_id: config.client,
      scope: 'openid ' + driveScope,
      login_hint: config.subject,
      include_granted_scopes: false,
      error_callback: retry,
      callback: async (token) => {
        if (!btn.isConnected || !dialog.open) return
        if (!token.access_token) return retry()
        try {
          const identity=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{
            headers:{Authorization:'Bearer '+token.access_token},redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'
          })
          if(!identity.ok || (await identity.json()).sub!==config.subject || !btn.isConnected || !dialog.open)return retry()
          await connectDrive(token)
          if (btn.isConnected) settings()
          toast(ru('Копия сохранена', 'Backup saved'))
        } catch {
          retry()
        }
      }
    })
    btn.disabled = false
    btn.onclick = () => {
      btn.disabled = true
      client.requestAccessToken()
    }
  } catch {
    btn.textContent = ru('Нет подключения', 'Offline')
  }
}
