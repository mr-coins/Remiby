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
const page = html.replace(pattern, (tag, file) => (file === 'app.js' ? tag : ''))
write('app.js', minify(bundle, 'js'))
write('style.css', minify(read('style.css'), 'css'))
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
write('sw.js', minify(worker, 'js'))
for (const file of ['192.png', '512.png', 'app.webmanifest', 'account-form.html'])
  copyFileSync(file, 'dist/' + file)
