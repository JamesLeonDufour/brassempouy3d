import {bareit} from './bareit.js'
import {random,clamp,lamps} from './terrain.js'

const {cos,sin,PI,hypot,abs,min,max}=Math
const TAU=2*PI
const palettes={
  walls:[0xffefd0,0xfff6df,0xeccca1,0xf4dfb9,0xffebc8,0xfcebd1,0xf0c8a4,0xfff0d4],
  tiles:[0xc6613a,0xd97545,0xc65432,0xda6032,0xbd7753,0xba4c2b,0x964934,0xd76942],
  shutters:[0x537977,0x53716a,0x696b53,0x8c4033,0x547481,0x8e5137],
  leaves:[0x68934c,0x83a748,0x548148,0x89a64c,0x608f49,0x98ac42,0x63914a,0x39734b,0x95b252,0x628a3f]
}
function parse(p) {
  const ring=[]
  for(let i=0;i<p.length;i+=2) ring.push([p[i]*.1,p[i+1]*.1])
  return ring
}
// Positions et couleur pré-éclairée dans un unique tampon intercalé de 16 octets par sommet.
export function makeVillage(data,alt,trees,actor,destruction=false) {
  const rand=random(81267),pick=list=>list[Math.floor(rand()*list.length)]
  let buffer=new ArrayBuffer(actor?65536:16*524288),f=new Float32Array(buffer),u=new Uint8ClampedArray(buffer)
  let offset=0
  function vertex(p,r,g,b,kind) {
    if(offset+4>f.length) {
      buffer=new ArrayBuffer(buffer.byteLength*2)
      const temp=new Uint8ClampedArray(buffer)
      temp.set(u)
      u=temp
      f=new Float32Array(buffer)
    }
    f[offset++]=p[0]
    f[offset++]=p[1]
    f[offset++]=p[2]
    const j=offset++*4
    u[j]=r
    u[j+1]=g
    u[j+2]=b
    u[j+3]=kind
  }
  function face(p,col,kind=1,shade=1,top=false) {
    if(p.length<3)return
    const [a,b,c]=p
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],i=c[0]-a[0],j=c[1]-a[1],k=c[2]-a[2]
    const nx=y*k-z*j,ny=z*i-x*k,nz=x*j-y*i
    const len=hypot(nx,ny,nz)||1
    const orient=top&&ny<0?-1:1
    const sun=clamp((-.42*nx+.74*ny+.53*nz)*orient/len,0,1)
    const sky=max(ny*orient/len,0)
    const l=kind===0?(.88+sun*.16):(.69+sun*.42+.075*sky)
    const r=(col>>16)*shade*l, g=((col>>8)&255)*shade*(l+.015-.025*sun)
    const blue=(col&255)*shade*(l+.095-.15*sun)
    for(let n=2;n<p.length;n++){
      vertex(a,r,g,blue,kind)
      vertex(p[n-1],r,g,blue,kind)
      vertex(p[n],r,g,blue,kind)
    }
  }
  // Limites réelles des lots de géométrie, calculées une seule fois.
  const chunks=[]
  function batch(footprints){
    const first=chunks.at(-1)?.end||0,end=offset/4
    if(first!==end)chunks.push({...bounds(first,end),footprints})
  }
  function bounds(first,end){
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    for(let i=first*4;i<offset;i+=4){
      x0=min(x0,f[i]);x1=max(x1,f[i])
      y0=min(y0,f[i+1]);y1=max(y1,f[i+1])
      z0=min(z0,f[i+2]);z1=max(z1,f[i+2])
    }
    return {first,end,x:(x0+x1)/2,y:(y0+y1)/2,z:(z0+z1)/2,r:hypot(x1-x0,y1-y0,z1-z0)/2}
  }
  // Grilles emboîtées. Raccords triangulés sur les quatre bords de la grille fine.
  function terrain() {
    function grid(x1,z1,x2,z2,s){
      for(let x=x1;x<x2;x+=s*24)for(let z=z1;z<z2;z+=s*24){
        patch(x,z,min(x2,x+s*24),min(z2,z+s*24),s)
        batch()
      }
    }
    function patch(x1,z1,x2,z2,s) {
      const pt=(x,z)=>[x,alt(x,z),z]
      for(let x=x1;x<x2;x+=s)for(let z=z1;z<z2;z+=s){
        const medium=s===4||s===6
        if(medium&&alt.refined?.(x,z)){
          patch(x,z,x+s,z+s,1)
          continue
        }
        const p=[pt(x,z),pt(x+s,z),pt(x+s,z+s),pt(x,z+s)]
        if(s===1){face(p,0xffffff,0,1,true);continue}
        // Les côtés en contact avec une grille plus fine reprennent ses sommets.
        // Au raccord 4/6, les deux grilles partagent un point par mètre.
        const edges=[]
        for(let t=0;t<4;t++){
          const a=p[t],b=p[(t+1)%4]
          const u=(a[0]+b[0])/2,v=(a[2]+b[2])/2
          const border=(X,Z,C=0)=>(a[0]===b[0]&&abs(u)===X&&abs(v-C)<Z)||
            (a[2]===b[2]&&abs(v-C)===Z&&abs(u)<X)
          if(s===30)edges.push(border(480,1110,30)?6:s)
          else edges.push((s===4&&border(48,168,148))||border(360,360)||
            alt.refined?.(2*u-x-s,2*v-z-s)?1:s)
        }
        if(edges.every(step=>step===s)){face(p,0xffffff,0,1,true);continue}
        const center=pt(x+s/2,z+s/2)
        for(let t=0;t<4;t++){
          const a=p[t],b=p[(t+1)%4],step=edges[t]
          let prev=a
          for(let h=step;h<s;h+=step){
            const mid=pt(a[0]+(b[0]-a[0])*h/s,a[2]+(b[2]-a[2])*h/s)
            face([center,prev,mid],0xffffff,0,1,true)
            prev=mid
          }
          face([center,prev,b],0xffffff,0,1,true)
        }
      }
    }
    grid(-48,-20,48,316,1)
    grid(-360,-360,360,-20,4)
    grid(-360,316,360,360,4)
    grid(-360,-20,-48,316,4)
    grid(48,-20,360,316,4)
    grid(-480,-1080,480,-360,6)
    grid(-480,360,480,1140,6)
    grid(-480,-360,-360,360,6)
    grid(360,-360,480,360,6)
    grid(-3600,-3600,3600,-1080,30)
    grid(-3600,1140,3600,3600,30)
    grid(-3600,-1080,-480,1140,30)
    grid(480,-1080,3600,1140,30)
  }
  function point(x,z,a,dx,y,dz) {
    return [x+cos(a)*dx-sin(a)*dz,y,z+sin(a)*dx+cos(a)*dz]
  }
  function box(x,z,y,w,d,h,col,a=0,kind=1) {
    const p=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>point(x,z,a,i*w/2,y,j*d/2))
    const q=p.map(([x,y,z])=>[x,y+h,z])
    for(let i=0;i<4;i++)face([p[i],q[i],q[(i+1)%4],p[(i+1)%4]],col,kind)
    face(q,col,kind,1,true)
  }
  function frustum(x,z,y,r1,r2,h,n,col,a=0,kind=1) {
    const ring=(r,k)=>Array.from({length:n},(_,i)=>
        [x+r*cos(a+TAU*i/n),y+k,z+r*sin(a+TAU*i/n)])
    const p=ring(r1,0),q=ring(r2,h)
    for(let i=0;i<n;i++)face([p[i],q[i],q[(i+1)%n],p[(i+1)%n]],col,kind)
    if (r2)face(q,col,kind,1,true)
  }
  function gable(x,z,y,w,d,h,col,a) {
    const p=(u,v,t)=>point(x,z,a,u*w/2,y+t,v*d/2)
    for (let i of [-1,1]){
      face([p(-1,i,0),p(1,i,0),p(1,0,h),p(-1,0,h)],col,2,1,true)
      face([p(i,i,0),p(i,0,h),p(i,-i,0)],0xefd1a5)
    }
    box(x,z,y+h-.05,w,.25,.19,0xe59163,a)
  }
  function facade(x,z,y,a,w,h,detail,shutter) {
    const p=(u,v,k=.065)=>point(x,z,a,u,y+v,-k)
    function rect(u,v,l,t,color,k,kind=1) {
      face([p(u,v,k),p(u,v+t,k),p(u+l,v+t,k),p(u+l,v,k)],color,kind)
    }
    const nx=Math.floor(w/3.15),ny=clamp(Math.round(h/3.4),1,3)
    const door=rand()<.53 ? Math.floor(nx/2):-1
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      const u=(i+.5)*w/nx-.55
      const v=h-(ny-j-.27)*(h/ny),t=min(1.61,h/ny*.52)
      // Poser chaque seuil sur le terrain devant sa travée, y compris côté vallée.
      const level=(du,depth)=>{
        const [X,,Z]=p(u+du,0,depth)
        return alt(X,Z)-y
      }
      if(!j&&i===door) {
        const lo=level(-.15,.22),hi=level(1.25,.22)
        const floor=max(lo,hi,level(.55,.35))+.065
        if(floor+2.35>h)continue
        const rise=min(1,(h-floor-.08)/2.52)
        const doorRect=(du,bottom,w,d,c,k,kind)=>rect(u+du,floor+bottom*rise,w,d*rise,c,k,kind)
        doorRect(-.16,-.05,1.43,2.52,0xfff0cd,.057)
        doorRect(-.06,0,1.22,2.32,shutter,.09)
        if(detail){
          const [X,,Z]=p(u+.55,0,.2)
          const base=min(lo,hi,level(.55,.44))-.35
          box(X,Z,y+base,1.59,.48,floor-base,0xb5a180,a)
          box(X,Z,y+floor-.08,1.62,.49,.09,0xe2d3b7,a)
          doorRect(.11,1.39,.9,.72,0x403938,.13,3)
          doorRect(.52,1.39,.064,.72,shutter,.15)
          doorRect(.11,1.71,.9,.05,shutter,.15)
          doorRect(.1,.26,.92,.89,0x735442,.11)
          doorRect(.14,.30,.84,.81,shutter,.13)
          doorRect(.91,1,.16,.048,0xecc270,.16)
        }
      } else {
        const planter=detail&&!j&&rand()<.26
        if(!j&&v<level(.5,.2)+.32)continue
        if(detail&&abs(x)<150&&abs(z)<330){
          rect(u-.17,v-.16,1.37,t+.23,0x987551,.04)
          const [X,Y,Z]=p(u+.51,v-.15,.17)
          box(X,Z,Y,1.36,.32,.115,0xe5ccab,a)
        }
        rect(u-.12,v-.11,1.25,t+.23,0xfff4da,.05)
        rect(u,v,1.02,t,0x394244,.09,3)
        if(detail){
          rect(u+.46,v,.09,t,0xeccca3,.11)
          rect(u,v+t*.61,1.02,.079,0xeccca3,.12)
          rect(u-.51,v,.39,t,shutter,.105,7)
          rect(u+1.15,v,.39,t,shutter,.105,7)
          rect(u-.15,v-.13,1.32,.14,0xb8a081,.15)
          for(const dx of [-.51,1.15])for(const dy of [.2,t-.25])rect(u+dx,v+dy,.38,.055,0x483524,.135)
          if(planter){
            const [X,Y,Z]=p(u+.5,v-.18,.29)
            box(X,Z,Y,1.09,.36,.25,0xb04e2a,a)
            for(let k=0;k<4;k++){
              const [x,y,z]=p(u+.12+k*.25,v+.04,.29)
              box(x,z,y,.29,.28,.21,0x507336,a)
              box(x,z,y+.17,.16,.16,.12,k%2?0xffab94:0xdf3740,a)
            }
          }
        }
      }
    }
  }
  function house([index,height,angle,poly,,roof,base,top,usage]) {
    const p=parse(poly),a=angle*.001
    const x=p.reduce((n,q)=>n+q[0],0)/p.length,z=p.reduce((n,q)=>n+q[1],0)/p.length
    const y=alt(x,z),h=height*.1,near=abs(x)<480&&abs(z-30)<1110
    const E=base!=null&&abs(base/10-y-h)<3?max(base/10,y+2):y+h
    const color=usage===1?0xcabb97:pick(palettes.walls)
    const tiles=usage===1?0x858783:pick(palettes.tiles),shutter=pick(palettes.shutters)
    for(let i=0;i<p.length;i++){
      const [x0,z0]=p[i],[x1,z1]=p[(i+1)%p.length]
      const b=min(y-2.8,alt(x0,z0)-1,alt(x1,z1)-1,alt((x0+x1)/2,(z0+z1)/2)-1)
      const wall=(low,high,col,kind)=>face([[x0,low,z0],[x0,high,z0],[x1,high,z1],[x1,low,z1]],col,kind)
      wall(b,E,color,5)
      const wa=Math.atan2(z1-z0,x1-x0),l=hypot(x1-x0,z1-z0)
      const mx=(x0+x1)/2,mz=(z0+z1)/2,ground=alt(mx,mz)
      if(l>3&&E-ground>2.65){
        if(!usage)facade(x0,z0,max(ground-.15,y-.75),wa,l,E-max(ground-.15,y-.75),near,shutter)
        else if(l>5&&near){
          box(mx,mz,ground-.3,3,.17,min(E-ground-.1,3.8),0x6a5946,wa)
          box(mx,mz,ground-.3,.07,.22,min(E-ground-.1,3.8),0xb48d68,wa)
        }
      }
      if(near&&l>1){
        box(mx,mz,E-.31,l+.15,.26,.18,0x926a50,wa)
        box(mx,mz,E-.16,l+.35,.5,.18,tiles,wa)
        // Un soubassement continu suit le dénivelé au pied du mur.
        const count=Math.ceil(l/2)
        const basePoint=t=>{
          const [X,,Z]=point(x0,z0,wa,l*t,0,-.04)
          return [X,min(E-.25,alt(X,Z)+.32),Z]
        }
        let left=basePoint(0)
        for(let j=1;j<=count;j++){
          const right=basePoint(j/count)
          face([[left[0],b,left[2]],left,right,[right[0],b,right[2]]],0xc0a580)
          left=right
        }
        if(l>4){
          for(let k=0;k<(E-ground)/.48-1;k++){
            const [X,Y,Z]=point(x0,z0,wa,.16,E-.71-k*.48,0)
            box(X,Z,Y,k%2?.38:.54,.11,.44,k%3?0xffebc8:0xe9ceae,wa)
          }
        }
      }
    }
    // Les nœuds du squelette droit encodent la distance au bord du toit.
    const [nodes,tris,ridges]=roof
    const pts=p.map(([x,z])=>[x,E,z])
    let inset=0
    for(let i=2;i<nodes.length;i+=3)inset=max(inset,nodes[i]/100)
    const slope=usage===1?.24:top!=null&&top/10>E+.45?clamp((top/10-E)/inset,.29,.62):.41
    for(let i=0;i<nodes.length;i+=3)pts.push([nodes[i]/100,E+nodes[i+2]/100*slope,nodes[i+1]/100])
    for(let i=0;i<tris.length;i+=3)face([pts[tris[i]],pts[tris[i+1]],pts[tris[i+2]]],tiles,usage===1?1:2,1,true)
    if(!near)return
    for(let i=0;i<ridges.length;i+=2){
      const A=pts[ridges[i]],B=pts[ridges[i+1]],dx=B[0]-A[0],dz=B[2]-A[2],len=hypot(dx,dz)
      if(len<.48)continue
      const side=([x,y,z],r)=>[x-dz*r/len,y+(r===0?.135:.015),z+dx*r/len]
      for(const r of [-.125,.125])face([side(A,r),side(B,r),side(B,0),side(A,0)],0xe29b6d,1,.95,true)
    }
    if(!usage&&inset>2.6&&rand()>.21){
      const [cx,cy,cz]=pts.find(q=>q[1]>=E+slope*inset*.65)
      box(cx,cz,cy-1,.85,.67,2.1,color,a)
      box(cx,cz,cy+1,1.02,.84,.21,0x985039,a)
      for(const j of [-.21,.21])frustum(cx+j*cos(a),cz+j*sin(a),cy+1.2,.15,.13,.37,8,0xb95f3b)
    }
  }
  function church() {
    const a=-.253,x=-18.47,z=-1.05,y=alt(x,z)
    const white=0xffe6bb,stone=0xeed4a6,slate=0x505c63,shadow=0x373a38
    function b(u,v,base,w,d,h,c){
      const [X,Y,Z]=point(x,z,a,u,y+base,v)
      box(X,Z,Y,w,d,h,c,a)
    }
    function roof(u,v,base,w,d,h){
      const [X,Y,Z]=point(x,z,a,u,y+base,v)
      gable(X,Z,Y,w,d,h,0xc66437,a)
    }
    b(13.2,0,-1,20.8,9,10.8,stone)
    roof(13.2,0,9.76,21.6,9.9,3.8)
    const [X,Y,Z]=point(x,z,a,23.4,y,0)
    frustum(X,Z,Y-1,4.55,4.55,10.8,12,stone,a)
    frustum(X,Z,Y+9.75,4.97,0,3.85,12,0xbc5931,a,2)
    for(let j of [-1,1]){
      b(16.2,j*5,-1,13.3,5.1,8.4,white)
      roof(16.2,j*5,7.36,14.1,5.75,2.3)
      for(let i=0;i<=4;i++) b(9.9+i*3.13,j*7.66,-1,.64,.78,8.1,stone)
      for(let i=0;i<4;i++){
        b(11.45+i*3.12,j*7.57,2.5,1.08,.12,3.3,shadow)
        b(11.45+i*3.12,j*7.61,2.5,.1,.14,3.3,stone)
      }
    }
    b(0,0,-1,6.45,6.45,19.7,white)
    for(let i of [-1,1])for(let j of [-1,1]) {
      b(i*3,j*3,-1,.8,.8,17.4,stone)
      b(i*3,j*3,16.3,.91,.91,.27,white)
    }
    for (const [k,w,h,c] of [[5,6.7,.26,stone],[12.25,6.62,.22,stone],[18.26,6.86,.42,stone],[18.68,6.98,.17,white],[18.85,6.6,.88,stone],[19.73,6.98,.19,white]]) b(0,0,k,w,w,h,c)
    for(let j=0;j<4;j++){
      const side=a+j*PI/2
      const pt=(u,t,v=3.26)=>point(x,z,side,u,y+t,-v)
      function arched(u,t,r,h,d,c){
        const poly=[pt(u-r,t,d)]
        for(let i=0;i<=12;i++) poly.push(pt(u-r*cos(i*PI/12),t+h+r*sin(i*PI/12),d))
        poly.push(pt(u+r,t,d))
        face(poly,c)
      }
      for(const k of [-.57,.57]){
        arched(k,14.1,.55,2.35,3.26,0xc3a77f)
        arched(k,14.1,.44,2.23,3.28,shadow)
        arched(k*.68,9.5,.29,1.17,3.26,shadow)
      }
      arched(0,-.8,1.85,3.8,3.26,0xaa916d)
      arched(0,-.8,1.57,3.8,3.31,0x494138)
      for(const [r,d,c] of [[.98,3.34,0x594e3c],[.85,3.37,0xfff1cc]]) {
        face(Array.from({length:24},(_,i)=>pt(r*cos(i*TAU/24),12.2-r*sin(i*TAU/24),d)),c)
      }
      face([pt(-.08,12.12,3.4),pt(-.07,12.8,3.4),pt(.065,12.8,3.4),pt(.07,12.21,3.4),pt(.52,11.87,3.4)],shadow)
      for(let k=-2;k<=2;k++)arched(k*1.1,18.99,.29,.26,3.33,0x786952)
    }
    frustum(x,z,y+19.9,3.5,2.97,1.15,8,0x6a7071,a+PI/8)
    frustum(x,z,y+21.05,3.02,.11,11.62,8,slate,a+PI/8)
    for(let i=0;i<8;i++){
      const r=3*(1-(i+.55)/8)
      frustum(x,z,y+21.77+1.45*i,r+.15,r+.11,.12,8,0x808584,a+PI/8)
    }
    b(0,0,32.2,.15,.15,2.25,0x4a4638)
    b(0,0,33.66,1.33,.16,.13,0x4a4638)
  }
  function museum() {
    const x=32,z=56,a=-.174,y=alt(x,z)
    box(x,z,y-5,10.3,23,11.2,0xcea477,a)
    for(let i=0;i<6;i++) {
      const c=i%2?0xe4c38b:0xf0d4a0
      box(x,z,y+6.2+i*.55,11-i,23.8-i,.56,c,a)
    }
    box(x,z,y+9.51,4.7,15,.22,0x917455,a)
    box(x,z,y+9.75,3.5,12,.5,0x7e9992,a)
    for(let i=-1;i<=1;i+=2){
      const [X,Y,Z]=point(x,z,a,i*5.2,y+2,0)
      box(X,Z,Y,.25,20,3.84,0x456565,a,3)
      for(let j=-4;j<=4;j++){
        const [X,Y,Z]=point(x,z,a,i*5.35,y-4,j*2.35)
        box(X,Z,Y,.48,.42,10.3,0xeac88c,a)
      }
    }
    // Les trois évocations sculptées et les gradins du parvis.
    for(let j=0;j<6;j++)box(23+j*.5,55,y+7.25+j*.28,1.3,18,.3,0xc4a279,a)
    for(let j of [-1,0,1]){
      const [X,Y,Z]=point(x,z,a,-1.7,y+10.2,j*6)
      frustum(X,Z,Y,.075,.075,1,6,0x706352)
      frustum(X,Z,Y+1,.32,.6,1.2,8,0xe7cd9e)
      frustum(X,Z,Y+2.2,.6,.35,.4,8,0xe7cd9e)
    }
    // Meneaux, traverses et retours du bandeau en saillie sur les baies du musée.
    for(const side of [-1,1]){
      const xFace=side*5.36
      for(let j=-4;j<4;j++){
        const [X,,Z]=point(x,z,a,xFace,0,(j+.5)*2.35)
        box(X,Z,y-3.8,.07,2.1,9.3,0x354752,a,3)
        for(const h of [1.32,4.35,5.48])box(X,Z,y+h,.13,2.24,.088,0x344342,a)
        box(X,Z,y-2.7,.122,.067,8.2,0x455353,a)
      }
      const [X,,Z]=point(x,z,a,xFace,0,0)
      box(X,Z,y+5.61,.64,20.64,.18,0x544536,a)
      box(X,Z,y+5.82,.78,20.91,.16,0xdfb57b,a)
    }
    if(destruction)batch([137])
    // Drapeau à la mairie
    const yy=alt(-36,44)
    box(-36,44,yy,.12,.12,9,0xeee9d5)
    ;[0x315888,0xfff7dc,0xd94e38].forEach((c,i)=>box(-35.6+i*.8,44,yy+7.25,.81,.11,1.52,c))
    if(destruction)batch()
    for (const [x,z,r] of [[118,24,4],[134,34,4],[142,53,4],[152,73,3],[177,59,3.5]]) {
      const y=alt(x,z)
      frustum(x,z,y-.5,r*.88,r*.88,2.3,10,0xa57341)
      frustum(x,z,y+1.8,r,.23,3.7,10,0xe4b365)
      frustum(x,z,y+1.6,r,0,1,10,0x825c39)
      if(destruction)batch()
    }
    // Silhouettes des reconstitutions animalières de l’ArchéoParc.
    for(const [x,z,r] of [[62,14,1.3],[68,19,.78],[95,21,1.1]]){
      const base=alt(x,z)
      for(const i of [-1,1])for(const j of [-1,1])
        frustum(x+i*r,z+j*.56*r,base-.5,.25*r,.35*r,2*r,7,0x684630)
      crown(x,base+.85*r,z,1.55*r,2.4*r,0x865431,4)
      crown(x+1.38*r,base+1.15*r,z,.96*r,1.86*r,0x754428,3)
      frustum(x+2*r,z,base+.18*r,.14*r,.32*r,1.76*r,7,0x603925)
      for(const i of [-1,1])for(let j=0;j<7;j++){
        const a=j*.34
        box(x+(2.2+j*.15)*r,z+i*.49*r,base+(1.51-.38*sin(a))*r,.25*r,.1*r,.16*r,0xffe6b6)
      }
      if(destruction)batch()
    }
    // Mobilier des espaces publics du bourg.
    for(const [x,z] of lamps){
      const y=alt(x,z)
      frustum(x,z,y-.5,.094,.051,4.35,6,0x41413a)
      frustum(x,z,y-.2,.17,.115,.88,8,0x394939)
      frustum(x,z,y+3.76,.17,.2,.08,6,0x313d34)
      frustum(x,z,y+3.8,.18,.26,.45,4,0xffdb94,0,3)
      for(const a of [0,PI/2,PI,PI*1.5])frustum(x+.21*cos(a),z+.21*sin(a),y+3.8,.018,.018,.45,4,0x424239)
      frustum(x,z,y+4.25,.39,.04,.22,4,0x3e463c)
      if(destruction)batch()
    }
    for(const [x,z] of [[-3,26],[0,24],[43,48],[20,156],[29,150]]){
      const y=alt(x,z)
      box(x,z,y+.44,1.95,.56,.14,0xa37543,-.17)
      box(x,z-.26,y+.6,1.95,.1,.42,0xa37543,-.17)
      for(const s of [-.79,.79])box(x+s,z,y-.2,.14,.4,.7,0x45473c)
      if(destruction)batch()
    }
    batch()
    // L'entrée de la grotte, suggérée par un surplomb de calcaire irrégulier.
    const h=alt(-1932,550),R=random(1932)
    for(let i=0;i<54;i++){
      const a=i/53*PI,x=-1932+cos(a)*(8+R()*12),z=550-sin(a)*(5+R()*10)
      const v=2.2+R()*4.6
      crown(x,h-5,z,v,8+R()*5+sin(a)*2,pick([0xa79875,0x9b9272,0xc8be9f,0x897f69]),3)
      if(R()<.66)crown(x,h+3,z,v*.96,3+R()*4,0x648042,3)
    }
    const arch=[[-1938,h-2,552],[-1937,h+2.5,552],[-1935,h+4.6,552],[-1931,h+5,552],[-1927,h+3.2,552],[-1926,h-2,552]]
    face(arch,0x2d271f)
    for(let i=0;i<5;i++){
      const outer=([x,y,z])=>[-1932+(x+1932)*1.62,y+2.6,z-5]
      face([arch[i],arch[i+1],outer(arch[i+1]),outer(arch[i])],0xb8a78d,1,.85+R()*.22,true)
    }
    for(let i=0;i<100;i++){
      const x=-1932+(R()-.5)*52,z=550+(R()-.5)*26
      if(abs(x+1932)<5)continue
      const y=alt(x,z)
      const v=.28+R()*1.25
      crown(x,y-.4,z,v,v*1.35,R()<.42?0x9e9679:0x688743,2)
    }
    if(destruction)batch()
    for(let i=0;i<145;i++){
      const a=R()*TAU,d=18+R()*58
      const x=-1932+cos(a)*d,z=550+sin(a)*d
      if(z>547&&abs(x+1932+.3*(z-550))<13)continue
      tree([x,z,8+R()*11,0])
      if(destruction){batch();chunks.at(-1).tree=true}
    }
    for(let i=0;i<13;i++){
      const x=-1932-i*.31,z=555+i
      box(x,z,alt(x,z)+.04,3.3,1,.12,0xaf9667,.30)
      if(i%3===0)for(let k of [-1,1])box(x+1.6*k,z,alt(x,z)-.1,.14,.15,1.4,0x775436)
    }
  }
  function crown(x,y,z,r,h,c,steps) {
    const n=steps===1?5:7
    let ring=[[x,y,z]],a=rand()
    for(let j=1;j<=steps+1;j++){
      const t=j/(steps+1)
      const rad=r*Math.pow(sin(PI*t),.68)
      a+=.39
      const layer=j===steps+1?[[x+.08*r,y+h,z]]:Array.from({length:n},(_,i)=>{
        const d=rad*(.84+.3*rand()),angle=a+TAU*i/n
        return [x+cos(angle)*d,y+h*(t+.13*(rand()-.5)),z+sin(angle)*d]
      })
      for(let i=0;i<n;i++){
        const k=(i+1)%n
        const base=ring[i]||ring[0],tip=layer[k]||layer[0]
        if(layer.length>1) face([base,layer[i],tip],c,4,.78+.29*t+rand()*.1)
        if(ring.length>1) face([base,tip,ring[k]],c,4,.85+.25*t+rand()*.07)
      }
      ring=layer
    }
  }
  function tree([x,z,h,type]) {
    const y=alt(x,z),close=abs(x)<470&&abs(z-30)<1100||hypot(x+1932,z-550)<140
    const c=type?0x376944:pick(palettes.leaves)
    if(!close) {
      crown(x,y-h*.23,z,h*.88,h*1.3,c,1)
      return
    }
    frustum(x,z,y-.5,h*.036,h*.019,h*.6,5,0x74503a)
    crown(x,y+.18*h,z,h*(type?.146:.402),h*.84,c,abs(z)>360?2:type?4:3)
    if(!type&&abs(x)<170&&abs(z)<335&&h>4){
      const a=rand()*TAU
      for(const j of [a,a+2.6])crown(x+cos(j)*h*.254,y+.17*h,z+sin(j)*h*.254,h*.25,h*(.42+.2*rand()),c,2)
    }
  }
  const tools={point,face,box,gable,frustum,crown,tree,rand,alt}
  if(actor){
    actor(tools)
    return {vertices:u.subarray(0,offset*4)}
  }
  terrain()
  const groundEnd=offset/4
  // Les monuments dessinés à la main remplacent plusieurs empreintes cadastrales.
  const manorIds=[44,45,46,47],churchIds=[136,145]
  const custom=new Set([...manorIds,...churchIds,137])
  for(const h of data.buildings){
    if(custom.has(h[0]))continue
    house(h)
    batch([h[0]])
  }
  bareit(tools);batch(manorIds)
  church();batch(churchIds)
  museum();batch()
  // Réunir les bois par secteurs pour écarter ceux qui sont invisibles.
  const cells=new Map(),groups=[]
  for(const t of trees){
    if(hypot(t[0]+1932,t[1]-550)<=68)continue
    const size=abs(t[0])<600&&abs(t[1])<1200?100:300
    const x=(Math.floor(t[0]/size)+.5)*size,z=(Math.floor(t[1]/size)+.5)*size
    const key=x+':'+z
    if(!cells.has(key))cells.set(key,{x,z,items:[]})
    cells.get(key).items.push(t)
  }
  const forestStart=offset/4
  let shadowEnd=forestStart,outerShadowEnd=forestStart
  for(const {x,z,items} of [...cells.values()].sort((a,b)=>hypot(a.x,a.z)-hypot(b.x,b.z))){
    const first=offset/4
    for(const t of items){tree(t);if(destruction)batch()}
    const group=bounds(first,offset/4)
    if(!destruction&&abs(x)<600&&abs(z)<1200)group.trees=items
    groups.push(group)
    if(abs(x)<390&&abs(z)<390)shadowEnd=offset/4
    if(abs(x)<600&&abs(z)<1250)outerShadowEnd=offset/4
  }
  return {vertices:u.subarray(0,offset*4),groundEnd,shadowEnd,outerShadowEnd,forestStart,groups,chunks}
}
