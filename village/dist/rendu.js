import {groundTextures,streetTexture,clamp,lamps} from './terrain.js'
import {makeVillage} from './maquette.js'

// Caméra orbitale. La même projection est utilisée par WebGL et par les repères HTML.
export function projection({x,z,yaw,pitch,d,lift=3,walk,zoom=1,air},alt,w,h) {
  const pos=[x,alt(x,z)+lift,z]
  const c=Math.cos(yaw),s=Math.sin(yaw),v=Math.sin(pitch),u=Math.cos(pitch)
  const [right,up,back]=air?.axes||[[c,0,-s],[-s*v,u,-c*v],[s*u,v,c*u]]
  // Le roulis tourne la base de la caméra, y compris les rayons de visée.
  if(air?.roll){
    const a=Math.cos(air.roll),b=Math.sin(air.roll)
    for(let i=0;i<3;i++){
      const r=right[i]
      right[i]=a*r-b*up[i]
      up[i]=b*r+a*up[i]
    }
  }
  const focal=air?air.lens:d===0?Math.max(h*.79,w*.52)*zoom:walk?h*1.32:Math.max(h*1.48,w*.71)
  function project(x,y,z) {
    const X=x-pos[0],Y=y-pos[1],Z=z-pos[2]
    const dot=t=>X*t[0]+Y*t[1]+Z*t[2]
    const depth=d-dot(back)
    return [w/2+dot(right)*focal/depth,h/2-dot(up)*focal/depth,depth]
  }
  return {pos,right,up,back,project,focal,d,walk,air}
}
const common=`
precision highp float;
attribute vec3 aPos;
attribute vec4 aData;
uniform vec3 shadowFrame;
vec3 shadow(vec3 p) {
  return vec3((p.x+.568*p.y)/shadowFrame.x,(p.z-.716*p.y-shadowFrame.z)/shadowFrame.y,.45-p.y/256.);
}
`
const vertex=common+`
uniform vec3 center, right, up, back;
uniform vec3 scale;
varying vec3 world;
varying vec4 shade;
varying float depth;
void main(){
  vec3 p=aPos-center;
  depth=scale.z-dot(back,p);
  float clip=scale.z==0.?.12:1.6;
  gl_Position=vec4(scale.x*dot(right,p), scale.y*dot(up,p), depth*(1.+clip/12000.)-clip,depth);
  world=aPos;
  shade=aData;
}`
// Ciel procédural en coordonnées du monde, stable quand la caméra tourne.
const noise=`
float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}`
const skyVertex=`
  attribute vec2 aPos;
  uniform vec3 horizontal,vertical,axis;
  varying highp vec3 ray;
  void main(){ray=aPos.x*horizontal+aPos.y*vertical-axis;gl_Position=vec4(aPos,1.,1.);}`
