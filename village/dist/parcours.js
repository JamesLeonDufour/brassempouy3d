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
export function barriers(data){
  const rings=data.buildings.map(b=>{
    const p=b[3],xs=p.filter((_,i)=>!(i%2)),zs=p.filter((_,i)=>i%2)
    return {p,x0:Math.min(...xs)/10,x1:Math.max(...xs)/10,z0:Math.min(...zs)/10,z1:Math.max(...zs)/10}
  }).filter(b=>b.x1>=-460&&b.x0<=460&&b.z1>=-1065&&b.z0<=1130)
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

// Petit personnage avec chapeau, sac, écharpe et animation de marche.
export function explorer({point,box,frustum,face,alt},pos,yaw,phase,goal){
  const [x,z]=pos,Y=alt(x,z)+.06
  const bounce=.062*Math.abs(Math.sin(phase))
  const p=(u,y,v)=>point(x,z,yaw,u,Y+y+bounce,v)
  function b(u,y,v,w,h,d,c){
    const [X,H,Z]=p(u,y,v)
    box(X,Z,H,w,d,h,c,yaw)
  }
  const leather=0x633f2b,skin=0xeaa576
  for(const i of [-1,1]){
    const f=i*Math.sin(phase)
    b(.136*i,.14+.082*f,.16*f,.19,.54,.22,0x345561)
    b(.136*i,.082*f,.16*f-.046,.22,.19,.34,leather)
    b(.318*i,.79,-.17*f,.159,.39,.2,0xf2ab38)
    b(.318*i,.69,-.21*f,.149,.16,.17,skin)
  }
  b(0,.57,0,.49,.66,.33,0xe79027)
  b(0,.62,.22,.45,.54,.24,0x75412b)
  b(0,.88,.25,.49,.23,.26,0xb56837)
  b(0,.84,.39,.11,.14,.035,0xf3be65)
  b(0,1.1,0,.56,.16,.46,0xca3126)
  b(.2,.82,.39,.13,.43,.06,0xbf3028)
  b(0,1.23,0,.49,.47,.45,skin)
  b(0,1.28,.165,.53,.42,.23,0x502f24)
  for(const i of [-1,1])b(.11*i,1.43,-.23,.054,.072,.02,0x352d2b)
  for(const [dy,l,r,h,c] of [[1.63,.47,.46,.075,0xffcb70],[1.7,.32,.26,.23,0xf3bb61],[1.71,.33,.31,.091,leather]])
    frustum(x,z,Y+bounce+dy,l,r,h,12,c,yaw)
  // Anneau doré au sol et petit losange à collecter.
  const [gx,gz]=goal,y=alt(gx,gz)
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12
    box(gx+1.24*Math.cos(a),gz+1.24*Math.sin(a),y+.08,.12,.32,.14,0xffcf45,-a)
  }
  frustum(gx,gz,y+.62,0,.49,.64,5,0xffad29)
  frustum(gx,gz,y+1.26,.49,.01,.64,5,0xffde61)
}
