export const weapons=[
  {name:'Carabine',type:'Auto',delay:104,power:17,capacity:24,reload:1450,kick:.013,shape:'M2 12h16l4-3h7v3h15v2H29l-2 4h-4l-2-4h-5l-3 6H9l2-6-9 4z'},
  {name:'Pompe',type:'Dispersion',delay:595,power:12,capacity:6,reload:1750,kick:.046,shape:'M2 14l10-4h32v3H32v3H21v-3h-6L3 19z'},
  {name:'RPG',type:'Explosion',delay:890,power:150,capacity:1,reload:1880,kick:.065,shape:'M2 8l6 3h21l5-4 11 5-11 5-5-4h-7v6h-4v-6H8l-6 3z'}
]

export function arsenal(){
  const ammo=weapons.map(w=>w.capacity)
  let index=0,ready=0,until=0,lastShot=-Infinity,heat=0
  function select(i){
    if(index===i)return
    index=i
    until=heat=0
  }
  function reload(now){
    const gun=weapons[index]
    if(until||ammo[index]===gun.capacity)return false
    until=now+gun.reload
    return true
  }
  function update(now){
    if(!until||now<until)return false
    ammo[index]=weapons[index].capacity
    until=0
    return true
  }
  function spread(now,moving,focused){
    const burst=Math.max(0,heat-(now-lastShot)*.003)
    return (burst*.004+(moving?.012:0))*(focused?.33:1)
  }
  function fire(now){
    if(until||now<ready||!ammo[index])return false
    const gun=weapons[index]
    heat=Math.min(5,Math.max(0,heat-(now-lastShot)*.003)+1)
    lastShot=now
    ready=now+gun.delay
    ammo[index]--
    return true
  }
  function reset(){
    weapons.forEach((gun,i)=>ammo[i]=gun.capacity)
    ready=until=heat=0
    lastShot=-Infinity
  }
  return {ammo,select,reload,update,spread,fire,reset,get reloading(){return !!until},
    progress:now=>until?1-Math.max(0,until-now)/weapons[index].reload:0}
}

// Géométrie locale dans le repère de la caméra. Le viseur se centre quand on épaule.
export function hands({face},gun,aim,kick,load,step,sway,ratio){
  const steel=0x465564,ink=0x18202b,edge=0x81929b,brass=0xf6af45
  const body=[0x304353,0x84472d,0x576548][gun],glove=0x293939
  const dip=Math.sin(load*Math.PI),roll=-.74*dip-.045*kick
  const c=Math.cos(roll),s=Math.sin(roll)
  const relaxed=1-aim,offset=relaxed*Math.min(1,.74/ratio)
  const x0=.435*offset+step*.022+sway*.013-.13*dip
  const y0=-.165-.198*relaxed+.014*Math.abs(step)-.29*dip+kick*.05
  function p(x,y,z){
    return [x0+x*c-y*s-.178*offset*z,y0+x*s+y*c+.074*relaxed*z+.04*kick*z,z-.09*kick]
  }
  function prism(a,b,color){
    face(a,color)
    face(b,color)
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      face([a[i],a[j],b[j],b[i]],color,1,1,true)
    }
  }
  function block(x,y,z,w,h,d,color,bevel=.008){
    const i=w/2,j=h/2,k=Math.min(i,j,bevel)
    const ring=t=>[[-i+k,-j],[i-k,-j],[i,-j+k],[i,j-k],[i-k,j],[-i+k,j],[-i,j-k],[-i,-j+k]].map(([u,v])=>p(x+u,y+v,t))
    prism(ring(z),ring(z+d),color)
  }
  function ring(x,y,z,r,h=r){
    return Array.from({length:14},(_,i)=>p(x+r*Math.cos(i*.449),y+h*Math.sin(i*.449),z))
  }
  function tube(x,y,z,r,d,col,r2=r){prism(ring(x,y,z,r),ring(x,y,z+d,r2),col)}
  // Manche, manchette, paume et doigts de la main d'appui.
  const hand=.88-(gun===1?.21*kick:0)-.16*dip
  prism(ring(-.49,-.41,.4,.14,.12),ring(-.14,-.125,hand,.085),0x926332)
  prism(ring(-.23,-.19,hand-.12,.104),ring(-.14,-.125,hand,.105),glove)
  block(-.095,-.103,hand-.02,.19,.175,.21,glove,.035)
  for(let i=0;i<4;i++)block(-.121,-.031,hand+i*.049,.072,.126,.044,0x465454,.018)
  block(-.19,.006,hand-.044,.076,.073,.165,glove,.026)
  if(gun===2){
    tube(0,0,.32,.137,1.14,body)
    for(const z of [.35,.51,.74,1.14,1.37])tube(0,0,z,.148,.046,ink)
    tube(0,0,1.42,.155,.05,brass)
    tube(0,0,1.47,.152,.31,0x797942,.022)
    block(-.126,0,.6,.053,.08,.23,steel)
    block(-.155,0,.68,.018,.032,.072,brass)
  }else{
    block(0,-.013,.32,.2,.208,.49,body,.034)
    block(0,.044,.38,.194,.09,.55,steel,.022)
    block(0,-.028,.77,.15,.148,.49,body,.025)
    tube(0,.015,1.21,.042,.42,ink)
    tube(0,.015,1.57,.055,.11,steel)
    if(gun===1){
      tube(0,-.059,1.22,.037,.27,steel)
      for(let i=0;i<10;i++)block(0,-.048,hand+i*.033,.173,.117,.022,0xb36a40)
    }else{
      block(0,-.18-dip*.37,.697,.14,.32,.18,ink)
      for(let i=0;i<7;i++)block(0,0,.9+i*.049,.169,.15,.025,ink)
    }
    block(-.107,-.004,.475,.031,.067,.21,ink)
    block(-.129,.003,.5+.13*kick,.056,.042,.073,edge)
    block(-.108,-.052,.39,.02,.031,.105,brass)
    block(0,.09,.43,.134,.027,.84,ink)
    for(let j=0;j<20;j++)block(0,.108,.45+.04*j,.144,.019,.022,steel,.003)
    block(0,.118,1.25,.04,.084,.033,ink)
    block(0,.158,1.25,.018,.016,.026,brass)
  }
  const base=gun===2?.114:.096
  block(0,base,.57,.181,.045,.147,ink)
  for(const sign of [-1,1]){
    block(sign*.078,.174,.595,.019,.132,.066,steel)
    block(sign*.078,.163,.592,.02,.013,.008,brass)
    tube(sign*.059,base,.557,.009,.02,edge)
  }
  block(0,.237,.595,.164,.018,.066,edge)
}
