import {icon} from './contenu.js'
import {clamp} from './terrain.js'

const fmt=n=>n.toFixed(1).replace('.',',')
const length=320

// Les deux altitudes par point viennent des services IGN. La pente est calculée
// sur une fenêtre glissante de 30 m, centrée si aucun bord ne la limite.
export function read(rows,m){
  const k=clamp(m,0,length)/2,i=Math.floor(k),f=k-i
  return rows[i].map((v,n)=>(v+(rows[Math.min(i+1,rows.length-1)][n]-v)*f)/100)
}
export function slope(rows,m){
  const a=clamp(m-15,0,length-30)
  return (read(rows,a+30)[2]-read(rows,a)[2])*100/30
}
export function profile(root,rows,arg,webgl,view,exit){
  if(!document.getElementById('profileCss')){
    const css=document.createElement('link')
    css.id='profileCss'
    css.rel='stylesheet'
    css.href='./pente.css'
    document.head.append(css)
  }
  const get=id=>root.querySelector('#'+id)
  const heights=rows.map(([, ,z])=>z/100)
  const bottom=heights.indexOf(Math.min(...heights)),run=length-2*bottom
  const gain=heights.at(-1)-heights[bottom]
  const y=z=>63-(z-115)*5.45
  const path=heights.map((z,i)=>(i?'L':'M')+i*4+','+y(z).toFixed(2)).join('')
  let d=/^\d{1,3}$/.test(arg)?clamp(Number(arg),0,length):132
  let elevated=false
  const stops=[[0,'Départ'],[48,'Bareit'],[132,'Point bas'],[191,'Montée'],[320,'Église']]
  root.innerHTML=`
    <div id="gradeTop"><div><small>Brassempouy · 320 m</small><h2>Rue du Musée</h2></div>
      <button id="leaveGrade" class="round" aria-label="Fermer le profil">${icon('close')}</button>
    </div>
    ${webgl?'':'<span id="gradePin"></span>'}
    <section id="gradePanel" aria-label="Altitude le long de la rue">
      <div id="gradeStats">
        <span><small>Distance</small><b id="metres"></b></span>
        <span><small>Altitude</small><b id="altitude"></b></span>
        <span><small>Pente sur 30 m</small><b id="incline"></b></span>
        <button id="liftGrade" ${webgl?'':'hidden'}></button>
      </div>
      <div id="graph">
        <svg viewBox="0 0 640 72" preserveAspectRatio="none" aria-hidden="true">
          <path d="${path}V72H0Z" fill="#d2e0c3"/>
          <path d="M0 10H640M0 36H640M0 63H640" stroke="#1b433831" stroke-dasharray="4 5"/>
          <path d="${path}" fill="none" stroke="#20604d" stroke-width="3" vector-effect="non-scaling-stroke"/>
        </svg>
        <i></i><b></b>
        <input id="walkStreet" type="range" min="0" max="320" step="1" aria-label="Avancer dans la rue vers l’église">
      </div>
      <div id="streetStops">${stops.map(([m,t])=>'<button data-metres="'+m+'">'+t+'</button>').join('')}</div>
      <div id="gradeSummary">Du point bas à l’église · +${fmt(gain)} m sur ${run} m (${fmt(gain*100/run)} %)</div>
      <small id="gradeCredit">IGN · LiDAR HD &nbsp;·&nbsp; Hauteurs amplifiées sur le graphique uniquement</small>
    </section>`
  document.body.classList.add('climbing')
  root.hidden=false
  const slider=get('walkStreet')
  function display(){
    const [x,z,height]=read(rows,d)
    const [x0,z0]=read(rows,d-3),[x1,z1]=read(rows,d+8)
    // Dans le virage de la place, garder le clocher en vue.
    const blend=clamp((d-280)/34,0,1)
    const pitch=elevated?.29:.052-.24*blend*blend
    const yaw=(1-blend)*Math.atan2(x0-x1,z0-z1)+blend*Math.atan2(x+18.47,z+1.05)
    view({x,z,yaw,pitch,d:webgl?.05:90,lift:elevated?7:1.72,walk:true})
    const slopeNow=slope(rows,d)
    get('metres').textContent=d+' m'
    get('altitude').textContent=fmt(height)+' m'
    get('incline').textContent=(slopeNow>0?'+':'')+fmt(slopeNow)+' %'
    get('graph').style.setProperty('--along',d/length*100+'%')
    get('graph').style.setProperty('--elev',y(height)/72*100+'%')
    get('liftGrade').textContent=elevated?'Au sol':'En hauteur'
    slider.value=d
    slider.setAttribute('aria-valuetext',d+' m, altitude '+fmt(height)+' m, pente '+fmt(slopeNow)+' %')
    for(const b of root.querySelectorAll('[data-metres]'))b.setAttribute('aria-pressed',String(+b.dataset.metres===d))
    history.replaceState(null,'',location.pathname+location.search+'#pente/'+d)
  }
  function close(){
    document.body.classList.remove('climbing')
    root.hidden=true
    root.replaceChildren()
    root.onwheel=null
    exit()
  }
  get('leaveGrade').onclick=close
  get('liftGrade').onclick=()=>{elevated=!elevated;display()}
  for(const b of root.querySelectorAll('[data-metres]'))b.onclick=()=>{d=+b.dataset.metres;display()}
  slider.oninput=()=>{d=Number(slider.value);display()}
  root.onwheel=e=>{
    if(e.ctrlKey||e.metaKey)return
    e.preventDefault()
    d=clamp(d-Math.sign(e.deltaY)*4,0,length)
    display()
  }
  display()
  slider.focus({preventScroll:true})
  return {close}
}
