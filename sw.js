// Cache the app shell only. Invitations, API responses and OAuth parameters are never cache keys.
const key = 'remiby-v58'
const root = self.registration.scope
const scripts = ['reach', 'core', 'groceries', 'storage', 'cloud', 'planner', 'sharing', 'app']
const assets = [
  './',
  './app.webmanifest',
  './192.png',
  './512.png',
  './languages.js?v=58',
  './style.css?v=58',
  ...scripts.map(name => './' + name + '.js?v=58')
]
if (new URL(root).pathname === '/') assets.push('./family')
const shell = new Map(assets.map(path => [new URL(path, root).pathname, new URL(path, root).href]))
shell.set(new URL('index.html', root).pathname, root)
self.addEventListener('install', e =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(key)
      await cache.addAll(assets.map(url => new Request(new URL(url, root), { cache: 'reload' })))
      await self.skipWaiting()
    })()
  )
)
self.addEventListener('activate', e =>
  e.waitUntil(
    (async () => {
      await Promise.all(
        (await caches.keys())
          .filter(name => /^remiby-v\d+$/.test(name) && name !== key)
          .map(name => caches.delete(name))
      )
      await self.clients.claim()
    })()
  )
)
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  const canonical = shell.get(url.pathname)
  if (e.request.method !== 'GET' || url.origin !== location.origin || !canonical) return
  e.respondWith(
    (async () => {
      const cache = await caches.open(key)
      const cached = await cache.match(canonical)
      if (cached && url.search === '?v=58' && new URL(canonical).search === url.search) return cached
      try {
        const response = await fetch(e.request, { cache: 'no-cache' })
        if (!response.ok && response.status >= 500 && cached) return cached
        return response
      } catch {
        return cached || Response.error()
      }
    })()
  )
})
self.onnotificationclick = e => {
  e.notification.close()
  e.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window' })
      const client = windows.find(w => {
        const path = new URL(w.url).pathname
        return ['./', 'index.html', 'family', 'family/', 'family.html'].some(page => new URL(page, root).pathname === path)
      })
      if (client) {
        await client.focus()
        client.postMessage({ type: 'open-reminder', id: e.notification.tag })
        return
      }
      await self.clients.openWindow(new URL('./#tasks', root).href)
    })()
  )
}
