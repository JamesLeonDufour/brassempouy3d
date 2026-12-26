export function acoustics(){
  let audio,noise,output,motor
  function enable(){
    if(!window.AudioContext)return false
    if(!audio){
      audio=new AudioContext()
      output=audio.createDynamicsCompressor()
      output.connect(audio.destination)
      noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
      const pcm=noise.getChannelData(0)
      for(let i=0;i<pcm.length;i++)pcm[i]=Math.random()*2-1
    }
    audio.resume()
    return true
  }
  function layer(duration,hz,level,delay=0,bass=false){
    if(!audio)return
    const t=audio.currentTime+delay,amp=audio.createGain()
    const src=bass?audio.createOscillator():audio.createBufferSource()
    if(bass){
      src.frequency.setValueAtTime(hz,t)
      src.frequency.exponentialRampToValueAtTime(36,t+duration)
      src.connect(amp)
    }else{
      const filter=audio.createBiquadFilter()
      src.buffer=noise
      filter.frequency.value=hz
      src.connect(filter).connect(amp)
    }
    amp.gain.setValueAtTime(level,t)
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration)
    amp.connect(output)
    src.start(t);src.stop(t+duration)
  }
  function engine(speed,jet=false){
    if(!audio)return
    if(!speed||motor?.jet!==jet){
      motor?.stop()
      motor=null
      if(!speed)return
    }
    if(!motor){
      const source=jet?audio.createBufferSource():audio.createOscillator()
      const gain=audio.createGain()
      let tone=source.frequency
      if(jet){
        source.buffer=noise
        source.loop=true
        const filter=audio.createBiquadFilter()
        tone=filter.frequency
        source.connect(filter).connect(gain)
      }else{
        source.type='triangle'
        source.connect(gain)
      }
      gain.gain.value=jet?.14:.075
      gain.connect(output)
      source.start()
      motor={jet,tone,stop:()=>source.stop()}
    }
    motor.tone.setTargetAtTime(jet?190+speed*2.7:35+speed*.52,audio.currentTime,.065)
  }
  function play(event){
    if(event==='load'){
      layer(.13,2900,.23);layer(.16,1450,.31,.16)
    }else if(event==='blast'){
      layer(.91,440,.95);layer(.75,105,.44,0,true);layer(.58,940,.29,.12)
    }else if(event==='glass'){
      layer(.4,7400,.16,.05)
    }else{
      layer(.19,[5200,3400,1100][event],.45)
      layer(event===0?.18:.36,event===0?178:118,.29,0,true)
      layer(.44,870,.23,.077)
      if(event===1)layer(.18,2300,.24,.31)
    }
  }
  return {enable,engine,play,close:()=>audio?.close()}
}

export function effects(reduced){
  let particles=[],stains=[]
  // Marques fixées sur le plan de la face touchée, masquées par la profondeur WebGL.
  function mark(hit){
    const [a,b,c]=hit.normal
    const u=Math.hypot(a,c)>.01?[c,0,-a]:[1,0,0]
    const len=Math.hypot(...u)
    const v=[b*u[2],c*u[0]-a*u[2],-b*u[0]]
    const ring=Array.from({length:8},(_,j)=>{
      const angle=Math.PI*j/4,r=(.042+Math.random()*.025)/len
      return [hit.x,hit.y,hit.z].map((x,i)=>x+hit.normal[i]*.012+r*(u[i]*Math.cos(angle)+v[i]*Math.sin(angle)))
    })
    stains.push({ring,target:hit.target})
    if(stains.length>52)stains.shift()
  }
  function burst(hit,blast,collapsed){
    if(hit.sky)return
    if(hit.target)stains=stains.filter(s=>s.target!==hit.target)
    if(!blast&&!collapsed)mark(hit)
    if(reduced)return
    const big=blast||collapsed
    const colors=hit.material===4?['#849858','#c6bd68']:hit.material===3?['#a5eaff','#f8ffff']:['#ffc560','#fff4c8']
    const count=big?26:6
    for(let i=0;i<count;i++){
      const a=i*2.4,s=(.3+Math.random())*(big?9:2),spark=i%3!==0
      particles.push({x:hit.x,y:hit.y,z:hit.z,age:0,spark,blast,
        vx:s*Math.sin(a),vy:s*(spark?1.5:.6),vz:s*Math.cos(a),
        life:(spark?.23:.53)*(big?2.45:1)*(.68+Math.random()*.55),
        color:colors[i%2],radius:big?3.7:.5})
    }
    if(particles.length>150)particles.splice(0,particles.length-150)
  }
  function advance(dt){
    particles=particles.filter(p=>{
      p.age+=dt
      p.x+=dt*p.vx;p.y+=dt*p.vy;p.z+=dt*p.vz
      if(p.spark)p.vy-=dt*22
      else {p.vx*=1-dt*3;p.vz*=1-dt*3}
      return p.age<p.life
    })
  }
  function draw(ctx,view,h){
    ctx.save()
    for(const p of particles){
      const [x,y,d]=view.project(p.x,p.y,p.z)
      if(d<.18)continue
      const t=p.age/p.life
      if(p.spark){
        const [u,v,z]=view.project(p.x-p.vx*.028,p.y-p.vy*.028,p.z-p.vz*.028)
        if(z<=0)continue
        ctx.globalAlpha=1-t*t
        ctx.strokeStyle=p.color;ctx.lineWidth=1.8
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
      }else{
        const r=Math.min(h*.45,p.radius*view.focal/d*(.22+t*1.6))
        const glow=p.blast&&t<.38
        const gradient=ctx.createRadialGradient(x,y,0,x,y,r)
        gradient.addColorStop(0,glow?'#fff39c':'#b8aa94')
        gradient.addColorStop(.46,glow?'#ff8b23':'#847e72')
        gradient.addColorStop(1,glow?'#e3420400':'#66564300')
        ctx.globalAlpha=(1-t)*(glow?.93:.54)
        ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,2*r,2*r)
      }
    }
    ctx.restore()
  }
  return {draw,advance,burst,marks:({face},scene)=>{
    for(const s of stains)if(!s.target||scene.standing(s.target))face(s.ring,0x42352b)
  },get active(){return particles.length>0},clear(){particles=[];stains=[]}}
}

export function reticle(ctx,x,y,gap,hit){
  ctx.save()
  ctx.translate(Math.round(x),Math.round(y))
  ctx.beginPath()
  for(let i=0;i<4;i++){
    ctx.moveTo(gap,0);ctx.lineTo(gap+8,0)
    ctx.rotate(Math.PI/2)
  }
  ctx.strokeStyle='#091e23bb';ctx.lineWidth=4;ctx.stroke()
  ctx.strokeStyle='#a5ffce';ctx.lineWidth=2;ctx.stroke()
  ctx.fillStyle='white';ctx.fillRect(-1,-1,2,2)
  if(hit>0){
    ctx.rotate(.785)
    ctx.beginPath()
    for(let i=0;i<4;i++){
      ctx.moveTo(8,0);ctx.lineTo(15,0);ctx.rotate(Math.PI/2)
    }
    ctx.strokeStyle='#ffb43c';ctx.stroke()
  }
  ctx.restore()
}
