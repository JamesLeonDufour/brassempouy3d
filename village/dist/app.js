import {places,tour,photos,icon,credit,sources,link} from './contenu.js'
import {dataset,relief,clamp} from './terrain.js'
import {renderer,projection} from './rendu.js'
import {planViewer} from './plan.js'

const $=id=>document.getElementById(id)
const canvas=$('village'),plan=$('plan'),modal=$('dialog')
const mobile=()=>innerWidth<=740&&innerHeight>innerWidth
const lessMotion=matchMedia('(prefers-reduced-motion: reduce)')
const closeButton='<button class="round close" aria-label="Fermer">'+icon('close')+'</button>'
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const startData=Promise.all([dataset('village'),dataset('osm')])
let game,world,grade,starting=false
const placeKeys=['','eglise','musee','archeoparc','grottes','mairie','bareit']
const manorAngles={rue:'street',cour:'yard',porche:'arch'}
let sceneKey='',parcelKey='',navigation=0,comparison,timeKey='evolution',timeRequest=0
const districtButtons=[...document.querySelectorAll('#districts [data-sector]')]
function markSector(key){
  const area=key==='nord'||key==='sud'?key:key==='grottes'?null:'bourg'
  for(const btn of districtButtons)btn.setAttribute('aria-pressed',String(btn.dataset.sector===area))
}
function followSector(){
  if(mode!=='explore'||story!==null||Math.abs(camera.x)>480||Math.abs(camera.z-30)>1110)return
  const area=camera.z< -333.33?'nord':camera.z>400?'sud':''
  if(area===sceneKey||(!area&&sceneKey!=='nord'&&sceneKey!=='sud'&&sceneKey!=='grottes'))return
  sceneKey=area
  highlight(-1)
  syncAddress()
}
function exploreSector(key,ms){
  if(mode==='time')closeTimeline()
  if(mode==='cad')switchMode(false)
  closeStory()
  if(key!=='nord'&&key!=='sud'){go(key==='aa98'?6:0,ms);return}
  sceneKey=key
  highlight(-1)
  syncAddress()
  const north=key==='nord'
  fly({x:north?90:0,z:north?-680:745,yaw:north?-.28:.22,pitch:.87,
       d:mobile()?1410:1040,lift:6},ms)
}
function syncAddress(){
  if(grade)return
  if(mode!=='time')markSector(sceneKey)
  const photo=modal.open&&modal.classList.contains('gallery')
  const key=mode==='game'?game.route||'jeu':photo?'archives/'+(photoIndex+1):
    mode==='time'?timeKey:mode==='cad'?'cadastre'+(parcelKey?'/'+parcelKey:''):sceneKey
  const hash=key?'#'+key:''
  if(location.hash!==hash)history.replaceState(null,'',location.pathname+location.search+hash)
}
function manorView(angle,ms){
  const settings={
    rue:{x:28,z:284,pitch:.35,d:mobile()?82:59},
    cour:{x:40,z:297,yaw:1.04,pitch:.67,d:mobile()?113:82},
    porche:{x:48.6,z:312,lift:3.72,yaw:.025,pitch:.245,d:mobile()?40:28}
  }
  sceneKey='bareit/'+angle
  syncAddress()
  for(const [key,id] of Object.entries(manorAngles))$(id)?.setAttribute('aria-pressed',String(key===angle))
  fly({...preset(6),...settings[angle]},ms)
}
async function followAddress(){
  const id=++navigation
  const [key,arg='',other='',focus='']=location.hash.slice(1).toLowerCase().split('/')
  if(game&&key===(game.route||'jeu'))return
  game?.quit()
  grade?.close()
  modal.close()
  closeStory()
  if(key==='evolution'){await openTimeline(arg,other,focus);return}
  if(key==='nord'||key==='sud'){exploreSector(key,0);return}
  if(mode==='time')closeTimeline()
  if(key==='jeu'||key==='destruction'||key==='avion'||key==='f14'||key==='paramoteur'){await startGame(key);return}
  if(key==='pente'){await showProfile([arg,other,focus]);return}
  if(key==='cadastre'){
    await switchMode(true)
    if(navigation===id&&mode==='cad'&&/^[a-z0-9]{2,20}$/.test(arg))map.find(arg)
    return
  }
  if(key==='archives'&&/^\d+$/.test(arg)&&+arg>=1&&+arg<=photos.length){
    openGallery(Number(arg)-1)
    return
  }
  const i=placeKeys.indexOf(key)
  go(i<0?0:i,0)
  if(i===6&&Object.hasOwn(manorAngles,arg))manorView(arg,0)
}
function closeTimeline(){
  timeRequest++
  comparison?.destroy()
  comparison=null
  $('evolution').hidden=true
  document.body.classList.remove('time-mode')
  mode='explore'
  selectNav(mode)
  syncAddress()
  invalidate()
}
async function openTimeline(a,b,focus=''){
  if(mode==='cad')await switchMode(false)
  if(mode==='time')closeTimeline()
  modal.close()
  closeStory()
  stop()
  const request=++timeRequest
  mode='time'
  selectNav('time')
  try{
    const {timeline}=await import('./evolution.js')
    if(mode!=='time'||timeRequest!==request)return
    document.body.classList.add('time-mode')
    $('evolution').hidden=false
    comparison=timeline($('evolution'),a,b,(key,area)=>{timeKey=key;markSector(area);syncAddress()},closeTimeline,focus)
  }catch(error){
    if(timeRequest!==request)return
    closeTimeline()
    console.error(error)
    notify('Impossible de charger la frise. Actualisez la page.')
  }
}
function copyLink(button){
  button.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(location.href)
      button.textContent='Lien copié'
      setTimeout(()=>button.textContent='Copier le lien',1900)
    }catch{
      const field=document.createElement('input')
      field.value=location.href
      field.readOnly=true
      field.setAttribute('aria-label','Lien à copier')
      field.className='share-url'
      button.replaceWith(field)
      field.focus()
      field.select()
    }
  }
}
let draw,alt,map,light=0,current=0,mode='explore',noticeTimer
let animation,raf,projectionNow,story=null
const buttons=[],pins=[]
function notify(text){
  $('notice').textContent=text
  $('notice').hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>$('notice').hidden=true,2400)
}
function preset(index){
  const [x,z,yaw,pitch,d,lift=3]=places[index].view
  const factor=mobile()?(index===0?1.56:1.22):1
  return {x,z,yaw,pitch,lift,d:d*factor}
}
let camera=preset(0)
function placePins(view,w,h) {
  const occupied=[]
  for(const [el,i] of pins){
    const [x,z,height]=places[i].anchor
    const [X,Y,depth]=view.project(x,alt(x,z)+height,z)
    const half=el.offsetWidth/2
    const keyNear=story===i
    const hidden=depth<12||camera.d>920||keyNear||X<half+6||X>w-half-6||
      Y<(mobile()?181:w<=950?189:134)||Y>h-(mobile()?115:96)||
      (X<half+(mobile()?72:108)&&Math.abs(Y-h*.48)<(h<=570&&w>h?55:118))||
      (X>w-half-(mobile()?53:90)&&Math.abs(Y-(h/2+40))<(mobile()?145:184))||
      occupied.some(([a,b,r])=>Math.abs(X-a)<half+r+10&&Math.abs(Y-b)<66)
    el.style.visibility=hidden?'hidden':'visible'
    if(hidden) continue
    occupied.push([X,Y,half])
    el.style.left=X+'px'
    el.style.top=Y+'px'
  }
}
function drawScale(ppm){
  const size=[1,2,5,10,20,50,100,200,500,1000,2000].filter(d=>d*ppm<=110).at(-1)||1
  $('scale').firstElementChild.textContent=size>=1000?size/1000+' km':size+' m'
  $('scale').lastElementChild.style.width=Math.max(15,size*ppm)+'px'
}
function render(){
  raf=null
  if(!map||mode==='time') return
  const onPlan=mode==='cad'||!draw
  canvas.hidden=onPlan
  plan.hidden=!onPlan
  const {clientWidth:w,clientHeight:h}=onPlan?plan:canvas
  const dpr=Math.min(devicePixelRatio,1.6,Math.sqrt(2950000/(w*h)))
  if(onPlan){
    const view=map.draw(camera,w,h,dpr,mode==='cad')
    drawScale(view.focal/camera.d)
    if(grade)return
    if(game)game.overlay(view,w,h)
    else if(mode!=='cad')placePins(view,w,h)
    projectionNow=view
    return
  }
  projectionNow=projection(camera,alt,w,h)
  draw(projectionNow,game?.light??light,w,h,game||grade?Math.min(dpr,1.4):dpr,game?.actor)
  if(grade)return
  if(game){game.overlay(projectionNow,w,h);return}
  placePins(projectionNow,w,h)
  $('needle').setAttribute('transform','rotate('+(camera.yaw*180/Math.PI)+' 25 25)')
  drawScale(projectionNow.focal/camera.d)
}
function invalidate(){if(!raf)raf=requestAnimationFrame(render)}
function stop(){
  cancelAnimationFrame(animation)
  animation=null
}
function fly(to,ms=850) {
  stop()
  const src={...camera}
  const dist=Math.hypot(src.x-to.x,src.z-to.z)
  to.yaw=src.yaw+Math.atan2(Math.sin(to.yaw-src.yaw),Math.cos(to.yaw-src.yaw))
  if(lessMotion.matches||!ms){camera=to;invalidate();return}
  let first
  function frame(t){
    first??=t
    const a=clamp((t-first)/ms,0,1)
    const f=a*a*(3-2*a)
    for (const k in src) camera[k]=src[k]+(to[k]-src[k])*f
    if(dist>100)camera.d+=dist*.54*Math.sin(f*Math.PI)
    render()
    if(a<1)animation=requestAnimationFrame(frame)
  }
  animation=requestAnimationFrame(frame)
}
function highlight(index) {
  current=index
  buttons.forEach(([b,n])=>{
    b.classList.toggle('active',n===index)
    b.setAttribute('aria-pressed',String(n===index))
    if(n===index&&mobile())b.scrollIntoView({block:'nearest',inline:'center',behavior:lessMotion.matches?'instant':'smooth'})
  })
}
function go(index,ms) {
  if(mode==='time')closeTimeline()
  if(mode==='cad')switchMode(false)
  sceneKey=placeKeys[index]
  syncAddress()
  const to=preset(index)
  highlight(index)
  fly(to,ms??(Math.abs(to.x-camera.x)>900?1850:880))
}
function closeStory() {
  $('story').hidden=true
  document.body.classList.remove('reading')
  story=null
  invalidate()
}
function showPlace(index,step=-1) {
  if(mode==='cad') switchMode(false)
  story=index
  const p=places[index],s=$('story'),photo=photos[p.image]
  document.body.classList.add('reading')
  s.hidden=false
  const controls=step<0?'':`<div class="paging"><button id="prev" ${step===0?'hidden':''}>Précédent</button><span>${step+1} / ${tour.length}</span><button class="secondary" id="next">${step===tour.length-1?'Terminer':'Suivant'}</button></div>`
  s.innerHTML=closeButton+`<button style="width:100%" id="storyCover" aria-label="Agrandir la photographie"><img class="story-img" src="./assets/${photo[0]}" alt="${photo[1]}"></button>
    <div class="panel-body"><div class="eyebrow">${p.label}</div><h2>${p.name||p.title}</h2><p>${p.text}</p>
    ${index===6?'<div class="angles"><button class="secondary" id="street">Côté rue</button><button class="secondary" id="yard">Côté cour</button><button class="secondary" id="arch">Porche</button><button id="findManor">AA 98</button></div><button class="secondary" id="pastManor">Comparer les époques</button>':''}
    <button class="primary" id="toGallery">${icon('gallery')}${index===2?'Visiter le musée':'Voir les archives'}</button><button class="copy-link" id="sharePlace">Copier le lien</button>${controls}</div>`
  s.querySelector('.close').onclick=closeStory
  copyLink($('sharePlace'))
  $('toGallery').onclick=$('storyCover').onclick=()=>openGallery(p.image)
  if(index===6){
    for(const [key,id] of Object.entries(manorAngles))$(id).onclick=()=>manorView(key)
    $('pastManor').onclick=()=>openTimeline('1957','2024','aa98')
    $('findManor').onclick=async()=>{await switchMode(true);if(mode==='cad')map.find('AA 98')}
  }
  if(step>=0){
    $('prev').onclick=()=>showPlace(tour[step-1],step-1)
    $('next').onclick=()=>step===tour.length-1?(closeStory(),go(0)):showPlace(tour[step+1],step+1)
  }
  s.scrollTop=0
  go(index)
}
function buildControls(){
  for(const i of [1,2,5,3,4,6]){
    const p=places[i],b=document.createElement('button')
    b.className='pin'
    b.dataset.place=i
    b.innerHTML=icon(p.icon)+p.name
    b.onclick=()=>showPlace(i)
    $('pins').append(b)
    pins.push([b,i])
  }
  for(const i of [0,1,2,6,3,4]){
    const b=document.createElement('button')
    b.className='view'
    b.title=i?'Survoler, puis sélectionner à nouveau pour ouvrir la fiche':'Revenir à la vue du bourg'
    b.innerHTML='<canvas width="266" height="174"></canvas><span>'+places[i].title+'</span>'
    b.onclick=()=>{if(i&&current===i&&story===null)showPlace(i);else{closeStory();go(i)}}
    $('views').append(b)
    buttons.push([b,i])
  }
  highlight(0)
}
function previews(){
  for(const [b,i] of buttons){
    const target=b.querySelector('canvas'),ctx=target.getContext('2d')
    const [x,z,yaw,pitch,d]=places[i].view
    const cam={x,z,yaw,pitch,d}
    if(i===1){cam.d=103;cam.x=-16;cam.pitch=.57;cam.z=-6;cam.lift=13}
    if(draw)draw(projection(cam,alt,266,174),0,266,174,1)
    else map.draw(cam,266,174,1,false)
    ctx.drawImage(draw?canvas:plan,0,0)
  }
}
function selectNav(id) {
  for(const b of document.querySelectorAll('nav button')){
    b.classList.toggle('selected',b.id===id)
    b.setAttribute('aria-pressed',String(b.id===id))
  }
}
function displayDialog(html,cls){
  modal.className=cls
  modal.innerHTML=closeButton+html
  modal.querySelector('.close').onclick=()=>modal.close()
  if(!modal.open)modal.showModal()
  else modal.querySelector('.close').focus({preventScroll:true})
  modal.scrollTop=0
}
modal.addEventListener('click',e=>{
  if(e.target!==modal)return
  const r=modal.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
})
modal.onclose=()=>{if(!modal.open){selectNav(mode);syncAddress()}}
let photoIndex=0
function openGallery(n=0) {
  comparison?.pause()
  grade?.pause()
  selectNav('museum')
  photoIndex=(n+photos.length)%photos.length
  const photo=photos[photoIndex], [file,title,date,desc]=photo
  const compare=photoIndex===3
  const art=`<img alt="${title}" src="./assets/${file}">`
  const slider=compare?`<img id="after" alt="Photographie aérienne récente" src="./data/actuel.jpg" style="clip-path:inset(0 0 0 50%)"><b>1957</b><b>2024</b><i></i><input aria-label="Part de la photographie ancienne" type="range" min="0" max="100" value="50">`:''
  const thumbs=photos.map(([src,t],i)=>`<button title="${t}" aria-label="${t}" class="${photoIndex===i?'active':''}"><img loading="lazy" src="./assets/mini/${src.split('/').pop()}" alt=""></button>`).join('')
  displayDialog(`<div class="gallery-head"><h2>Le musée</h2><span>Archives et collections</span><button class="copy-link" id="sharePhoto">Copier le lien</button></div>
    <div class="gallery-body"><div class="art ${compare?'compare':''}">${art}${slider}${compare?'':'<button id="enlarge" class="round" title="Agrandir la photo" aria-label="Agrandir la photo">'+icon('expand')+'</button>'}</div>
    <article><span class="eyebrow">${date}</span><h2>${title}</h2><p>${desc}</p><small>${credit(photo)}</small>
    ${compare?'<button class="secondary" id="openTimeline">'+icon('history')+'Explorer les dates</button>':''}
    <div class="paging"><button class="secondary" id="previousPhoto">Précédent</button><span>${photoIndex+1} / ${photos.length}</span><button id="nextPhoto" class="primary">Suivant</button></div></article></div>
    <div class="thumbs">${thumbs}</div>`,'gallery')
  copyLink($('sharePhoto'))
  syncAddress()
  if(!compare)$('enlarge').onclick=()=>{
    const large=modal.classList.toggle('large')
    $('enlarge').innerHTML=icon(large?'shrink':'expand')
    $('enlarge').title=large?'Réduire la photo':'Agrandir la photo'
    $('enlarge').setAttribute('aria-label',$('enlarge').title)
    modal.scrollTop=0
  }
  if(compare)$('openTimeline').onclick=()=>openTimeline()
  if(compare)modal.querySelector('input').oninput=e=>{
    modal.querySelector('.art i').style.left=e.target.value+'%'
    $('after').style.clipPath='inset(0 0 0 '+e.target.value+'%)'
  }
  modal.querySelectorAll('.thumbs button').forEach((el,i)=>el.onclick=()=>openGallery(i))
  const active=modal.querySelector('.thumbs .active')
  active.parentElement.scrollLeft=active.offsetLeft-active.parentElement.clientWidth/2+40
  $('previousPhoto').onclick=()=>openGallery(photoIndex-1)
  $('nextPhoto').onclick=()=>openGallery(photoIndex+1)
}
function help(sourcesOnly=false){
  comparison?.pause()
  const intro=`<h2>Explorer le village</h2><p>Les boutons Nord, Bourg et Sud à gauche changent de secteur en 3D et dans la frise. Choisissez une vue en bas de l’écran ou touchez un repère pour découvrir le lieu.</p>
    <ul><li>Faites glisser pour vous déplacer.</li><li>Tournez et inclinez avec le clic droit ou avec Maj et le clic gauche. Sur mobile, pivotez à deux doigts.</li><li>Zoomez avec la molette, les boutons ou deux doigts.</li>
    <li>Les touches directionnelles déplacent la vue. Avec Maj, elles orientent la caméra. La touche Début recentre la vue.</li>
    <li>Sélectionnez une vue une seconde fois pour ouvrir sa fiche. Le soleil change la lumière. La boussole rétablit le nord.</li>
    <li>Pour partager une vue ou une photo, ouvrez la fiche et choisissez « Copier le lien ». Vous pouvez aussi copier l’adresse d’une parcelle après sa sélection.</li></ul>`
  displayDialog((sourcesOnly?'<h2>Crédits</h2>':intro)+`
    <h3>Évolution du village</h3><p>Déplacez le curseur du bas pour changer la date ou lancez la lecture. Déplacez la ligne verticale pour comparer deux clichés et choisissez les dates en haut de chaque côté. Décochez « Comparer » pour voir une seule image. Glissez vers le haut ou le bas pour parcourir les 2,2 km de vues continues. Les flèches haut et bas déplacent aussi la carte. Les vols aériens de l’IGN et les images satellites SPOT sont deux séries distinctes. Les années sans couverture sont omises et les écarts entre les repères ne sont pas proportionnels au temps.</p>
    <h3>Relief</h3><p>Choisissez une rue en haut à gauche. Avancez avec le curseur ou la lecture automatique. En 3D, glissez sur le paysage pour regarder autour de vous. Demi-tour inverse la marche et le signe de la pente. La pente est calculée sur 30 m. Seul le graphique amplifie les hauteurs. La 3D garde la même échelle dans les trois directions.</p>
    <h3>Le carnet de la Dame</h3><p>Suivez les traces dorées et résolvez les sept énigmes. Avancez avec le joystick, ZQSD ou les flèches. Glissez pour tourner autour du personnage. Pincez pour zoomer. R recentre, V change la vue et F masque les commandes. Les étapes terminées sont mémorisées dans ce navigateur, si le stockage local est disponible.</p><h3>À propos de la maquette</h3><p>Les 556 bâtiments suivent le plan cadastral. Pour 436 d’entre eux, la hauteur provient de la BD TOPO® de l’IGN. Les autres hauteurs, les toits, les façades, la végétation et les monuments sont des interprétations. Le dessin de la Dame est un emblème original de cette visite. Cette représentation ne vaut pas bornage.</p>
    <h3>Sources et licences</h3><ul>${sources.map(([url,label])=>'<li>'+link(url,label)+'</li>').join('')}</ul>
    <p>Les paysages utilisent les données IGN et cadastrales sous Licence Ouverte 2.0. Les tracés de voirie sont issus d’OpenStreetMap.</p>
    <h3>Photographies</h3><ul>${photos.map(p=>'<li>'+p[1]+' · '+credit(p)+'</li>').join('')}</ul>
    <p>Typographies DM Sans et Fraunces sous licence SIL OFL.</p>`,'info')
}
async function switchMode(cad){
  if(mode==='time')closeTimeline()
  closeStory()
  mode=cad?'cad':'explore'
  if(!cad)sceneKey=''
  syncAddress()
  stop()
  document.body.classList.toggle('cadastre',cad)
  selectNav(mode)
  $('parcel').hidden=!cad
  if(cad){
    try{
      await map.open()
      if(mode!=='cad')return
      if(camera.d<130)camera.d=165
    }catch{notify('Impossible de charger le cadastre.');switchMode(false);return}
  }
  if(!cad){
    camera.d=clamp(camera.d,42,4400)
    camera.lift=3
    highlight(-1)
  }
  invalidate()
}
function zoom(factor){
  stop()
  camera.d=clamp(camera.d*factor,mode==='cad'?28:22,mode==='cad'?11700:4400)
  invalidate()
}
function pan(dx,dy){
  const yaw=mode==='cad'||!draw?0:camera.yaw
  const scale=camera.d/(projectionNow?.focal||800)
  const side=dx*scale,fwd=dy*scale/(mode==='cad'||!draw?1:Math.sin(camera.pitch))
  camera.x=clamp(camera.x-side*Math.cos(yaw)-fwd*Math.sin(yaw),-3100,2200)
  camera.z=clamp(camera.z+side*Math.sin(yaw)-fwd*Math.cos(yaw),-2800,2800)
  followSector()
  invalidate()
}
function rotate(a,b) {
  if(mode==='cad'||!draw)return
  camera.yaw+=a
  camera.pitch=clamp(camera.pitch+b,.23,1.555)
  invalidate()
}
function input(el) {
  const pointers=new Map()
  let moved=0
  el.oncontextmenu=e=>e.preventDefault()
  el.onpointerdown=e=>{
    if(game||grade)return
    stop()
    moved=0
    pointers.set(e.pointerId,[e.clientX,e.clientY])
    el.setPointerCapture(e.pointerId)
  }
  el.onpointermove=e=>{
    const p=pointers.get(e.pointerId)
    if(!p)return
    const dx=e.clientX-p[0],dy=e.clientY-p[1]
    moved+=Math.abs(dx)+Math.abs(dy)
    if(pointers.size===2){
      const other=Array.from(pointers.values()).find(q=>q!==p)
      const x=p[0]-other[0],y=p[1]-other[1]
      zoom(Math.hypot(x,y)/Math.max(1,Math.hypot(x+dx,y+dy)))
      rotate(Math.atan2(y+dy,x+dx)-Math.atan2(y,x),dy*.003)
      moved=50
    }else if(e.buttons===2||e.shiftKey) rotate(dx*.007,dy*.005)
    else pan(dx,dy)
    pointers.set(e.pointerId,[e.clientX,e.clientY])
  }
  el.onpointerup=e=>{
    pointers.delete(e.pointerId)
    if(!pointers.size&&moved<5&&mode==='cad')map.pick(e.clientX,e.clientY)
  }
  el.onpointercancel=e=>pointers.delete(e.pointerId)
  el.onwheel=e=>{
    e.preventDefault()
    if(game||grade)return
    const old=camera.d
    zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1?.035:.00135),-.45,.45)))
    if(mode==='cad')pan((e.clientX-el.clientWidth/2)*(1-old/camera.d),(e.clientY-el.clientHeight/2)*(1-old/camera.d))
  }
}
function reset(){
  if(mode==='cad'){stop();camera=preset(0);invalidate()}
  else {closeStory();go(0)}
}
async function startGame(key='jeu'){
  const demolition=key!=='jeu'
  if(demolition&&!draw){
    syncAddress()
    notify('Le mode destruction nécessite WebGL.')
    return
  }
  if(game||starting)return
  starting=true
  const startId=navigation
  try{
    const {adventure}=demolition?await import('./demolition/mode.js'):await import('./jeu.js')
    if(startId!==navigation&&location.hash!=='#'+key)return
    if(mode==='cad')await switchMode(false)
    if(mode==='time')closeTimeline()
    modal.close()
    closeStory()
    stop()
    const prior={...camera}
    mode='game'
    document.body.classList.add('playing')
    $('quest').hidden=false
    game=adventure($('quest'),world,alt,Boolean(draw),opts=>{
      Object.assign(camera,{air:null},opts)
      invalidate()
    },()=>{
      game=null
      mode='explore'
      camera=prior
      document.body.classList.remove('playing')
      $('quest').hidden=true
      syncAddress()
      $(demolition?'planes':'game').focus()
      invalidate()
    },light,draw,key,syncAddress)
    $('quest').setAttribute('aria-label',demolition?'Mode destruction':'Le carnet de la Dame')
    syncAddress()
    invalidate()
  }catch(e){
    console.error(e)
    mode='explore'
    $('quest').hidden=true
    document.body.classList.remove('playing')
    syncAddress()
    notify('Impossible de lancer le jeu. Actualisez la page.')
  }finally{starting=false}
}
async function showProfile(args=[]){
  const id=++navigation
  if(mode==='cad')await switchMode(false)
  stop()
  const prior=camera
  try{
    const [{profile},rue,paths]=await Promise.all([
      import('./pente.js'),fetch('./data/pente.json').then(r=>r.json()),dataset('traces').catch(()=>({}))
    ])
    if(id!==navigation||game||mode!=='explore'||modal.open||!rue)return
    if(!Object.keys(paths).length)notify('Seule la rue du Musée est disponible. Actualisez pour retrouver les autres trajets.')
    stop()
    closeStory()
    grade=profile($('grade'),{rue,...paths},args,Boolean(draw),opts=>{camera=opts;invalidate()},()=>{
      grade=null
      camera=prior
      syncAddress()
      invalidate()
      $('slope').focus()
    })
  }catch(error){console.error(error);notify('Le profil de la rue est indisponible.')}
}
function actions(){
  $('slope').onclick=()=>showProfile(sceneKey==='nord'?['duc','720']:sceneKey==='sud'?['amou','480']:sceneKey.startsWith('bareit')?['48']:[])
  $('game').onclick=()=>startGame()
  input(canvas)
  input(plan)
  $('tour').onclick=()=>showPlace(tour[0],0)
  $('brand').onclick=()=>{closeStory();go(0)}
  $('explore').onclick=()=>exploreSector(comparison?.sector)
  for(const b of districtButtons)b.onclick=()=>{
    if(comparison)comparison.visit(b.dataset.sector)
    else exploreSector(b.dataset.sector)
  }
  $('museum').onclick=()=>openGallery()
  $('time').onclick=()=>{
    const [,a,b]=timeKey.split('/')
    const area=sceneKey.startsWith('bareit')?'aa98':sceneKey
    openTimeline(a,b,area)
  }
  $('cad').onclick=()=>switchMode(true)
  $('reset').onclick=reset
  $('plus').onclick=()=>zoom(.75)
  $('minus').onclick=()=>zoom(4/3)
  $('compass').onclick=()=>fly({...camera,yaw:0},560)
  $('help').onclick=()=>help()
  $('sources').onclick=()=>help(true)
  $('light').onclick=()=>{
    light=(light+1)%3
    $('light').innerHTML=icon(['sun','sunset','moon'][light])
    notify(['Plein jour','Soleil couchant','Nuit'][light])
    invalidate()
  }
  if(!document.fullscreenEnabled)$('expand').hidden=true
  $('expand').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()}
    catch{notify('Le plein écran est indisponible dans ce navigateur.')}
  }
  document.onfullscreenchange=()=>{
    $('expand').innerHTML=icon(document.fullscreenElement?'shrink':'expand')
    $('expand').title=document.fullscreenElement?'Quitter le plein écran':'Plein écran'
    $('expand').setAttribute('aria-label',$('expand').title)
  }
  addEventListener('resize',invalidate)
  addEventListener('keydown',e=>{
    if(grade){if(!modal.open&&e.key==='Escape')grade.close();return}
    if(game||mode==='time'&&!modal.open)return
    if(e.key==='Escape'&&!modal.open&&mode==='cad'){switchMode(false);return}
    if(e.target.matches('input,select,textarea')||e.ctrlKey||e.altKey||e.metaKey)return
    if(modal.open) {
      if(modal.classList.contains('gallery')&&['ArrowLeft','ArrowRight'].includes(e.key))
        openGallery(photoIndex+(e.key==='ArrowLeft'?-1:1))
      return
    }
    const keys=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp']
    const index=keys.indexOf(e.key)
    if(index>=0){
      stop()
      e.preventDefault()
      const a=index*Math.PI/2
      if(e.shiftKey)rotate(Math.cos(a)*.12,Math.sin(a)*.075)
      else pan(-Math.cos(a)*43,-Math.sin(a)*43)
    }
    if(e.key==='Home')reset()
    if(e.key==='+'||e.key==='=')zoom(.8)
    if(e.key==='-')zoom(1.25)
    if(e.key==='Escape')mode==='cad'?switchMode(false):closeStory()
  })
}
async function init(){
  const [data,roads]=await startData
  world=data
  data.roads=roads
  alt=relief(data)
  map=planViewer(plan,$('parcel'),data,opts=>{stop();Object.assign(camera,opts);invalidate()},()=>switchMode(false),view=>{
    switchMode(false)
    if(view.place===6){go(6);return}
    camera={...preset(0),...view,pitch:.94}
    followSector()
    invalidate()
  },key=>{parcelKey=key;syncAddress()})
  try{draw=renderer(canvas,data,alt)}catch(error){console.error(error)}
  if(!draw){
    $('explore').lastChild.textContent='Village'
    $('compass').hidden=$('light').hidden=true
    notify('WebGL indisponible. Le plan interactif reste accessible.')
  }
  buildControls()
  actions()
  selectNav('explore')
  previews()
  render()
  $('loading').hidden=true
  addEventListener('hashchange',followAddress)
  markSector('bourg')
  if(location.hash)await followAddress()
  document.fonts.ready.then(invalidate)
}
init().catch(error=>{
  console.error(error)
  $('loading').lastElementChild.textContent='Chargement interrompu. Vérifiez la connexion et actualisez la page.'
})

