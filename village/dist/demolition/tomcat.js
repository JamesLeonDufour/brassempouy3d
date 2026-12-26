import {frame} from './spitfire.js'

const {sin,cos,PI}=Math
const alloy=0xb6c4ca,light=0xd4dce0,grey=0x8c9ca6,steel=0x5c707f,ink=0x182b3c
const glass=0x346281,red=0xe34832,gold=0xffac36
const circle=(n,point)=>Array.from({length:n},(_,i)=>point(i*2*PI/n))

// Repère du Spitfire partagé par les deux maquettes. Les ailes pivotent
// autour des deux épaules et les tuyères suivent la poussée.
export function tomcat({face},plane,inside){
  const p=frame(plane)
  const {sweep,prop}=plane
  const panel=(vertices,color,kind=1)=>face(vertices.map(v=>p(...v)),color,kind,1,true)
  function join(a,b,color,kind=1){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      face([a[i],a[j],b[j],b[i]],color,kind,1,true)
    }
  }
  function shell(x,sections){
    let prev
    for(const [f,y,w,h,tint] of sections){
      const ring=circle(14,a=>p(x+w*cos(a),y+h*sin(a),f))
      if(prev)join(prev,ring,tint)
      else face(ring,tint)
      prev=ring
    }
    face(prev,ink)
  }
  // Pointe du radôme, fuselage central et carénage entre les réacteurs.
  shell(0,[[9.55,-.16,.045,.045,ink],[8.65,-.10,.29,.26,steel],[7.2,0,.61,.53,grey],
    [6.94,0,.66,.57,ink],[5.7,.04,.83,.72,alloy],[3,.04,1.05,.86,light],
    [.3,0,1.54,.88,alloy],[-2.1,0,1.65,.66,alloy],[-6.3,0,1.32,.37,grey],
    [-8.65,0,.5,.18,steel],[-9.33,0,.16,.12,grey]])
  if(inside)dashboard(p,face,plane)
  else shell(0,[[6.51,.49,.21,.18,ink],[5.8,.67,.56,.45,glass],[5,.77,.64,.65,0x598da7],
    [4.87,.77,.65,.66,ink],[3.75,.81,.65,.65,glass],[3.61,.8,.66,.65,ink],
    [2.41,.7,.54,.52,0x426e85],[1.68,.64,.43,.38,ink],[.14,.55,.3,.34,grey]])
  for(const s of [-1,1]){
    const x=1.48*s
    shell(x,[[3.18,-.21,.85,.66,ink],[2.98,-.21,.9,.72,steel],[.7,-.19,1,.92,grey],
      [-2.7,-.08,.96,.96,alloy],[-5.65,-.03,.86,.92,grey],[-7.03,-.05,.78,.77,alloy],
      [-7.3,-.05,.78,.76,ink],[-7.98,-.05,.72,.72,steel],[-8.23,-.05,.64,.64,ink]])
    const nozzle=(r,f)=>circle(16,a=>p(x+r*cos(a),-.05+r*sin(a),f))
    face(nozzle(.53,-8.25),sweep>.3?0xff7532:0xb24e32,6)
    face(nozzle(.32,-8.27),0xffdf8b,6)
    if(sweep>.05){
      const length=sweep*(2.5+.18*sin(prop))
      join(nozzle(.46,-8.26),nozzle(.06,-8.27-length),0xff772c,6)
      join(nozzle(.25,-8.26),nozzle(.01,-8.27-length*1.1),0xffe6aa,6)
    }
    // Épaulements, entrées d’air et empennage horizontal.
    function slab(points,tint,thickness=.14){
      const base=points.map(([u,v,f])=>p(s*u,v-thickness,f))
      const top=points.map(([u,v,f])=>p(s*u,v,f))
      face(top,tint,1,1,true)
      join(top,base,steel)
      face(base,grey)
    }
    slab([[.6,.64,4.2],[3.52,.48,.72],[3.14,.48,-2.36],[1.94,.5,-5.7],[.65,.61,-3.3]],alloy,.44)
    slab([[.84,.26,3.54],[2.47,.28,2.95],[2.56,.39,.53],[1.08,.41,.38]],grey)
    slab([[2.01,.04,-4.54],[4.99,.04,-7.42],[4.67,.04,-8.93],[1.68,.04,-8.16]],alloy)
    slab([[2.58,.054,-7.43],[4.92,.054,-7.51],[4.83,.054,-7.7],[2.54,.054,-7.62]],steel,.01)
    // Voilure à géométrie variable.
    const a=.33+.77*sweep
    const wing=(u,f,y=.26)=>[2.78+u*cos(a)+f*sin(a),y+.025*u,-.67-u*sin(a)+f*cos(a)]
    slab([wing(0,1.55),wing(7.23,.41),wing(7.23,-.77),wing(.06,-1.86)],light,.19)
    slab([wing(.48,-1.22,.28),wing(7.15,-.52,.28),wing(7.15,-.74,.28),wing(.48,-1.75,.28)],grey,.012)
    slab([wing(6.7,.48,.29),wing(7.21,.4,.29),wing(7.21,-.74,.29),wing(6.7,-.83,.29)],ink,.016)
    slab([wing(6.45,.52,.29),wing(6.61,.49,.29),wing(6.61,-.85,.29),wing(6.45,-.87,.29)],red,.016)
    const mark=(r,y)=>circle(22,t=>{
      const [u,v,f]=wing(4.53+r*cos(t),r*sin(t),y)
      return p(s*u,v,f)
    })
    face(mark(.55,.282),ink,1,1,true)
    face(mark(.39,.30),light,1,1,true)
    face(mark(.22,.32),red,1,1,true)
    // Deux dérives inclinées et un liseré de couleur.
    const fin=(v,f,k)=>[s*(1.72+.16*v+k),v,f]
    const profile=k=>[fin(.39,-3.54,k),fin(3.66,-6.27,k),fin(3.59,-7.43,k),fin(.4,-7.22,k)]
    join(profile(.065).map(v=>p(...v)),profile(-.065).map(v=>p(...v)),steel)
    for(const k of [-1,1]){
      panel(profile(.065*k),ink)
      const band=(v,f)=>fin(v,f,k*.079)
      panel([band(3.6,-6.25),band(3.56,-7.41),band(3.19,-7.39),band(3.23,-5.98)],red)
      panel([band(2.94,-5.77),band(2.92,-7.36),band(2.79,-7.34),band(2.81,-5.66)],gold)
      panel([band(2.42,-6.44),band(1.71,-6.98),band(1.07,-6.43),band(1.71,-5.93)],light)
    }
  }
  if(plane.flash>0)panel([[-.75,0,6],[-.81,.09,6],[-.71,.04,7.56]],gold,6)
}

