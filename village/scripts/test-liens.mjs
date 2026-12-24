// Vérifier les liens publics dans un seul document, avec le plan de repli.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'

const {JSDOM}=createRequire(import.meta.url)('jsdom')
const file=path=>readFileSync(new URL('../dist/'+path,import.meta.url))
const {window}=new JSDOM(file('index.html'),{url:'https://example.org/village/dist/#bareit',pretendToBeVisual:true})
const {document,location,history,localStorage,AbortController}=window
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
await go('#bareit/cour',()=>!get('dialog').open)
await go('#jeu',()=>get('page')?.open)
get('out').click()
assert.equal(location.hash,'#bareit/cour')
assert.ok(get('quest').hidden)
console.log('Liens du manoir, du musée, du cadastre et du jeu validés dans un même onglet.')
