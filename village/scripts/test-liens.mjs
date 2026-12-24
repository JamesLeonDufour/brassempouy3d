// Vérifier les liens publics dans un seul document, avec le plan de repli.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'

const {JSDOM}=createRequire(import.meta.url)('jsdom')
const file=path=>readFileSync(new URL('../dist/'+path,import.meta.url))
const {window}=new JSDOM(file('index.html'),{url:'https://example.org/village/dist/#bareit',pretendToBeVisual:true})
const {document,location,history,localStorage,AbortController}=window
globalThis.Image=window.Image
window.HTMLImageElement.prototype.decode=async function(){
  // Délais différents pour vérifier qu’un ancien chargement ne remplace jamais le dernier.
  assert.ok(file(this.getAttribute('src')).length>50000)
  await wait(this.src.endsWith('1974.png')?55:2)
}
Object.assign(globalThis,{window,document,location,history,localStorage,AbortController,
  addEventListener:window.addEventListener.bind(window),innerWidth:1350,innerHeight:740,devicePixelRatio:1,
  matchMedia:()=>({matches:true}),fetch:async url=>new Response(file(url)),
  requestAnimationFrame:window.requestAnimationFrame.bind(window),cancelAnimationFrame:window.cancelAnimationFrame.bind(window)})
document.fonts={ready:Promise.resolve()}
window.HTMLDialogElement.prototype.showModal=function(){this.open=true}
window.HTMLDialogElement.prototype.close=function(){
  if(!this.open)return
  this.open=false
  setTimeout(()=>this.dispatchEvent(new window.Event('close')),1)
}
window.HTMLCanvasElement.prototype.getContext=type=>type==='webgl'?null:new Proxy({},{get:()=>()=>{}})
Object.defineProperties(window.HTMLCanvasElement.prototype,{clientWidth:{value:1350},clientHeight:{value:740}})
const get=id=>document.getElementById(id)
async function until(predicate){
  for(let n=0;n<150;n++){if(predicate())return;await wait(10)}
  assert.fail('Navigation bloquée sur '+location.hash)
}
async function go(hash,ready){
  location.hash=hash
  await until(ready)
  await wait(10)
  assert.equal(location.hash,hash)
}
await import('../dist/app.js')
await until(()=>get('loading').hidden)
assert.equal(document.querySelector('.view.active').textContent,'Le manoir')
get('views').querySelector('.active').click()
for(const [id,key] of [['street','rue'],['yard','cour'],['arch','porche']]){
  get(id).click()
  assert.equal(location.hash,'#bareit/'+key)
}
get('toGallery').click()
assert.equal(location.hash,'#archives/11')
get('nextPhoto').click()
assert.equal(location.hash,'#archives/1')
get('dialog').close()
await until(()=>location.hash==='#bareit/porche')
await go('#cadastre/AA98',()=>get('result')?.textContent.includes('40054000AA0098'))
assert.match(get('result').textContent,/Manoir de Bareit/)
get('result').querySelector('button').click()
assert.equal(location.hash,'#bareit')
await go('#jeu',()=>get('page')?.open)
await go('#eglise',()=>get('quest').hidden)
await go('#archives/4',()=>get('dialog').open)
assert.ok(get('after'))
get('openTimeline').click()
await until(()=>get('slice-a')?.dataset.shown==='1957'&&get('slice-b')?.dataset.shown==='2024')
assert.equal(location.hash,'#evolution/1957/2024')
const change=(id,key,event='change')=>{
  get(id).value=key
  get(id).dispatchEvent(new window.Event(event))
}
change('years',1,'input')
change('years',5,'input')
await wait(100)
assert.equal(get('slice-a').dataset.shown,'2012')
assert.match(get('slice-a').firstChild.src,/2012.jpg$/)
get('divider').dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowRight'}))
assert.equal(get('divider').getAttribute('aria-valuenow'),'52')
get('timeManor').click()
assert.match(get('slice-b').querySelector('.bourg').src,/2024-bourg.jpg$/)
assert.equal(get('divider').getAttribute('aria-valuenow'),'50')
get('space').click()
await until(()=>get('slice-a').dataset.shown==='s2014'&&get('slice-b').dataset.shown==='s2025')
assert.equal(location.hash,'#evolution/s2014/s2025/aa98')
get('timeHome').click()
assert.equal(location.hash,'#evolution/s2014/s2025')
change('date-b','1974')
await until(()=>get('slice-b').dataset.shown==='1974')
get('duo').click()
assert.equal(location.hash,'#evolution/s2014/seul')
assert.ok(get('divider').hidden)
get('runYears').click()
assert.equal(location.hash,'#evolution/s2015/seul')
get('runYears').click()
await go('#evolution/2007/s2021',()=>get('slice-b')?.dataset.shown==='s2021')
await go('#evolution/1957/2024/aa98',()=>get('slice-b')?.querySelector('.bourg'))
get('game').click()
await until(()=>get('page')?.open)
assert.ok(get('evolution').hidden)
get('out').click()
assert.ok(get('quest').hidden)
console.log('Frise, lecture, changement rapide, séparation, SPOT, affichage simple et comparaisons mixtes validés.')
const sector=key=>document.querySelector('[data-sector="'+key+'"]')
await go('#nord',()=>sector('nord').getAttribute('aria-pressed')==='true')
get('time').click()
await until(()=>get('slice-a')?.dataset.tiles==='nord')
assert.match(get('slice-a').firstChild.src,/1957-nord\.png$/)
assert.equal(location.hash,'#evolution/1957/2024/nord')
get('time').dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}))
await until(()=>get('slice-b').dataset.tiles==='nord,bourg')
sector('sud').click()
get('space').click()
await until(()=>get('slice-b').dataset.tiles==='sud'&&get('slice-b').dataset.shown==='s2025')
assert.match(get('slice-a').firstChild.src,/s2014-sud\.jpg$/)
assert.equal(location.hash,'#evolution/s2014/s2025/sud')
get('explore').click()
assert.equal(location.hash,'#sud')
get('time').click()
await until(()=>get('slice-b')?.dataset.shown==='s2025')
assert.equal(location.hash,'#evolution/s2014/s2025/sud')
await go('#evolution/2007/s2021/nord',()=>get('slice-b')?.dataset.tiles==='nord')
sector('bourg').click()
await until(()=>get('slice-b').dataset.tiles==='bourg')
assert.equal(location.hash,'#evolution/2007/s2021')
// Mode paysage, hauteur disponible entre le menu et la frise.
get('landscape').getBoundingClientRect=()=>({width:1366,height:768,left:0})
document.querySelector('nav').getBoundingClientRect=()=>({bottom:80})
get('timePanel').getBoundingClientRect=()=>({top:594})
window.dispatchEvent(new window.Event('resize'))
for(let n=0;n<10;n++)get('timeOut').click()
await until(()=>get('slice-a').dataset.tiles==='nord,bourg,sud')
assert.ok(get('timeOut').disabled)
const prop=k=>parseFloat(get('landscape').style.getPropertyValue(k))
assert.ok(prop('--dy')-prop('--sh')>=90)
assert.ok(prop('--dy')+2*prop('--sh')<=584)
assert.equal(prop('--divide'),683)
console.log('Passages entre nord, bourg et sud validés sur le plan et les deux séries d’images.')
await go('#pente/191',()=>get('incline')?.textContent==='+6,8 %')
assert.ok(get('gradeSummary').textContent.includes('+9,7 m sur 188 m (5,1 %)'))
change('walkStreet',132,'input')
assert.equal(location.hash,'#pente/132')
assert.equal(get('altitude').textContent,'115,1 m')
document.querySelector('[data-metres="320"]').click()
assert.equal(get('altitude').textContent,'124,8 m')
get('leaveGrade').click()
assert.ok(get('grade').hidden)
console.log('Profil de la rue du Musée et altitudes IGN vérifiés.')
await go('#bareit/cour',()=>!get('dialog').open)
await go('#jeu',()=>get('page')?.open)
get('out').click()
assert.equal(location.hash,'#bareit/cour')
assert.ok(get('quest').hidden)
console.log('Liens du manoir, du musée, du cadastre et du jeu validés dans un même onglet.')
