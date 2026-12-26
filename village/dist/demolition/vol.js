import {clamp} from '../terrain.js'
import {frame,spitfire} from './spitfire.js'

const {sin,cos,hypot}=Math
const fall=34,delay=3.6


export function flight(alt,scene,reduced){
  const plane={}
  let bomb,follow,ready,gun,returning,height
  function reset(){
    height=62
    Object.assign(plane,{x:-16,z:166,y:alt(-16,166)+height,yaw:0,roll:0,pitch:0,speed:26,prop:0,side:1,flash:0})
    bomb=null
    returning=false
    ready=gun=follow=0
  }
  reset()
  function fire(view,u,v){
    if(gun>0)return
    gun=.082
    plane.side*=-1
    plane.flash=reduced?0:.065
    const origin=frame(plane)(2.1*plane.side,0,1.76)
    const hit=scene.aim(view,u,v,origin)
    return {hit,origin}
  }
  function drop(){
    if(ready>0)return false
    const {x,y,z,speed,yaw}=plane
    bomb={pos:[x,y-1,z],vx:-speed*.67*sin(yaw),vz:-speed*.67*cos(yaw),age:0}
    ready=delay
    return true
  }
  function advance(dt,side,climb,boost){
    const p=plane
    const radius=hypot(p.x,p.z)
    const angle=Math.atan2(p.x,p.z)-p.yaw
    const error=Math.atan2(sin(angle),cos(angle))
    if(radius>260&&cos(error)<0)returning=true
    if(returning){
      side=clamp(-error*1.6,-1,1)
      if(Math.abs(error)<.045&&Math.abs(p.roll)<.14)returning=false
    }
    const ease=1-Math.exp(-dt*5)
    p.roll+=(clamp(side,-1,1)*.92-p.roll)*ease
    p.yaw-=p.roll*dt*1.14
    p.speed+=((boost?43:26)-p.speed)*ease
    height=clamp(height+clamp(climb,-1,1)*dt*27,40,125)
    p.x-=sin(p.yaw)*dt*p.speed
    p.z-=cos(p.yaw)*dt*p.speed
    const change=alt(p.x,p.z)+height-p.y
    p.y+=change*ease
    p.pitch+=(clamp(change*.07,-.32,.32)-p.pitch)*ease
    p.prop+=dt*p.speed*1.4
    p.flash=Math.max(0,p.flash-dt)
    gun=Math.max(0,gun-dt)
    ready=Math.max(0,ready-dt)
    follow=clamp(follow+dt*(bomb||ready>delay-2.25?1.6:-1.35),0,1)
    if(!bomb)return
    const {pos,vx,vz,age}=bomb
    const next=[pos[0]+vx*dt,pos[1]-fall*dt*(2*age+dt),pos[2]+vz*dt]
    const hit=scene.segment(pos,next)
    bomb.pos=next
    bomb.age+=dt
    if(hit||bomb.age>2.5){
      bomb=null
      return hit
    }
  }
  const tracking=()=>reduced?0:follow*follow*(3-2*follow)
  function view(w,h){
    const p=plane
    // Dézoomer progressivement pour garder le Spitfire et l'explosion dans le champ.
    const blend=tracking()
    const back=blend*3.2
    const x=p.x+sin(p.yaw)*back,z=p.z+cos(p.yaw)*back
    const d=Math.max(43,27*h/w)+blend*62
    const lift=p.y-alt(x,z)+d*.115*(1-blend)-blend*height*.31
    return {x,z,lift,d,pitch:(.9-p.pitch*.38)*(1-blend)+1.53*blend,yaw:p.yaw,walk:false}
  }
  function draw(tools){
    spitfire(tools,plane)
    if(!bomb)return
    const [x,y,z]=bomb.pos
    tools.frustum(x,z,y,.21,.38,1.2,8,0x283228)
    tools.frustum(x,z,y+.86,.39,.39,.18,8,0xffcb43,0,6)
  }
  function marker(ctx,view){
    const {x,z,y,yaw,speed}=plane
    const range=speed*.67*Math.sqrt((y-alt(x,z)-1)/fall)
    const a=bomb?bomb.pos[0]:x-range*sin(yaw),b=bomb?bomb.pos[2]:z-range*cos(yaw)
    const [u,v,d]=view.project(a,bomb?bomb.pos[1]:alt(a,b),b)
    if(d<1||(!bomb&&ready))return
    ctx.save()
    ctx.translate(u,v)
    ctx.beginPath()
    ctx.ellipse(0,0,bomb?10:17,bomb?10:12,0,0,Math.PI*2)
    ctx.moveTo(-22,0);ctx.lineTo(-12,0);ctx.moveTo(12,0);ctx.lineTo(22,0)
    ctx.strokeStyle='#352715a8';ctx.lineWidth=4;ctx.stroke()
    ctx.strokeStyle='#ffd176';ctx.lineWidth=2;ctx.stroke()
    ctx.restore()
  }
  return {advance,view,reset,fire,drop,draw,marker,
    get sight(){return .36-.085*tracking()},
    get altitude(){return Math.round(plane.y-alt(plane.x,plane.z))},
    get speed(){return Math.round(plane.speed*3.6)},
    get returning(){return returning},
    get remaining(){return Math.ceil(ready*10)/10}}
}
