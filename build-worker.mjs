import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { transformSync } from 'esbuild'

// GitHub Pages serves readable files. Cloudflare ships the same code in one script.
mkdirSync('dist', { recursive: true })
const read = f => readFileSync(f, 'utf8')
const write = (f, data) => writeFileSync('dist/' + f, data)
const pattern = /<script src="([a-z-]+\.js)\?v=(\d+)"><\/script>/g
const html = read('index.html')
const tags = Array.from(html.matchAll(pattern))
const version = tags[0]?.[2]
if (!version || !tags.every(tag => tag[2] === version) || tags.at(-1)[1] !== 'app.js')
  throw Error('Invalid scripts or inconsistent release')
const minify = (source, loader) =>
  transformSync(source, {
    loader,
    minify: true,
    charset: 'utf8',
    target: ['es2022'],
    ...(loader === 'js' ? { format: 'iife' } : {})
  }).code
const bundle = tags.map(([, file]) => read(file)).join('\n;\n')
// A new pathname prevents a stale edge response being installed in a fresh PWA cache.
const script = 'app-' + version
const style = 'style-' + version + '.css'
const page = html.replace(pattern, (tag, file) => (file === 'app.js' ? tag.replace('app.js', script + '.js') : ''))
  .replace('style.css?',style+'?')
write('app.js', minify(bundle, 'js'))
write('style.css', minify(read('style.css'), 'css'))
copyFileSync('dist/app.js','dist/'+script+'.js')
copyFileSync('dist/style.css','dist/'+style)
write('index.html', page)
write(
  'family.html',
  page
    .replace('<link rel="manifest" href="app.webmanifest">', '')
    .replace('strict-origin-when-cross-origin', 'no-referrer')
)
const worker = read('sw.js').replace(/const scripts\s*=\s*\[[^\]]*\]/, "const scripts = ['app']")
if (!worker.includes('remiby-v' + version) || !worker.includes("const scripts = ['app']"))
  throw Error('Check service worker manifest')
const releaseWorker = worker.replace("['app']", "['" + script + "']").replace('style.css?',style+'?')
write('sw.js', minify(releaseWorker, 'js'))
for (const file of ['192.png', '512.png', 'app.webmanifest', 'account-form.html'])
  copyFileSync(file, 'dist/' + file)

// Reuse the app's actual views, without access to a visitor's storage, network or permissions.
const demo = read('showcase.js')
const isolated = `(function(){${demo.slice(0,demo.indexOf('function displayExample'))}
;(function(localStorage,sessionStorage,history,navigator,setInterval){
${bundle}
;(${demo.slice(demo.indexOf('function displayExample'))})()
})(memory,memory,{pushState(){},replaceState(){},back(){},go(){}},{onLine:false},()=>0)
})()`
write('example-motion-'+version+'.js', minify(isolated,'js'))
write('example.html',page
  .replace(/<script>[\s\S]*?<\/script>/,'')
  .replace('<link rel="manifest" href="app.webmanifest">','<meta name="robots" content="noindex"><meta http-equiv="Content-Security-Policy" content="connect-src \'none\';worker-src \'none\';form-action \'none\'">')
  .replace(script+'.js','example-motion-'+version+'.js'))
if(!process.argv.includes('--android')) copyFileSync('Remiby.apk','dist/Remiby.apk')
for (const file of ['languages.js','policies.js','welcome.html','privacy.html','connect.html','insights.html','remiby.png','_headers']) copyFileSync(file,'dist/'+file)
