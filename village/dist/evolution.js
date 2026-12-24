import {icon} from './contenu.js'
import {clamp} from './terrain.js'

// Toutes les orthophotos partagent la même emprise géographique et le même nord.
export const aerial=['1957','1974','2002','2007','2009','2012','2015','2018','2021','2024']
export const orbit=Array.from({length:12},(_,i)=>'s'+(2014+i))
const all=[...aerial,...orbit]
const flights={1957:'29 juin 1957',1974:'8 juin 1974',2024:'21 août 2024'}
const year=k=>k.replace(/^s/,'')
const family=k=>orbit.includes(k)?orbit:aerial
const label=k=>family(k)===orbit?'Satellite SPOT':'Photo aérienne'
export const bands=['nord','bourg','sud']
export const picture=(k,band='bourg')=>'./data/epoques/'+k+(band==='bourg'?'':'-'+band)+(k==='1957'||k==='1974'?'.png':'.jpg')
export function selection(a,b){
  const left=all.includes(a)?a:aerial[0]
  return [left,b==='seul'?null:all.includes(b)?b:family(left).at(-1)]
}

export function timeline(root,a,b,update,exit,focus=''){
  const $=id=>root.querySelector('#'+id)
  const life=new AbortController()
  const listen=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal:life.signal})
  let [left,right]=selection(a,b)
  let previousRight=right||family(left).at(-1)
  let zoom=1,cx=.5,cy=.5,w,h,iw,ih,minimum=1,visible=[],split=50,playing=false,timer,serial=0
  let ready=false
  const options=[aerial,orbit].map(list=>'<optgroup label="'+label(list[0])+'">'+
    list.map(k=>'<option value="'+k+'">'+(flights[k]||year(k))+'</option>').join('')+'</optgroup>').join('')
  const date=(side,name)=>`<label class="period" id="period-${side}"><span></span><strong></strong>
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2"/></svg>
    <select id="date-${side}" aria-label="${name}">${options}</select></label>`
  root.innerHTML=`
    <div id="landscape" aria-label="Photographies géoréférencées de Brassempouy">
      <div class="slice" id="slice-a"></div><div class="slice" id="slice-b"></div>
      <div id="divider" role="slider" aria-label="Séparation des deux images" aria-valuemin="0" aria-valuemax="100" tabindex="0">
        <b><svg viewBox="0 0 30 20" aria-hidden="true"><path d="M10 4l-6 6 6 6m10-12 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg></b>
      </div>
    </div>
    ${date('a','Date de la vue principale')}${date('b','Date de comparaison')}
    <div id="timeTools">
      <div class="zoom"><button id="timeIn" aria-label="Zoom avant">${icon('plus')}</button><button id="timeOut" aria-label="Zoom arrière">${icon('minus')}</button></div>
      <button class="round" id="timeHome" title="Recentrer le bourg" aria-label="Recentrer le bourg">${icon('locate')}</button>
      <button id="timeManor" title="Zoom sur le manoir de Bareit" aria-label="Zoom sur la parcelle AA 98">AA 98</button>
    </div>
    <div id="timeMessage" role="status" hidden></div>
    <section id="timePanel" aria-label="Frise chronologique">
      <div class="timeHead">
        <h2>Remonter le temps</h2>
        <div class="timeTypes"><button id="air">Aérien</button><button id="space">Satellite</button></div>
        <label id="timeCompare"><input type="checkbox" id="duo">Comparer</label>
      </div>
      <div class="timeControls">
        <button id="runYears"></button>
        <div id="ruler">
          <div class="timeBar"><div id="dots"></div><input id="years" type="range" min="0" step="1" aria-label="Parcourir les dates"></div>
          <div id="ticks"></div>
        </div>
      </div>
    </section>
    <div id="timeSource"><a target="_blank" rel="noopener" href="https://remonterletemps.ign.fr/">IGN</a><span id="spotBy"> · SPOT © Airbus · <a target="_blank" rel="noopener" href="https://dinamis.data-terra.org/diffusion-open-data-couvertures-france/">DINAMIS</a></span> · <a href="https://www.etalab.gouv.fr/licence-ouverte-open-licence/" target="_blank" rel="noopener">Licence Ouverte 2.0</a></div>`

  const map=$('landscape'),divider=$('divider'),slider=$('years')
  function detail(side){
    const pane=$('slice-'+side)
    const key=pane.dataset.shown
    const active=visible.includes('bourg')&&zoom>1.8&&key===pane.dataset.expected&&['2018','2021','2024'].includes(key)
    const existing=pane.querySelector('.bourg')
    if(!active){existing?.remove();return}
    if(existing)return
    const hi=new Image()
    hi.alt=''
    hi.className='bourg'
    hi.onerror=()=>hi.remove()
    hi.src='./data/epoques/'+key+'-bourg.jpg'
    pane.append(hi)
  }
  function position(){
    const area=map.getBoundingClientRect()
    w=Math.max(area.width,1)
    h=Math.max(area.height,1)
    // Même transformation pour les deux clichés, y compris si leurs résolutions diffèrent.
    const ratio=1600/1275
    const base=Math.max(w,h*ratio)
    // Laisser sortir les extrémités de derrière les menus. Au dézoom maximal
    // les trois bandes tiennent entre la navigation et la frise.
    const insetTop=Math.min(h*.29,(w<=740?$('period-a'):document.querySelector('nav')).getBoundingClientRect().bottom+12)
    const insetBottom=Math.min(h*.3,h-$('timePanel').getBoundingClientRect().top+12)
    minimum=Math.min(w,(h-insetTop-insetBottom)*ratio/3)/base
    zoom=clamp(zoom,minimum,9)
    iw=base*zoom
    ih=iw/ratio
    cx=iw<=w?.5:clamp(cx,w/(2*iw),1-w/(2*iw))
    // La bande centrale occupe [0,1], le nord [-1,0] et le sud [1,2].
    const half=h/(2*ih)
    const minY=-1+half-insetTop/ih,maxY=2-half+insetBottom/ih
    cy=minY>=maxY?(minY+maxY)/2:clamp(cy,minY,maxY)
    const next=bands.filter((_,i)=>cy-half<i-1e-8&&cy+half>i-1+1e-8)
    const changed=next.join()!==visible.join()
    visible=next
    map.style.setProperty('--sw',iw+'px')
    map.style.setProperty('--sh',ih+'px')
    map.style.setProperty('--dx',(w/2-cx*iw)+'px')
    map.style.setProperty('--dy',(h/2-cy*ih)+'px')
    separate(split)
    detail('a')
    detail('b')
    $('timeIn').disabled=zoom>=9
    $('timeOut').disabled=zoom<=minimum+.00001
    if(changed&&ready)refresh()
  }
  function setFocus(value){
    focus=value
    update('evolution/'+left+'/'+(right||'seul')+(focus?'/'+focus:''),focus)
  }
  function magnify(ratio,x=w/2,y=h/2){
    if(focus==='aa98')setFocus('')
    const next=clamp(zoom*ratio,minimum,9)
    cx+=(x-w/2)/iw*(1-zoom/next)
    cy+=(y-h/2)/ih*(1-zoom/next)
    zoom=next
    position()
    identifyBand()
  }
  function separate(percent){
    split=clamp(percent,0,100)
    map.style.setProperty('--divide',(w/2+(split/100-.5)*Math.min(iw,w))+'px')
    divider.setAttribute('aria-valuenow',Math.round(split))
    divider.setAttribute('aria-valuetext',Math.round(split)+' % de la première image')
  }
  const points=new Map()
  let dragging=null
  listen(map,'pointerdown',e=>{
    if(e.button!==0)return
    if(divider.contains(e.target)){
      if(points.size)return
      dragging=e.pointerId
      divider.focus({preventScroll:true})
    }else if(dragging===null)points.set(e.pointerId,[e.clientX,e.clientY])
    map.setPointerCapture(e.pointerId)
  })
  listen(map,'pointermove',e=>{
    if(dragging===e.pointerId){
      separate(50+100*(e.clientX-map.getBoundingClientRect().left-w/2)/Math.min(iw,w))
      return
    }
    const p=points.get(e.pointerId)
    if(!p)return
    const x=e.clientX,y=e.clientY
    if(points.size===2){
      const o=Array.from(points.values()).find(q=>q!==p)
      const before=Math.hypot(p[0]-o[0],p[1]-o[1])
      const r=map.getBoundingClientRect()
      if(before>2)magnify(Math.hypot(x-o[0],y-o[1])/before,(x+o[0])/2-r.left,(y+o[1])/2-r.top)
    }else{
      cx-=(x-p[0])/iw
      cy-=(y-p[1])/ih
      position()
      identifyBand()
    }
    points.set(e.pointerId,[x,y])
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(map,name,e=>{
    points.delete(e.pointerId)
    if(e.pointerId===dragging)dragging=null
  })
  listen(map,'wheel',e=>{
    e.preventDefault()
    const r=map.getBoundingClientRect()
    magnify(Math.exp(clamp(-e.deltaY*(e.deltaMode?.04:.0017),-.48,.48)),e.clientX-r.left,e.clientY-r.top)
  },{passive:false})
  listen(map,'dblclick',e=>{
    if(!divider.contains(e.target))magnify(1.7,e.clientX,e.clientY)
    else separate(50)
  })
  divider.onkeydown=e=>{
    const v={ArrowRight:split+2,ArrowLeft:split-2,Home:0,End:100,PageUp:split+10,PageDown:split-10}[e.key]
    if(v!==undefined){e.preventDefault();separate(v)}
  }
  function identifyBand(){
    const region=cy<0?'nord':cy>1?'sud':''
    if(region!==focus)setFocus(region)
  }
  function visit(key){
    const target=['nord','sud','aa98'].includes(key)?key:''
    setFocus(target)
    zoom=target==='aa98'?5.6:1
    cx=target==='aa98'?.5+36/920:.5
    cy=target==='aa98'?(333.33+295)/733.33:target==='nord'?-.5:target==='sud'?1.5:.5
    position()
    separate(50)
  }
  $('timeHome').onclick=()=>visit('')
  $('timeManor').onclick=()=>visit('aa98')
  $('timeIn').onclick=()=>magnify(1.4)
  $('timeOut').onclick=()=>magnify(1/1.4)
  listen(window,'resize',position)
  listen(window,'keydown',e=>{
    if(document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('select'))return
    if(e.key==='Escape'){exit();return}
    if(e.key==='+'||e.key==='=')magnify(1.35)
    if(e.key==='-')magnify(1/1.35)
    if(e.target===slider||e.target===divider)return
    if(['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault()
      cy+=(e.key==='ArrowUp'?-1:1)*.25*h/ih
      position()
      identifyBand()
    }
    if(['ArrowRight','ArrowLeft'].includes(e.key)){
      e.preventDefault()
      changeBy(e.key==='ArrowRight'?1:-1)
    }
  })

  // Une image lente ne doit jamais recouvrir un millésime plus récemment choisi.
  const loaded=new Map()
  function load(k,band){
    const src=picture(k,band)
    if(!loaded.has(src)){
      const img=new Image()
      img.alt=label(k)+' de Brassempouy · '+(flights[k]||year(k))+' · '+band
      img.className='strip-'+band
      img.src=src
      loaded.set(src,img.decode().then(()=>img).catch(err=>{loaded.delete(src);throw err}))
      if(loaded.size>8)loaded.delete(loaded.keys().next().value)
    }
    return loaded.get(src)
  }
  async function show(side,k){
    const pane=$('slice-'+side),badge=$('period-'+side)
    pane.hidden=badge.hidden=!k
    pane.dataset.expected=k||''
    if(!k)return true
    $('date-'+side).value=k
    badge.querySelector('strong').textContent=year(k)
    badge.querySelector('span').textContent=label(k)
    badge.title=label(k)+' · '+(flights[k]||year(k))
    const tiles=visible.join(),id=serial
    if(pane.dataset.shown===k&&pane.dataset.tiles===tiles){pane.classList.remove('pending');return true}
    pane.classList.toggle('pending',pane.dataset.shown!==k)
    try{
      const images=await Promise.all(visible.map(band=>load(k,band)))
      if(life.signal.aborted||serial!==id||pane.dataset.expected!==k)return false
      pane.replaceChildren(...images.map(img=>img.cloneNode()))
      pane.dataset.tiles=tiles
      pane.dataset.shown=k
      detail(side)
      pane.classList.remove('pending')
      return true
    }catch{return false}
  }
  function play(value){
    clearTimeout(timer)
    playing=value
    const btn=$('runYears')
    btn.innerHTML=icon(playing?'pause':'play')
    btn.title=playing?'Mettre en pause':'Lire la chronologie'
    btn.setAttribute('aria-label',btn.title)
    btn.setAttribute('aria-pressed',String(playing))
    if(playing)next()
  }
  function next(){
    const list=family(left)
    left=list[(list.indexOf(left)+1)%list.length]
    refresh()
  }
  function choose(k){
    play(false)
    left=k
    refresh()
  }
  function changeBy(dir){
    const list=family(left)
    choose(list[clamp(list.indexOf(left)+dir,0,list.length-1)])
  }
  function setFamily(list){
    if(list===family(left))return
    if(right)right=list.at(-1)
    previousRight=list.at(-1)
    choose(list[0])
  }
  let ticksFor
  async function refresh(){
    clearTimeout(timer)
    const id=++serial,list=family(left),i=list.indexOf(left)
    $('air').setAttribute('aria-pressed',String(list===aerial))
    $('space').setAttribute('aria-pressed',String(list===orbit))
    $('duo').checked=Boolean(right)
    $('spotBy').hidden=!orbit.includes(left)&&!orbit.includes(right)
    divider.hidden=!right
    map.classList.toggle('solo',!right)
    if(list!==ticksFor){
      ticksFor=list
      slider.max=list.length-1
      $('ticks').replaceChildren()
      $('dots').replaceChildren()
      list.forEach((key,n)=>{
        const btn=document.createElement('button'),dot=document.createElement('i')
        btn.textContent=year(key)
        btn.title=flights[key]||label(key)+' · '+year(key)
        // Sur écran étroit, conserver les extrémités et trois repères intermédiaires.
        btn.classList.toggle('major',list===aerial?[0,2,4,6,9].includes(n):[0,3,6,9,11].includes(n))
        btn.onclick=()=>choose(key)
        btn.style.left=dot.style.left=100*n/(list.length-1)+'%'
        $('ticks').append(btn)
        $('dots').append(dot)
      })
    }
    slider.value=i
    slider.setAttribute('aria-valuetext',label(left)+' · '+year(left))
    $('ruler').style.setProperty('--filled',100*i/(list.length-1)+'%')
    Array.from($('ticks').children).forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)))
    setFocus(focus)
    const msg=$('timeMessage')
    msg.hidden=true
    const loading=setTimeout(()=>{if(!life.signal.aborted&&id===serial){msg.hidden=false;msg.textContent='Chargement des vues…'}},180)
    const ok=await Promise.all([show('a',left),show('b',right)])
    clearTimeout(loading)
    if(life.signal.aborted||id!==serial)return
    msg.hidden=true
    if(ok.includes(false)){
      play(false)
      msg.hidden=false
      msg.innerHTML='Une vue est indisponible. <button>Réessayer</button>'
      msg.firstElementChild.onclick=refresh
    }else if(playing){
      if(i===list.length-1)play(false)
      else{
        for(const band of visible)load(list[i+1],band).catch(()=>{})
        timer=setTimeout(next,1550)
      }
    }
  }
  $('date-a').onchange=e=>choose(e.target.value)
  $('date-b').onchange=e=>{play(false);right=previousRight=e.target.value;refresh()}
  $('duo').onchange=e=>{play(false);right=e.target.checked?previousRight:null;refresh()}
  $('air').onclick=()=>setFamily(aerial)
  $('space').onclick=()=>setFamily(orbit)
  slider.oninput=()=>choose(family(left)[Number(slider.value)])
  $('runYears').onclick=()=>play(!playing)
  listen(document,'visibilitychange',()=>{if(document.hidden)play(false)})
  visit(focus)
  ready=true
  play(false)
  refresh()
  return {
    visit,
    get sector(){return focus},
    pause:()=>play(false),
    destroy(){life.abort();clearTimeout(timer);loaded.clear();root.replaceChildren()}
  }
}
