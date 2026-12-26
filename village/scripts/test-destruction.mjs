import {flight} from '../dist/demolition/vol.js'
import {arsenal} from '../dist/demolition/arsenal.js'
import {walker} from '../dist/demolition/marche.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {makeVillage} from '../dist/maquette.js'
import {relief} from '../dist/terrain.js'
import {projection} from '../dist/rendu.js'
import {destructible} from '../dist/demolition/impacts.js'

const data=JSON.parse(gunzipSync(readFileSync(new URL('../dist/data/village.bin',import.meta.url))))
const alt=relief(data)
const trees=[[800,0,10,0],[805,0,8,1],[890,0,8,1]]
const model=makeVillage(data,alt,trees,null,true)
// Le découpage plus fin doit conserver les emplacements du tampon WebGL de la visite.
assert.deepEqual(model.vertices,makeVillage(data,alt,trees).vertices)
const gpu=model.vertices.slice()
const scene=destructible(model,alt,(first,bytes)=>gpu.set(bytes,first*16))
const aim=(x,z)=>scene.aim(projection({x,z,d:105,pitch:Math.PI/2,yaw:0},alt,900,600),0,0)
const church=aim(-18.5,-1)
assert.ok(church.target)
assert.ok(church.y>alt(-18.5,-1)+20)
assert.equal(scene.strike(church,17)[0].hp,83)
assert.ok(aim(-18.5,-1).y<church.y)
assert.equal(scene.strike(church,100)[0].hp,0)
assert.notEqual(aim(-18.5,-1).target,church.target)
assert.equal(scene.strike(church,100).length,0)
const grove=aim(800,0)
assert.ok(grove.target)
const blast=scene.strike(grove,150,24)
assert.equal(blast.filter(part=>part.tree&&!part.hp).length,2)
assert.ok(aim(890,0).target)
assert.equal(aim(800,0).target,null)
scene.reset()
assert.deepEqual(gpu,model.vertices)
assert.deepEqual(aim(-18.5,-1),church)
console.log('Tirs, effondrement, explosion sur deux arbres et restauration exacte du village vérifiés.')
const player=walker(data,alt,scene,false)
const view=projection(player.view(),alt,1024,704)
const center=scene.aim(view,0,0,player.shoulder())
assert.ok(center.target)
assert.ok(center.target.footprints.length)
for(let i=0;i<120;i++)player.move(0,-1,.066)
const wall=player.pos[0]
assert.ok(wall<center.target.x,'La façade arrête la marche')
scene.strike(center,100)
player.refresh()
for(let i=0;i<20;i++)player.move(0,-1,.066)
assert.ok(player.pos[0]>wall+5,'Le passage est libre après la démolition')
scene.reset()
player.refresh()
assert.deepEqual(player.pos,[6,47],'Reconstruire doit libérer le joueur coincé dans un mur')
console.log('Marche, visée à pied et collisions du décor vérifiées.')

const eye=projection({...player.view(),d:0,lift:1.63},alt,1280,720)
const target=scene.aim(eye,0,0)
assert.equal(target.target,center.target)
const zoom=projection({...player.view(),d:0,lift:1.63,zoom:1.58},alt,1280,720)
assert.ok(zoom.focal>eye.focal)
assert.deepEqual(scene.aim(zoom,0,0),target)
const sky=projection({...player.view(),d:0,lift:1.63,pitch:-1.4},alt,1280,720)
assert.ok(scene.aim(sky,0,0).sky)
const kit=arsenal()
assert.equal(kit.fire(0),true)
assert.equal(kit.fire(30),false)
assert.equal(kit.ammo[0],23)
assert.equal(kit.fire(110),true)
assert.ok(kit.spread(130,true,false)>kit.spread(130,true,true))
assert.ok(kit.reload(140))
assert.equal(kit.fire(350),false)
kit.select(2)
assert.equal(kit.fire(400),true)
assert.equal(kit.fire(1500),false)
assert.ok(kit.reload(1510))
assert.equal(kit.update(1600),false)
assert.ok(kit.update(3400))
assert.deepEqual(kit.ammo,[22,6,1])
kit.reset()
assert.deepEqual(kit.ammo,[24,6,1])
console.log('Visée FPS, dispersion, cadence, interruption de recharge et chargeurs indépendants vérifiés.')

