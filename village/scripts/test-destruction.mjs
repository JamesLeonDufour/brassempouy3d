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
