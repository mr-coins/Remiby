const key='remiby-v1', assets=['./','./index.html','./planner.js','./app.js','./style.css','./app.webmanifest','./192.png','./512.png']
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||!assets.some(p=>new URL(p,self.registration.scope).pathname===u.pathname)||u.origin!==location.origin)return
 e.respondWith((async()=>{
 const cache=await caches.open(key)
 try{const response=await fetch(e.request,{cache:'no-cache'});if(response.ok)await cache.put(u.pathname,response.clone());return response}
 catch{return await cache.match(u.pathname)||Response.error()}
 })())
}
self.onnotificationclick=e=>{
 e.notification.close()
 e.waitUntil(self.clients.matchAll({type:'window'}).then(list=>list.find(c=>c.url.startsWith(self.registration.scope))?.focus()||self.clients.openWindow(self.registration.scope)))
}