const plane=flight(alt,scene,false)
const camera=()=>projection(plane.view(1280,720),alt,1280,720)
const start=camera()
const a=plane.fire(start,0,.1)
assert.ok(a.origin[0]<start.pos[0]&&a.hit.z<start.pos[2])
assert.equal(plane.fire(start,0,0),undefined)
plane.advance(.09,1,1,true)
assert.ok(plane.fire(camera(),0,0).origin[0]>start.pos[0])
assert.ok(plane.speed>94)
assert.ok(camera().back[0]<0)
for(let i=0;i<100;i++)plane.advance(.05,0,1,false)
assert.ok(plane.altitude>=175&&plane.altitude<=185)
plane.reset()
assert.equal(scene.segment([church.x,church.y+2,church.z],[church.x,church.y+1,church.z]),null)
assert.equal(scene.segment([church.x,church.y+2,church.z],[church.x,church.y-1,church.z]).target,church.target)
for(let i=0;i<113;i++)plane.advance(.05,0,0,false)
assert.ok(plane.drop())
assert.equal(plane.drop(),false)
let blastPoint
for(let i=0;i<50&&!blastPoint;i++)blastPoint=plane.advance(.05,0,0,false)
assert.ok(blastPoint)
const [bx,by]=camera().project(blastPoint.x,blastPoint.y,blastPoint.z)
assert.ok(bx>0&&bx<1280&&by>0&&by<720)
assert.ok(scene.strike(blastPoint,150,24).some(item=>item.hp===0))
scene.reset()
let turning=false,returned=false
for(let i=0;i<3200;i++){
  plane.advance(.05,0,0,false)
  turning||=plane.returning
  const [x,,z]=camera().pos
  if(i===550)assert.ok(Math.hypot(x,z)>650&&!turning)
  if(turning&&Math.hypot(x,z)<50)returned=true
}
assert.ok(turning&&returned)
assert.ok(plane.drop())
plane.reset()
assert.deepEqual(camera().pos,start.pos)
assert.equal(plane.remaining,0)
console.log('Spitfire, virages, altitude, tirs alternés, chute et impact, retour au village vérifiés.')

assert.ok(start.project(0,start.pos[1],-3000)[1]>120,'L’horizon est dégagé')
plane.orbit(Math.PI,0)
assert.ok(camera().back[2]<0)
plane.release()
for(let i=0;i<32;i++)plane.advance(.05,0,0,false)
assert.ok(camera().back[2]>.9,'Retour derrière l’avion')
plane.zoom(.85)
assert.ok(camera().d<start.d)
plane.change()
assert.equal(camera().d,0)
plane.advance(.09,1,0,false)
const pilot=camera()
assert.ok(pilot.right[1]<0)
const pixel=[70,-80]
const ray=pilot.pos.map((v,i)=>v-120*pilot.back[i]+120*(pixel[0]*pilot.right[i]+pixel[1]*pilot.up[i])/pilot.focal)
const [sx,sy]=pilot.project(...ray)
assert.ok(Math.abs(sx-710)<.01&&Math.abs(sy-440)<.01,'La projection suit le roulis')
plane.change()
assert.ok(camera().back[1]>.6)
plane.change()
plane.reset()
assert.deepEqual(camera().back,start.back)
assert.equal(camera().d,start.d)
console.log('Vue de poursuite, regard libre, zoom, roulis du cockpit et caméra plongeante vérifiés.')

plane.select('f14')
plane.reset()
assert.ok(plane.jet)
assert.equal(plane.speed,194)
const jetView=camera()
const span=()=>{
  const xs=[]
  plane.draw({face(vertices){
    for(const point of vertices){
      assert.ok(point.every(Number.isFinite))
      xs.push(point[0])
    }
  }})
  return Math.max(...xs)-Math.min(...xs)
}
const openWings=span()
assert.ok(openWings>18)
const cannon=plane.fire(jetView,0,0)
assert.ok(cannon.hit.z<cannon.origin[2]&&cannon.origin[2]<jetView.pos[2])
for(let i=0;i<35;i++)plane.advance(.05,0,0,true)
assert.ok(plane.speed>340)
assert.ok(span()<openWings*.8,'La voilure du Tomcat se replie à grande vitesse')
plane.change()
assert.equal(camera().d,0)
assert.ok(span()>9)
plane.change()
assert.ok(camera().back[1]>.6)
plane.change()
assert.ok(plane.drop())
// Le recul de la caméra dépend de l’envergure. Comparer la position de l’avion.
const position=()=>{
  const [x,,z]=camera().pos
  return [x,plane.altitude,z]
}
const before=position()
plane.select('avion')
assert.ok(!plane.jet)
assert.deepEqual(position(),before)
assert.ok(!plane.drop(),'Changer d’avion doit conserver le délai de rechargement')
let hit
for(let i=0;i<50&&!hit;i++)hit=plane.advance(.05,0,0,false)
assert.ok(hit,'La bombe reste en vol après le changement d’avion')
plane.reset()
assert.deepEqual(camera().pos,start.pos)
console.log('Tomcat, ailes mobiles, cockpit, vitesse et passage en vol au Spitfire vérifiés.')
