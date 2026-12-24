import {dataset,path,paintLand} from './terrain.js'
import {icon} from './contenu.js'

const labels={parcelles:'Parcelles',batiments:'Bâtiments',sections:'Sections',
  feuilles:'Feuilles',lieux_dits:'Lieux-dits',subdivisions_fiscales:'Subdivisions fiscales',
  communes:'Commune',prefixes_sections:'Préfixes de section'}
function bounds(polys) {
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  for(const [outline] of polys)for(let i=0;i<outline.length;i+=2){
    const x=outline[i]*.1,z=outline[i+1]*.1
    left=Math.min(x,left)
    top=Math.min(z,top)
    right=Math.max(x,right)
    bottom=Math.max(z,bottom)
  }
  return {x:(left+right)/2,z:(top+bottom)/2,left,right,top,bottom}
}
function name(k,p){
  if(k==='parcelles')return p.section+' '+p.numero
  if(k==='feuilles')return p.section+' / '+p.numero
  if(k==='subdivisions_fiscales')return p.parcelle.slice(-6)+' '+(p.lettre||'')
  if(k==='batiments')return p.type==='01'?'Bâtiment en dur':'Construction légère'
  return p.nom||p.code||p.prefixe||p.id
}
function shape(ctx,rings){
  ctx.beginPath()
  for(const ring of rings){path(ctx,ring,.1);ctx.closePath()}
}

