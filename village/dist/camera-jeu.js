import {clamp} from './terrain.js'

// Les coordonnées écran et les coordonnées de la rue ont toutes deux un axe vertical descendant.
export function direction(side,forward,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  return [c*side+s*forward,-s*side+c*forward]
}
const angles=[[.065,7.6],[.26,13.2],[.97,34]]
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))

// La perche suit la pente et se raccourcit devant un mur. Dans les passages
// trop étroits, le rendu atténue les derniers obstacles devant le personnage.
export function sight([x,z],yaw,pitch,d,alt,obstacles){
  const s=Math.sin(yaw),c=Math.cos(yaw),ground=alt(x,z)
  const lift=1.02+Math.min(1.7,d*.048)
  const reach=d*Math.cos(pitch)
  let rise=Math.tan(pitch)
  for(let i=1;i<=12;i++){
    const r=reach*i/12
    rise=Math.max(rise,(alt(x+r*s,z+r*c)+.86-ground-lift)/r)
  }
  pitch=Math.atan(rise)
  const dx=s*Math.cos(pitch),dz=c*Math.cos(pitch),dy=Math.sin(pitch)
  let arm=d
  for(const wall of obstacles){
    const {x0,x1,z0,z1,top,p}=wall
    if(top<=ground+lift-.4||x0>x+arm||x1<x-arm||z0>z+arm||z1<z-arm)continue
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const X=p[j]/10-x,Z=p[j+1]/10-z
      const u=(p[i]-p[j])/10,v=(p[i+1]-p[j+1])/10
      const cross=dx*v-dz*u
      if(Math.abs(cross)<1e-7)continue
      const t=(X*v-Z*u)/cross,f=(X*dz-Z*dx)/cross
      if(f>=0&&f<=1&&t>0&&t<arm+1&&ground+lift+dy*t<top+.35)arm=Math.min(arm,Math.max(5.5,t-1))
    }
  }
  // Réduire la hauteur de visée quand la perche se rétracte, sinon les pieds sortent du cadre.
  return {x,z,yaw,pitch,d:arm,lift:Math.min(lift,1.02+arm*.048),walk:true}
}

export function gameCamera(root,obstacles,alt,on,refresh,request,reduced){
  const get=id=>root.querySelector('#'+id)
  const pad=get('orbitPad'),touches=new Map()
  let yaw=0,pitch=angles[1][0],distance=angles[1][1],preset=1,transition,arm=0,settling=false
  const mark=()=>root.querySelectorAll('[data-camera]').forEach((btn,i)=>{
    btn.setAttribute('aria-pressed',String(i===preset))
  })
  let tracking=false
  function follow(){tracking=true}
  function align(angle,dt){
    if(tracking&&!transition)yaw=wrap(yaw+wrap(angle-yaw)*(1-Math.exp(-dt*4.2)))
  }
  function manual(a,b,zoom=1){
    if(a)tracking=false
    transition=null
    yaw=wrap(yaw+a)
    pitch=clamp(pitch+b,-.085,1.42)
    distance=clamp(distance*zoom,5.5,50)
    if(b||zoom!==1){preset=-1;mark()}
    refresh()
  }
  function choose(i,angle=yaw,immediate=false){
    preset=i
    mark()
    const [tilt,radius]=angles[i]
    if(reduced||immediate){
      yaw=angle;pitch=tilt;distance=radius;transition=null;arm=0
      if(!immediate)refresh()
      return
    }
    transition={yaw,pitch,distance,turn:wrap(angle-yaw),tilt,radius,t:0}
    request()
  }
  function advance(dt){
    if(!transition)return
    const a=transition
    a.t=Math.min(1,a.t+dt/.36)
    const f=a.t*a.t*(3-2*a.t)
    yaw=wrap(a.yaw+a.turn*f)
    pitch=a.pitch+(a.tilt-a.pitch)*f
    distance=a.distance+(a.radius-a.distance)*f
    if(a.t===1)transition=null
  }
  function view(pos,dt){
    const pose=sight(pos,yaw,pitch,distance,alt,obstacles)
    // Rétablir progressivement le recul à la sortie d’une rue étroite.
    settling=arm>0&&!reduced&&!transition&&arm<pose.d-.035
    if(settling)pose.d=arm+(pose.d-arm)*(1-Math.exp(-11*(dt||.016)))
    arm=pose.d
    pose.lift=Math.min(pose.lift,1.02+arm*.048)
    get('closer').disabled=distance<=5.501
    get('further').disabled=distance>=49.99
    return pose
  }
  function reset(){
    touches.clear()
    pad.classList.remove('dragging')
    transition=null
    settling=false
  }
  on(pad,'contextmenu',e=>e.preventDefault())
  on(pad,'pointerdown',e=>{
    if((e.button!==0&&e.button!==2)||touches.size>=2)return
    pad.setPointerCapture(e.pointerId)
    touches.set(e.pointerId,[e.clientX,e.clientY])
    pad.classList.add('dragging')
  })
  on(pad,'pointermove',e=>{
    const p=touches.get(e.pointerId)
    if(!p)return
    const dx=e.clientX-p[0],dy=e.clientY-p[1]
    if(touches.size===2){
      const q=Array.from(touches.values()).find(v=>v!==p)
      const u=p[0]-q[0],v=p[1]-q[1]
      const before=Math.hypot(u,v),after=Math.hypot(u+dx,v+dy)
      if(Math.min(before,after)>10)manual(dx*.003,dy*.002,before/after)
    }else{
      const k=e.pointerType==='touch'?.009:.006
      manual(dx*k,dy*k*.64)
    }
    p[0]=e.clientX;p[1]=e.clientY
  })
  for(const event of ['pointerup','pointercancel','lostpointercapture'])on(pad,event,e=>{
    touches.delete(e.pointerId)
    if(!touches.size)pad.classList.remove('dragging')
  })
  on(pad,'wheel',e=>{
    e.preventDefault()
    manual(0,0,Math.exp(clamp(e.deltaY*(e.deltaMode?.048:.0016),-.46,.46)))
  },{passive:false})
  get('closer').onclick=()=>manual(0,0,.8)
  get('further').onclick=()=>manual(0,0,1.25)
  root.querySelectorAll('[data-camera]').forEach((btn,i)=>btn.onclick=()=>choose(i))
  function key(k,shift){
    if(shift&&k.startsWith('Arrow')){
      manual(k==='ArrowLeft'?-.115:k==='ArrowRight'?.115:0,k==='ArrowUp'?.068:k==='ArrowDown'?-.068:0)
    }else if(k==='+'||k==='=')manual(0,0,.9)
    else if(k==='-')manual(0,0,1/.9)
    else if(k==='v')choose((preset+1)%3)
    else return false
    return true
  }
  mark()
  return {view,advance,choose,key,reset,follow,align,get yaw(){return yaw},get active(){return Boolean(transition)||settling}}
}
