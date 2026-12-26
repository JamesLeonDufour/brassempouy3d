// Chemin de jeu sur le réseau de rues et de sentiers du modèle, en mètres.
const square=[-6.8,46],rue=[[-10.5,26.9],[-13.2,21.4],[-16.2,17.1],[-19.3,12.9]]
export const stages=[
  {place:'Manoir de Bareit',name:'Les yeux du toit',icon:'manor',path:[[4,279.6],[11,274.9]],digit:1,
    clue:'Regarde au-dessus des volets rouges, sur l’aile à droite de la tourelle.',
    fact:'Les trois petites fenêtres qui dépassent du toit sont des lucarnes. La partie la plus ancienne du manoir remonte à 1750.'},
  {place:'Rue du Musée',name:'La carte déchirée',icon:'gallery',
    path:[[22.6,266.5],[28.5,259.1],[30.9,252.9],[31.2,244.8],[29.5,232.3],[20.3,181.4],[17.3,164.2],[14.2,149.3]],
    clue:'Commence par le ciel. La flèche de l’église doit être au milieu, tout en haut.',
    fact:'Marcel Delboy a photographié la rue vers 1900–1920. Aujourd’hui encore, le clocher indique le nord de la rue.'},
  {place:'La mairie',name:'Les doubles du village',icon:'flag',path:[[7.9,118.9],[.1,80.5],[-2.8,66.8],square,[-32.8,50.8]],digit:8,
    clue:'Repère une paire à la fois. Les cartes restent à la même place.',
    fact:'La mairie occupe l’ancien château du comte de Poudenx. Son passage mène au parvis du musée.'},
  {place:'Église Saint-Saturnin',name:'L’heure du clocher',icon:'church',path:[square,...rue,[-22.8,3.7]],digit:9,
    clue:'La grande aiguille indique les minutes. La petite doit pointer sur le 4.',
    fact:'Le clocher est aussi un porche. On peut passer sous sa tour pour rejoindre la place.'},
  {place:'PréhistoSite',name:'Un visage minuscule',icon:'museum',path:[...rue.slice().reverse(),square,[-1.3,45.7],[8.6,47.1]],
    clue:'La statuette est plus petite que ton pouce et son matériau vient d’une défense de mammouth.',
    fact:'La Dame mesure 3,65 cm. L’original en ivoire de mammouth est au musée d’Archéologie nationale à Saint-Germain-en-Laye.'},
  {place:'ArchéoParc',name:'Le défi du propulseur',icon:'tree',digit:4,
    path:[[9.6,54.9],[13,54.6],[15.1,62.2],[19.1,61.8],[22,72],[25.6,71],[21.5,55],[18.6,38.4],[23.4,35],[29.2,31],[31.4,28.5],[34.6,28.9],[36.4,31.2],[39,46.8],[42.5,68.7],[45.2,69.3],[49.4,62.8],[51.5,49],[53,41.6],[53.6,37.2],[63.9,22.7]],
    clue:'Surveille le centre de la cible. Tu peux aussi activer la visée manuelle.',
    fact:'Le propulseur prolonge le geste du bras. Les chasseurs du Paléolithique s’en servaient pour lancer une longue sagaie.'},
  {place:'Grotte du Pape',name:'Le secret de la Dame',icon:'cave',path:[[-1935.5,566],[-1932,555.7]],
    clue:'Relis les quatre chiffres dans l’ordre du carnet, du manoir à l’ArchéoParc.',
    fact:'En 1894, Édouard Piette et Joseph de Laporterie ont découvert la Dame à la capuche dans la grotte du Pape. Ce site protégé se visite avec un guide.'}
]
export const route=i=>i===0||i===6?stages[i].path:[stages[i-1].path.at(-1),...stages[i].path]
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export function nearest(pos,path){
  let best=Infinity,point,index
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z
    const t=Math.max(0,Math.min(1,((pos[0]-x)*dx+(pos[1]-z)*dz)/(dx*dx+dz*dz)))
    const p=[x+dx*t,z+dz*t],d=distance(p,pos)
    if(d<=best){point=p;best=d;index=i}
  }
  return {point,index,gap:best}
}
export function buildings(data,alt){
  return data.buildings.map(b=>{
    const p=b[3],xs=p.filter((_,i)=>!(i%2)),zs=p.filter((_,i)=>i%2)
    const top=alt?Math.max(alt(p[0]/10,p[1]/10)+b[1]/10+1.25,b[7]!=null?b[7]/10:-Infinity):0
    return {id:b[0],p,top,x0:Math.min(...xs)/10,x1:Math.max(...xs)/10,z0:Math.min(...zs)/10,z1:Math.max(...zs)/10}
  }).filter(b=>b.x1>=-460&&b.x0<=460&&b.z1>=-1065&&b.z0<=1130)
}

