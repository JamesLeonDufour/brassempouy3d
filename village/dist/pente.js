import {icon} from './contenu.js'
import {clamp} from './terrain.js'

const fmt=n=>n.toFixed(1).replace('.',',')
const signed=n=>(n>=.05?'+':'')+fmt(Math.abs(n)<.05?0:n)
const titles={rue:'Rue du Musée',duc:'Duc et Gaujacq',amou:'Vers Amou',camines:'Chemin des Camines',
  labache:'Chemin de Labache',labat:'Chemin de Labat',grottes:'Route des Grottes'}
const start={rue:'Bourg',duc:'Nord',amou:'Sud',camines:'Ouest',labache:'Est',labat:'Est',grottes:'Ouest'}
const span=rows=>2*(rows.length-1)
export function read(rows,m){
  const k=clamp(m,0,span(rows))/2,i=Math.floor(k),f=k-i
  return rows[i].slice(0,3).map((v,n)=>(v+(rows[Math.min(i+1,rows.length-1)][n]-v)*f)/100)
}
export function slope(rows,m){
  const a=clamp(m-15,0,span(rows)-30)
  return (read(rows,a+30)[2]-read(rows,a)[2])*100/30
}
export function stats(rows){
  const heights=rows.map(p=>p[2]/100),low=Math.min(...heights),high=Math.max(...heights)
  let peak=15
  for(let m=17;m<=span(rows)-15;m+=2)if(Math.abs(slope(rows,m))>Math.abs(slope(rows,peak)))peak=m
  return {low,high,peak,bottom:heights.indexOf(low)*2,length:span(rows)}
}
export function profile(root,paths,args,webgl,view,exit){
  if(!document.getElementById('profileCss')){
    const css=document.createElement('link')
    css.id='profileCss'
    css.rel='stylesheet'
    css.href='./pente.css'
    document.head.append(css)
  }
  const get=id=>root.querySelector('#'+id)
  const [name,metres,way]=args
  let key=Object.hasOwn(titles,name)&&paths[name]?name:'rue'
  let rows,length,d,y,info,maxDiff,reverse=(key==='rue'?metres:way)==='retour'
  let comparing=false,timer=0,windowStart=0,updates=0
  let elevated=false,frame=0,last=0,playing=false,offset=0,tilt=0,drag=null,speed=5
  const life=new AbortController(),on=(el,event,handler,opts={})=>el.addEventListener(event,handler,{...opts,signal:life.signal})
  root.innerHTML=`
    ${webgl?'<div id="lookAround" aria-label="Glisser pour regarder autour de soi"></div>':'<span id="gradePin"></span>'}
    <div id="gradeTop">
      <label id="trackBox"><small id="trackArea"></small><select id="track" aria-label="Choisir une rue">
        ${Object.keys(titles).filter(k=>paths[k]).map(k=>'<option value="'+k+'">'+titles[k]+'</option>').join('')}
      </select></label>
      <button id="foldGrade" class="round" aria-expanded="true" aria-controls="gradePanel" aria-label="Réduire le profil" title="Réduire le profil">${icon('expand')}</button>
      <button id="leaveGrade" class="round" aria-label="Fermer le profil">${icon('close')}</button>
    </div>
    <section id="gradePanel" aria-label="Altitude le long de la rue">
      <div id="gradeStats">
        <button id="playGrade" class="round"></button>
        <span><small>Distance</small><b id="metres"></b></span>
        <span><small>Altitude</small><b id="altitude"></b></span>
        <span><small>Pente sur 30 m</small><b id="incline"></b></span>
        <button id="liftGrade" ${webgl?'':'hidden'}>En hauteur</button>
      </div>
      <div id="graph">
        <svg viewBox="0 0 640 72" preserveAspectRatio="none" aria-hidden="true">
          <path id="area" fill="#d2e0c3"/>
          <path d="M0 10H640M0 36H640M0 63H640" stroke="#1b433831" stroke-dasharray="4 5"/>
          <path id="checkCurve" stroke="#ad4721" fill="none" stroke-dasharray="4 4" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
          <path id="curve" fill="none" stroke="#20604d" stroke-width="3" vector-effect="non-scaling-stroke"/>
        </svg>
        <i></i><b></b>
        <input id="walkStreet" type="range" min="0" step="1" aria-label="Position sur le trajet">
      </div>
      <div id="streetStops"></div>
      <div id="gradeActions">
        <button id="turnBack" title="Changer de sens">${icon('history')}Demi-tour</button>
        <button id="walkSpeed" aria-label="Vitesse de lecture">5 m/s</button>
        ${webgl?'<button id="lookAhead" title="Rétablir la vue dans l’axe de la rue">'+icon('pin')+'Recentrer</button>':''}
      </div>
      <div id="gradeSummary"></div>
      <button id="compareGrade" aria-pressed="false" title="Superposer la courbe RGE ALTI au profil LiDAR HD"></button>
      <small id="gradeCredit">IGN · LiDAR HD &nbsp;·&nbsp; Hauteurs amplifiées sur le graphique uniquement</small>
    </section>`
  document.body.classList.add('climbing')
  root.hidden=false
  const slider=get('walkStreet')
  function configure(position){
    rows=paths[key]
    info=stats(rows)
    length=info.length
    d=/^\d{1,3}$/.test(position)?clamp(Number(position),0,length):key==='rue'?info.bottom:0
    get('track').value=key
    get('trackArea').textContent=start[key]+' · '+length+' m'
    slider.max=length
    const checks=rows.flatMap((p,i)=>p.length===4?[[i,p[3]/100,Math.abs(p[2]-p[3])/100]]:[])
    maxDiff=Math.max(...checks.map(p=>p[2]))
    const min=Math.min(info.low,...checks.map(p=>p[1])),max=Math.max(info.high,...checks.map(p=>p[1]))
    y=z=>66-(z-min)*60/Math.max(1,max-min)
    get('checkCurve').setAttribute('d',checks.map(([i,h],j)=>(j?'L':'M')+(i*1280/length).toFixed(2)+','+y(h).toFixed(2)).join(''))
    compare()
    get('compareGrade').hidden=!checks.length
    const path=rows.map((p,i)=>(i?'L':'M')+(i*1280/length).toFixed(2)+','+y(p[2]/100).toFixed(2)).join('')
    get('area').setAttribute('d',path+'V72H0Z')
    get('curve').setAttribute('d',path)
    const stops=key==='rue'?[[0,'Départ'],[48,'Bareit'],[info.bottom,'Point bas'],[info.peak,'Montée'],[length,'Église']]:
      [[0,'Début'],[info.peak,'Pente maximale'],[length,'Fin']]
    if(key==='duc')stops.push([573,'Gaujacq'])
    if(key==='amou')stops.push([122,'Route d’Amou'])
    get('streetStops').innerHTML=stops.sort((a,b)=>a[0]-b[0]).map(([m,t])=>'<button data-metres="'+m+'">'+t+'</button>').join('')
    sync()
  }
  function address(){
    const hash='#pente/'+(key==='rue'?'':key+'/')+Math.round(d)+(reverse?'/retour':'')
    clearTimeout(timer)
    if(location.hash===hash)return
    // Limiter les réécritures d’URL pendant les glissements rapides.
    const now=Date.now()
    if(now-windowStart>=3000){windowStart=now;updates=0}
    if(updates>=8){
      timer=setTimeout(address,3050+windowStart-now)
      return
    }
    history.replaceState(null,'',location.pathname+location.search+hash)
    updates++
  }
  function pose(){
    const [x,z]=read(rows,d)
    const [x0,z0]=read(rows,d-(reverse?8:3)),[x1,z1]=read(rows,d+(reverse?3:8))
    // Dans le virage de la place, garder le clocher en vue.
    const blend=key==='rue'&&!reverse?clamp((d-280)/34,0,1):0
    const decline=Math.max(0,(reverse?1:-1)*slope(rows,d)/100)
    const pitch=elevated?.29:.052-.24*blend*blend+decline*.75
    const yaw=(1-blend)*Math.atan2(x0-x1,z0-z1)+blend*Math.atan2(x+18.47,z+1.05)
    view({x,z,yaw:yaw+offset+(reverse?Math.PI:0),pitch:clamp(pitch+tilt,-1.23,1.36),d:webgl?.05:90,lift:elevated?7:1.72,walk:true})
  }
  function sync(){
    pose()
    const height=read(rows,d)[2],m=Math.round(d),s=slope(rows,d)*(reverse?-1:1)
    get('metres').textContent=m+' m'
    get('altitude').textContent=fmt(height)+' m'
    get('incline').textContent=signed(s)+' %'
    get('graph').style.setProperty('--along',d/length*100+'%')
    get('graph').style.setProperty('--elev',y(height)/72*100+'%')
    slider.value=m
    slider.setAttribute('aria-valuetext',m+' m, altitude '+fmt(height)+' m, pente '+signed(s)+' %')
    for(const b of root.querySelectorAll('[data-metres]'))b.setAttribute('aria-pressed',String(+b.dataset.metres===m))
    get('turnBack').setAttribute('aria-pressed',String(reverse))
    if(!playing)address()
  }
  function label(){
    const gain=(read(rows,length)[2]-read(rows,0)[2])*(reverse?-1:1)
    const climb=(read(rows,length)[2]-info.low)*(reverse?-1:1),run=length-info.bottom
    get('gradeSummary').textContent=key==='rue'?
      (reverse?'De l’église au point bas':'Du point bas à l’église')+' · '+signed(climb)+' m sur '+run+' m ('+fmt(climb*100/run)+' %)':
      (reverse?'Au retour':'À l’aller')+' · '+signed(gain)+' m sur '+length+' m ('+signed(gain*100/length)+' %)'
    const b=get('playGrade')
    b.innerHTML=icon(playing?'pause':'play')
    b.title=playing?'Pause':(d===length||reverse&&d>0)?'Parcourir vers le début':'Parcourir vers la fin'
    b.setAttribute('aria-label',b.title)
    b.setAttribute('aria-pressed',String(playing))
  }
  function pause(){
    cancelAnimationFrame(frame)
    playing=false
    last=0
    label()
    address()
  }
  function step(now){
    if(!playing)return
    if(last)d=clamp(d+speed*(reverse?-1:1)*Math.min(.1,(now-last)/1000),0,length)
    last=now
    sync()
    if(reverse?d<=0:d>=length){pause();return}
    frame=requestAnimationFrame(step)
  }
  function seek(m){
    if(playing)pause()
    d=clamp(m,0,length)
    label()
    sync()
  }
  function close(){
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    life.abort()
    document.body.classList.remove('climbing')
    root.hidden=true
    root.classList.remove('folded')
    root.replaceChildren()
    exit()
  }
  function compare(){
    get('compareGrade').textContent=(comparing?'Masquer':'Afficher')+' RGE ALTI · Écart max. '+maxDiff.toFixed(2).replace('.',',')+' m'
    get('compareGrade').setAttribute('aria-pressed',String(comparing))
    get('checkCurve').style.display=comparing?'':'none'
  }
  get('compareGrade').onclick=()=>{comparing=!comparing;compare()}
  const fold=get('foldGrade')
  fold.onclick=()=>{
    const folded=root.classList.toggle('folded')
    fold.innerHTML=icon(folded?'shrink':'expand')
    fold.title=folded?'Afficher le profil':'Réduire le profil'
    fold.setAttribute('aria-label',fold.title)
    fold.setAttribute('aria-expanded',String(!folded))
  }
  get('leaveGrade').onclick=close
  get('playGrade').onclick=()=>{
    if(playing){pause();return}
    if(reverse?d<=0:d>=length){reverse=!reverse;offset=tilt=0}
    playing=true
    label()
    frame=requestAnimationFrame(step)
  }
  get('walkSpeed').onclick=()=>{
    speed=speed===5?12:speed===12?1.5:5
    get('walkSpeed').textContent=String(speed).replace('.',',')+' m/s'
  }
  get('turnBack').onclick=()=>{
    reverse=!reverse
    offset=tilt=0
    label()
    sync()
  }
  get('liftGrade').onclick=()=>{
    elevated=!elevated
    get('liftGrade').textContent=elevated?'Au sol':'En hauteur'
    tilt=0
    pose()
  }
  get('track').onchange=e=>{
    if(playing)pause()
    key=e.target.value
    offset=tilt=0
    reverse=false
    configure('0')
    label()
  }
  get('streetStops').onclick=e=>{
    if(e.target.dataset.metres)seek(+e.target.dataset.metres)
  }
  slider.oninput=()=>seek(Number(slider.value))
  on(root,'wheel',e=>{
    if(e.ctrlKey||e.metaKey||e.target===get('track'))return
    e.preventDefault()
    seek(Math.round(d)-Math.sign(e.deltaY)*(reverse?-4:4))
  },{passive:false})
  on(document,'visibilitychange',()=>{if(document.hidden&&playing)pause()})
  on(window,'blur',()=>{if(playing)pause()})
  if(webgl){
    const pad=get('lookAround')
    get('lookAhead').onclick=()=>{offset=tilt=0;pose()}
    pad.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return
      pad.setPointerCapture(e.pointerId)
      drag=[e.pointerId,e.clientX,e.clientY,offset,tilt]
    }
    pad.onpointermove=e=>{
      if(!drag||drag[0]!==e.pointerId)return
      offset=drag[3]+(e.clientX-drag[1])*.005
      tilt=clamp(drag[4]-(e.clientY-drag[2])*.004,-1.5,1.3)
      pose()
    }
    pad.onlostpointercapture=()=>{drag=null}
    on(window,'keydown',e=>{
      if(!e.shiftKey||!e.key.startsWith('Arrow')||e.target===get('track')||document.querySelector('dialog[open]'))return
      e.preventDefault()
      offset+=e.key==='ArrowRight'?.09:e.key==='ArrowLeft'?-.09:0
      tilt=clamp(tilt+(e.key==='ArrowDown'?.06:e.key==='ArrowUp'?-.06:0),-1.5,1.3)
      pose()
    })
  }
  configure(key==='rue'?name:metres)
  label()
  slider.focus({preventScroll:true})
  return {close,pause}
}
