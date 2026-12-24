// Test d’intégration du jeu sur DOM simulé. Le rendu WebGL est testé séparément.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {adventure} from '../dist/jeu.js'
import {relief} from '../dist/terrain.js'
import {makeVillage} from '../dist/maquette.js'
import {stages} from '../dist/parcours.js'

const {JSDOM}=createRequire(import.meta.url)('jsdom')
const load=name=>JSON.parse(gunzipSync(readFileSync(new URL('../dist/data/'+name+'.bin',import.meta.url))))
const data={...load('village'),roads:[]},alt=relief(data)
const {window}=new JSDOM('<section id="quest"></section>',{url:'https://example.org/'})
let job,done=false,reduce=false
Object.assign(globalThis,{window,document:window.document,localStorage:window.localStorage,
  AbortController:window.AbortController,innerWidth:390,matchMedia:()=>({matches:reduce}),
  requestAnimationFrame:fn=>{job=fn;return 1},cancelAnimationFrame:()=>{job=null}})
window.HTMLDialogElement.prototype.showModal=function(){this.open=true}
window.HTMLDialogElement.prototype.close=function(){this.open=false}
window.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:()=>()=>{}})
const get=id=>document.getElementById(id)
const click=(...ids)=>ids.forEach(id=>get(id).click())
const button=(selector,n)=>document.querySelectorAll(selector+' button')[n-1].click()
const start=()=>adventure(get('quest'),data,alt,true,()=>{},()=>{done=true})
const game=start()
click('continue')
for(let i=0;i<7;i++){
  const mesh=makeVillage(null,alt,null,game.actor)
  assert.ok(mesh.vertices.length>10000)
  click('act')
  for(let n=0;n<600&&job&&!get('page').open;n++)job(100+85*n)
  assert.equal(get('pageTitle').textContent,stages[i].name)
  assert.ok(get('page').open)
  click('hint')
  assert.ok(get('feedback').textContent.length)
  if(i===0){button('#puzzle',1);button('#puzzle',2)}
  if(i===1)for(const k of [1,4,4,5,2,3])button('#tiles',k)
  if(i===2)for(const k of [1,6,2,5,3,8,4,7])button('#pairs',k)
  if(i===3)click('h','h','m','verify')
  if(i===4){
    get('material').selectedIndex=1
    get('height').selectedIndex=2
    button('#puzzle',1)
  }
  if(i===5){
    click('manual')
    for(let n=0;n<2;n++){
      get('position').value='50'
      get('position').dispatchEvent(new window.Event('input'))
      click('throw')
    }
  }
  if(i===6){
    get('year').value='1894'
    get('year').form.requestSubmit()
  }
  assert.equal(localStorage.getItem('brassempouy-carnet-v1'),String(i+1))
  console.log('Validé',stages[i].place)
  click('forward')
}
assert.ok(done)
reduce=true
start()
assert.equal(get('continue').textContent.trim(),'Rejouer')
click('continue','act')
assert.equal(get('pageTitle').textContent,stages[0].name)
click('back','leave')
assert.equal(get('quest').childElementCount,0)
console.log('Reprise, nouvelle partie, réduction des animations et sortie validées.')
