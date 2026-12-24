// AA 98. Repère et altitudes de la scène, en mètres. Détails interprétés d’après les photographies.
export function bareit({point,face,box,gable,frustum,crown,tree,rand,alt}){
  const stone=0xefd4a8,ivory=0xffedc9,trim=0xfff6df,red=0x942232,glass=0x36505a
  const tile=0xb65c39,hip=0xe39665,pi=Math.PI,half=pi/2
  // Coordonnées locales de chaque corps de logis. La façade de référence regarde vers -Z.
  function body(x,z,a){
    const p=(u,y,v)=>point(x,z,a,u,y,v)
    function b(u,v,y,w,d,h,c,kind=1,angle=0){
      const [X,,Z]=p(u,y,v)
      box(X,Z,y,w,d,h,c,a+angle,kind)
    }
    function roof(w,d,e,h,cut){
      const v=d/2+.24,u=w/2+.24
      const L=p(-u+cut,e+h,0),R=p(u-cut,e+h,0)
      for(const j of [-1,1]){
        const end=j===1?R:L
        face([p(-u,e,j*v),p(u,e,j*v),R,L],tile,2,1,true)
        face([p(j*u,e,-v),p(j*u,e,v),end],tile,2,1,true)
        for(const k of [-1,1]){
          const A=p(j*u,e,k*v)
          face([[A[0]-.08,e+.04,A[2]], [A[0]+.08,e+.04,A[2]],
            [end[0]+.08,e+h+.08,end[2]],[end[0]-.08,e+h+.08,end[2]]],hip,1,1,true)
        }
      }
      b(0,0,e+h-.04,w+.5-2*cut,.22,.17,hip)
      b(0,0,e-.15,w+.49,d+.49,.18,0x965336)
      b(0,0,e-.35,w+.27,d+.27,.22,ivory)
    }
    function wing(w,d,e,h,cut,c=stone){
      b(0,0,-6.5,w,d,6.5+e,c,5)
      roof(w,d,e,h,cut)
      for(const i of [-1,1])for(const j of [-1,1]){
        for(let k=0;k<(e+4.4)/.45;k++)
          b(i*(w/2-.14),j*(d/2-.14),e-.8-k*.45,k%2?.5:.38,k%2?.38:.5,.43,ivory)
      }
    }
    function window(u,v,y,h=1.86,w=1.12,shut=false){
      const j=Math.sign(v)
      // Le terrain monte de la tourelle aux communs. Maintenir les appuis hors du sol.
      const [X,,Z]=p(u,y,v+j*.18)
      const offset=Math.max(0,alt(X,Z)+.24-y)
      if(offset>0){y+=offset;h=Math.max(.65,h-offset)}
      b(u,v,y-.12,w+.33,.15,h+.27,ivory)
      b(u,v+j*.08,y,w,.08,h,shut?red:glass,shut?1:3)
      b(u,v+j*.12,y-.14,w+.42,.29,.12,trim)
      if(!shut){
        for(let k=-2;k<=2;k++)b(u+k*w/4,v+j*.13,y,k?.031:.06,.042,h,trim)
        for(let k=0;k<=5;k++)b(u,v+j*.13,y+k*h/5,w,.045,.037,trim)
      }
      for(const i of [-1,1]){
        const t=u+i*(shut?w*.24:w*.78+.11)
        b(t,v+j*.14,y,w*.47,.11,h,red)
        for(const k of [.14,.85])b(t,v+j*.206,y+k*h,w*.44,.027,.059,0x642028)
        if(shut)for(let k=-1;k<=1;k++)b(t+k*w/8,v+j*.202,y,.016,.02,h,0x772532)
      }
    }
    function chimney(u,v,y){
      b(u,v,y-2.6,.64,.76,2.6,ivory,5)
      b(u,v,y-.18,.78,.9,.13,stone)
      b(u,v,y,.81,.94,.13,0x75624e)
    }
    return {p,b,window,wing,roof,chimney}
  }
  const n=body(36.03,281.56,.022)
  n.wing(20.96,7.62,2.38,2.09,3.8,0xe3c699)
  for(const u of [-7,-2.6,1.8,6.2]){
    for(const j of [-1,1]){
      n.window(u,3.81*j,-.74,2.04,1.23)
      n.window(u,3.81*j,-4.04,2.23,1.3)
      n.b(u,3.81*j,1.58,.5,.12,.43,ivory)
      n.b(u,3.81*j,1.63,.32,.16,.28,0x655240)
    }
  }
  for(const i of [-1,1])n.chimney(7.46,i*2.9,4.35)
  n.chimney(-2.2,-1.47,5.25)
  const w=body(27.42,290,.073+half)
  w.wing(20.15,9.45,1.24,2.98,3.1)
  for(const j of [-1,1])for(const u of [-5.1,-.72,3.66]){
    const v=j*4.74
    w.b(u,v-j*1.03,.82,1.71,2.16,2.01,ivory)
    const [X,Y,Z]=w.p(u,2.78,v-j*1.35)
    gable(X,Z,Y,3.45,1.96,.97,0xa65031,.073+pi)
    w.window(u,v+j*.12,.65,1.81,1.1,j===1&&u!==-.72)
    w.window(u,v,-2.99,1.71,1.32,j===1&&u===3.66)
  }
  w.window(7.8,4.73,-2.72,2.27,1.45)
  w.chimney(-6.9,-1.12,5.14)
  w.chimney(6.7,-.87,5.1)
  // Tourelle à pans coupés avec corniche sur corbeaux.
  const tx=25.77,tz=279.43
  frustum(tx,tz,-6.4,2.27,2.27,10.36,8,stone,pi/8,5)
  for(let k=0;k<8;k++){
    const a=pi*k/4,t=body(tx,tz,a)
    for(let i=-1;i<=1;i++)t.b(i*.59,-2.17,3.41,.2,.4,.32,ivory)
    for(let i=0;i<17;i++)t.b(.81,-2.09,3.15-i*.48,i%2?.3:.23,.12,.44,ivory)
    if(k%2===0)for(const y of [-3.88,-.43]){
      t.b(0,-2.11,y,.49,.11,2.35,ivory)
      t.b(0,-2.17,y+.12,.23,.06,2.13,0x65503a)
    }
  }
  frustum(tx,tz,3.7,2.52,2.52,.68,8,ivory,pi/8)
  frustum(tx,tz,4.37,2.53,2.55,.09,8,0xa0856b,pi/8)
  frustum(tx,tz,4.46,2.26,2.26,.012,8,0x826455,pi/8)
  const annex=body(28.7,307.4,half+.071)
  annex.wing(17,6.39,.94,1.85,3.2)
  for(const u of [-5,-1,4,6.83])annex.window(u,3.2,-1.76,1.31,.91,u>3)
  for(const u of [-3.5,2.7]){
    const cut=(du,dv)=>annex.p(u+du,2.91-dv*.539,dv)
    face([cut(-.65,.78),cut(.65,.78),cut(.65,2.12),cut(-.65,2.12)],0x648590,3,1,true)
  }
  const south=body(36.23,312.52,-.03)
  south.wing(21.86,6.6,1.18,1.87,3.05)
  south.chimney(.4,.1,4.22)
  for(const u of [-6.6,-2.6,1.4,5.4,8.5])south.window(u,-3.3,-1.66,1.74,1.05,u>4)
  const east=body(56.96,311.85,-.03)
  east.wing(13.45,6.52,.97,1.96,3.22)
  for(const u of [-4,0,4])east.window(u,-3.26,-1.19,1.13,.77)
  // Retourner la toiture du pavillon de façon à laisser un véritable vide sous le porche.
  const gate=body(48.64,312.03,-.03)
  for(const i of [-1,1])gate.b(i*1.82,0,-4,1.08,6.62,5.91,stone,5)
  gate.b(0,0,1.48,4.7,6.62,2.33,stone,5)
  for(let j=0;j<20;j++){
    const arc=(k,r,d)=>gate.p(r*Math.cos(k*pi/20),.19+r*Math.sin(k*pi/20),d)
    face([arc(j,1.28,-3.31),arc(j+1,1.28,-3.31),arc(j+1,1.28,3.31),arc(j,1.28,3.31)],0xba9a70)
    for(const v of [-3.31,3.31]){
      const top=k=>gate.p(1.28*Math.cos(k*pi/20),1.49,v)
      face([arc(j,1.28,v),arc(j+1,1.28,v),top(j+1),top(j)],stone,5)
      const s=v*1.01
      face([arc(j,1.28,s),arc(j+1,1.28,s),arc(j+1,1.55,s),arc(j,1.55,s)],j%2?ivory:0xe9c392)
    }
  }
  gate.roof(4.72,6.62,3.81,2.75,2.41)
  for(const j of [-1,1]){
    gate.window(0,j*3.31,2,1.33,1.38)
    for(let k=-4;k<=4;k++)gate.b(k*.18,j*3.59,2,.042,.042,.65,0x574637)
    gate.b(0,j*3.59,2.63,1.6,.07,.07,0x574637)
  }
  // Mur de clôture, grille et massifs.
  for(let i=0;i<24;i++){
    const x=14.75-i*.055,z=288.5+i,y=alt(x,z)
    box(x,z,y-1,.43,1.08,2.55,0xd5b992,.055,5)
    box(x,z,y+1.54,.56,1.11,.16,ivory,.055)
  }
  for(let i=0;i<18;i++){
    const z=283.35+i*.263,y=alt(14.91,z)
    box(14.91,z,y-.3,.06,.055,2.48-.047*Math.abs(8-i),0x526561)
    box(14.91,z,y,.09,.28,.48,0xb6b8a9)
    box(14.91,z,y+1.4,.09,.28,.065,0x526561)
  }
  for(const z of [283.1,288]){
    const y=alt(14.91,z)
    box(14.91,z,y-.2,.59,.65,2.48,stone)
    box(14.91,z,y+2.25,.78,.84,.21,ivory)
  }
  for(let i=0;i<35;i++){
    const x=26+i*.59,z=276.66+rand()*.45,y=alt(x,z)
    crown(x,y-.22,z,.83,1.12+rand()*.46,0x4d7134,2)
    for(let k=0;k<4;k++)crown(x+rand()-.5,y+.58+rand()*.56,z-rand()*.52,.17,.33,k%2?0xf9acc6:0xfff8d8,1)
  }
  for(let i=0;i<36;i++){
    const x=14.5+i*.62,z=282.1-i*.45
    crown(x,alt(x,z)-.35,z,.88,2.13,0x466333,2)
  }
  for(const t of [[51.4,302,12,0],[59,278,10,0],[64,284,15,0],[16,306,6,0],[56,297,6,1],[32,321,7,0]])tree(t)
}
