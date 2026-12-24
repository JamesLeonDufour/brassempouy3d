import {stages,route,nearest,distance,barriers,explorer} from './parcours.js'
import {icon,credit,photos} from './contenu.js'
import {path as trace} from './terrain.js'
import {challenge} from './enigmes.js'

const saveKey='brassempouy-carnet-v1'
const digitList=i=>stages.slice(0,i).filter(s=>s.digit).map(s=>s.digit)
function saved(){
  try{
    const n=Number(localStorage.getItem(saveKey))
    if(Number.isInteger(n)&&n>=0&&n<=stages.length)return n
  }catch{}
  return 0
}

export function adventure(root,data,alt,webgl,view,exit){
  if(!document.getElementById('gameCss')){
    const sheet=document.createElement('link')
    sheet.id='gameCss'
    sheet.rel='stylesheet'
    sheet.href='./jeu.css'
    document.head.append(sheet)
  }
  const life=new AbortController(),on=(el,event,handler)=>el.addEventListener(event,handler,{signal:life.signal})
  const get=id=>root.querySelector('#'+id)
  const blocked=barriers(data),keys=new Set()
  let step=saved(),pos,path,goal,stage,yaw=0,phase=0,stick=[0,0],auto=0,near=false
  let frame=0,last=0,cleanup=()=>{},stored=true,far=false
  try{localStorage.getItem(saveKey)}catch{stored=false}
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  root.innerHTML=`
    <div id="mission"><button id="book" aria-label="Ouvrir le carnet"><img src="./embleme.svg" alt=""></button>
      <div><small id="counter"></small><strong id="destination"></strong><div id="progress"></div></div></div>
    <button id="leave" class="round" aria-label="Quitter le jeu" title="Quitter le jeu">${icon('close')}</button>
    <button id="radar" title="Changer l’échelle du plan" aria-label="Changer l’échelle du plan"><canvas width="300" height="300"></canvas><span>N</span></button>
    <div id="marker"></div><div id="player"></div>
    <div id="stick" aria-label="Glisser pour marcher"><b></b></div>
    <div id="moves">Flèches ou ZQSD · E pour agir · C pour le carnet</div>
    <div id="interact"><button id="act"></button><span id="remain"></span></div>
    <dialog id="page" aria-labelledby="pageTitle"></dialog>`
  const dialog=get('page')
  function persist(){
    try{localStorage.setItem(saveKey,String(step))}catch{stored=false}
  }
  function stop(){
    keys.clear()
    stick=[0,0]
    get('stick').firstChild.style.transform=''
    auto=0
    phase=0
    cancelAnimationFrame(frame)
    frame=0
    last=0
  }
  function quit(){
    stop()
    cleanup()
    life.abort()
    dialog.close()
    root.replaceChildren()
    exit()
  }
  function dismiss(){
    cleanup()
    cleanup=()=>{}
    dialog.close()
    camera()
    status()
    get('act').focus({preventScroll:true})
  }
  function page(lead,title,body,close=dismiss){
    stop()
    cleanup()
    cleanup=()=>{}
    dialog.innerHTML=`<button id="back" class="round close" aria-label="Fermer">${icon('close')}</button>
      <div class="eyebrow">${lead}</div><h2 id="pageTitle">${title}</h2>${body}`
    get('back').onclick=close
    dialog.oncancel=e=>{e.preventDefault();close()}
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0
    ;(dialog.querySelector('.primary')||get('back')).focus({preventScroll:true})
  }
  function journal(){
    const done=step===stages.length
    const list=stages.map((s,i)=>`<li class="${i===step?'current':''}">${icon(i<step?'check':s.icon)}${s.place}<b>${i<step&&s.digit?s.digit:''}</b></li>`).join('')
    page('Brassempouy · '+step+' / 7','Le carnet de la Dame',`
      <p>${done?'Le carnet est complet. Tu as retrouvé la date de la découverte de la Dame à la capuche.':'Retrouve quatre chiffres pour ouvrir le carnet des fouilles. Suis les traces dorées et résous une énigme à chaque halte.'}</p>
      <ol>${list}</ol>
      ${done?'':'<p>Marche avec les flèches, ZQSD ou le joystick. Tu peux aussi choisir « Suivre » pour rejoindre la prochaine halte.</p>'}
      <small>${stored?'Les étapes terminées sont enregistrées sur cet appareil.':'Stockage indisponible. Garde cette page ouverte pour continuer.'}</small>
      <div class="row"><button id="continue" class="primary">${done?'Rejouer':step?'Continuer':'En route'} ${icon('play')}</button>
      <button id="out" class="secondary">Quitter</button></div>`,done?quit:dismiss)
    get('continue').onclick=()=>{
      if(done){step=0;persist();prepare()}
      dismiss()
    }
    get('out').onclick=quit
  }
  function win(){
    step++
    persist()
    const done=step===stages.length
    const digits=digitList(step)
    page(done?'Les sept haltes · Carnet complet':'Étape '+step+' réussie',done?'Le secret de la Dame':stage.digit?'Chiffre trouvé · '+stage.digit:'Bien joué !',`
      ${done?'<img class="evidence" src="./assets/fouilles.jpg" alt="La grotte vers 1897"><small>'+credit(photos[0])+'</small>':''}
      <p>${stage.fact}</p>
      <div class="digits">${[0,1,2,3].map(i=>'<b>'+(digits[i]??'·')+'</b>').join('')}</div>
      <p>${done?'Ton carnet est complet. Retrouve les photographies et les objets de la visite dans le musée.':step===6?'Prochaine halte à la grotte, à 3,5 km par le sentier. Le jeu te transporte aux abords du site.':'Prochaine halte · '+stages[step].place}</p>
      <div class="row"><button class="primary" id="forward">${done?'Retour au village':step===6?'Rejoindre la grotte':'Poursuivre'}</button>
      <button id="recap" class="secondary">Carnet</button></div>`,done?quit:advance)
    function advance(){prepare();dismiss()}
    get('forward').onclick=done?quit:advance
    get('recap').onclick=()=>{prepare();journal()}
  }
  function solve(){
    page('Halte '+(step+1)+' · '+stage.place,stage.name,`<div id="puzzle"></div>
      <p id="feedback" aria-live="polite"></p><button id="hint">Besoin d’un indice ?</button>`)
    get('hint').onclick=()=>get('feedback').textContent=stage.clue
    cleanup=challenge(get('puzzle'),step,digitList(step),win,t=>get('feedback').textContent=t)||(()=>{})
  }
  function prepare(){
    const i=Math.min(step,stages.length-1)
    stage=stages[i]
    path=route(i)
    goal=path.at(-1)
    pos=path[0].slice()
    yaw=Math.atan2(path[1][1]-pos[1],path[1][0]-pos[0])+Math.PI/2
    get('counter').textContent='Le carnet de la Dame · '+(i+1)+'/7'
    get('destination').textContent=stage.place
    get('progress').innerHTML=stages.map((s,n)=>'<i class="'+(n<step?'won':n===step?'now':'')+'"></i>').join('')
    camera()
    status()
  }
  function camera(){
    view({x:pos[0],z:pos[1],yaw:0,pitch:.625,d:webgl?(innerWidth<600?30:24):34,lift:2.8})
  }
  function radar(){
    const ctx=get('radar').firstChild.getContext('2d')
    const s=far?.89:step===6?8:3.26
    ctx.setTransform(s,0,0,s,150-pos[0]*s,150-pos[1]*s)
    ctx.fillStyle=step===6?'#90aa69':'#b4c881'
    ctx.fillRect(pos[0]-200,pos[1]-200,400,400)
    ctx.fillStyle='#c37d55'
    for(const [,,,p] of data.buildings){
      if(Math.abs(p[0]/10-pos[0])>200||Math.abs(p[1]/10-pos[1])>200)continue
      ctx.beginPath();trace(ctx,p,.1);ctx.fill()
    }
    ctx.lineJoin=ctx.lineCap='round'
    ctx.beginPath()
    for(const [t,p] of data.roads)if(t!=='stream'&&t!=='parking'&&t!=='water')trace(ctx,p,.1)
    ctx.strokeStyle='#fcf1d7'
    ctx.lineWidth=4
    ctx.stroke()
    ctx.beginPath()
    trace(ctx,path.flat())
    for(const [c,w] of [['#77430e',10],['#ffce44',6]]){
      ctx.strokeStyle=c;ctx.lineWidth=w/s;ctx.stroke()
    }
    for(const [[x,z],c] of [[goal,'#e9692c'],[pos,'#224c41']]){
      ctx.beginPath();ctx.arc(x,z,11/s,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()
      ctx.lineWidth=4/s;ctx.strokeStyle='white';ctx.stroke()
    }
  }
  function status(){
    const d=distance(pos,goal),old=near
    near=d<3.25
    const btn=get('act'),label=near?'Examiner':auto?'Arrêter':'Suivre'
    if(btn.dataset.label!==label||old!==near){
      btn.dataset.label=label
      btn.innerHTML=icon(near?'pin':auto?'pause':'play')+label
    }
    get('remain').textContent=near?'À portée · E':Math.round(d)+' m à vol d’oiseau'
    radar()
  }
  function request(){
    if(!frame&&!dialog.open)frame=requestAnimationFrame(move)
  }
  function action(){
    if(dialog.open)return
    if(near){solve();return}
    if(auto){stop();status();camera();return}
    const n=nearest(pos,path)
    // Reprendre sur le tronçon le plus proche si on s’est éloigné à pied.
    pos=n.point
    auto=n.index
    if(reduced){pos=goal.slice();camera();status();solve();return}
    status()
    request()
  }
  function move(t){
    frame=0
    const dt=Math.min(.09,(t-(last||t-16))/1000)
    last=t
    const down=(...codes)=>Number(codes.some(c=>keys.has(c)))
    let dx=stick[0]+down('ArrowRight','d')-down('ArrowLeft','a','q')
    let dz=stick[1]+down('ArrowDown','s')-down('ArrowUp','w','z')
    if(dx||dz)auto=0
    const speed=(auto?12:6.4)*dt
    if(auto){
      while(auto<path.length-1&&distance(pos,path[auto])<.08)auto++
      dx=path[auto][0]-pos[0]
      dz=path[auto][1]-pos[1]
    }
    const len=Math.hypot(dx,dz)
    if(!len&&!auto){phase=0;last=0;camera();status();return}
    const ratio=auto?Math.min(1,speed/(len||1)):speed/Math.max(1,len)
    yaw=Math.atan2(dz,dx)+Math.PI/2
    phase+=dt*12
    if(auto)pos=[pos[0]+ratio*dx,pos[1]+ratio*dz]
    else for(const i of [0,1]){
      const next=pos.slice()
      next[i]+=ratio*(i?dz:dx)
      if(!blocked(next))pos=next
    }
    camera()
    status()
    if(auto&&near){solve();return}
    request()
  }
  function actor(tools){
    explorer(tools,pos,yaw,phase,goal)
    const n=nearest(pos,path)
    let [x,z]=n.gap>2?pos:n.point
    let count=0
    for(const [X,Z] of (n.gap>2?[n.point]:[]).concat(path.slice(n.index))){
      const d=Math.hypot(X-x,Z-z)
      for(let j=1.1;j<d&&count<16;j+=1.3,count++){
        const a=x+(X-x)*j/d,b=z+(Z-z)*j/d
        if(Math.hypot(a-pos[0],b-pos[1])>.8)tools.frustum(a,b,alt(a,b)-.09,.135,.12,.19,7,0xffdb50)
      }
      if(count>=16)break
      x=X;z=Z
    }
  }
  function overlay(projection,w,h){
    const player=get('player'),el=get('marker')
    player.hidden=webgl
    if(!webgl){player.style.left=w/2+'px';player.style.top=h/2+'px'}
    const [x,z]=goal,[u,v,d]=projection.project(x,alt(x,z)+2.35,z)
    el.hidden=d<0||u<32||u>w-32||v<119||v>h-46
    el.style.left=u+'px';el.style.top=v+'px'
    el.textContent=near?'E':'?'
  }
  const joy=get('stick')
  function point(e){
    const r=joy.getBoundingClientRect()
    const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
    const n=Math.max(Math.hypot(x,y),r.width*.32)
    stick=[x/n,y/n]
    joy.firstChild.style.transform='translate('+stick[0]*nMax(r)+'px,'+stick[1]*nMax(r)+'px)'
    request()
  }
  function nMax(rect){return rect.width*.27}
  joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);point(e)}
  joy.onpointermove=e=>{if(joy.hasPointerCapture(e.pointerId))point(e)}
  joy.onlostpointercapture=()=>{stick=[0,0];joy.firstChild.style.transform='';request()}
  get('book').onclick=journal
  get('leave').onclick=quit
  get('radar').onclick=()=>{far=!far;radar()}
  get('act').onclick=action
  on(window,'blur',()=>{stop();status();camera()})
  on(window,'keydown',e=>{
    if(dialog.open||e.altKey||e.ctrlKey||e.metaKey)return
    const k=e.key.length===1?e.key.toLowerCase():e.key
    if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','q','s','z','d','w','a'].includes(k)){
      e.preventDefault();keys.add(k);request()
    }else if(!e.repeat&&k==='e')action()
    else if(!e.repeat&&(k==='Escape'||k==='c'))journal()
  })
  on(window,'keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key))
  prepare()
  journal()
  return {actor,overlay,quit}
}
