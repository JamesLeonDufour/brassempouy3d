// Tests hors navigateur, sans paquet supplémentaire. À lancer avec Node 22 ou 24.
import { readFileSync, statSync, readdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { strict as assert } from 'node:assert'
import {aerial,orbit,picture,selection,bands} from '../dist/evolution.js'
import {stages,route,distance,nearest,barriers} from '../dist/parcours.js'
import { makeVillage } from '../dist/maquette.js'
import { relief } from '../dist/terrain.js'
import { projection } from '../dist/rendu.js'
import { photos, places, tour } from '../dist/contenu.js'

const file = name => new URL('../dist/'+name, import.meta.url)
const load = name => JSON.parse(gunzipSync(readFileSync(file('data/'+name+'.bin'))))
const data=load('village'),cad=load('cadastre'),roads=load('osm')
const expected={batiments:556,communes:1,feuilles:13,lieux_dits:33,parcelles:954,
  prefixes_sections:1,sections:13,subdivisions_fiscales:314}
assert.equal(Object.keys(cad).length,8)
for(const [k,n] of Object.entries(expected)){
  assert.equal(cad[k].length,n,k)
  assert.ok(cad[k].every(([,p])=>p.length>0),k)
}
assert.equal(new Set(cad.parcelles.map(([p])=>p.id)).size,954)
assert.equal(cad.parcelles.find(([p])=>p.id==='40054000AA0078')[0].contenance,5261)
assert.ok(roads.length>200)
assert.equal(data.near.length,181**2)
assert.equal(data.far.length,241**2)
assert.equal(data.axis.length,161*371)
assert.ok(data.hedges.length>0&&data.hedges.every(i=>Number.isInteger(i)&&i>=0))
assert.ok(data.hedges.reduce((sum,i)=>sum+i,0)<136*325)
assert.equal(data.buildings.length,556)
assert.equal(data.buildings.filter(row=>row[4]).length,436)
assert.ok(data.buildings[145][3].length>70,'Vérifier l’emprise de la nef')
for(const [id,x,z] of [[136,-18,-1],[137,32,56],[145,-2,-4]]) {
  const ring=data.buildings[id][3]
  assert.ok(ring.some((_,i)=>!(i%2)&&Math.hypot(ring[i]/10-x,ring[i+1]/10-z)<15))
}
assert.equal(cad.parcelles.find(([p])=>p.id==='40054000AA0098')[0].contenance,3667)
for(const [id,,,,,[nodes,triangles,ridges]] of data.buildings){
  assert.ok(nodes.length&&nodes.length%3===0, 'Toit '+id)
  const n=nodes.length/3+data.buildings[id][3].length/2
  assert.ok(triangles.length%3===0&&ridges.length%2===0)
  assert.ok([...triangles,...ridges].every(i=>Number.isInteger(i)&&i>=0&&i<n))
}
assert.equal(stages.length,7)
assert.equal(stages.map(s=>s.digit).join(''),'1894')
const blocked=barriers(data)
for(let i=0;i<stages.length;i++){
  const path=route(i)
  for(let n=1;n<path.length;n++){
    const a=path[n-1],b=path[n],d=distance(a,b)
    for(let k=0;k<=d;k+=.2){
      const p=a.map((v,j)=>v+(b[j]-v)*k/d)
      assert.ok(!blocked(p),stages[i].place+' · obstacle '+p)
      assert.ok(nearest(p,path).gap<.00001)
    }
  }
}
const alt=relief(data)
for(const z of [-1002,-714,732,1080]){
  const i=(z+1080)/6*161
  const height=data.axis.slice(i,i+81).reduce((a,b)=>a+b,0)*.2-124
  assert.ok(Math.abs(alt(0,z)-height)<.001)
  assert.ok([-300,0,300].some(x=>!blocked([x,z])))
}
for(const z of [-1066,1131])assert.ok(blocked([0,z]))
const model=makeVillage(data,alt,[[100,2,7,0],[-1920,556,8,1],[1900,880,9,0]])
const floats=new Float32Array(model.vertices.buffer,0,model.vertices.byteLength/4)
assert.equal(floats.length%12,0)
for(let i=0;i<floats.length;i+=4)assert.ok(Number.isFinite(floats[i]+floats[i+1]+floats[i+2]))
assert.ok(model.shadowEnd<=floats.length/4 && model.shadowEnd>=model.forestStart)
assert.ok(model.shadowEnd<=model.outerShadowEnd&&model.outerShadowEnd<=floats.length/4)
assert.equal(new Set(tour).size,7)
for(const [width,height] of [[390,844],[1366,768],[1920,910]]){
  for(const [index,place] of places.entries()){
    const [x,z,yaw,pitch,d,lift=3]=place.view
    const cam={x,z,pitch,yaw,lift,d:d*(width<740?(index===0?1.56:1.22):1)}
    const view=projection(cam,alt,width,height)
    const [X,Y]=view.project(x,alt(x,z)+lift,z)
    assert.equal(X,width/2)
    assert.equal(Y,height/2)
    if(index===1||index===0){
      const [a,b,c]=places[1].anchor
      const [,v]=view.project(a,alt(a,b)+c,b)
      assert.ok(v>(width<740?120:82),'Clocher masqué')
    }
    assert.ok(photos[place.image])
  }
}
for(const [src] of photos){
  for(const path of ['assets/'+src,'assets/mini/'+src.split('/').pop()]){
    const signature=readFileSync(file(path)).subarray(0,2).toString('hex')
    assert.ok(['8950','ffd8'].includes(signature),path)
  }
}
assert.ok(statSync(file('data/actuel.jpg')).size>50000)
const game=['jeu.js','jeu.css','parcours.js','enigmes.js']
assert.deepEqual(selection('s2017','2024'),['s2017','2024'])
assert.deepEqual(selection('1985','inconnu'),['1957','2024'])
assert.deepEqual(selection('s2015','seul'),['s2015',null])
assert.equal(aerial.length,10)
assert.equal(orbit.length,12)
assert.deepEqual(bands,['nord','bourg','sud'])
const views=[...aerial,...orbit].flatMap(k=>bands.map(band=>picture(k,band)))
assert.equal(new Set(views).size,66)
for(const name of [...views,...['2018','2021','2024'].map(k=>'data/epoques/'+k+'-bourg.jpg')]){
  assert.ok(statSync(file(name)).size>50000,name)
  assert.ok(['8950','ffd8'].includes(readFileSync(file(name)).subarray(0,2).toString('hex')),name)
}
console.log('Évolution à la demande :',views.length,'images et',statSync(file('evolution.js')).size,'octets de code.')
const first=readdirSync(file('')).filter(f=>/\.(js|css|html|svg)$/.test(f)&&!game.includes(f)&&f!=='evolution.js')
first.push('data/village.bin','data/osm.bin','assets/fraunces.woff2','assets/dmsans.woff2')
const bytes=first.reduce((n,f)=>n+statSync(file(f)).size,0)
assert.ok(bytes<480000, String(bytes))
console.log('Jeu à la demande :',game.reduce((n,f)=>n+statSync(file(f)).size,0),'octets.')
console.log('Contrôles réussis. Chargement initial hors compression HTTP :',bytes,'octets.')