function dashboard(p,face,plane){
  const q=(x,y,d=.9)=>p(x,1.85+y,4.9+d)
  const rect=(x,y,w,h,col,d)=>face([q(x,y,d),q(x+w,y,d),q(x+w,y+h,d),q(x,y+h,d)],col)
  const mint=0x65ffb5
  for(let i=0;i<32;i++){
    const pt=(j,r)=>q(r*.88*cos(j*.125-.43),r*.68*sin(j*.125-.43)-.22)
    face([pt(i,1),pt(i+1,1),pt(i+1,1.085),pt(i,1.085)],ink)
  }
  rect(-1.3,-.96,2.6,.59,ink,.81)
  for(const x of [-.375,0,.375]){
    rect(x-.157,-.66,.314,.267,steel,.8)
    rect(x-.142,-.65,.284,.244,0x101f2a,.79)
    for(let i=-3;i<4;i++)rect(x+i*.036,-.461,.004,i?.02:.037,mint,.78)
    rect(x-.10,-.51,.2,.009,mint,.78)
    const value=x<0?plane.speed/100:x>0?plane.sweep:(1+sin(plane.yaw))/2
    rect(x-.11,-.49,.22*value,.01,0x78cadc,.78)
  }
  for(const s of [-1,1]){
    rect(s*.232-.008,-.46,.016,.54,steel,.97)
    rect(s*.17-.035,-.08,.07,.004,mint,.96)
    for(let i=0;i<5;i++)rect(s*.165-.015,-.22+i*.056,.03,.004,mint,.96)
  }
}
