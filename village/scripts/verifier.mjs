// Tests hors navigateur, sans paquet supplémentaire. À lancer avec Node 22 ou 24.
import { readFileSync, statSync, readdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { strict as assert } from 'node:assert'
import {aerial,orbit,picture,selection,bands} from '../dist/evolution.js'
import {read,slope,stats} from '../dist/pente.js'
import {direction,sight} from '../dist/camera-jeu.js'
import {stages,route,distance,nearest,barriers,buildings} from '../dist/parcours.js'
import { makeVillage } from '../dist/maquette.js'
import { relief } from '../dist/terrain.js'
import { projection,drawVisible } from '../dist/rendu.js'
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
assert.equal(data.street.length,97*337)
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
const profile=JSON.parse(readFileSync(file('data/pente.json')))
assert.equal(profile.length,161)
assert.equal(read(profile,132)[2],115.14)
assert.equal(read(profile,320)[2],124.8)
assert.ok(Math.abs(slope(profile,191)-6.8333)<.001)
for(const [x,z,height,check] of profile){
  assert.ok(Math.abs(alt(x/100,z/100)+124-height/100)<.06)
  assert.ok(Math.abs(check-height)<95)
}
const coarse=relief({...data,strips:[]})
for(const z of [-1002,-714,732,1080]){
  const i=(z+1080)/6*161
  const height=data.axis.slice(i,i+81).reduce((a,b)=>a+b,0)*.2-124
  assert.ok(Math.abs(coarse(0,z)-height)<.001)
  assert.ok([-300,0,300].some(x=>!blocked([x,z])))
}
for(const z of [-1066,1131])assert.ok(blocked([0,z]))
const model=makeVillage(data,alt,[[100,2,7,0],[-1920,556,8,1],[1900,880,9,0]])
const floats=new Float32Array(model.vertices.buffer,0,model.vertices.byteLength/4)
assert.equal(floats.length%12,0)
// Le sol est composé de grilles jointives. Chaque arête intérieure est partagée
// par deux faces aux mêmes coordonnées, y compris au contact des bandes LiDAR.
const pending=new Set(),heights=new Map(),scale=52000000
function groundVertex(i){
  const x=floats[i],y=floats[i+1],z=floats[i+2]
  assert.ok(Number.isInteger(x)&&Number.isInteger(z))
  const id=(z+3600)*7201+x+3600
  if(heights.has(id))assert.equal(heights.get(id),y)
  else heights.set(id,y)
  return id
}
for(let i=0;i<model.groundEnd*4;i+=12){
  const ids=[groundVertex(i),groundVertex(i+4),groundVertex(i+8)]
  for(let k=0;k<3;k++){
    const a=ids[k],b=ids[(k+1)%3]
    assert.notEqual(a,b)
    if(!pending.delete(b*scale+a)){
      assert.ok(!pending.has(a*scale+b))
      pending.add(a*scale+b)
    }
  }
}
assert.equal(pending.size,4*240,'Seul le bord extérieur du terrain reste ouvert')
for(const edge of pending){
  const a=Math.floor(edge/scale),b=edge%scale
  const x=a%7201,z=Math.floor(a/7201)
  assert.ok(((x===0||x===7200)&&b%7201===x)||((z===0||z===7200)&&Math.floor(b/7201)===z))
}
console.log('Raccords du relief contrôlés sur',model.groundEnd/3,'triangles.')
const extra=load('traces')
let total=0,before=0,after=0,maximum=0
for(const [name,n] of Object.entries({duc:992,amou:860,camines:420,labache:520,labat:124,grottes:360})){
  const rows=extra[name],info=stats(rows)
  assert.equal(info.length,n)
  assert.ok(Math.abs(slope(rows,info.peak))>5)
  assert.ok(info.low>50&&info.high<150)
  const controls=rows.filter(p=>p.length===4)
  assert.equal(controls.length,Math.floor(n/20)+1)
  assert.ok(controls.every(p=>Number.isInteger(p[3])&&p[3]>5000&&p[3]<15000))
  if(name==='labache')assert.equal(rows[40][3]-rows[40][2],581)
  for(const [a,b,c] of rows){
    const x=a/100,z=b/100,y=c/100
    assert.ok(!blocked([x,z]),'Obstacle sur '+name)
    const gap=Math.abs(alt(x,z)+124-y)
    before+=Math.abs(coarse(x,z)+124-y)
    maximum=Math.max(maximum,gap)
    after+=gap
    total++
    // La maille métrique doit effectivement exister dans les triangles affichés.
    const u=Math.floor(x),v=Math.floor(z),k=(v+3600)*7201+u+3600
    for(const j of [k,k+1,k+7201,k+7202])assert.ok(heights.has(j),name+' · '+x+', '+z)
  }
}
assert.ok(maximum<.30&&after/total<.025&&after<before*.3)
console.log(total,'nouveaux points. Écart absolu moyen au LiDAR avant / après en cm', (before*100/total).toFixed(2),(after*100/total).toFixed(2))
// Contrôler aussi les triangles réellement envoyés à WebGL, par interpolation
// barycentrique sur les faces du terrain au pas de 1 m.
const deltas=[]
for(const [X,Z,H] of profile){
  const x=X/100,z=Z/100
  let height
  for(let i=0;i<floats.length;i+=12){
    const dx=x-floats[i],dz=z-floats[i+2]
    if(Math.abs(dx)>1||Math.abs(dz)>1||model.vertices[i*4+15]!==0)continue
    const a=floats[i+4]-floats[i],b=floats[i+6]-floats[i+2],c=floats[i+8]-floats[i],d=floats[i+10]-floats[i+2]
    const det=a*d-b*c,la=(dx*d-dz*c)/det,lb=(dz*a-dx*b)/det
    if(la>=0&&lb>=0&&la+lb<=1.00001){
      height=124+(1-la-lb)*floats[i+1]+la*floats[i+5]+lb*floats[i+9]
      break
    }
  }
  deltas.push(Math.abs(height-H/100))
}
const worst=Math.max(...deltas)
assert.ok(worst<.06, 'Profil des triangles du terrain')
console.log('Écart maximal des triangles au profil LiDAR sur',deltas.length,'points :',(worst*100).toFixed(2),'cm.')
for(let i=0;i<floats.length;i+=4)assert.ok(Number.isFinite(floats[i]+floats[i+1]+floats[i+2]))
assert.ok(model.shadowEnd<=floats.length/4 && model.shadowEnd>=model.forestStart)
assert.ok(model.shadowEnd<=model.outerShadowEnd&&model.outerShadowEnd<=floats.length/4)
assert.equal(model.chunks[0].first,0)
assert.equal(model.chunks.at(-1).end,model.forestStart)
for(const [i,p] of model.chunks.entries()){
  if(i)assert.equal(p.first,model.chunks[i-1].end)
  assert.ok(p.end>p.first&&p.r>0&&p.first%3===0&&p.end%3===0)
}
// Vérifier les directions, l’évitement et les limites de cadrage sur chaque itinéraire.
const house={p:[-20,80,20,80,20,120,-20,120],x0:-2,x1:2,z0:8,z1:12,top:10}
assert.ok(sight([0,0],0,0,15,()=>0,[house]).d<8)
assert.equal(sight([0,0],Math.PI,0,15,()=>0,[house]).d,15)
const walls=buildings(data,alt)
let tested=0,drawn=0
for(let i=0;i<stages.length;i++){
  const [x,z]=route(i)[0]
  for(let turn=0;turn<16;turn++){
    const yaw=turn*Math.PI/8
    for(const [pitch,d] of [[-.085,5.5],[.065,7.6],[.26,13.2],[.97,34],[1.42,50]]){
      const cam=sight([x,z],yaw,pitch,d,alt,walls)
      assert.ok(cam.d>=5.5&&cam.d<=d)
      const view=projection(cam,alt,1366,768)
      const [u,v]=view.project(x,alt(x,z),z)
      assert.ok(Math.abs(u-683)<.001&&v<690)
      const [dx,dz]=direction(0,-1,yaw)
      const [U,V]=view.project(x+dx,alt(x,z)+cam.lift,z+dz)
      assert.ok(Math.abs(U-683)<.001&&V<384+25)
      let last=0,count=0
      drawVisible(model.chunks,view,1366,768,(start,size)=>{
        assert.ok(start>=last&&size>0&&start+size<=model.forestStart)
        last=start+size;count+=size
      })
      assert.ok(count>0)
      drawn+=count;tested++
    }
  }
}
console.log(tested,'cadrages. Sol et bâti envoyés au GPU en moyenne',Math.round(100*drawn/tested/model.forestStart),'%.')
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
const game=['camera-jeu.js','jeu.js','jeu.css','parcours.js','enigmes.js']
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
const first=readdirSync(file('')).filter(f=>/\.(js|css|html|svg)$/.test(f)&&!game.includes(f)&&!['evolution.js','pente.js','pente.css'].includes(f))
first.push('data/village.bin','data/osm.bin','assets/fraunces.woff2','assets/dmsans.woff2')
const bytes=first.reduce((n,f)=>n+statSync(file(f)).size,0)
assert.ok(bytes<525000, String(bytes))
console.log('Jeu à la demande :',game.reduce((n,f)=>n+statSync(file(f)).size,0),'octets.')
console.log('Contrôles réussis. Chargement initial hors compression HTTP :',bytes,'octets.')