const skyFragment=`
precision highp float;
varying vec3 ray;
uniform float timeOfDay;
${noise}
void main(){
  vec3 v=normalize(ray);
  float h=max(0.,v.y);
  vec3 horizon=vec3(.84,.903,.80),zenith=vec3(.22,.57,.88);
  vec3 shine=vec3(1.,.89,.59),puff=vec3(1.,.993,.943);
  float elevation=.36;
  if(timeOfDay>.5){
    horizon=vec3(1.,.759,.581);zenith=vec3(.46,.395,.65);
    shine=vec3(1.,.57,.23);puff=vec3(1.,.778,.612);elevation=.105;
  }
  if(timeOfDay>1.5){
    horizon=vec3(.126,.218,.323);zenith=vec3(.02,.044,.127);
    shine=vec3(.57,.72,1.);puff=vec3(.21,.262,.376);elevation=.23;
  }
  vec3 sky=mix(horizon,zenith,1.-exp(-5.3*h));
  float sun=max(0.,dot(v,normalize(vec3(-.568,elevation,.716))));
  sky+=shine*(.20*pow(sun,12.)+.5*pow(sun,380.));
  sky+=vec3(.09,.043,.012)*pow(1.-h,6.)*max(0.,1.-timeOfDay);
  sky=mix(sky,vec3(1.,.987,.84),smoothstep(.99965,.99979,sun));
  if(timeOfDay>1.5){
    vec2 star=v.xz*430.;
    sky+=smoothstep(.992,1.,hash(floor(star)))*(1.-smoothstep(.0,.32,length(fract(star)-.5)))*smoothstep(.05,.4,h);
  }
  vec2 uv=2.3*v.xz/(h+.055);
  float cloud=.56*noise2(uv)+.26*noise2(uv*2.17)+.13*noise2(uv*4.6)+.05*noise2(uv*11.);
  cloud+=.023*(noise2(uv*19.)-.5);
  puff*=.84+.19*smoothstep(.48,.74,cloud);
  sky=mix(sky,puff,.87*smoothstep(.465,.72,cloud)*smoothstep(.015,.19,h));
  gl_FragColor=vec4(sky,1.);
}`
const fragment=`
precision highp float;
varying vec3 world;
varying vec4 shade;
varying float depth;
uniform float timeOfDay;
${noise}
uniform float radius,playing,vf,aerial;
uniform vec3 center,back;
uniform vec4 flash;
uniform vec2 screen,feet;
uniform vec3 lanterns[4];
uniform sampler2D wideMap, nearMap, shadowMap, streetMap, outerShadow;
float occlusion(sampler2D source,vec2 p,float height){
  vec2 tex=texture2D(source,p).rg;
  float delta=height-dot(tex,vec2(1.,1./255.));
  return smoothstep(.0012,.0038,delta);
}
float shadeAt(sampler2D source,vec2 p,float h,vec2 stepSize){
  vec2 a=vec2(stepSize.x,0.),b=vec2(0.,stepSize.y);
  return .2*(occlusion(source,p,h)+occlusion(source,p-a,h)+occlusion(source,p+a,h)+occlusion(source,p-b,h)+occlusion(source,p+b,h));
}
void main() {
  vec3 col=shade.rgb;
  float k=shade.a*255.;
  vec2 loc=world.xz;
  // Dévoiler le personnage lorsque le bâti masque la caméra.
  if(playing>.5&&k>.5&&depth<radius-.18){
    vec2 p=(gl_FragCoord.xy-.5*screen)/screen.y;
    p.y+=.08;
    float halo=clamp(1.48*vf/radius,.125,.4);
    float mask=length(p*vec2(1.,.77));
    float keep=smoothstep(.66*halo,halo+.085,mask);
    if(keep<1.&&hash(floor(gl_FragCoord.xy))>=keep)discard;
  }
  float edge=min(500.-abs(loc.x),1150.-abs(loc.y-30.));
  if(k<.5) {
    vec3 wide=texture2D(wideMap,.5+loc/7200.).rgb;
    vec3 close=texture2D(nearMap,.5+(loc-vec2(0.,30.))/vec2(1000.,2300.)).rgb;
    vec3 surface=mix(wide,close,smoothstep(.0,28.,edge));
    if(playing>.5||radius<140.){
      vec2 uv=(loc-vec2(-100.,-40.))/vec2(200.,400.);
      float inset=min(100.-abs(loc.x),200.-abs(loc.y-160.));
      if(inset>0.)surface=mix(surface,texture2D(streetMap,uv).rgb,smoothstep(0.,8.,inset));
    }
    if(playing>.5){
      vec2 foot=loc-feet;
      float contact=1.-smoothstep(.11,.54,length(foot));
      vec2 along=vec2(dot(foot,vec2(.784,.621)),dot(foot,vec2(.621,-.784)));
      float body=1.-smoothstep(.20,.41,length((along-vec2(0.,.78))*vec2(1.,.37)));
      float head=1.-smoothstep(.26,.51,length(along-vec2(0.,1.49)));
      surface*=1.-.33*contact-.27*max(body,head);
    }
    if(depth<72.){
      float a=noise2(loc*.68),b=noise2(loc*8.);
      float grass=smoothstep(.018,.09,surface.g-surface.r);
      float fleck=grass*smoothstep(.72,.93,b)*.148;
      surface*=1.+((a-.5)*.15+(b-.5)*.13+fleck)*(1.-smoothstep(20.,72.,depth));
      if(depth<24.){
        float grit=hash(floor(loc*64.))-.5;
        surface+=vec3(.09,.085,.075)*grit*(1.-smoothstep(5.,24.,depth));
      }
    }
    if(aerial>.5){
      float shade=noise2(loc*.0024)+.36*noise2(loc*.0056);
      surface*=.84+.19*smoothstep(.43,.88,shade);
    }
    col*=surface;
  } else if (abs(k-2.)<.2) {
    float t=world.y*7.7;
    vec2 tile=vec2(4.7*(loc.x+loc.y),t);
    tile.x+=.48*mod(floor(t),2.);
    float lip=smoothstep(0.,.10,fract(t));
    float warm=hash(floor(tile))-.5;
    col*=(1.+(.148*warm+.108*(lip-1.)+.085*sin(6.283*tile.x))*(1.-smoothstep(36.,109.,depth)));
  } else if(abs(k-3.)<.2&&timeOfDay<1.5){
    float gleam=smoothstep(.61,.76,noise2(vec2(loc.x+loc.y-world.y*.53,world.y)*.75));
    vec3 ray=normalize(world-center-radius*back);
    float reflection=smoothstep(-.28,.22,ray.y+.08*gleam);
    vec3 glass=mix(vec3(.11,.23,.22),vec3(.59,.78,.9),reflection);
    col=mix(col,glass,.35+.19*gleam);
    col+=.13*vec3(1.,.88,.65)*pow(max(0.,dot(ray,normalize(vec3(.57,.38,-.72)))),24.);
  } else if(abs(k-4.)<.2&&depth<105.){
    float leaves=noise2((loc+world.y*.31)*4.);
    float clusters=noise2(loc*1.6+world.y);
    col*=1.+((leaves-.5)*.32+(clusters-.5)*.29)*(1.-smoothstep(42.,105.,depth));
    col+=vec3(.07,.061,.008)*smoothstep(.56,.82,clusters);
  } else if(abs(k-7.)<.2&&depth<50.) {
    float slat=fract(world.y*8.);
    float groove=smoothstep(.0,.13,slat);
    col*=1.+(.16*slat-.045-.28*(1.-groove))*(1.-smoothstep(20.,50.,depth));
  } else if(abs(k-5.)<.2) {
    vec2 block=vec2((loc.x+loc.y)*1.61,world.y*3.);
    block.x+=.5*mod(floor(block.y),2.);
    float stone=fract(sin(dot(floor(block),vec2(24.23,66.06)))*1545.8);
    vec2 joint=smoothstep(vec2(.0),vec2(.058),fract(block));
    float weather=noise2(block*.32)-.5;
    col*=1.+(.105*(stone-.5)-.082*(1.-joint.x*joint.y)+weather*.105)*(1.-smoothstep(35.,133.,depth));
  }
  vec2 suv=(loc+world.y*vec2(.568,-.716)-vec2(0.,113.))/550.+.5;
  float falloff=smoothstep(.0,.08,min(min(suv.x,1.-suv.x),min(suv.y,1.-suv.y)));
  if(edge>0.){
    float bias=abs(k-4.)<.2?.0035:abs(k-5.)<.2?.0015:0.;
    float h=.45-world.y/256.-bias,occ=0.;
    if(falloff>0.)occ=falloff*shadeAt(shadowMap,suv,h,vec2(.00032));
    if(falloff<1.){
      vec2 uv=(loc+world.y*vec2(.568,-.716)-vec2(0.,30.))/vec2(1140.,2500.)+.5;
      occ+=(1.-falloff)*shadeAt(outerShadow,uv,h,vec2(.00065,.00032));
    }
    col*=1.-vec3(.45,.385,.276)*occ*smoothstep(0.,48.,edge);
    col+=vec3(.025,.034,.05)*occ;
  }
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  col+=grain*.021;
  vec3 mist=vec3(.84,.903,.80);
  if(timeOfDay>.5) {
    if(timeOfDay<1.5) {
      col=col*vec3(1.13,.822,.67)+vec3(.058,.002,.048);
      mist=vec3(1.,.759,.581);
    } else {
      col=col*vec3(.27,.34,.50)+vec3(.032,.077,.113);
      mist=vec3(.126,.218,.323);
      if(depth<180.){
        float pool=0.;
        for(int i=0;i<4;i++){
          vec3 q=world-lanterns[i];
          pool+=max(0.,1.-dot(q,q)*.013);
        }
        col+=shade.rgb*vec3(.52,.313,.118)*pool*pool;
      }
      if(playing!=0.){
        float warm=1.-smoothstep(.15,4.4,distance(loc,feet));
        col+=shade.rgb*vec3(.44,.245,.09)*warm*warm;
      }
      if(abs(k-3.)<.2) col=vec3(1.,.785,.392);
    }
  }
  if(flash.w>0.){
    vec3 delta=world-flash.xyz;
    col+=vec3(1.,.43,.09)*flash.w/(1.+dot(delta,delta));
  }
  if(abs(k-6.)<.2)col=mix(vec3(1.,.69,.13),shade.rgb,.74);
  float haze=max(0.,(depth-radius*.83)/max(295.,radius*1.33));
  if(aerial>.5){
    float range=length(world-center-radius*back);
    haze=max(0.,range-90.)/1330.;
    float edgeMist=smoothstep(3000.,3590.,max(abs(loc.x),abs(loc.y)));
    if(timeOfDay<.5)mist=vec3(.93,.946,.812);
    col=mix(col,mist,max(edgeMist,1.-exp(-haze*.46-haze*haze*.60)));
  }else col=mix(col,mist,1.-exp(-haze*.76-haze*haze*.53));
  col=mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,1.055);
  gl_FragColor=vec4(col,1.);
}`

