import {clamp} from '../terrain.js'
import {tomcat} from './tomcat.js'
import {frame,spitfire} from './spitfire.js'

const {sin,cos,hypot}=Math
const fall=34,delay=3.6
const mix=(a,b,t)=>a+(b-a)*t
const cameras=['Poursuite','Cockpit','Plongée']

export function flight(alt,scene,reduced){
  const plane={}
  let bomb,follow,ready,gun,returning,height,jet=false
  function select(model){
    jet=model==='f14'
    plane.flash=0
  }
  let camera=0,pan=0,tilt=0,orbiting=false,zoom=1
  function center(){
    pan=tilt=0
    orbiting=false
  }
  function change(){
    camera=(camera+1)%cameras.length
    zoom=1
    center()
  }
  function orbit(x,y){
    orbiting=true
    pan+=x
    tilt=clamp(tilt+y,-.62,1.3)
  }
  function reset(){
    center()
    zoom=1
    height=jet?82:62
    const z=jet?315:166
    Object.assign(plane,{x:-16,z,y:alt(-16,z)+height,yaw:0,roll:0,pitch:0,
      speed:jet?54:26,prop:0,side:1,flash:0,sweep:0})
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
    const origin=jet?frame(plane)(-.75,0,6):frame(plane)(2.1*plane.side,0,1.76)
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
    if(radius>1730&&cos(error)<0)returning=true
    if(returning){
      side=clamp(-error*1.6,-1,1)
      if(Math.abs(error)<.045&&Math.abs(p.roll)<.14)returning=false
    }
    const ease=1-Math.exp(-dt*5)
    if(!orbiting){
      pan*=reduced?0:1-ease
      tilt*=reduced?0:1-ease
    }
    p.roll+=(clamp(side,-1,1)*.92-p.roll)*ease
    p.yaw-=p.roll*dt*1.14
    const speed=jet?(boost?96:54):(boost?43:26)
    p.speed+=(speed-p.speed)*ease
    p.sweep+=((jet?clamp((p.speed-54)/42,0,1):0)-p.sweep)*(1-Math.exp(-dt*3))
    height=clamp(height+clamp(climb,-1,1)*dt*31,40,180)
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
  const tracking=()=>reduced||camera===1?0:follow*follow*(3-2*follow)
  function view(w,h){
    const p=plane
    const lens=Math.max(h*.82,w*.53)
    if(camera===1){
      // La caméra se trouve au-dessus du siège et suit les trois axes du fuselage.
      const [x,y,z]=jet?frame(p)(0,1.85,4.9):frame(p)(0,1.34,-.6)
      const axis=frame({...p,x:0,y:0,z:0,roll:reduced?0:p.roll})
      const a=cos(pan),b=sin(pan),c=cos(.115+tilt),s=sin(.115+tilt)
      const axes=[axis(a,0,b),axis(-b*s,c,a*s),axis(b*c,s,-a*c)]
      return {x,z,lift:y-alt(x,z),d:0,walk:false,yaw:p.yaw,pitch:-p.pitch,air:{axes,lens:lens/zoom}}
    }
    const blend=tracking(),top=camera===2
    const yaw=p.yaw+pan*(1-blend)
    const back=blend*(jet?13:3.2)
    const x=p.x+sin(yaw)*back,z=p.z+cos(yaw)*back
    const distance=top?Math.max(43,27*h/w):Math.max(20,18*lens/w)
    const chase=jet?distance*1.72:distance
    const d=mix(chase*zoom,Math.max(jet?155:105,62+(jet?47:27)*h/w),blend)
    const base=top?(jet?.74:.9)-p.pitch*.38:.22-p.pitch*.73
    const pitch=mix(clamp(base+tilt,-.45,1.53),1.53,blend)
    const lift=p.y-alt(x,z)+mix(d*(top?.115:.18),-height*.31,blend)
    const roll=top||reduced?0:p.roll*.28*(1-blend)
    const narrow=Math.max(h*1.48,w*.71)
    return {x,z,lift,d,pitch,yaw,walk:false,air:{roll,lens:top?narrow:mix(lens,narrow,blend)}}
  }
  function draw(tools){
    if(jet)tomcat(tools,plane,camera===1)
    else spitfire(tools,plane,camera===1)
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
  return {advance,view,reset,fire,drop,draw,marker,change,orbit,select,
    get jet(){return jet},
    release(){
      pan=Math.atan2(sin(pan),cos(pan))
      orbiting=false
    },
    zoom(factor){zoom=clamp(zoom*factor,.72,1.75)},
    get camera(){return cameras[camera]},
    get sight(){return mix(camera===2?.36:.465,.275,tracking())},
    get altitude(){return Math.round(plane.y-alt(plane.x,plane.z))},
    get speed(){return Math.round(plane.speed*3.6)},
    get returning(){return returning},
    get remaining(){return Math.ceil(ready*10)/10}}
}
