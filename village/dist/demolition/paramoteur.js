import {frame} from './spitfire.js'

const {sin,cos,hypot,PI}=Math
const teal=0x146578,navy=0x122d43,orange=0xff6330,sun=0xffb52b,ivory=0xfff5dc
const rubber=0x192331,iron=0x536375,sky=0x60b5cb
const circle=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*2*PI/n))
const between=(a,b,t)=>a.map((x,i)=>x+t*(b[i]-x))

// Nacelle et voile partagent les mêmes points d’attache, y compris en virage.
export function paramotor({face},plane,inside){
  const pilot=frame({...plane,roll:plane.lean,pitch:plane.pitch*.5})
  const wing=frame(plane)
  function join(a,b,color){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      face([a[i],a[j],b[j],b[i]],color,1,1,true)
    }
  }
  function tube(a,b,r,color,n=5){
    const [x,y,z]=b.map((v,i)=>v-a[i]),len=hypot(x,y,z)
    if(len<.0001)return
    const h=hypot(x,z),u=h?[z/h,0,-x/h]:[1,0,0]
    const v=[y*u[2]/len,(z*u[0]-x*u[2])/len,-y*u[0]/len]
    const rim=p=>circle(n,t=>p.map((w,i)=>w+r*(cos(t)*u[i]+sin(t)*v[i])))
    join(rim(a),rim(b),color)
  }
  function oval(u,v,f,w,h,d,color){
    let prev
    for(let j=0;j<=6;j++){
      const a=j*PI/6
      const ring=circle(10,t=>pilot(u+w*cos(t)*sin(a),v+h*cos(a),f+d*sin(t)*sin(a)))
      if(prev)join(prev,ring,color)
      prev=ring
    }
  }
  // Caissons gonflés, bord d’attaque arrondi et frein du côté intérieur du virage.
  const fabric=(s,t,lower=false)=>{
    const a=1.04*s,tip=Math.abs(s)
    const chord=3.12-1.52*tip**3
    const billow=.07*sin(PI*14*s)**2
    const thickness=Math.sqrt(Math.max(0,1-t*t))*(.29+billow)*(1-.32*tip)
    const flex=(.04+.07*tip)*sin(plane.wind+4*s)
    const brake=Math.max(0,s*plane.roll)*(.5-.5*t)**2
    const y=7.65-6.25*(1-cos(a))+flex+.12*t-brake
    const f=.23+t*chord*.5-.52*tip**2
    return wing(6.26*sin(a),y+(lower?-.62:1)*thickness,f)
  }
  const cuts=[-1,-.72,-.34,.1,.54,.88,1]
  function rib(s){
    const top=cuts.map(t=>fabric(s,t)),bottom=cuts.map(t=>fabric(s,t,true))
    return {top,bottom}
  }
  function cap(r){
    face([...r.top,...r.bottom.slice(1,-1).reverse()],navy,1,1,true)
  }
  let prev=rib(-1)
  cap(prev)
  for(let i=1;i<=56;i++){
    const s=i/28-1,next=rib(s),u=Math.abs(s-1/56)
    for(let j=1;j<cuts.length;j++){
      const color=u>.91?navy:u>.84?teal:u>.76?ivory:
        j===1?navy:j===2&&u<.52?teal:j===2||j===3&&u<.36?ivory:j>=5?sun:orange
      const shade=i%2?.94:1.04
      for(const side of ['top','bottom']){
        const a=prev[side],b=next[side]
        face([a[j-1],a[j],b[j],b[j-1]],color,1,shade*(side==='top'?1:.86),true)
      }
    }
    prev=next
  }
  cap(prev)

  // Cage tubulaire, filet et hélice propulsive derrière le siège.
  const rim=(a,r=.82,f=-.54)=>pilot(r*cos(a),.12+r*sin(a),f)
  for(let i=0;i<36;i++){
    const a=i*PI/18
    tube(rim(a),rim(a+PI/18),.028,navy)
    if(i%3===0)tube(rim(a),rim(a,.15),.012,iron,3)
  }
  for(const a of [plane.prop,plane.prop+PI]){
    face([rim(a-.6,.08,-.6),rim(a-.07,.72,-.6),rim(a+.085,.72,-.6),rim(a+.38,.18,-.6)],rubber)
    face([rim(a-.07,.72,-.6),rim(a-.06,.77,-.6),rim(a+.08,.77,-.6),rim(a+.085,.72,-.6)],sun)
  }
  oval(0,.12,-.49,.18,.18,.21,iron)
  oval(0,.12,-.65,.105,.105,.07,orange)
  oval(0,-.28,-.35,.27,.15,.13,ivory)
  oval(0,-.07,0,.29,.26,.34,rubber)
  oval(0,.21,0,.25,.37,.2,teal)
  if(!inside){
    oval(0,.69,.05,.185,.193,.19,sun)
    oval(0,.67,.15,.177,.12,.15,navy)
    oval(0,.7,.21,.157,.068,.11,sky)
  }
  for(const sign of [-1,1]){
    const p=(u,v,f)=>pilot(sign*u,v,f)
    const hitch=p(.27,.12,.08),riser=p(.38,1.08,.29)
    tube(hitch,riser,.028,navy)
    tube(p(.23,.36,.06),p(.21,-.12,.2),.037,rubber)
    for(const lane of [-.54,.56]){
      for(const offset of [.24,.76]){
        const fork=between(riser,fabric(sign*offset,lane,true),.52)
        tube(riser,fork,.011,navy,3)
        for(const tip of [-.21,0,.21])tube(fork,fabric(sign*(offset+tip),lane,true),.009,iron,3)
      }
    }
    const grip=.76-Math.max(0,sign*plane.roll)*.68
    const hand=p(.35,grip,.51)
    tube(p(.35,grip+.22,.51),fabric(sign*.88,-1),.012,orange,3)
    const elbow=p(.38,.32,.27)
    tube(p(.17,.43,0),elbow,.088,orange)
    tube(elbow,hand,.067,teal)
    oval(sign*.35,grip,.51,.069,.083,.073,rubber)
    tube(hand,p(.35,grip+.12,.51),.019,orange)
    tube(p(.35,grip+.12,.51),p(.35,grip+.22,.51),.013,navy)
    const knee=p(.19,-.12,.45),ankle=p(.22,-.58,.63)
    tube(p(.12,-.1,.04),knee,.123,navy)
    tube(knee,ankle,.093,iron)
    oval(sign*.22,-.62,.71,.096,.088,.19,rubber)
  }
}