// Écarter les lots hors du champ de vision et réunir les plages adjacentes.
export function drawVisible(chunks,{pos,right,up,back,focal,d},w,h,draw,far=Infinity){
  const u=w/(2*focal),v=h/(2*focal),a=Math.hypot(u,1),b=Math.hypot(v,1)
  let start=0,end=0
  for(const p of chunks){
    const x=p.x-pos[0],y=p.y-pos[1],z=p.z-pos[2],r=p.r
    const t=d-x*back[0]-y*back[1]-z*back[2]
    if(t+r<0||t-r>far||absDot(right)>t*u+r*a||absDot(up)>t*v+r*b)continue
    function absDot(vec){return Math.abs(x*vec[0]+y*vec[1]+z*vec[2])}
    if(p.first!==end){
      if(end>start)draw(start,end-start)
      start=p.first
    }
    end=p.end
  }
  if(end>start)draw(start,end-start)
}

export function renderer(canvas,data,alt) {
  const gl=canvas.getContext('webgl',{alpha:false, antialias:true,preserveDrawingBuffer:false})
  if(!gl) return null
  const {layers,trees}=groundTextures(data,gl.getParameter(gl.MAX_TEXTURE_SIZE))
  const {vertices,groundEnd,shadowEnd,outerShadowEnd,forestStart,groups,chunks}=makeVillage(data,alt,trees)
  function program(vs,fs){
    const p=gl.createProgram()
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
      const sh=gl.createShader(type)
      gl.shaderSource(sh,src)
      gl.compileShader(sh)
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
      gl.attachShader(p,sh)
    }
    gl.bindAttribLocation(p,0,'aPos')
    gl.bindAttribLocation(p,1,'aData')
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    return p
  }
  const main=program(vertex,fragment)
  const sky=program(skyVertex,skyFragment)
  const horizon=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,horizon)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  const skyLoc=n=>gl.getUniformLocation(sky,n)
  const skyU=['horizontal','vertical','axis','timeOfDay'].map(skyLoc)
  const sun=program(common+`void main(){ vec3 p=shadow(aPos); gl_Position=vec4(p.xy*2.,p.z*2.-1.,1.); }`,
    `precision highp float;void main(){float v=gl_FragCoord.z*255.;gl_FragColor=vec4(floor(v)/255.,fract(v),0.,1.);}`)
  gl.enable(gl.DEPTH_TEST)
  const fixed=gl.createBuffer(),dynamic=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,fixed)
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.enableVertexAttribArray(1)
  function bind(buf){
    gl.bindBuffer(gl.ARRAY_BUFFER,buf)
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0)
    gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,16,12)
  }
  bind(fixed)
  const anisotropy=gl.getExtension('EXT_texture_filter_anisotropic')
  function filterGround(){
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    if(anisotropy)gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(4,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
  }
  function texture(n) {
    gl.activeTexture(gl.TEXTURE0+n)
    const t=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,t)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    return t
  }
  layers.forEach((canvas,i)=>{
    texture(i)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas)
    filterGround()
    canvas.width=1
  })
  // Conserver la définition des ombres du centre, étendre la couverture avec une seconde passe.
  gl.useProgram(sun)
  gl.clearColor(1,1,1,1)
  function shadowPass(unit,w,h,frame,end){
    const color=texture(unit)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
    const fb=gl.createFramebuffer(),rb=gl.createRenderbuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0)
    gl.bindRenderbuffer(gl.RENDERBUFFER,rb)
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    return ()=>{
      gl.useProgram(sun)
      bind(fixed)
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
      gl.viewport(0,0,w,h)
      gl.clearColor(1,1,1,1)
      gl.uniform3fv(gl.getUniformLocation(sun,'shadowFrame'),frame)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES,groundEnd,end-groundEnd)
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      gl.useProgram(main)
    }
  }
  const nearShadow=shadowPass(2,2048,2048,[550,550,113],shadowEnd)
  const farShadow=shadowPass(4,1024,2048,[1140,2500,30],outerShadowEnd)
  render.shadows=()=>{nearShadow();farShadow()}
  render.shadows()
  // En vol, les houppiers lointains se réduisent à huit triangles par arbre.
  let lowForest
  const damaged=new Set()
  function distantTrees(){
    let count=0
    const model=makeVillage(null,alt,null,({face,rand})=>{
      for(const group of groups){
        if(!group.trees)continue
        const first=count
        for(const [x,z,h,type] of group.trees){
          const y=alt(x,z)
          const r=h*(type?.16:.43),t=y+h*.64
          const color=type?0x376944:[0x638d41,0x77954b,0x8ea24b,0x648443][Math.floor(rand()*4)]
          const crown=[[x+r,t,z],[x,t,z+r],[x-r,t,z],[x,t,z-r]]
          for(let j=0;j<4;j++){
            const a=crown[j],b=crown[(j+1)%4]
            face([a,b,[x,y+h,z]],color,4,1,true)
            face([b,a,[x,y,z]],color,4,.78)
          }
          count+=24
        }
        group.coarse={...group,first,end:count}
      }
    })
    lowForest=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,lowForest)
    gl.bufferData(gl.ARRAY_BUFFER,model.vertices,gl.STATIC_DRAW)
  }
  // Reconstruire la copie CPU uniquement pour la durée d'une partie de démolition.
  render.editable=()=>{
    damaged.clear()
    return makeVillage(data,alt,trees,null,true)
  }
  render.patch=(first,bytes)=>{
    if(first>=forestStart)damaged.add(groups.find(g=>g.first<=first&&first<g.end))
    gl.bindBuffer(gl.ARRAY_BUFFER,fixed)
    gl.bufferSubData(gl.ARRAY_BUFFER,16*first,bytes)
  }
  const loc=n=>gl.getUniformLocation(main,n)
  const uniforms=Object.fromEntries(['right','up','back','center','scale','timeOfDay','radius','aerial','playing','screen','feet','vf','flash'].map(n=>[n,loc(n)]))
  for(const [i,n] of ['wideMap','nearMap','shadowMap'].entries())gl.uniform1i(loc(n),i)
  gl.uniform1i(loc('outerShadow'),4)
  gl.uniform1i(loc('streetMap'),1)
  const lampLocations=lamps.map(([x,z])=>[x,alt(x,z)+3.99,z])
  const lightSpots=loc('lanterns[0]')
  let street=false,handsProgram
  return render
  function render(view,light,w,h,dpr,actor){
    const {pos,right,up,back,focal,d}=view
    const width=Math.round(w*dpr),height=Math.round(h*dpr)
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width
      canvas.height=height
    }
    gl.viewport(0,0,width,height)
    const walking=actor&&!actor.effects||view.walk
    if(walking||d<140){
      if(!street){
        texture(3)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,streetTexture(data))
        filterGround()
        gl.uniform1i(loc('streetMap'),3)
        street=true
      }
      gl.uniform2f(uniforms.feet,actor?pos[0]:-9999,pos[2])
    }
    gl.uniform4fv(uniforms.flash,actor?.flash||[0,0,0,0])
    gl.uniform3fv(uniforms.center,pos)
    gl.uniform3fv(uniforms.right,right)
    gl.uniform3fv(uniforms.up,up)
    gl.uniform3fv(uniforms.back,back)
    gl.uniform3f(uniforms.scale,focal*2/w,focal*2/h,d)
    gl.uniform1f(uniforms.radius,d)
    gl.uniform1f(uniforms.aerial,view.air?1:0)
    gl.uniform1f(uniforms.vf,focal/h)
    gl.uniform1f(uniforms.playing,walking?1:0)
    gl.uniform2f(uniforms.screen,width,height)
    if(light===2){
      const dist=l=>(l[0]-pos[0])**2+(l[2]-pos[2])**2
      gl.uniform3fv(lightSpots,lampLocations.sort((a,b)=>dist(a)-dist(b)).slice(0,4).flat())
    }
    gl.uniform1f(uniforms.timeOfDay,light)
    gl.clearColor(...[[.88,.917,.823,1],[1,.759,.581,1],[.126,.218,.323,1]][light])
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    if(d<520)drawVisible(chunks,view,w,h,(start,size)=>gl.drawArrays(gl.TRIANGLES,start,size))
    else gl.drawArrays(gl.TRIANGLES,0,forestStart)
    const paint=(start,size)=>gl.drawArrays(gl.TRIANGLES,start,size)
    if(view.air){
      if(!lowForest)distantTrees()
      const near=[],far=[]
      for(const g of groups){
        if(g.coarse&&!damaged.has(g)&&Math.hypot(g.x-pos[0],g.z-pos[2])>350+g.r)far.push(g.coarse)
        else near.push(g)
      }
      drawVisible(near,view,w,h,paint,1650)
      bind(lowForest)
      drawVisible(far,view,w,h,paint,1650)
      bind(fixed)
    }else drawVisible(groups,view,w,h,paint,d+Math.max(800,d*2.7))
    if(actor){
      const mesh=makeVillage(null,alt,null,actor)
      bind(dynamic)
      gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STREAM_DRAW)
      gl.uniform1f(uniforms.playing,-1)
      gl.drawArrays(gl.TRIANGLES,0,mesh.vertices.byteLength/16)
      bind(fixed)
    }
    if(view.air||back[1]<.5||d===0){
      gl.useProgram(sky)
      gl.depthFunc(gl.LEQUAL)
      gl.bindBuffer(gl.ARRAY_BUFFER,horizon)
      gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
      gl.uniform3fv(skyU[0],right.map(v=>v*w/(2*focal)))
      gl.uniform3fv(skyU[1],up.map(v=>v*h/(2*focal)))
      gl.uniform3fv(skyU[2],back)
      gl.uniform1f(skyU[3],light)
      gl.drawArrays(gl.TRIANGLES,0,3)
      gl.depthFunc(gl.LESS)
      bind(fixed)
      gl.useProgram(main)
    }
    // Passe indépendante pour les mains, avec une perspective stable pendant le zoom.
    if(actor?.hands){
      handsProgram??=program(common+`
        uniform float ratio;
        varying vec3 color;
        void main(){
          color=aData.rgb;
          gl_Position=vec4(aPos.x*ratio,aPos.y,aPos.z-.04,aPos.z);
        }`,`precision mediump float;varying vec3 color;
          void main(){gl_FragColor=vec4(color,1.);}`)
      const mesh=makeVillage(null,alt,null,actor.hands)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.useProgram(handsProgram)
      gl.uniform1f(gl.getUniformLocation(handsProgram,'ratio'),Math.min(1.45,h/w))
      bind(dynamic)
      gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STREAM_DRAW)
      gl.drawArrays(gl.TRIANGLES,0,mesh.vertices.byteLength/16)
      bind(fixed)
      gl.useProgram(main)
    }
  }
}
