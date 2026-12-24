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
let pose
const start=(webgl=true)=>adventure(get('quest'),data,alt,webgl,v=>{pose=v},()=>{done=true})
const game=start()
click('continue')
const key=(key,shiftKey=false,type='keydown')=>window.dispatchEvent(new window.KeyboardEvent(type,{key,shiftKey}))
const pad=get('orbitPad')
pad.setPointerCapture=()=>{}
function point(type,id,x,y){
  const ev=new window.MouseEvent('pointer'+type,{clientX:x,clientY:y})
  Object.defineProperties(ev,{pointerId:{value:id},pointerType:{value:'touch'}})
  pad.dispatchEvent(ev)
}
let now=0
function frames(n=55){
  for(let i=0;i<n&&job;i++){
    const fn=job
    job=null
    fn(now+=25)
  }
}
const initial=pose
assert.ok(get('altimeter').textContent.includes((alt(pose.x,pose.z)+124).toFixed(1).replace('.',',')))
point('down',1,50,100)
point('move',1,120,125)
assert.ok(pose.yaw>initial.yaw&&pose.pitch>initial.pitch)
point('down',2,220,125)
const old=pose.d
point('move',2,290,125)
assert.ok(pose.d<old)
point('cancel',2,290,125)
point('up',1,120,125)
assert.ok(!pad.classList.contains('dragging'))
pad.dispatchEvent(new window.WheelEvent('wheel',{deltaY:-90}))
assert.ok(pose.d<old)
const drag=pose.yaw
key('ArrowRight',true)
assert.ok(pose.yaw>drag)
const stationary=pose
key('z');frames(5);key('z',false,'keyup');frames()
assert.ok(Math.abs((pose.x-stationary.x)*Math.cos(drag+.115)-(pose.z-stationary.z)*Math.sin(drag+.115))<.001)
assert.ok(Math.hypot(pose.x-stationary.x,pose.z-stationary.z)>.1)
click('behind');frames()
assert.ok(!job)
button('#cameraBar',3);frames()
assert.ok(pose.pitch>.8)
key('v');frames()
assert.ok(pose.pitch<.2)
key('l');assert.equal(game.light,1)
click('gameSun');assert.equal(game.light,2)
key('f')
assert.ok(get('quest').classList.contains('panorama'))
const portrait=makeVillage(null,alt,null,game.actor)
assert.ok(portrait.vertices.length>10000)
key('Escape')
assert.ok(!get('quest').classList.contains('panorama'))
click('book')
const paused=pose
key('ArrowRight',true)
assert.equal(pose,paused)
click('continue')
console.log('Orbite tactile, pincement, touches, vues, marche orientée, lumière et carnet validés.')
for(let i=0;i<7;i++){
  const mesh=makeVillage(null,alt,null,game.actor)
  assert.ok(mesh.vertices.length>10000)
  click('act')
  if(i===1){
    frames(9)
    point('down',5,50,100)
    point('move',5,180,120)
    point('up',5,180,120)
    const manual=pose.yaw
    frames(12)
    assert.equal(pose.yaw,manual)
  }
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
start(false)
click('continue')
assert.equal(get('orbitPad'),null)
assert.equal(pose.d,34)
click('leave')
assert.ok(!get('quest').childElementCount)
console.log('Reprise, nouvelle partie, réduction des animations, plan de repli et sortie validés.')
