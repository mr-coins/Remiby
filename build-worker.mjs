import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
for(const f of ['192.png','512.png','app.webmanifest','account-form.html','style.css','index.html','sw.js'])copyFileSync(f,'dist/'+f)
const read=f=>readFileSync(f,'utf8')
writeFileSync('dist/family.html',read('index.html').replace('<link rel="manifest" href="app.webmanifest">','<meta name="referrer" content="no-referrer">'))
writeFileSync('dist/app.js',read('app.js').replace("||location.hostname.endsWith('.chatgpt.site')","").replace(/const familyOrigin=.*\n/,'const familyOrigin=location.origin\n')
.replaceAll("location.href='https://mr-coins.github.io/Remiby/'","location.href=transferOrigin===location.origin?'/':'https://mr-coins.github.io/Remiby/'")
.replaceAll("'/?account'","'/account'"))
writeFileSync('dist/sw.js',read('sw.js').replace("assets=[","assets=['./family',"))
