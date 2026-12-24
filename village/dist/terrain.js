// Repère métrique local. X est dirigé vers l'est et Z vers le sud.
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export function random(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
}
export async function dataset(name) {
  const res = await fetch('./data/' + name + '.bin')
  if (!res.ok) throw Error('Données absentes : ' + name)
  const stream = res.body.pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).json()
}

export function relief({near,far,axis,street,strips=[]}) {
  function decode(values,width,scale){
    const grid=new Float32Array(values.length)
    let sum=0
    for(let i=0;i<values.length;i++){
      sum=i%width?sum+values[i]:values[i]
      grid[i]=sum/scale-124
    }
    return grid
  }
  const extended=decode(axis,161,5)
  const center=street?decode(near,181,10):near.map(v=>v*.2-124)
  const country=street?decode(far,241,5):far.map(v=>v*.2-124)
  const road=street&&decode(street,97,50)
  function sample(grid, width, x, z, height=width) {
    const u = clamp(x+(width-1)/2,0,width-1.001), v = clamp(z+(height-1)/2,0,height-1.001)
    const i = Math.floor(u), j = Math.floor(v), a = u-i, b = v-j, k = j*width+i
    return (1-b)*((1-a)*grid[k]+a*grid[k+1])+b*((1-a)*grid[k+width]+a*grid[k+width+1])
  }
  function base(x,z){
    const t=clamp((Math.max(Math.abs(x),Math.abs(z))-288)/64,0,1)
    const edge=Math.min(480-Math.abs(x),1110-Math.abs(z-30))
    const f=clamp((edge-6)/54,0,1)
    const r=road?clamp(Math.min(48-Math.abs(x),168-Math.abs(z-148))/6,0,1):0
    const outer=t===0?0:(f===1?0:(1-f)*sample(country,241,x/30,z/30))+
      (f===0?0:f*sample(extended,161,x/6,(z-30)/6,371))
    const main=t===1?outer:(1-t)*sample(center,181,x/4,z/4)+t*outer
    return r===0?main:main*(1-r)+r*sample(road,97,x,z-148,337)
  }
  // Les bandes LiDAR affinent seulement les cellules traversées par les rues.
  // Une cellule de chaque côté d’un sommet commun reçoit la même altitude.
  const key=(x,z)=>z*8192+x
  const raw=new Map(),fine=new Set()
  for(const [z,x,...deltas] of strips){
    let h=0
    for(let i=0;i<deltas.length;i++){
      const u=x+i
      h+=deltas[i]
      raw.set(key(u,z),h/50-124)
      for(const a of [u-1,u])for(const b of [z-1,z]){
        const s=a>=-360&&a<360&&b>=-360&&b<360?4:6
        fine.add(key(Math.floor(a/s)*s,Math.floor(b/s)*s))
      }
    }
  }
  const refined=(x,z)=>fine.has(key(x,z))
  for(const [k,h] of raw){
    if(raw.has(k-1)&&raw.has(k+1)&&raw.has(k-8192)&&raw.has(k+8192))continue
    const z=Math.round(k/8192),x=k-z*8192
    raw.set(k,(h+base(x,z))/2)
  }
  const vertex=(x,z)=>raw.get(key(x,z))??base(x,z)
  function height(x,z){
    if(x< -480||x>=480||z< -1080||z>=1140)return base(x,z)
    if(Number.isInteger(x)&&Number.isInteger(z))return vertex(x,z)
    const s=x>=-360&&x<360&&z>=-360&&z<360?4:6
    if(!refined(Math.floor(x/s)*s,Math.floor(z/s)*s))return base(x,z)
    // Même diagonale que les deux triangles rendus par la maquette.
    const a=Math.floor(x),b=Math.floor(z),u=x-a,v=z-b
    return (1-Math.max(u,v))*vertex(a,b)+Math.min(u,v)*vertex(a+1,b+1)+
      (u>v?(u-v)*vertex(a+1,b):(v-u)*vertex(a,b+1))
  }
  height.refined=refined
  return height
}

