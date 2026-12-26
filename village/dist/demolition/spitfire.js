// Maquette originale. Axes locaux : aile droite, haut, nez.
const {sin,cos,sqrt,PI}=Math
const tau=2*PI
const moss=0x536143,slate=0x647071,ice=0xb9c6c2,ink=0x172b32
const navy=0x172e59,red=0xc1352d,cream=0xfff0cc,gold=0xffc02b
const round=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*tau/n))

export function frame({x,y,z,yaw,roll,pitch}){
  const c=cos(yaw),s=sin(yaw),bank=cos(roll),dip=sin(roll),lift=sin(pitch),level=cos(pitch)
  return (u,v,f)=>{
    const across=bank*u+dip*v,above=bank*v-dip*u,along=level*f-lift*above
    return [x+c*across-s*along,y+level*above+lift*f,z-s*across-c*along]
  }
}

export function spitfire({face},plane){
  const p=frame(plane)
  function join(a,b,color){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      face([a[i],a[j],b[j],b[i]],typeof color==='function'?color(i):color,1,1,true)
    }
  }
  function body(rows,color){
    let prev
    for(const [f,r,h,v=0,tint=color] of rows){
      const section=round(14,a=>p(r*sin(a),v+h*cos(a),f))
      if(prev)join(prev,section,tint)
      else face(section,tint)
      prev=section
    }
    face(prev,color)
  }
  body([[-4.7,.07,.14,.12],[-4,.16,.28,.09],[-3.1,.235,.41,.1],
    [-2.84,.26,.44,.1,ice],[-1.85,.36,.52,.1],[-.95,.435,.62,.06,slate],
    [.15,.48,.59,0],[1,.49,.59,0,slate],[2.5,.43,.48,.035],[3.26,.35,.37,.036,slate]],moss)
  // Verrière et arceaux.
  body([[-1.45,.19,.16,.57],[-1.06,.34,.36,.56],[-.97,.35,.37,.56,ink],
    [-.3,.365,.4,.54,0x82bed1],[-.22,.37,.4,.54,ink],[.27,.28,.31,.52,0x568b9e],
    [.57,.22,.11,.5,ink]],0x325263)
  body([[3.24,.36,.37,.035],[3.34,.37,.38,.035,ink],[3.56,.31,.32,.035],[3.88,.04,.05,.035]],gold)
  for(let i=0;i<3;i++){
    const a=plane.prop+i*tau/3
    const blade=(r,u)=>p(r*cos(a)-u*sin(a),.035+r*sin(a)+u*cos(a),3.29+.22*u)
    face([blade(.26,-.06),blade(1.25,-.11),blade(1.52,-.04),blade(1.52,.07),blade(.78,.15),blade(.26,.06)],ink)
    face([blade(1.52,-.04),blade(1.63,0),blade(1.63,.045),blade(1.52,.07)],gold)
  }
  for(const sign of [-1,1]){
    // Profil elliptique, dièdre et bord de fuite mobile.
    const wing=(u,v,f)=>p(sign*u,-.24+.098*u+v,f)
    const color=(j,k)=>sin(j*.79+k*1.1+sign)>0?moss:slate
    let prev
    for(let j=0;j<=18;j++){
      const angle=j*PI/36,u=5.62*sin(angle),r=cos(angle)
      const mid=.14+.48*(u/5.62)**2
      const ring=[[0,-1],[.09,-.48],[.14,.18],[.115,.75],[.055,1],[-.08,.72],[-.09,-.45]]
        .map(([v,f])=>wing(u,v*r,mid+1.36*r*f))
      if(prev)join(prev,ring,k=>k===4&&j>=7?gold:k>4?ice:color(j,k))
      if(prev&&j>=9){
        const seam=k=>prev[k].map((x,i)=>x*.97+prev[k-1][i]*.03)
        face([prev[1],seam(1),ring[1]],ink)
      }
      prev=ring
    }
    // Cocardes sur l'extrados.
    for(const [r,h,col] of [[.633,.155,navy],[.37,.166,cream],[.225,.176,red]]){
      face(round(28,a=>wing(3.76+r*cos(a),h,.45+r*sin(a))),col,1,1.08,true)
    }
    for(const u of [1.73,2.1,2.48]){
      const f=1.56-.014*u*u
      const rim=t=>round(6,a=>wing(u+.046*sin(a),.04+.046*cos(a),t))
      join(rim(f-.2),rim(f+.24),ink)
      if(plane.flash>0&&sign===plane.side)join(rim(f+.24),rim(f+.78),0xffcf55)
    }
    const tail=round(22,a=>p(sign*(.14+1.72*(1+cos(a))/2),.21,-3.93+.63*sin(a)-.16*cos(a)))
    const base=tail.map(([x,y,z])=>[x,y-.068,z])
    face(tail,slate,1,1,true);join(tail,base,ice);face(base,ice)
    // Dérive arrondie et bandes tricolores.
    const fin=(f,v,d=.042)=>p(sign*d,v,f)
    face([fin(-4.77,.08),fin(-4.71,.89),fin(-4.5,1.38),fin(-4.16,1.47),
      fin(-3.85,1.29),fin(-3.53,.52),fin(-3.22,.23)],moss)
    for(const [i,tint] of [navy,cream,red].entries()){
      const f=-4.53+i*.218
      face([fin(f,.54,.055),fin(f,1.18,.055),fin(f+.22,1.18,.055),fin(f+.22,.54,.055)],tint)
    }
    const stripe=(f,v)=>p(sign*.45,v,f)
    face([stripe(1.1,.17),stripe(1.1,.29),stripe(2.42,.27),stripe(2.42,.14)],ink)
    face([p(sign*.03,.5,-1.62),p(sign*.024,1.45,-1.62),p(-sign*.024,1.45,-1.62),p(-sign*.03,.5,-1.62)],ink)
  }
}
