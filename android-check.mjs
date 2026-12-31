// Run after node build-worker.mjs. Never sign or publish a build from this check.
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const read = path => readFileSync(new URL('./dist/' + path, import.meta.url), 'utf8')
const scope = 'https://remiby.stenya61.workers.dev/'
const html = read('index.html')
const manifest = JSON.parse(read('app.webmanifest'))
const version = html.match(/app-(\d+)\.js/)[1]
for (const match of html.matchAll(/(?:href|src)="[^"]+\?v=(\d+)"/g))
  assert.equal(match[1],version,'Mixed release versions in web shell')
const files = new Set()
const handlers = {}
const self = {registration:{scope}, addEventListener(type, fn){ handlers[type]=fn }, skipWaiting(){}}
vm.runInNewContext(read('sw.js'), {
  self, URL, Request, caches:{open:async()=>({addAll:async requests=>{
    for(const req of requests){
      assert.ok(req.url.startsWith(scope))
      files.add(new URL(req.url).pathname)
    }
  }})}
})
let install
handlers.install({waitUntil(p){install=p}})
await install
for(const path of files) assert.ok(read(path === '/' ? 'index.html' : path === '/family' ? 'family.html' : path.slice(1)).length)
for(const ref of [...manifest.icons.map(i=>i.src),...manifest.shortcuts.map(i=>i.url),...Array.from(html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|webmanifest|png)(?:\?[^"]+)?)"/g), m=>m[1])]){
  const url = new URL(ref,scope)
  assert.equal(url.origin,new URL(scope).origin)
  assert.ok(files.has(url.pathname), 'Offline asset missing: '+ref)
}
for(const path of ['/api','/account','/plan']) assert.ok(!files.has(path))
console.log('Offline shell verified:', [...files].join(' '))
if(process.argv.includes('--release')){
  const missing=['dist/.well-known/assetlinks.json','dist/privacy.html','dist/delete-account.html'].filter(f=>!existsSync(f))
  const artifacts=existsSync('android') ? readdirSync('android',{recursive:true}) : []
  for(const ext of ['.apk','.aab']) if(!artifacts.some(f=>f.endsWith(ext))) missing.push(ext)
  if(missing.length){console.error('Missing release artifacts:', missing.join(', '));process.exitCode=1}
  console.log('Manual device, policy and signature checks are also required. See ANDROID.md.')
}