export function path(ctx, coords, scale=1) {
  for (let i=0; i<coords.length; i+=2) {
    if (!i) ctx.moveTo(coords[i]*scale,coords[i+1]*scale)
    else ctx.lineTo(coords[i]*scale,coords[i+1]*scale)
  }
}
// Implantation indicative des lanternes de rue.
export const lamps=[[-21,10],[-13,26],[-8.8,46],[-4.5,72],[10.7,120],[-15,-40],[-24,-6],[8,43],
  [17.6,149],[23.6,182],[24.6,221],[34.6,249],[22,271.5],[3.6,275.8]]
export const streetWidths = {secondary:6.8,tertiary:5.2,unclassified:4,residential:4.7,track:2.6,
  service:3.1,path:1.55,footway:1.55,steps:1.7,stream:2.5,secondary_link:5}
export function paintRoads(ctx, roads) {
  ctx.lineJoin = ctx.lineCap = 'round'
  for (let edge of [true,false]) for (const [k,p] of roads) {
    ctx.beginPath()
    path(ctx,p,.1)
    if (k==='water'||k==='parking') {
      ctx.fillStyle = k==='water'?'#78b6ae':'#d7c8ac'
      ctx.fill()
      continue
    }
    const w=streetWidths[k]||2
    ctx.lineWidth=w+(edge?(w>=4?2.45:.73):0)
    ctx.strokeStyle = k==='stream'?'#81b5a2':edge?(w>=4?'#ede0c7':'#bdad82'):w>=4?'#c3b9a7':'#e7d4a9'
    ctx.stroke()
  }
}

function patch(ctx,c,...points) {
  ctx.beginPath()
  path(ctx,points)
  ctx.fillStyle=c
  ctx.fill()
}
export function paintLand(ctx, {fields,woods,roads}, detail) {
  const rand = random(40128)
  ctx.fillStyle='#a5bd6f'
  ctx.fillRect(-3700,-3700,7400,7400)
  const palette=['#a2bd65','#b6cb77','#afc974','#cfc26c','#e5bf74','#aac678','#92ae5c','#b1c56a','#83a462','#d0cb75','#9db972','#aac96e']
  for (const field of fields) {
    const fill=palette[Math.floor(rand()*palette.length)]
    const stripe=rand(), angle=rand()-.5
    if (detail && (Math.abs(field[0])>700||Math.abs(field[1]-30)>1400)) continue
    ctx.beginPath()
    path(ctx,field)
    ctx.closePath()
    ctx.fillStyle=fill
    ctx.fill()
    ctx.strokeStyle='#7d9d514d'
    ctx.lineWidth=1.2
    ctx.stroke()
    if (detail && stripe>.55) {
      ctx.save()
      ctx.clip()
      ctx.translate(field[0],field[1])
      ctx.rotate(angle*2.7)
      ctx.fillStyle='#f9efab36'
      for (let i=-220;i<220;i+=3.8) ctx.fillRect(i,-220,1,440)
      ctx.restore()
    }
  }
  for (const rings of woods) {
    ctx.beginPath()
    for (const p of rings) path(ctx,p)
    ctx.fillStyle='#688e49'
    ctx.fill('evenodd')
  }
  // Places minérales, parvis et jardins autour des édifices.
  patch(ctx,'#e2d1af',-25,-11,-7,-13,15,-11,19,32,28,40,25,69,-41,49,-49,17,-29,14)
  patch(ctx,'#b4ca77',-12,-10,11,-14,16,10,-10,14)
  patch(ctx,'#dac291',-9,24,17,14,32,42,37,69,-2,56)
  patch(ctx,'#e9d8b8',-26,-11,-12,-11,-9,16,-22,13)
  patch(ctx,'#ddc799',-23,37,6,36,14,57,-19,54)
  patch(ctx,'#b4c66e',-41,15,-24,14,-24,27,-44,31)
  patch(ctx,'#9fba68',14,284,37,266,67,262,68,321,14,319)
  patch(ctx,'#edd5ad',11,284,24,273,49,271,51,317,46,317,46,309,29,309,30,278,25,275,14,287)
  patch(ctx,'#92ae5a',36,291,45,291,45,302,35,302)
  paintRoads(ctx,roads)
}

