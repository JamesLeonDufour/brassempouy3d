import {barriers,buildings,explorer} from '../parcours.js'
import {sight,direction} from '../camera-jeu.js'
import {clamp} from '../terrain.js'

export function walker(data,alt,scene,reduced){
  const walls=buildings(data,alt),active=[],blocked=barriers(data,active)
  const owners=new Map()
  for(const p of scene.buildings)for(const id of p.footprints||[])owners.set(id,p)
  const pos=[6,47]
  let phase=0,stride=0,facing=0,tilt=0,recoil=0
  const camera={yaw:-1.86,pitch:.05,d:11}
  function refresh(){
    active.length=0
    for(const wall of walls)if(scene.standing(owners.get(wall.id)))active.push(wall)
    if(blocked(pos)){pos[0]=6;pos[1]=47}
  }
  refresh()

  function view(){
    const pose=sight(pos,camera.yaw,camera.pitch,camera.d,alt,active)
    pose.lift=Math.min(2.6,.19*pose.d)
    return pose
  }
  function move(side,forward,dt,speed=5.8){
    const [dx,dz]=direction(side,forward,camera.yaw)
    const scale=speed*dt/Math.max(1,Math.hypot(dx,dz))
    const [x,z]=pos
    // Découper le pas et glisser le long d'un mur si une direction est bloquée.
    const n=Math.ceil(Math.hypot(dx,dz)*scale/.14)
    for(let i=0;i<n;i++)for(const axis of [0,1]){
      const delta=(axis?dz:dx)*scale/n
      if(!delta)continue
      const next=pos.slice()
      next[axis]+=delta+Math.sign(delta)*.25
      if(!blocked(next))pos[axis]+=delta
    }
    const distance=Math.hypot(pos[0]-x,pos[1]-z)
    stride=reduced?0:Math.min(1,distance/(dt*3))
    phase+=distance*3.1
    recoil=Math.max(0,recoil-dt)
    if(!recoil){
      facing=-camera.yaw
      tilt=0
    }
  }
  function shoulder(){
    return [pos[0],alt(...pos)+1.24,pos[1]]
  }
  function shoot(hit,weapon){
    const [x,y,z]=shoulder()
    const dx=hit.x-x,dz=hit.z-z
    facing=Math.atan2(dx,-dz)
    tilt=clamp(Math.atan2(hit.y-y,Math.hypot(dx,dz)),-1.2,1.25)
    recoil=.28
    const reach=weapon===2?1.05:1.24
    return [x+.32*Math.cos(facing)+Math.sin(facing)*reach*Math.cos(tilt),
            y+reach*Math.sin(tilt),z+.32*Math.sin(facing)-Math.cos(facing)*reach*Math.cos(tilt)]
  }
  function draw(tools,weapon){
    const yaw=recoil?facing:-camera.yaw
    explorer(tools,pos,yaw,phase,null,stride,false,(p,coat,trim,skin)=>{
      const {face}=tools
      // Les avant-bras et l'accessoire suivent la même inclinaison.
      const kick=reduced?0:Math.max(0,recoil-.18)
      const c=Math.cos(tilt),s=Math.sin(tilt)
      const at=(u,h,d)=>p(.32+u,1.22+h*c+(d-kick)*s,h*s-(d-kick)*c)
      function part(y,d,w,h,length,color){
        const ring=t=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>at(w*i/2,y+h*j/2,t))
        const a=ring(d),b=ring(d+length)
        face(a,color);face(b,color)
        for(let i=0;i<4;i++){const j=(i+1)%4;face([a[i],b[i],b[j],a[j]],color)}
      }
      for(const i of [-1,1]){
        const end=i===1?.32:.66
        const elbow=p(i*.38,.93+end*s*.6,-.21)
        const wrist=at(-.04,-.11,end)
        const ring=(point,r)=>Array.from({length:8},(_,j)=>{
          const a=j*Math.PI/4
          return [point[0]+Math.cos(yaw)*r*Math.cos(a),point[1]+r*Math.sin(a),point[2]+Math.sin(yaw)*r*Math.cos(a)]
        })
        const rings=[ring(p(.25*i,1.16,0),.115),ring(elbow,.105),ring(wrist,.084),ring(at(-.03,-.07,end+.07),.08)]
        for(let k=0;k<3;k++)for(let j=0;j<8;j++){
          const l=(j+1)%8,a=rings[k],b=rings[k+1]
          face([a[j],a[l],b[l],b[j]],[coat,trim,skin][k])
        }
        face(rings[3],skin)
      }
      const dark=0x20343c
      if(weapon===2){
        part(0,-.58,.22,.22,1.44,0x44634a)
        part(0,-.68,.29,.29,.16,dark)
        part(0,.84,.25,.25,.22,0xe68b30)
      }else{
        part(0,-.1,.14,.16,.68,weapon?0x9e542d:dark)
        part(0,.58,.09,.09,.66,dark)
        part(-.05,.57,.13,.1,.25,weapon?0xcf7733:0x53787c)
        part(.1,.23,.06,.05,.22,0xd6863a)
      }
      if(kick>.025)part(0,weapon===2?1.06:1.24,.19,.19,.24,0xffdf62)
    })
  }
  return {camera,pos,get step(){return Math.sin(phase)*stride},move,view,refresh,shoulder,shoot,draw,get firing(){return recoil>0}}
}
