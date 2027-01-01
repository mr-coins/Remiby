import { readdirSync, unlinkSync, lstatSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { transformSync } from 'esbuild'
import { createHash } from 'node:crypto'

// GitHub Pages serves readable files. Cloudflare ships the same code in one script.
mkdirSync('dist', { recursive: true })
if (lstatSync('dist').isSymbolicLink()) throw Error('Refusing linked output directory')
const read = f => readFileSync(f, 'utf8')
const write = (f, data) => writeFileSync('dist/' + f, data)
const pattern = /<script src="([a-z-]+\.js)\?v=(\d+)"><\/script>/g
const html = read('index.html')
const tags = Array.from(html.matchAll(pattern))
const version = tags[0]?.[2]
if (!version || !tags.every(tag => tag[2] === version) || tags.at(-1)[1] !== 'app.js')
  throw Error('Invalid scripts or inconsistent release')
if (!read('AndroidManifest.xml').includes('android:versionCode="'+version+'"') ||
    !read('MainActivity.java').includes('RemibyAndroid/'+version+'"'))
  throw Error('Android and web versions differ')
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
write(script+'.js', minify(bundle, 'js'))
write(style, minify(read('style.css'), 'css'))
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
for (const file of ['reach.js','admin.js','languages.js','policies.js','welcome.html','privacy.html','connect.html','insights.html','remiby.png']) copyFileSync(file,'dist/'+file)

// Only generated versioned artifacts. Leave unrelated files and source assets alone.
const current = new Set([script+'.js', style, 'example-motion-'+version+'.js'])
for (const entry of readdirSync('dist', { withFileTypes: true })) {
  if (!entry.isFile() || current.has(entry.name)) continue
  if (/^(?:(?:app|example(?:-motion)?)-\d+\.js|style-\d+\.css)$/.test(entry.name))
    unlinkSync('dist/'+entry.name)
}

copyFileSync('insights.html','dist/admin.html')
write('_redirects', '/android /Remiby.apk 302\n')

write('robots.txt','User-agent: *\nAllow: /\nSitemap: https://remiby.stenya61.workers.dev/sitemap.xml\n')
write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://remiby.stenya61.workers.dev/welcome</loc></url><url><loc>https://remiby.stenya61.workers.dev/privacy</loc></url></urlset>')

// Hash the theme bootstrap as parsed by HTML, including normalized line endings.
const bootstrap = page.match(/<script>([\s\S]*?)<\/script>/)?.[1]
if (!bootstrap) throw Error('Missing theme bootstrap')
const digest = createHash('sha256').update(bootstrap.replace(/\r\n?/g, '\n')).digest('base64')
const policy = [
  "script-src 'self' 'sha256-" + digest + "' https://accounts.google.com/gsi/client",
  "frame-src 'self' https://accounts.google.com/gsi/",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'none'"
].join('; ')
let headers = read('_headers')
for (const route of ['/','/family']) {
  headers += '\n'+route+'\n  Cache-Control: no-cache\n  Content-Security-Policy: '+policy+'\n'
}
write('_headers', headers + '\n/sw.js\n  Cache-Control: no-cache\n')