export function groundTextures(data,maxDimension=4096) {
  const rand = random(10423)
  const layers=[]
  const trees=[]
  for (const span of [7200,1000]) {
    const detail = span===1000
    const length=detail?2300:7200,cz=detail?30:0
    const canvas = document.createElement('canvas')
    const dim=canvas.width=Math.min(2048,maxDimension)
    const height=canvas.height=detail?Math.min(4096,maxDimension):dim
    const ctx = canvas.getContext('2d',{alpha:false,willReadFrequently:true})
    const s=dim/span,sy=height/length
    ctx.setTransform(s,0,0,sy,dim/2,height/2-cz*sy)
    paintLand(ctx,data,detail)
    for (const [, , , poly] of data.buildings) {
      ctx.beginPath()
      path(ctx,poly,.1)
      ctx.closePath()
      ctx.fillStyle='#cbb897'
      ctx.strokeStyle='#d5c19d'
      ctx.lineWidth=2.1
      ctx.stroke()
      ctx.fill()
    }
    const bitmap = ctx.getImageData(0,0,dim,height).data
    function land(x,z) {
      const px=Math.floor(x*s+dim/2), pz=Math.floor((z-cz)*sy+height/2)
      if (px<0||pz<0||px>=dim||pz>=height) return 0
      const k=(pz*dim+px)*4, r=bitmap[k], g=bitmap[k+1]
      return r===104&&g===142 ? 2 : (g>r+6 && bitmap[k+2]<150?1:0)
    }
    function tree(x,z,size,kind) {
      if (detail || Math.abs(x)>495 || Math.abs(z-30)>1145)
        trees.push([x,z,size,kind])
      ctx.fillStyle='#284a2a3d'
      ctx.beginPath()
      ctx.ellipse(x+.22*size,z-.24*size,size*.53,size*.43,0,0,7)
      ctx.fill()
    }
    const step = detail?6.7:23
    for (let i=-span/2+step;i<span/2;i+=step) for (let j=cz-length/2+step;j<cz+length/2;j+=step) {
      const x=i+(rand()-.5)*step,z=j+(rand()-.5)*step
      if(x>11&&x<67&&z>267&&z<321)continue
      const type=land(x,z)
      if(detail&&Math.abs(z)>360&&type===2&&rand()<.48)continue
      if (type===2 && ((x+1932)**2+(z-550)**2>420))
        tree(x,z,detail?(Math.abs(z)>360?9:7)+rand()*6:11+rand()*7,0)
      else if (detail && Math.abs(z)<=360 && type && rand()<(Math.abs(x)<95?.185:.054)
           && land(x+2,z)&&land(x-2,z)&&land(x,z+2)&&land(x,z-2))
        tree(x,z,3+rand()*6,rand()<.16?1:0)
    }
    if (detail) {
      // Un alignement de cyprès et des arbres de place, purement évocateurs.
      for (const [x,z,h,k] of [[-12,7,10,1],[-4,10,6,0],[6,9,7,0],[13,3,8,1],[-30,20,7,0],
        [-42,22,10,0],[26,33,8,0],[21,38,7,0],[-12,43,6,0],[-27,48,8,1],[26,74,7,1],
        [40,35,10,1],[44,64,7,0],[47,50,5,0],[44,24,7,0],[-20,79,10,1],[-40,-10,9,0],[-60,4,8,1],[-32,80,7,0],[-51,62,7,1],[-22,70,6,0],[24,-25,7,0],[12,-12,6,1],[9,6,6,1],[15,11,7,0],[20,5,7,0],[50,29,6,0],[45,32,8,0],[75,46,7,0],[73,50,6,0],[79,57,9,0],[75,63,7,1],[39,20,7,0]]) tree(x,z,h,k)
      // Hors du bourg, les haies suivent les indices de végétation de l’orthophoto.
      // Les bois de la BD TOPO, les routes et les bâtiments sont déjà traités.
      let cell=0
      for(const delta of data.hedges||[]){
        cell+=delta
        const x=(5*(cell%136)+3.5)*920/680-460+(rand()-.5)*3
        const z=(5*Math.floor(cell/136)+3.5)*2200/1626-1066.67+(rand()-.5)*3
        if(land(x,z)===1&&land(x+1.5,z)&&land(x-1.5,z)&&land(x,z+1.5)&&land(x,z-1.5))
          tree(x,z,4.5+rand()*5.4,0)
      }
      // Dans le bourg, petites haies le long des parcelles non bâties.
      for (const p of data.fields) {
        if(Math.abs(p[0])>300||Math.abs(p[1])>360)continue
        for(let i=2;i<p.length;i+=2){
          const dx=p[i]-p[i-2],dz=p[i+1]-p[i-1],len=Math.hypot(dx,dz)
          if(len<12||rand()>.42)continue
          for(let a=1;a<len;a+=2.15){
            const x=p[i-2]+a*dx/len,z=p[i-1]+a*dz/len
            if (Math.abs(z)<=360&&land(x,z)===1)tree(x,z,rand()*1.9+2.6,0)
          }
        }
      }
      for(let i=0;i<15400;i++) {
        const x=rand()*560-280,z=rand()*2140-1040
        if(land(x,z)!==1) continue
        ctx.fillStyle=rand()<.4?'#fff3b05e':'#54713329'
        ctx.fillRect(x,z,.3+rand()*1.7,.3+rand()*.45)
      }
      for(const [,, ,p] of data.buildings) {
        ctx.beginPath()
        path(ctx,p,.1)
        ctx.closePath()
        ctx.strokeStyle='#59452328'
        for (const width of [3.8,2,1]) {
          ctx.lineWidth=width
          ctx.stroke()
        }
      }
    }
    layers.push(canvas)
  }
  return {layers,trees}
}
// Gros plan utilisé seulement dans le jeu, avec chaussées et bordures à 10 cm/pixel environ.
export function streetTexture(data){
  const c=document.createElement('canvas'),s=1024/200
  c.width=1024;c.height=2048
  const ctx=c.getContext('2d',{alpha:false})
  ctx.setTransform(s,0,0,s,100*s,40*s)
  paintLand(ctx,data,true)
  const rand=random(40330)
  for(const [type,coords] of data.roads){
    if((streetWidths[type]||0)<4||type==='stream')continue
    ctx.beginPath();path(ctx,coords,.1)
    ctx.strokeStyle='#756f5f7a'
    ctx.lineWidth=streetWidths[type]+.34
    ctx.setLineDash([.84,.085])
    ctx.stroke()
    ctx.setLineDash([])
    ctx.lineWidth=streetWidths[type]
    ctx.strokeStyle='#b8afa0'
    ctx.stroke()
  }
  for(const [,,,p] of data.buildings){
    ctx.beginPath();path(ctx,p,.1);ctx.closePath()
    for(const w of [3.7,1.9,.8]){
      ctx.strokeStyle='#5945232a'
      ctx.lineWidth=w
      ctx.stroke()
    }
  }
  for(let i=0;i<72000;i++){
    ctx.fillStyle=i%2?'#fff5ce2a':'#5a58412a'
    ctx.fillRect(rand()*200-100,rand()*400-40,.1+rand()*.45,.09+rand()*.17)
  }
  return c
}
