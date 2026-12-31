import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
const read = name => readFileSync(name,'utf8')
const code = read('languages.js')
const locales = 'ru en uk es fr de it pt pl tr zh ja ko'.split(' ')
function load(languages, preference, search='', denied=false) {
  const env = {
    document:{documentElement:{},querySelector:()=>null}, location:{search},
    localStorage:{getItem(){if(denied)throw Error('sandbox');return preference}},
    navigator:{languages},URLSearchParams
  }
  return vm.runInNewContext(code+';L10N',env)
}
test('regional locale, fallback, saved preference and isolated demo',()=>{
  assert.equal(load(['xx','uk-UA']).lang,'uk')
  assert.equal(load(['pt-BR'],'fr').lang,'fr')
  assert.equal(load(['en'],'ru','?lang=ja',true).lang,'ja')
  assert.equal(load(['xx'],'constructor').lang,'en')
})
for(const language of locales)test('storefront and settings '+language,()=>{
  const t=load([language])
  assert.equal(t.lang,language)
  assert.equal(t.site.length,26)
  assert.ok(t.site.every(s=>s.trim()))
  if(!['ru','en'].includes(language)){
    for(const label of ['Settings','Language','My account','Shopping','Reminders','Family & sharing']){
      assert.notEqual(t.tr(label),label)
      assert.equal(t.tr(' '+label+' '),' '+t.tr(label)+' ')
    }
  }
  assert.doesNotThrow(()=>new Intl.DateTimeFormat(t.locale))
})
test('privacy page has all sections',()=>{
 const translations=vm.runInNewContext(read('policies.js')+';policies')
 for(const lang of locales.filter(lang=>lang!=='ru')){
   assert.equal(translations[lang].length,30)
   assert.ok(translations[lang].every(s=>s.trim()))
 }
})
test('Remiby branding across storefront languages',()=>{
  assert.doesNotMatch(read('welcome.html')+code,/Рэмни|Remni/iu)
  assert.match(read('welcome.html'),/<span>Remiby<\/span>/)
})
