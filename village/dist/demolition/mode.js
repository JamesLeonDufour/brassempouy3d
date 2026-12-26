import {walker} from './marche.js'
import {clamp} from '../terrain.js'
import {icon} from '../contenu.js'
import {destructible} from './impacts.js'

const weapons=[
  {name:'Fusil',type:'Automatique',delay:105,power:17,shape:'M2 12h16l4-3h7v3h15v2H29l-2 4h-4l-2-4h-5l-3 6H9l2-6-9 4z'},
  {name:'Pompe',type:'Dispersion',delay:540,power:12,shape:'M2 14l10-4h32v3H32v3H21v-3h-6L3 19z'},
  {name:'RPG',type:'Explosion',delay:890,power:150,shape:'M2 8l6 3h21l5-4 11 5-11 5-5-4h-7v6h-4v-6H8l-6 3z'}
]

export function adventure(root,data,alt,webgl,view,exit,light,draw){
  const scene=destructible(draw.editable(),alt,draw.patch)
  const life=new AbortController()
  const on=(el,event,fn)=>el.addEventListener(event,fn,{signal:life.signal})
  const get=id=>root.querySelector('#'+id)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  root.innerHTML=`
    <link rel="stylesheet" href="./demolition/mode.css">
    <div id="arena">
      <canvas id="fire"></canvas>
      <div id="score"><small>DESTRUCTION</small><strong id="count"></strong><span>Structures</span><span id="trees"></span></div>
      <div id="actions">
        <button id="sound" aria-label="Effets sonores" aria-pressed="false">Son</button>
        <button id="rebuild" aria-label="Reconstruire le village" title="Reconstruire le village"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/></svg><span>Reconstruire</span></button>
        <button id="leaveArena" aria-label="Quitter le mode destruction">${icon('close')}</button>
      </div>
      <button id="perspective" title="Changer de vue (V)">Survol</button>
      <div id="flight">
        <button id="nearer" aria-label="Zoom avant">${icon('plus')}</button>
        <button id="farther" aria-label="Zoom arrière">${icon('minus')}</button>
        <button id="turn" aria-label="Tourner la vue">↻</button>
        <button id="next" title="Viser la structure suivante (N)" aria-label="Structure suivante">${icon('locate')}</button>
      </div>
      <div id="pilot" aria-label="Glisser pour se déplacer"><i></i></div>
      <div id="loadout">
        <div id="feedback" role="status"></div>
        <div id="weapons">${weapons.map((w,i)=>`<button data-weapon="${i}"><svg aria-hidden="true" viewBox="0 0 46 24"><path d="${w.shape}"/></svg><b>${w.name}</b><small>${i+1} · ${w.type}</small></button>`).join('')}</div>
        <div id="guide">ZQSD ou flèches · Clic pour tirer · Clic droit glissé pour tourner</div>
      </div>
    </div>`
  const canvas=get('fire'),ctx=canvas.getContext('2d')
  const buttons=[...root.querySelectorAll('[data-weapon]')]
  const player=walker(data,alt,scene,reduced)
  const drone={x:-14,z:-3,lift:10,d:112,pitch:.76,yaw:-.58,walk:false}
  let onFoot=true,cam=player.camera
  function updateView(){
    actor.effects=!onFoot
    view(onFoot?player.view():drone)
  }
  function perspective(){
    stop()
    if(onFoot)Object.assign(drone,{x:player.pos[0],z:player.pos[1],yaw:cam.yaw})
    onFoot=!onFoot
    cam=onFoot?player.camera:drone
    get('perspective').textContent=onFoot?'Survol':'À pied'
    get('next').hidden=onFoot
    get('arena').classList.toggle('walking',onFoot)
    projection=null
    updateView()
  }
  get('next').hidden=true
  get('arena').classList.add('walking')
  get('perspective').onclick=perspective
  const keys=new Set(),fragments=[],traces=[]
  let projection,w,h,frame=0,last=0,weapon=2,cooldown=0,rocket=null,dirty=false
  let touchTimer
  let destroyed=0,trees=0,aim=null,drag=null,stick=null,audio=null,sound=false
  let dx=0,dz=0,shadowTime=0,messageTimer
  function report(msg){
    get('feedback').textContent=msg
    clearTimeout(messageTimer)
    messageTimer=setTimeout(()=>{get('feedback').textContent=''},1550)
  }
  function score(){
    get('count').textContent=destroyed+' / '+scene.buildings.length
    get('trees').textContent=trees+' arbre'+(trees===1?'':'s')
    if(destroyed===scene.buildings.length)report('Village rasé !')
  }
  function select(index){
    weapon=index
    updateView()
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
  }
  buttons.forEach((b,i)=>b.onclick=()=>select(i))
  get('sound').onclick=()=>{
    if(!audio)audio=new AudioContext()
    audio.resume()
    sound=!sound
    get('sound').setAttribute('aria-pressed',String(sound))
    if(sound)bang(.08,900)
  }
  function bang(duration,frequency){
    if(!sound)return
    const noise=audio.createBuffer(1,Math.ceil(duration*audio.sampleRate),audio.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*(1-i/samples.length)**3*.45
    const src=audio.createBufferSource(),filter=audio.createBiquadFilter()
    src.buffer=noise
    filter.frequency.value=frequency
    src.connect(filter).connect(audio.destination)
    src.start()
  }
  function burst(hit,large){
    if(reduced)return
    const n=large?36:6
    for(let i=0;i<n;i++){
      const a=Math.random()*6.28,s=(large?17:5)*Math.random()
      fragments.push({x:hit.x,y:hit.y,z:hit.z,vx:s*Math.sin(a),vz:s*Math.cos(a),
        vy:Math.random()*(large?16:6),size:(large?.86:.33)*(.3+Math.random()),age:0,
        color:[0x76402b,0xffcb65,0x6a5741,0xdb8651][i%4]})
    }
  }
  function actor(tools){
    if(onFoot)player.draw(tools,weapon)
    const {box,frustum}=tools
    for(const f of fragments){
      const size=f.size*(1-f.age/1.3)
      box(f.x,f.z,f.y,size,size*.8,size*.75,f.color,f.age*7,f.age<.14?6:1)
    }
    if(rocket){
      const {x,y,z}=rocket.pos
      frustum(x,z,y,.32,.2,.6,6,0xffca44,0,6)
    }
  }
  function impact(hit,gun,origin){
    if(hit.sky){
      traces.push({hit,origin,life:.14,large:false})
      return
    }
    const hits=scene.strike(hit,weapons[gun].power,gun===2?24:0)
    const fallen=hits.filter(r=>!r.hp)
    if(gun===2)bang(.9,300)
    burst(hit,gun===2||fallen.length)
    traces.push({hit,origin,life:gun===2?.46:.14,large:gun===2})
    if(!hits.length)return
    dirty=true
    for(const r of fallen){
      if(r.tree)trees++
      else destroyed++
    }
    if(fallen.length){
      player.refresh()
      report(fallen.length>1?'× '+fallen.length+' · En chaîne':fallen[0].tree?'Arbre abattu':'Structure détruite')
      score()
    }else report('Solidité · '+hits[0].hp+' %')
  }
  function fire(x,y,now){
    if(!projection||now<cooldown)return
    cooldown=now+weapons[weapon].delay
    bang([.14,.36,.25][weapon],[1450,680,510][weapon])
    if(!reduced)buttons[weapon].animate([{boxShadow:'inset 0 -5px #f07c36'},{boxShadow:'inset 0 0 transparent'}],weapons[weapon].delay)
    const {focal,pos,d,back,up,right}=projection
    const u=(x-w/2)/focal,v=(h/2-y)/focal
    const shoulder=onFoot?player.shoulder():null
    let origin
    for(let i=0;i<(weapon===1?9:1);i++){
      const angle=i*Math.PI/4,r=i?.008+.003*(i%3):0
      const hit=scene.aim(projection,u+Math.cos(angle)*r,v+Math.sin(angle)*r,shoulder)
      if(!hit)continue
      if(!origin&&onFoot)origin=player.shoot(hit,weapon)
      if(weapon===2&&!reduced){
        origin??=pos.map((p,j)=>p+back[j]*(d-6)-up[j]*1.8+right[j]*1.1)
        rocket={origin,hit,start:now,pos:{x:origin[0],y:origin[1],z:origin[2]}}
      }else impact(hit,weapon,origin)
    }
    request()
  }
  function overlay(p,width,height){
    projection=p;w=width;h=height
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    ctx.clearRect(0,0,w,h)
    if(onFoot){
      ctx.beginPath()
      ctx.arc(w/2,h/2,5,0,Math.PI*2)
      ctx.strokeStyle='#132421aa';ctx.lineWidth=4;ctx.stroke()
      ctx.strokeStyle='#fff9df';ctx.lineWidth=2;ctx.stroke()
    }
    for(const {hit,origin,life,large} of traces){
      const [x,y,depth]=p.project(hit.x,hit.y,hit.z)
      if(depth<1)continue
      const alpha=life/(large?.46:.14)
      ctx.globalAlpha=alpha
      ctx.strokeStyle='#ffdc7f'
      ctx.lineWidth=large?4:1.6
      ctx.beginPath()
      if(!large&&!reduced){
        const [u,v]=origin?p.project(...origin):[w*.68,h]
        ctx.moveTo(u,v);ctx.lineTo(x,y)
      }
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x,y,large?Math.min(250,18*p.focal/depth)*(1-alpha*.85):6,0,Math.PI*2)
      ctx.stroke()
      ctx.fillStyle=large?'#ff8b3344':'#fffad4'
      ctx.fill()
    }
    ctx.globalAlpha=1
    if(rocket){
      const {x,y,z}=rocket.pos
      const [X,Y,depth]=p.project(x,y,z)
      if(depth>0){
        ctx.beginPath()
        ctx.moveTo(X,Y)
        const [u,v]=p.project(...rocket.origin)
        ctx.lineTo(X+(u-X)*.26,Y+(v-Y)*.26)
        ctx.strokeStyle='#fff0c8ba';ctx.lineWidth=4;ctx.stroke()
      }
    }
  }
  function request(){
    if(!frame)frame=requestAnimationFrame(tick)
  }
  function tick(now){
    frame=0
    const dt=last?Math.min(.09,(now-last)/1000):.016
    last=now
    const down=(...list)=>Number(list.some(k=>keys.has(k)))
    const side=dx+down('d','ArrowRight')-down('q','a','ArrowLeft')
    const forward=dz+down('s','ArrowDown')-down('z','w','ArrowUp')
    if(onFoot||player.firing)player.move(onFoot?side:0,onFoot?forward:0,dt)
    if(!onFoot){
      const speed=cam.d*.46*dt/Math.max(1,Math.hypot(side,forward))
      const c=Math.cos(cam.yaw),s=Math.sin(cam.yaw)
      cam.x=clamp(cam.x+speed*(side*c+forward*s),-3300,3300)
      cam.z=clamp(cam.z+speed*(forward*c-side*s),-3300,3300)
    }
    if(rocket){
      const t=clamp((now-rocket.start)/330,0,1)
      const {origin,hit,pos}=rocket
      for(const [i,k] of ['x','y','z'].entries())pos[k]=origin[i]*(1-t)+hit[k]*t
      pos.y+=t*(1-t)*(onFoot?1:9)
      if(t===1){rocket=null;impact(hit,2,origin)}
    }
    if(aim)fire(aim.x,aim.y,now)
    else if(projection&&keys.has(' '))fire(w/2,h/2,now)
    for(let i=fragments.length-1;i>=0;i--){
      const f=fragments[i]
      f.x+=f.vx*dt;f.z+=f.vz*dt;f.y+=f.vy*dt;f.vy-=26*dt;f.age+=dt
      if(f.age>=1.28||f.y<alt(f.x,f.z))fragments.splice(i,1)
    }
    for(let i=traces.length-1;i>=0;i--)if((traces[i].life-=dt)<=0)traces.splice(i,1)
    if(dirty&&now>=shadowTime){
      draw.shadows()
      shadowTime=now+400
      dirty=false
    }
    updateView()
    if(player.firing||aim||keys.size||dx||dz||rocket||fragments.length||traces.length||dirty)request()
    else last=0
  }
  function zoom(factor){
    cam.d=onFoot?clamp(cam.d*factor,7.5,26):clamp(cam.d*factor,55,600)
    updateView()
  }
  let previousTarget=null
  function next(){
    let nearest=Infinity,choice
    for(const p of scene.buildings){
      const distance=Math.hypot(p.x-cam.x,p.z-cam.z)
      if(scene.standing(p)&&distance<nearest&&p!==previousTarget){choice=p;nearest=distance}
    }
    if(!choice&&previousTarget&&scene.standing(previousTarget))choice=previousTarget
    if(choice){
      previousTarget=choice
      Object.assign(cam,{x:choice.x,z:choice.z,lift:choice.y-alt(choice.x,choice.z)+2,pitch:1.04,d:Math.max(85,choice.r*4)})
      updateView()
    }
  }
  get('next').onclick=next
  get('nearer').onclick=()=>zoom(.8)
  get('farther').onclick=()=>zoom(1.25)
  get('turn').onclick=()=>{cam.yaw+=Math.PI/4;updateView()}
  on(canvas,'wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*.0015,-.4,.4)))})
  on(canvas,'contextmenu',e=>e.preventDefault())
  on(canvas,'pointerdown',e=>{
    if(aim||drag)return
    canvas.setPointerCapture(e.pointerId)
    const p={id:e.pointerId,x:e.clientX,y:e.clientY}
    if(e.pointerType==='touch'&&onFoot){
      drag={...p,tap:true}
      touchTimer=setTimeout(()=>{
        if(!drag?.tap)return
        aim=drag
        drag=null
        request()
      },230)
    }
    else if(e.button===2||e.shiftKey)drag=p
    else{
      aim=p
      fire(p.x,p.y,performance.now())
      request()
    }
  })
  on(canvas,'pointermove',e=>{
    if(drag?.id===e.pointerId){
      if(drag.tap&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return
      clearTimeout(touchTimer)
      drag.tap=false
      cam.yaw+=(e.clientX-drag.x)*.006
      cam.pitch=clamp(cam.pitch+(e.clientY-drag.y)*.006,onFoot?-.25:.55,onFoot?.94:1.53)
      drag.x=e.clientX;drag.y=e.clientY
      updateView()
    }
    if(aim?.id===e.pointerId){aim.x=e.clientX;aim.y=e.clientY}
  })
  function release(e){
    if(aim?.id===e.pointerId)aim=null
    if(drag?.id===e.pointerId){
      clearTimeout(touchTimer)
      if(drag.tap&&e.type==='pointerup')fire(e.clientX,e.clientY,performance.now())
      drag=null
    }
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])on(canvas,name,release)
  const pilot=get('pilot')
  function steer(e){
    if(stick!==e.pointerId)return
    const rect=pilot.getBoundingClientRect()
    const x=e.clientX-rect.x-rect.width/2,z=e.clientY-rect.y-rect.height/2
    const r=Math.max(rect.width*.32,Math.hypot(x,z))
    dx=x/r;dz=z/r
    pilot.firstElementChild.style.transform='translate('+dx*24+'px,'+dz*24+'px)'
    request()
  }
  function center(){
    stick=null;dx=dz=0
    pilot.firstElementChild.style.transform=''
  }
  on(pilot,'pointerdown',e=>{
    stick=e.pointerId
    pilot.setPointerCapture(stick)
    steer(e)
  })
  on(pilot,'pointermove',steer)
  on(pilot,'lostpointercapture',e=>{if(stick===e.pointerId)center()})
  function stop(){
    clearTimeout(touchTimer)
    keys.clear()
    aim=drag=null
    center()
  }
  on(window,'blur',stop)
  const keyOf=e=>e.key.length===1?e.key.toLowerCase():e.key
  on(window,'keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return
    const k=keyOf(e)
    if(k==='Escape'){quit();return}
    if(k==='n'&&!e.repeat&&!onFoot)next()
    if(k==='v'&&!e.repeat)perspective()
    if(k==='+'||k==='=')zoom(.85)
    if(k==='-')zoom(1.18)
    if(/^Digit[123]$/.test(e.code))select(Number(e.code.at(-1))-1)
    if(k===' '&&e.target.matches('button:focus-visible'))return
    if(['z','w','q','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(k)){
      e.preventDefault()
      keys.add(k)
      request()
    }
  })
  on(window,'keyup',e=>keys.delete(keyOf(e)))
  function reset(){
    stop()
    rocket=previousTarget=null
    traces.length=fragments.length=0
    destroyed=trees=cooldown=0
    scene.reset()
    player.refresh()
    draw.shadows()
    dirty=false
    score()
    report('Village reconstruit')
    request()
  }
  function quit(){
    stop()
    clearTimeout(messageTimer)
    life.abort()
    cancelAnimationFrame(frame)
    audio?.close()
    scene.reset()
    draw.shadows()
    root.replaceChildren()
    exit()
  }
  get('rebuild').onclick=reset
  get('leaveArena').onclick=quit
  select(0)
  score()
  report(matchMedia('(pointer:coarse)').matches?'Glisse pour tourner · Touche pour tirer':'Clique pour tirer · V pour survoler')
  return {route:'destruction',actor,overlay,quit,light:0}
}
