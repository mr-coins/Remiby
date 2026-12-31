// Bundled only into the isolated, read-only storefront preview.
const tomorrow = (hour, minute = 0) => {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return d.setHours(hour,minute,0,0)
}
const tasks = ['Плавание', 'Позвонить маме', 'Забрать посылку'].map((name,i)=>({
  id:crypto.randomUUID(),name,at:tomorrow([8,13,18][i],i===0?30:0),done:false,priority:i===1?1:0
}))
const goods = ['Молоко','Авокадо','Хлеб','Батарейки'].map((name,i)=>({
  id:crypto.randomUUID(),name,qty:['1 л','2 шт','','4 шт'][i],done:false,priority:0
}))
const demo = new Map([['remiby.1',JSON.stringify({tasks,goods,muted:true})]])
const memory = {getItem:k=>demo.get(k)??null,setItem:(k,v)=>demo.set(k,v),removeItem:k=>demo.delete(k)}
function displayExample() {
  if(location.hash==='#buy') buyModal()
  if(location.hash==='#remind') edit(null)
  if(location.hash==='#ai') reviewPlan([
    {...seed('reminder'), name:'Позвонить маме',at:tomorrow(13)},
    {...seed('good'),name:'Молоко',qty:'1 л'},
    {...seed('good'),name:'Авокадо',qty:'2 шт'}
  ],null,'Завтра в час позвонить маме, купить литр молока и два авокадо')
}
