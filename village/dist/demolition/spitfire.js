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

export function spitfire({face},plane,inside=false){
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
  if(inside)cockpit(face,p,plane)
  else body([[-1.45,.19,.16,.57],[-1.06,.34,.36,.56],[-.97,.35,.37,.56,ink],
    [-.3,.365,.4,.54,0x82bed1],[-.22,.37,.4,.54,ink],[.27,.28,.31,.52,0x568b9e],
    [.57,.22,.11,.5,ink]],0x325263)
  body([[3.24,.36,.37,.035],[3.34,.37,.38,.035,ink],[3.56,.31,.32,.035],[3.88,.04,.05,.035]],gold)
  if(!inside)for(let i=0;i<3;i++){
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
    const tail=round(22,a=>p(sign*(.04+1.82*(1+cos(a))/2),.21,-3.93+.63*sin(a)-.16*cos(a)))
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

// Tableau de bord, arceaux et cadrans dans le repère local de l’avion.
function cockpit(face,p,plane){
  const panel=0x182424,rim=0x536465,dark=0x0d161a
  const screen=(x,y)=>p(x,y,.37)
  const strip=(a,b,w,col)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],s=w/Math.hypot(dx,dy)
    const edge=([x,y],k)=>screen(x+k*s*dy,y-k*s*dx)
    face([edge(a,1),edge(a,-1),edge(b,-1),edge(b,1)],col)
  }
  for(const sign of [-1,1]){
    const curve=[[.7,.86,.021,0],[.53,1.56,.024,.016],[.37,1.68,.016,.027],[.18,1.73,.008,.03],[0,1.74,0,.03]]
    const edge=(i,k)=>{
      const [x,y,dx,dy]=curve[i]
      return screen(sign*(x+dx*k),y+dy*k)
    }
    for(let i=1;i<curve.length;i++){
      face([edge(i-1,-.86),edge(i,-.86),edge(i,1),edge(i-1,1)],panel)
      face([edge(i-1,-1),edge(i,-1),edge(i,-.86),edge(i-1,-.86)],rim)
      const [x,y]=curve[i]
      face(round(8,a=>p(sign*x+.006*cos(a),y+.006*sin(a),.366)),rim)
    }
    strip([sign*.31,.81],[sign*.29,1.704],.012,rim)
    face([p(sign*.7,.86,.37),p(sign*.69,.82,.37),p(sign*.52,.89,-1.45),p(sign*.55,.95,-1.45)],moss)
    face([p(sign*.29,1.7,.37),p(sign*.34,1.7,.37),p(sign*.41,1.71,-1.3),p(sign*.37,1.71,-1.3)],panel)
  }
  const cover=(x,y)=>p(x,y,.14)
  face([cover(-.85,.45),cover(-.8,.87),cover(-.38,1.02),cover(-.15,1.065),
    cover(.15,1.065),cover(.38,1.02),cover(.8,.87),cover(.85,.45)],panel)
  for(const [x,y,t] of [[-.31,.925,plane.speed*.13-4],[-.155,.96,plane.pitch*3],
    [0,.965,plane.yaw],[.155,.96,plane.y*.033-2],[.31,.925,plane.roll]]){
    const dial=(a,r,f)=>p(x+r*sin(a),y+r*cos(a),f)
    for(const [r,f,col] of [[.073,.134,rim],[.063,.129,dark]]){
      face(round(28,a=>dial(a,r,f)),col)
    }
    for(let i=0;i<16;i++){
      const a=i*PI/8
      face([dial(a-.04,.058,.125),dial(a+.04,.058,.125),dial(a,i%4?.049:.04,.125)],cream)
    }
    face([dial(t,.054,.12),dial(t+2,.009,.12),dial(t-2,.009,.12)],gold)
  }
}
