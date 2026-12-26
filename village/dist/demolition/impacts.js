// Les lots modifiés ont leur propre copie. Le tampon d'origine sert à reconstruire le village.
export function destructible(model,alt,patch){
  const {vertices,chunks,groundEnd,forestStart}=model
  const mesh=new Float32Array(vertices.buffer,vertices.byteOffset,vertices.length/4)
  const buildings=chunks.filter(p=>p.first>=groundEnd&&p.first<forestStart&&!p.tree)
  const changed=new Map()
  const original=p=>vertices.subarray(16*p.first,16*p.end)
  const tree=p=>p.tree||p.first>=forestStart

  function aim(view,u,v,origin=null){
    const {pos,right,up,back,d}=view
    const eye=pos.map((x,i)=>x+d*back[i])
    const ray=back.map((x,i)=>(right[i]*u+up[i]*v-x)/Math.hypot(u,v,1))
    if(!d)return cast(eye,ray,.06) || {
      x:eye[0]+500*ray[0],y:eye[1]+500*ray[1],z:eye[2]+500*ray[2],sky:true
    }
    if(!origin)return cast(eye,ray,.8)
    // La caméra peut être derrière un mur. Viser devant le personnage, puis
    // vérifier le trajet depuis son épaule pour que les murs arrêtent le tir.
    const point=cast(eye,ray,d-.35)
    const goal=point?[point.x,point.y,point.z]:eye.map((x,i)=>x+ray[i]*500)
    const delta=goal.map((x,i)=>x-origin[i])
    const length=Math.hypot(...delta)||1
    return cast(origin,delta.map(n=>n/length),.01) || point ||
      {x:goal[0],y:goal[1],z:goal[2],sky:true}
  }

  function segment(a,b){
    const delta=b.map((x,i)=>x-a[i])
    const length=Math.hypot(...delta)
    return length?cast(a,delta.map(n=>n/length),0,length+1e-6):null
  }

  function cast([ox,oy,oz],[dx,dy,dz],startAt,endAt=Infinity){
    let nearest=endAt,target=null,normal,material
    for(const p of chunks){
      const x=p.x-ox,y=p.y-oy,z=p.z-oz
      const t=x*dx+y*dy+z*dz
      if(t+p.r<startAt||t-p.r>nearest||x*x+y*y+z*z-t*t>p.r*p.r)continue
      const state=changed.get(p)
      if(state?.hp===0)continue
      const f=state?.points||mesh
      const start=state?0:p.first*4,end=start+(p.end-p.first)*4
      // Intersection rayon-triangle double face, y compris le terrain qui masque les cibles.
      for(let i=start;i<end;i+=12){
        const ax=f[i],ay=f[i+1],az=f[i+2]
        const ex=f[i+4]-ax,ey=f[i+5]-ay,ez=f[i+6]-az
        const bx=f[i+8]-ax,by=f[i+9]-ay,bz=f[i+10]-az
        const hx=dy*bz-dz*by,hy=dz*bx-dx*bz,hz=dx*by-dy*bx
        const det=ex*hx+ey*hy+ez*hz
        if(Math.abs(det)<1e-8)continue
        const sx=ox-ax,sy=oy-ay,sz=oz-az
        const a=(sx*hx+sy*hy+sz*hz)/det
        if(a<0||a>1)continue
        const qx=sy*ez-sz*ey,qy=sz*ex-sx*ez,qz=sx*ey-sy*ex
        const b=(dx*qx+dy*qy+dz*qz)/det
        if(b<0||a+b>1)continue
        const dist=(bx*qx+by*qy+bz*qz)/det
        if(dist>startAt&&dist<nearest){
          nearest=dist
          const n=[ey*bz-ez*by,ez*bx-ex*bz,ex*by-ey*bx]
          const scale=Math.sign(det)/Math.hypot(...n)
          normal=n.map(a=>a*scale)
          material=vertices[16*p.first+(i-start)*4+15]
          target=p.first>=groundEnd?p:null
        }
      }
    }
    if(nearest===endAt)return null
    return {target,normal,material,x:ox+nearest*dx,y:oy+nearest*dy,z:oz+nearest*dz}
  }

  function damage(p,power){
    let state=changed.get(p)
    const src=original(p)
    if(!state){
      const bytes=src.slice()
      state={hp:100,bytes,points:new Float32Array(bytes.buffer)}
      changed.set(p,state)
    }
    if(!state.hp)return
    state.hp=Math.max(0,state.hp-power*(tree(p)?3:1))
    const {hp,bytes,points}=state
    const base=alt(p.x,p.z),scale=.45+.0055*hp
    let shiftX,shiftZ,centerX,centerZ,shrink
    for(let i=0;i<points.length;i+=4){
      const y=mesh[4*p.first+i+1]
      // Conserver les fondations enterrées. Les murs s'effondrent en gravats.
      if(hp)points[i+1]=y<=base?y:base+(y-base)*scale
      else{
        // Déplacer les triangles indépendamment pour briser la silhouette du toit.
        if(i%12===0){
          const angle=Math.sin(i+p.first)*540
          shiftX=Math.sin(angle)*1.6
          shiftZ=Math.cos(angle)*1.6
          centerX=(points[i]+points[i+4]+points[i+8])/3
          centerZ=(points[i+2]+points[i+6]+points[i+10])/3
          shrink=Math.min(.91,2.4/Math.hypot(centerX-points[i],centerZ-points[i+2]))
        }
        const x=points[i]=centerX+(points[i]-centerX)*shrink+shiftX
        const z=points[i+2]=centerZ+(points[i+2]-centerZ)*shrink+shiftZ
        points[i+1]=alt(x,z)+(y<base?-.3:.06+Math.abs(Math.sin(x*11+z*7+y)))
      }
      for(let j=4*i+12;j<4*i+15;j++)bytes[j]=src[j]*(.42+hp*.0058)
    }
    patch(p.first,bytes)
    return {part:p,hp,tree:tree(p)}
  }

  function strike(hit,power,radius=0){
    const results=[]
    for(const p of radius?chunks:[hit.target]){
      if(!p||p.first<groundEnd)continue
      let strength=power
      if(p!==hit.target){
        const gap=Math.hypot(p.x-hit.x,p.z-hit.z)-Math.min(p.r*.6,10)
        if(gap>=radius)continue
        strength=Math.ceil(power*Math.min(1,1-gap/radius))
      }
      const result=damage(p,strength)
      if(result)results.push(result)
    }
    return results
  }

  function reset(){
    for(const p of changed.keys())patch(p.first,original(p))
    changed.clear()
  }
  return {aim,segment,strike,reset,buildings,standing:p=>changed.get(p)?.hp!==0}
}