export function barriers(data,rings=buildings(data)){
  return ([x,z])=>{
    if(x< -1000)return Math.abs(x+1932)>13||z>579||z<554
    if(Math.abs(x)>460||z< -1065||z>1130)return true
    for(const {p,x0,x1,z0,z1} of rings){
      if(x<x0||x>x1||z<z0||z>z1)continue
      let inside=false
      for(let j=0,k=p.length-2;j<p.length;k=j,j+=2){
        const X=p[j]/10,Z=p[j+1]/10,u=p[k]/10,v=p[k+1]/10
        if((Z>z)!==(v>z)&&x<X+(z-Z)*(u-X)/(v-Z))inside=!inside
      }
      if(inside)return true
    }
    return false
  }
}

// Marche articulée. Les chaussures suivent l’altitude locale et la foulée suit la distance.
export function explorer({point,box,frustum,face,alt},pos,yaw,phase,goal,walking=0,night=false,gear=null){
  const [x,z]=pos,Y=alt(x,z)+.022
  const bounce=.045*walking*Math.abs(Math.sin(phase))
  const p=(u,y,v)=>point(x,z,yaw,u,Y+y+bounce,v)
  function b(u,y,v,w,h,d,c){
    const [X,H,Z]=p(u,y,v)
    box(X,Z,H,w,d,h,c,yaw)
  }
  // Sections elliptiques superposées, également utilisées pour les articulations.
  function shape(sections,col,n=10){
    let prev
    for(const [u,y,v,w,d] of sections){
      const ring=Array.from({length:n},(_,i)=>{
        const a=(i+.5)*2*Math.PI/n
        return p(u+w*Math.cos(a),y,v+d*Math.sin(a))
      })
      if(prev)for(let i=0;i<n;i++){
        const j=(i+1)%n
        face([prev[i],ring[i],ring[j],prev[j]],col)
      }
      else face(ring,col)
      prev=ring
    }
    face(prev,col,1,1,true)
  }
  const leather=0x613c29,skin=0xf1ad78,boots=0x794329,pants=0x315165
  const coat=0xf59a25,trim=0xffc149,hair=0x493027,scarf=0xd33828
  for(const i of [-1,1]){
    const f=i*walking*Math.sin(phase),lift=.155*walking*Math.max(0,-i*Math.cos(phase))
    const foot=.315*f,knee=.16*f-lift*.77,u=.125*i
    const [X,,Z]=p(u,0,foot)
    const floor=lift+alt(X,Z)-Y-.012-bounce
    shape([[u,floor+.12,foot,.092,.097],[u,.39+lift*.32,knee,.1,.118],[u,.76,0,.117,.141]],pants,8)
    b(u,floor,foot-.045,.21,.057,.342,0x382d29)
    shape([[u,floor+.04,foot-.042,.117,.18],[u,floor+.13,foot-.042,.118,.176],[u,floor+.21,foot,.098,.106]],boots,8)
    b(u,floor+.17,foot,.198,.042,.218,leather)
    if(gear)continue
    const arm=i*.292,wrist=-.318*f-.058
    shape([[arm,.79,wrist,.081,.083],[i*.326,.94,-.157*f,.094,.1],[i*.251,1.204,0,.103,.119],[i*.227,1.24,0,.064,.071]],coat,8)
    shape([[arm,.758,wrist,.082,.084],[arm,.83,wrist,.089,.094]],trim,8)
    shape([[arm,.65,wrist,.053,.066],[arm,.703,wrist,.08,.092],[arm,.788,wrist,.067,.074]],skin,8)
  }
  shape([[0,.59,0,.235,.151],[0,.74,0,.249,.174]],pants)
  shape([[0,.68,0,.287,.199],[0,.86,0,.258,.174],[0,1.16,0,.3,.202],[0,1.273,0,.185,.126]],coat,12)
  b(0,.70,-.19,.03,.49,.028,0xce6715)
  for(const i of [-1,1]){
    b(i*.156,.753,-.155,.145,.116,.053,0xe68c23)
    b(i*.156,.849,-.162,.154,.04,.064,trim)
    b(i*.19,.949,-.153,.063,.286,.07,leather)
    b(i*.19,1.02,-.197,.076,.067,.02,0xffd675)
    b(i*.186,1.191,.02,.07,.058,.365,leather)
  }
  // Sac en cuir, rabat, boucles et couverture roulée.
  b(0,.712,.201,.446,.423,.216,leather)
  b(0,.737,.232,.419,.377,.213,0xa55d33)
  b(0,.964,.25,.455,.153,.219,0xc17a40)
  for(const i of [-1,1]){
    b(.131*i,.795,.345,.051,.3,.044,leather)
    b(.131*i,.884,.374,.071,.061,.03,0xffca65)
  }
  b(0,1.112,.233,.532,.108,.146,0x48796b)
  for(const i of [-1,1])b(.142*i,1.107,.23,.043,.125,.153,leather)
  shape([[.219,.884,.36+.046*walking*Math.sin(phase),.067,.03],[.237,1.12,.286,.073,.04],[.111,1.264,.138,.085,.062]],scarf,6)
  shape([[0,1.172,0,.232,.225],[0,1.252,0,.303,.266],[0,1.316,0,.234,.224]],scarf,12)
  shape([[0,1.283,-.044,.156,.174],[0,1.385,-.024,.252,.232],[0,1.585,0,.252,.223],[0,1.73,0,.188,.18]],skin,14)
  shape([[0,1.302,.115,.188,.136],[0,1.46,.105,.27,.169],[0,1.698,.049,.283,.216]],hair,12)
  for(const i of [-1,1]){
    shape([[.236*i,1.367,0,.04,.047],[.246*i,1.432,0,.06,.073],[.239*i,1.484,0,.045,.055]],skin,8)
    b(.104*i,1.439,-.239,.046,.069,.023,0x302728)
    b(.104*i,1.481,-.254,.016,.018,.01,0xfff9dd)
    b(.109*i,1.534,-.223,.084,.023,.02,hair)
    b(.228*i,1.479,-.074,.042,.163,.091,hair)
  }
  b(0,1.406,-.251,.061,.056,.052,0xe29765)
  b(0,1.35,-.246,.077,.015,.013,0x8c4436)
  // Chapeau de feutre et ruban.
  for(const [dy,l,r,h,c] of [[1.608,.437,.456,.042,0xa76130],[1.65,.46,.324,.049,0xffcf78],
    [1.681,.331,.257,.231,0xf5b754],[1.703,.335,.315,.081,leather],[1.912,.257,.216,.021,0xffcb69]])
    frustum(x,z,Y+bounce+dy,l,r,h,18,c,yaw)
  b(.23,1.712,.223,.071,.069,.046,0xeab256)
  if(night){
    const [X,H,Z]=p(.168,.73,-.235)
    frustum(X,Z,H,.043,.043,.092,8,0xffeb9b,0,6)
    for(const dy of [-.012,.092])frustum(X,Z,H+dy,.057,.057,.016,8,leather)
  }
  if(gear)gear(p,coat,trim,skin)
  if(!goal)return
  const [gx,gz]=goal,y=alt(gx,gz)
  for(let i=0;i<28;i++){
    const a=i*Math.PI/14,X=gx+1.24*Math.cos(a),Z=gz+1.24*Math.sin(a)
    box(X,Z,alt(X,Z)+.052,.101,.251,.075,0xffcf45,-a,6)
  }
  if(distance(pos,goal)<1.55)return
  frustum(gx,gz,y+.62,0,.41,.62,6,0xffab29,0,6)
  frustum(gx,gz,y+1.24,.41,.01,.62,6,0xffe985,0,6)
}