export function planViewer(canvas,panel,data,move,close,visit,selection) {
  const ctx=canvas.getContext('2d')
  let loading,records,selected,mode='parcelles',scale=1,info
  const get=id=>panel.querySelector('#'+id)
  function show(record){
    selected=record
    const parcel=mode==='parcelles'&&record?.[0]
    selection(parcel?parcel.section+Number(parcel.numero):'')
    if(!record){
      info.textContent='Cliquez sur le plan pour identifier un élément.'
      return
    }
    const [p]=record
    const values=[p.contenance!=null?Number(p.contenance).toLocaleString('fr-FR')+' m²':null,
      p.id?'Réf. '+p.id:null,p.echelle?'Échelle au 1/'+p.echelle:null,
      p.updated?'Mise à jour le '+p.updated.split('-').reverse().join('/'):null]
    if(mode==='batiments'){
      const id=records.batiments.indexOf(record)
      const model=data.buildings.find(b=>b[0]===id)
      if(model) values.push((model[4]?'Hauteur IGN':'Hauteur estimée')+' '+(model[1]/10).toLocaleString('fr-FR')+' m')
      if([44,45,46,47,136,137,145].includes(id))values.push('Modèle architectural sur mesure')
    }
    info.replaceChildren()
    const heading=document.createElement('h3')
    heading.textContent=name(mode,p)
    info.append(heading)
    for(const t of values.filter(Boolean)) {
      const row=document.createElement('div')
      row.textContent=t
      info.append(row)
    }
    const manor=p.id==='40054000AA0098'||(mode==='batiments'&&[44,45,46,47].includes(records.batiments.indexOf(record)))
    if(manor)heading.textContent+=' · Manoir de Bareit'
    const target=document.createElement('button')
    target.className='primary'
    target.innerHTML=icon('cube')+'Voir dans le village'
    target.onclick=()=>{
      if(manor){visit({place:6});return}
      const b=record[2]
      visit({x:b.x,z:b.z,d:Math.max(105,Math.min(3800,Math.max(b.right-b.left,b.bottom-b.top)*2.65))})
    }
    info.append(target)
  }
  async function open(){
    if(records)return
    panel.innerHTML='<p>Chargement du cadastre…</p>'
    if(!loading)loading=dataset('cadastre').catch(e=>{loading=null;throw e})
    const loaded=await loading
    if(records)return
    records=loaded
    for(const list of Object.values(records))for(const item of list)item.push(bounds(item[1]))
    panel.innerHTML=`<button class="round close" aria-label="Fermer le cadastre">${icon('close')}</button><h2>Cadastre</h2>
      <details open><summary>Rechercher et afficher</summary>
      <label for="layer">Couche cadastrale</label>
      <select id="layer">${Object.entries(labels).map(([k,title])=>'<option value="'+k+'">'+title+' ('+records[k].length+')</option>').join('')}</select>
      <label for="query">Section et numéro de parcelle</label>
      <form><input id="query" placeholder="Ex. AA 98" autocomplete="off" maxlength="24" required><button class="primary" type="submit">Trouver</button></form></details>
      <div id="result" aria-live="polite"></div><button id="whole" class="secondary">${icon('map')}Toute la commune</button><small>DGFiP · Septembre 2026 · Plan indicatif</small>`
    info=get('result')
    panel.querySelector('.close').onclick=close
    get('whole').onclick=()=>{
      move({x:-530,z:0,d:innerWidth<=740?9100:7100})
      if(innerWidth<740)panel.querySelector('details').open=false
    }
    get('layer').onchange=e=>{
      mode=e.target.value
      show(null)
      move({})
    }
    panel.querySelector('form').onsubmit=e=>{
      e.preventDefault()
      const key=get('query').value.toUpperCase().replace(/[^A-Z0-9]/g,'')
      const parts=key.match(/^([A-Z]+)0*(\d+)$/)
      const result=records.parcelles.find(([p])=>p.id===key||
        (parts&&p.section===parts[1]&&Number(p.numero)===Number(parts[2])))
      if(!result){show(null);move({});info.textContent='Aucune parcelle trouvée. Vérifiez la section et le numéro.';return}
      get('layer').value=mode='parcelles'
      show(result)
      const b=result[2],d=Math.max(95,(b.right-b.left)*2.1,(b.bottom-b.top)*2.1)
      if(innerWidth<740)panel.querySelector('details').open=false
      move({x:b.x-(innerWidth>740?d*.10:0),z:b.z+(innerWidth<=740?d*.09:0),d})
    }
    show(null)
  }
  function draw(camera,w,h,dpr,cad){
    const focal=Math.min(w,h)*.92
    scale=focal/camera.d
    const {x,z}=camera
    const project=(X,Y,Z)=>[w/2+(X-x)*scale,h/2+(Z-z)*scale,camera.d]
    canvas.width=Math.round(w*dpr)
    canvas.height=Math.round(h*dpr)
    ctx.setTransform(scale*dpr,0,0,scale*dpr,(w/2-x*scale)*dpr,(h/2-z*scale)*dpr)
    ctx.fillStyle='#eeeada'
    ctx.fillRect(x-w/scale,z-h/scale,w*2/scale,h*2/scale)
    paintLand(ctx,data,camera.d<660)
    if(cad){
      ctx.fillStyle='rgba(255,253,237,.70)'
      ctx.fillRect(x-w/scale,z-h/scale,w*2/scale,h*2/scale)
    }
    for(const [,,,poly] of data.buildings){
      shape(ctx,[poly])
      ctx.lineWidth=.65/scale
      ctx.fillStyle=cad?'#c79d7a':'#c36e43'
      ctx.strokeStyle='#97603d'
      ctx.fill()
      ctx.stroke()
    }
    if(!cad||!records)return {project,focal}
    function visible(b){
      return b.left<x+w/2/scale&&b.right>x-w/2/scale&&b.top<z+h/2/scale&&b.bottom>z-h/2/scale
    }
    for(const feature of records[mode]) {
      const [p,polys,b]=feature
      if(!visible(b))continue
      const active=selected===feature
      for(const rings of polys){
        shape(ctx,rings)
        ctx.lineWidth=(active?3:mode==='parcelles'?1.1:2)/scale
        ctx.strokeStyle=active?'#ba4020':'#194f43'
        ctx.fillStyle=active?'#ef884470':mode==='parcelles'?'#ffffff20':'#6aa89342'
        ctx.fill('evenodd')
        ctx.stroke()
      }
      const text=name(mode,p)
      if(mode!=='batiments'&&(active||((b.right-b.left)*scale>text.length*8&&(b.bottom-b.top)*scale>21))){
        ctx.font='600 '+14/scale+'px DM, sans-serif'
        ctx.textAlign='center'
        ctx.textBaseline='middle'
        ctx.strokeStyle='#fffcf0'
        ctx.lineWidth=3.3/scale
        ctx.strokeText(text,b.x,b.z)
        ctx.fillStyle=active?'#a23219':'#263f35'
        ctx.fillText(text,b.x,b.z)
      }
    }
    return {project,focal}
  }
  function pick(x,y){
    if(!records)return
    const r=canvas.getBoundingClientRect()
    const px=x*canvas.width/r.width,py=y*canvas.height/r.height
    const record=records[mode].find(([,polys])=>polys.some(rings=>{
      shape(ctx,rings)
      return ctx.isPointInPath(px,py,'evenodd')
    }))
    show(record)
    if(!record)info.textContent='Aucun élément de cette couche ici.'
    if(innerWidth<740)panel.querySelector('details').open=false
    move({})
  }
  function find(value){
    get('query').value=value
    panel.querySelector('form').requestSubmit()
  }
  return {open,draw,pick,find}
}
