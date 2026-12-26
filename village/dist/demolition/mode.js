import {flight} from './vol.js'
import {walker} from './marche.js'
import {clamp} from '../terrain.js'
import {icon} from '../contenu.js'
import {destructible} from './impacts.js'
import {weapons,arsenal,hands} from './arsenal.js'
import {effects,acoustics,reticle} from './effets.js'

export function adventure(root,data,alt,webgl,view,exit,light,draw,initial=0,address){
  const scene=destructible(draw.editable(),alt,draw.patch)
  const life=new AbortController()
  const on=(el,event,fn)=>el.addEventListener(event,fn,{signal:life.signal})
  const get=id=>root.querySelector('#'+id)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const touch=matchMedia('(pointer:coarse)').matches
  const fx=effects(reduced),audio=acoustics(),kit=arsenal()
  const player=walker(data,alt,scene,reduced)
  const plane=flight(alt,scene,reduced)
  const drone={x:0,z:0,lift:10,d:112,pitch:.76,yaw:0,walk:false}
  const keys=new Set(),fragments=[],traces=[]
  let projection,w,h,frame=0,last=0,weapon=0,rocket=null,dirty=false
  let destroyed=0,trees=0,aim=null,drag=null,stick=null,sound=false
  let dx=0,dz=0,shadowTime=0,messageTimer,touchTimer,lockUnavailable=false
  let mode=0,cam=player.camera,kick=0,focus=0,steady=false,hitTime=0
  let sway=0,trigger=null,lightTime=0,lightPos=null,flashTime=0,loading=0
  let jump=0,velocity=0,crouch=0,day=light,scale=1
  const fps=()=>mode===0,walking=()=>mode<2,flying=()=>mode===3
  const locked=()=>document.pointerLockElement===canvas
  const moving=()=>dx||dz||['a','d','w','s','z','q','ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].some(k=>keys.has(k))
  root.innerHTML=`
    <link rel="stylesheet" href="./demolition/mode.css">
    <div id="arena">
      <canvas id="fire"></canvas>
      <div id="score"><small>DESTRUCTION</small><strong id="count"></strong><span>Structures</span><span id="trees"></span></div>
      <div id="actions">
        <button id="sunGame" aria-label="Changer la lumière (L)" title="Lumière (L)"></button>
        <button id="sound" aria-label="Effets sonores (M)" aria-pressed="false" title="Son (M)">Son</button>
        <button id="rebuild" aria-label="Reconstruire le village" title="Reconstruire le village"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/></svg></button>
        <button id="leaveArena" aria-label="Quitter le mode destruction" title="Quitter">${icon('close')}</button>
      </div>
      <div id="angles" role="group" aria-label="Caméra (V)">
        ${['FPS','Personnage','Survol','Spitfire'].map((name,i)=>`<button data-angle="${i}">${name}</button>`).join('')}
      </div>
      <div id="flight">
        <button id="nearer" aria-label="Zoom avant">${icon('plus')}</button>
        <button id="farther" aria-label="Zoom arrière">${icon('minus')}</button>
        <button id="turn" aria-label="Tourner la vue">↻</button>
        <button id="next" title="Structure suivante (N)" aria-label="Structure suivante">${icon('locate')}</button>
      </div>
      <div id="pilot" aria-label="Glisser pour se déplacer"><i></i></div>
      <button id="steady" title="Visée précise" aria-label="Visée précise" aria-pressed="false">${icon('locate')}</button>
      <button id="shoot" aria-label="Tirer">TIR</button>
      <button id="clearView" title="Masquer ou afficher les commandes (H)" aria-label="Masquer les commandes" aria-pressed="false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/></svg>
      </button>
      <div id="cockpit">
        <button id="cameraPlane" title="Changer de vue (C)" aria-label="Changer de vue (C)"></button>
        <span id="altitude"></span><button id="airspeed" title="Accélérer (Maj)" aria-pressed="false"></button>
        <button id="approach" title="Revenir au village (R)">Retour</button>
      </div>
      <button id="bomb" title="Lâcher une bombe (B)" aria-label="Lâcher une bombe">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 2h5l2 3 2-3h5l-4 6c5 7 0 14-3 14s-8-7-3-14z"/></svg><span>Bombe</span>
      </button>
      <button id="ammo" title="Recharger (R)"><strong></strong><span></span><small></small><i></i></button>
      <div id="feedback" role="status"></div>
      <div id="loadout">
        <div id="weapons">${weapons.map((gun,i)=>`<button data-weapon="${i}" title="${gun.type}"><svg aria-hidden="true" viewBox="0 0 46 24"><path d="${gun.shape}"/></svg><b>${gun.name}</b><small>${i+1}</small></button>`).join('')}</div>
        <div id="guide"></div>
      </div>
    </div>`
  const canvas=get('fire'),ctx=canvas.getContext('2d')
  const buttons=[...root.querySelectorAll('[data-weapon]')]
  const angles=[...root.querySelectorAll('[data-angle]')]
  function report(msg){
    get('feedback').textContent=msg
    clearTimeout(messageTimer)
    messageTimer=setTimeout(()=>{get('feedback').textContent=''},1450)
  }
  function guide(){
    get('guide').textContent=flying()?'Flèches pour piloter · Glisser pour regarder · C vue · Espace tir · B bombe · H paysage':fps()?(locked()?'Souris · Clic droit pour viser · R recharger · Échap libérer':'Clic pour viser à la souris · ZQSD marcher · V caméra'):
      'ZQSD ou flèches · Clic pour tirer · Clic droit glissé pour tourner'
  }
  function score(){
    get('count').textContent=destroyed+' / '+scene.buildings.length
    get('trees').textContent=trees+' arbre'+(trees===1?'':'s')
    if(destroyed===scene.buildings.length)report('Village rasé !')
  }
  function ammo(){
    const el=get('ammo')
    el.querySelector('strong').textContent=String(kit.ammo[weapon]).padStart(2,'0')
    el.querySelector('span').textContent='/ '+weapons[weapon].capacity
    el.querySelector('small').textContent=kit.reloading?'Recharge…':'R · Recharger'
    el.classList.toggle('low',!kit.ammo[weapon])
    el.classList.toggle('loading',kit.reloading)
  }
  function reload(now){
    if(kit.reload(now)){
      if(sound)audio.play('load')
      ammo()
      request()
    }
  }
  function select(index){
    if(index!==weapon){aim=trigger=null;kick=loading=0}
    kit.select(index)
    weapon=index
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
    ammo()
    updateView()
  }
  buttons.forEach((b,i)=>b.onclick=()=>select(i))
  get('ammo').onclick=()=>reload(performance.now())
  get('sound').onclick=()=>{
    sound=!sound&&audio.enable()
    audio.engine(sound&&flying()?plane.speed:0)
    get('sound').setAttribute('aria-pressed',String(sound))
    if(sound)audio.play('load')
  }
  function lighting(value){
    day=value
    get('sunGame').innerHTML=icon(['sun','sunset','moon'][day])
    updateView()
  }
  get('sunGame').onclick=()=>lighting((day+1)%3)
  function precise(on){
    steady=on
    get('steady').setAttribute('aria-pressed',String(on))
    request()
  }
  get('steady').onclick=()=>precise(!steady)
  function updateView(){
    actor.effects=!walking()
    actor.hands=fps()?tools=>hands(tools,weapon,focus,kick,loading,reduced?0:player.step*(1-focus),sway,Math.min(1.45,innerHeight/innerWidth)):null
    if(flying())return view(plane.view(innerWidth,innerHeight))
    if(fps()){
      const [x,z]=player.pos
      view({x,z,d:0,walk:true,lift:1.63+jump-.52*crouch+(reduced?0:Math.abs(player.step)*.035),
        pitch:cam.pitch-kick*weapons[weapon].kick,yaw:cam.yaw,zoom:scale*(1+.58*focus)})
    }else view(walking()?player.view():drone)
  }
  function perspective(i,init=false){
    stop()
    if(locked())document.exitPointerLock()
    if(i===2&&walking())Object.assign(drone,{x:player.pos[0],z:player.pos[1],yaw:cam.yaw})
    if(i===3&&!flying())resetFlight()
    mode=i
    if(!flying())panorama(false)
    audio.engine(sound&&flying()?plane.speed:0)
    if(flying()){
      instruments()
      request()
    }
    cam=walking()?player.camera:drone
    if(mode===1)cam.pitch=clamp(cam.pitch,-.2,.95)
    angles.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===mode)))
    get('next').hidden=mode!==2
    get('arena').classList.toggle('flying',flying())
    get('arena').classList.toggle('fps',fps())
    get('steady').hidden=!fps()
    get('shoot').hidden=!fps()&&!flying()
    projection=null
    guide()
    updateView()
    if(!init)address()
  }
  angles.forEach((b,i)=>b.onclick=()=>perspective(i))
  const boost=get('airspeed'),cameraPlane=get('cameraPlane'),clearView=get('clearView')
  function panorama(active){
    get('arena').classList.toggle('panorama',active)
    clearView.setAttribute('aria-pressed',String(active))
    clearView.setAttribute('aria-label',active?'Afficher les commandes':'Masquer les commandes')
    if(active)center()
  }
  clearView.onclick=()=>panorama(clearView.getAttribute('aria-pressed')!=='true')
  cameraPlane.onclick=()=>{
    plane.change()
    instruments()
    updateView()
  }
  boost.onclick=()=>boost.setAttribute('aria-pressed',String(boost.getAttribute('aria-pressed')!=='true'))
  function instruments(){
    const display=(el,text)=>{if(el.textContent!==text)el.textContent=text}
    display(cameraPlane,plane.camera)
    display(get('altitude'),plane.altitude+' m')
    display(boost,plane.returning?'Demi-tour':plane.speed+' km/h')
    const button=get('bomb')
    button.disabled=plane.remaining>0
    display(button.querySelector('span'),plane.remaining?plane.remaining.toFixed(1)+' s':'Bombe')
  }
  function drop(){
    if(!flying()||!plane.drop())return
    if(sound)audio.play('load')
    instruments()
  }
  function resetFlight(){
    plane.reset()
    boost.setAttribute('aria-pressed','false')
  }
  function approach(){
    resetFlight()
    instruments()
    updateView()
  }
  get('bomb').onclick=drop
  get('approach').onclick=approach
  function burst(hit,large){
    if(reduced)return
    const n=large?44:4
    for(let i=0;i<n;i++){
      const a=Math.random()*6.28,s=(large?16:4)*Math.random()
      fragments.push({x:hit.x,y:hit.y,z:hit.z,vx:s*Math.sin(a),vz:s*Math.cos(a),
        vy:Math.random()*(large?16:5),size:(large?.76:.16)*(.3+Math.random()),age:0,
        color:(hit.material===4?[0x486144,0x829642,0x755433,0x496341]:[0x76402b,0xffcb65,0x6a5741,0xdb8651])[i%4]})
    }
  }
  function actor(tools){
    if(flying())plane.draw(tools)
    if(mode===1)player.draw(tools,weapon)
    fx.marks(tools,scene)
    for(const f of fragments){
      const size=f.size*(1-f.age/1.3)
      tools.box(f.x,f.z,f.y,size,size*.8,size*.75,f.color,f.age*7,f.age<.14?6:1)
    }
    if(rocket){
      const {x,y,z}=rocket.pos
      tools.frustum(x,z,y,.15,.08,.28,6,0xffca44,0,6)
    }
  }
  function impact(hit,gun,origin,pellets=1){
    if(!hit.sky){
      const hits=scene.strike(hit,weapons[gun].power*pellets,gun===2?24:0)
      const fallen=hits.filter(r=>!r.hp)
      if(sound&&gun===2)audio.play('blast')
      else if(sound&&hit.material===3)audio.play('glass')
      fx.burst(hit,gun===2,fallen.length)
      burst(hit,gun===2||fallen.length)
      if(gun===2&&!reduced){lightTime=.32;lightPos=[hit.x,hit.y,hit.z]}
      if(hits.length){
        hitTime=.19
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
    }
    traces.push({hit,origin,life:gun===2?.38:.13,large:gun===2})
  }
  function fire(x,y,now){
    if(!projection)return
    if(flying()){
      const shot=plane.fire(projection,(x-w/2)/projection.focal,(h/2-y)/projection.focal)
      if(!shot)return
      if(sound)audio.play(0)
      impact(shot.hit,0,shot.origin,2)
      return
    }
    const spread=kit.spread(now,moving(),focus>.5||crouch>.5)
    if(!kit.fire(now))return
    if(sound)audio.play(weapon)
    const {focal,pos,d,back,up,right}=projection
    const u=(x-w/2)/focal+(Math.random()-.5)*spread
    const v=(h/2-y)/focal+(Math.random()-.5)*spread
    const shoulder=walking()?player.shoulder():null
    const groups=new Map()
    let origin
    // Les plombs rencontrent tous la scène avant le premier effondrement.
    for(let i=0;i<(weapon===1?9:1);i++){
      const angle=i*Math.PI/4,r=i?(.012+.02*Math.random())*(1-focus*.45):0
      const hit=scene.aim(projection,u+Math.cos(angle)*r,v+Math.sin(angle)*r,shoulder)
      if(!hit)continue
      if(!origin){
        if(fps())origin=pos.map((p,j)=>p-back[j]*.64+right[j]*.14*(1-focus)-up[j]*.1)
        else if(walking())origin=player.shoot(hit,weapon)
        else origin=pos.map((p,j)=>p+back[j]*(d-6)-up[j]*1.8+right[j]*1.1)
      }
      if(weapon===2&&!reduced){
        const distance=Math.hypot(hit.x-origin[0],hit.y-origin[1],hit.z-origin[2])
        rocket={origin,hit,start:now,duration:clamp(distance*7,140,600),pos:{x:origin[0],y:origin[1],z:origin[2]}}
      }else if(hit.target&&groups.has(hit.target)){
        groups.get(hit.target).pellets++
        traces.push({hit,origin,life:.13,large:false})
      }else groups.set(hit.target||hit,{hit,pellets:1})
    }
    if(!reduced){
      kick=1;flashTime=.085
      if(origin&&walking()){lightPos=origin;lightTime=.095}
    }
    for(const {hit,pellets} of groups.values())impact(hit,weapon,origin,pellets)
    ammo()
    if(!kit.ammo[weapon])reload(now)
    request()
  }
  function overlay(p,width,height){
    projection=p;w=width;h=height
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    ctx.clearRect(0,0,w,h)
    fx.draw(ctx,p,h)
    const muzzleX=w/2+Math.min(w*.18,h*.16)*(1-focus)
    const muzzleY=h*(.56+.04*(1-focus))
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    for(const {hit,origin,life,large} of traces){
      const [x,y,depth]=p.project(hit.x,hit.y,hit.z)
      if(depth<.1)continue
      const alpha=life/(large?.38:.13)
      ctx.globalAlpha=alpha
      if(!large&&!reduced){
        const [u,v,z]=fps()?[muzzleX,muzzleY,1]:p.project(...origin)
        if(z>.1){
          const trail=ctx.createLinearGradient(u,v,x,y)
          trail.addColorStop(0,'#ffb23a00');trail.addColorStop(1,'#ffde82')
          ctx.strokeStyle=trail;ctx.lineWidth=1.6
          ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(x,y);ctx.stroke()
        }
      }
      if(!hit.sky&&large&&!reduced){
        ctx.strokeStyle='#ffae48';ctx.lineWidth=2
        ctx.beginPath();ctx.arc(x,y,Math.min(h*.42,12*p.focal/depth)*(1-alpha*.88),0,Math.PI*2);ctx.stroke()
      }
    }
    ctx.globalAlpha=1
    if(rocket){
      const {x,y,z}=rocket.pos
      const [X,Y,depth]=p.project(x,y,z)
      if(depth>.1){
        const [u,v]=fps()?[muzzleX,muzzleY]:p.project(...rocket.origin)
        ctx.beginPath();ctx.moveTo(X,Y);ctx.lineTo(X+(u-X)*.26,Y+(v-Y)*.26)
        ctx.strokeStyle='#fff0c8ba';ctx.lineWidth=4;ctx.stroke()
      }
    }
    if(fps()&&flashTime>0){
      const r=h*.14*flashTime/.085
      const gradient=ctx.createRadialGradient(muzzleX,muzzleY,0,muzzleX,muzzleY,r)
      gradient.addColorStop(0,'#fff9b3');gradient.addColorStop(.24,'#ff9b37aa');gradient.addColorStop(1,'#ff6e0000')
      ctx.fillStyle=gradient;ctx.fillRect(muzzleX-r,muzzleY-r,r*2,r*2)
    }
    ctx.restore()
    if(flying()&&clearView.getAttribute('aria-pressed')!=='true'){
      plane.marker(ctx,p)
      reticle(ctx,aim?.x??w/2,aim?.y??h*plane.sight,7,hitTime)
    }
    if(walking()){
      const gap=5+kick*9+kit.spread(performance.now(),moving(),focus>.5)*p.focal*.5
      reticle(ctx,w/2,h/2,gap,hitTime)
    }
  }
  function request(){
    if(!frame)frame=requestAnimationFrame(tick)
  }
  function tick(now){
    frame=0
    const dt=last?clamp((now-last)/1000,.001,.09):.016
    last=now
    const down=(...list)=>Number(list.some(k=>keys.has(k)))
    const side=dx+down('d','ArrowRight')-down('q','a','ArrowLeft')
    const forward=dz+down('s','ArrowDown')-down('z','w','ArrowUp')
    const targetFocus=Number(steady&&!kit.reloading)
    focus+=clamp(targetFocus-focus,-dt*7,dt*7)
    const low=down('c')
    crouch+=clamp(low-crouch,-dt*6,dt*6)
    if(jump||velocity){
      velocity-=dt*16
      jump=Math.max(0,jump+velocity*dt)
      if(!jump)velocity=0
    }
    kick=Math.max(0,kick-dt*6)
    flashTime=Math.max(0,flashTime-dt)
    hitTime=Math.max(0,hitTime-dt)
    lightTime=Math.max(0,lightTime-dt)
    sway=Math.abs(sway)<.01?0:sway*Math.exp(-dt*12)
    if(kit.update(now)){
      if(sound)audio.play('load')
      ammo()
    }
    loading=kit.progress(now)
    get('ammo').style.setProperty('--progress',loading)
    if(walking()||player.firing){
      const speed=low||steady?2.45:down('Shift')?8:5.5
      player.move(walking()?side:0,walking()?forward:0,dt,speed)
    }
    if(flying()){
      const hit=plane.advance(dt,side,-forward,down('Shift')||boost.getAttribute('aria-pressed')==='true')
      if(hit)impact(hit,2,null)
      if(sound&&!document.hidden)audio.engine(plane.speed)
      instruments()
    }else if(mode===2){
      const speed=cam.d*.46*dt/Math.max(1,Math.hypot(side,forward))
      const c=Math.cos(cam.yaw),s=Math.sin(cam.yaw)
      cam.x=clamp(cam.x+speed*(side*c+forward*s),-3300,3300)
      cam.z=clamp(cam.z+speed*(forward*c-side*s),-3300,3300)
    }
    fx.advance(dt)
    for(let i=fragments.length-1;i>=0;i--){
      const f=fragments[i]
      f.x+=f.vx*dt;f.z+=f.vz*dt;f.y+=f.vy*dt;f.vy-=26*dt;f.age+=dt
      if(f.age>=1.28||f.y<alt(f.x,f.z))fragments.splice(i,1)
    }
    for(let i=traces.length-1;i>=0;i--)if((traces[i].life-=dt)<=0)traces.splice(i,1)
    if(rocket){
      const t=clamp((now-rocket.start)/rocket.duration,0,1)
      const {origin,hit,pos}=rocket
      for(const [i,k] of ['x','y','z'].entries())pos[k]=origin[i]*(1-t)+hit[k]*t
      pos.y+=t*(1-t)*(walking()?1:9)
      if(t===1){rocket=null;impact(hit,2,origin)}
    }
    if(aim)fire(aim.x,aim.y,now)
    else if(projection&&(trigger!==null||(!fps()&&keys.has(' '))))fire(w/2,flying()?h*plane.sight:h/2,now)
    if(dirty&&now>=shadowTime){
      draw.shadows()
      shadowTime=now+450
      dirty=false
    }
    actor.flash=lightTime&&lightPos?[...lightPos,lightTime*38]:null
    updateView()
    if(flying()||kit.spread(now,false,false)>0||player.firing||aim||trigger!==null||keys.size||dx||dz||rocket||fragments.length||traces.length||
       dirty||fx.active||kit.reloading||kick||hitTime||lightTime||jump||sway||focus!==targetFocus||crouch!==low)request()
    else last=0
  }
  function zoom(factor){
    if(flying())return plane.zoom(factor)
    if(fps())scale=clamp(scale/factor,.85,1.65)
    else cam.d=walking()?clamp(cam.d*factor,7.5,26):clamp(cam.d*factor,55,600)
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
  on(canvas,'wheel',e=>{
    e.preventDefault()
    if(fps())select((weapon+(e.deltaY>0?1:2))%3)
    else zoom(Math.exp(clamp(e.deltaY*.0015,-.4,.4)))
  })
  function look(x,y){
    if(flying())return plane.orbit(x*6/innerWidth,y*2.7/innerHeight)
    const speed=fps()?.003/(1+focus*.68):.006
    cam.yaw+=x*speed
    cam.pitch=clamp(cam.pitch+y*speed,fps()?-1.42:walking()?-.25:.55,fps()?1.42:walking()?.94:1.53)
    if(!reduced)sway=clamp(x*.05,-1,1)
    updateView()
    request()
  }
  function pull(id){
    trigger=id
    if(projection)fire(w/2,flying()?h*plane.sight:h/2,performance.now())
    request()
  }
  function mouseFallback(){
    lockUnavailable=true
    trigger=null
    report('Maj + glisser pour tourner · Clic pour tirer')
  }
  on(document,'pointerlockerror',mouseFallback)
  on(document,'pointerlockchange',()=>{
    if(!locked())stop()
    get('arena').classList.toggle('locked',locked())
    guide()
  })
  on(document,'mousemove',e=>{if(locked())look(e.movementX,e.movementY)})
  on(document,'mousedown',e=>{
    if(!locked())return
    if(e.button===0)pull('mouse')
    if(e.button===2)precise(true)
  })
  on(document,'mouseup',e=>{
    if(e.button===0&&trigger==='mouse')trigger=null
    if(e.button===2&&steady)precise(false)
  })
  on(canvas,'contextmenu',e=>e.preventDefault())
  on(canvas,'pointerdown',e=>{
    if(flying()&&e.button===2){drop();return}
    if(locked()||aim||drag)return
    const p={id:e.pointerId,x:e.clientX,y:e.clientY}
    if(fps()&&e.pointerType==='mouse'&&e.button===0&&!e.shiftKey&&!lockUnavailable&&canvas.requestPointerLock){
      try{canvas.requestPointerLock()?.catch(mouseFallback)}catch{mouseFallback()}
      pull('mouse')
      return
    }
    canvas.setPointerCapture(e.pointerId)
    if(fps()&&e.button===2)precise(true)
    if(flying()||((e.pointerType==='touch'||fps())&&walking())){
      const freeLook=flying()&&clearView.getAttribute('aria-pressed')==='true'
      drag={...p,tap:e.button===0&&!e.shiftKey&&!freeLook}
      if(drag.tap)touchTimer=setTimeout(()=>{
        if(!drag?.tap)return
        aim=drag
        if(!flying())drag=null
        request()
      },230)
    }else if(!flying()&&(e.button===2||e.shiftKey))drag=p
    else{
      aim=p
      fire(p.x,p.y,performance.now())
      request()
    }
  })
  on(canvas,'pointermove',e=>{
    if(locked())return
    if(drag?.id===e.pointerId){
      if(drag.tap&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return
      clearTimeout(touchTimer)
      if(aim===drag)aim=null
      drag.tap=false
      const sensitivity=e.pointerType==='touch'&&fps()?2:1
      look((e.clientX-drag.x)*sensitivity,(e.clientY-drag.y)*sensitivity)
      drag.x=e.clientX;drag.y=e.clientY
    }
    if(aim?.id===e.pointerId){aim.x=e.clientX;aim.y=e.clientY}
  })
  function release(e){
    if(aim?.id===e.pointerId){
      if(aim===drag)drag.tap=false
      aim=null
    }
    if(drag?.id===e.pointerId){
      clearTimeout(touchTimer)
      if(flying())plane.release()
      if(drag.tap&&e.type==='pointerup')fire(e.clientX,e.clientY,performance.now())
      drag=null
    }
  }
  const shoot=get('shoot')
  on(shoot,'pointerdown',e=>{shoot.setPointerCapture(e.pointerId);pull(e.pointerId)})
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    on(canvas,name,release)
    on(shoot,name,e=>{if(trigger===e.pointerId)trigger=null})
  }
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
    if(flying())plane.release()
    clearTimeout(touchTimer)
    keys.clear()
    aim=drag=trigger=null
    steady=false
    focus=0
    get('steady').setAttribute('aria-pressed','false')
    center()
    updateView()
  }
  on(window,'blur',stop)
  on(document,'visibilitychange',()=>{if(document.hidden)audio.engine(0)})
  const keyOf=e=>e.key.length===1?e.key.toLowerCase():e.key
  on(window,'keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return
    const k=keyOf(e)
    if(k==='Escape'&&get('arena').classList.contains('panorama')){panorama(false);return}
    if(k==='Escape'){if(locked())document.exitPointerLock();else quit();return}
    if(!e.repeat){
      if(k==='n'&&mode===2)next()
      if(k==='b')drop()
      if(k==='c'&&flying())cameraPlane.click()
      if(k==='h'&&flying())clearView.click()
      if(k==='v')perspective((mode+1)%4)
      if(k==='l')get('sunGame').click()
      if(k==='m')get('sound').click()
      if(k==='r')flying()?approach():reload(performance.now())
      if(k==='f'&&fps())precise(!steady)
      if(!flying()&&/^Digit[123]$/.test(e.code))select(Number(e.code.at(-1))-1)
    }
    if(k==='+'||k==='=')zoom(.85)
    if(k==='-')zoom(1.18)
    if(k===' '&&!flying()&&!locked()&&e.target.matches('button:focus-visible'))return
    if(['z','w','q','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Shift','c'].includes(k)){
      e.preventDefault()
      if(k===' '&&flying()&&!e.repeat&&projection)fire(w/2,h*plane.sight,performance.now())
      if(k===' '&&fps()&&!e.repeat&&!jump)velocity=5.1
      keys.add(k)
      request()
    }
  })
  on(window,'keyup',e=>keys.delete(keyOf(e)))
  function reset(){
    stop()
    rocket=previousTarget=null
    traces.length=fragments.length=0
    destroyed=trees=kick=loading=flashTime=hitTime=lightTime=0
    scene.reset()
    fx.clear()
    kit.reset()
    if(flying())approach()
    ammo()
    player.refresh()
    draw.shadows()
    dirty=false
    score()
    report('Village reconstruit')
    request()
  }
  function quit(){
    stop()
    if(locked())document.exitPointerLock()
    clearTimeout(messageTimer)
    life.abort()
    cancelAnimationFrame(frame)
    audio.close()
    scene.reset()
    draw.shadows()
    root.replaceChildren()
    exit()
  }
  get('rebuild').onclick=reset
  get('leaveArena').onclick=quit
  lighting(day)
  perspective(initial,true)
  select(0)
  score()
  if(flying())report(touch?'Glisse pour regarder · Touche pour tirer':'Glisse pour regarder autour · C pour changer de vue')
  else report(touch?'Glisse pour viser · Maintiens TIR':'Clic pour jouer · Échap pour libérer la souris')
  return {get route(){return flying()?'avion':'destruction'},actor,overlay,quit,get light(){return day}}
}
