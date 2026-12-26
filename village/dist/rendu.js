import {groundTextures,streetTexture,clamp,lamps} from './terrain.js'
import {makeVillage} from './maquette.js'

// Caméra orbitale. La même projection est utilisée par WebGL et par les repères HTML.
export function projection({x,z,yaw,pitch,d,lift=3,walk},alt,w,h) {
  const pos=[x,alt(x,z)+lift,z]
  const c=Math.cos(yaw),s=Math.sin(yaw),v=Math.sin(pitch),u=Math.cos(pitch)
  const right=[c,0,-s],up=[-s*v,u,-c*v],back=[s*u,v,c*u]
  const focal=walk?h*1.32:Math.max(h*1.48,w*.71)
  function project(x,y,z) {
    const X=x-pos[0],Y=y-pos[1],Z=z-pos[2]
    const b=s*X+c*Z,depth=d-b*u-Y*v
    return [w/2+(X*c-Z*s)*focal/depth,h/2+(v*b-u*Y)*focal/depth,depth]
  }
  return {pos,right,up,back,project,focal,d,walk}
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
  gl_Position=vec4(scale.x*dot(right,p), scale.y*dot(up,p), 1.00013*depth-1.6,depth);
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
  sky+=shine*(.19*pow(sun,12.)+.48*pow(sun,380.));
  sky=mix(sky,vec3(1.,.987,.84),smoothstep(.99965,.99979,sun));
  if(timeOfDay>1.5){
    vec2 star=v.xz*430.;
    sky+=smoothstep(.992,1.,hash(floor(star)))*(1.-smoothstep(.0,.32,length(fract(star)-.5)))*smoothstep(.05,.4,h);
  }
  vec2 uv=2.3*v.xz/(h+.055);
  float cloud=.56*noise2(uv)+.26*noise2(uv*2.17)+.13*noise2(uv*4.6)+.05*noise2(uv*11.);
  sky=mix(sky,puff,.82*smoothstep(.47,.73,cloud)*smoothstep(.015,.19,h));
  gl_FragColor=vec4(sky,1.);
}`
const fragment=`
precision highp float;
varying vec3 world;
varying vec4 shade;
varying float depth;
uniform float timeOfDay;
${noise}
uniform float radius,playing,vf;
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
  return .25*(occlusion(source,p-a,h)+occlusion(source,p+a,h)+occlusion(source,p-b,h)+occlusion(source,p+b,h));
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
    if(playing>.5){
      vec2 uv=(loc-vec2(-100.,-40.))/vec2(200.,400.);
      float inset=min(100.-abs(loc.x),200.-abs(loc.y-160.));
      if(inset>0.)surface=mix(surface,texture2D(streetMap,uv).rgb,smoothstep(0.,8.,inset));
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
      surface*=1.+((a-.5)*.11+(b-.5)*.095+fleck)*(1.-smoothstep(20.,72.,depth));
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
    col=mix(col,vec3(.42,.64,.73),.16+gleam*.27);
  } else if(abs(k-4.)<.2&&depth<52.){
    float leaves=noise2((loc+world.y*.31)*4.);
    col*=1.+(leaves-.5)*.15*(1.-smoothstep(22.,52.,depth));
  } else if(abs(k-5.)<.2) {
    vec2 block=vec2((loc.x+loc.y)*1.61,world.y*3.);
    block.x+=.5*mod(floor(block.y),2.);
    float stone=fract(sin(dot(floor(block),vec2(24.23,66.06)))*1545.8);
    vec2 joint=smoothstep(vec2(.0),vec2(.058),fract(block));
    col*=1.+(.07*(stone-.5)+.055*(1.-joint.x*joint.y))*(1.-smoothstep(35.,133.,depth));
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
    col*=1.-vec3(.39,.335,.245)*occ*smoothstep(0.,48.,edge);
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
  if(k>5.5)col=mix(vec3(1.,.69,.13),shade.rgb,.74);
  float haze=max(0.,(depth-radius*.83)/max(295.,radius*1.33));
  col=mix(col,mist,1.-exp(-haze*.76-haze*haze*.53));
  gl_FragColor=vec4(col,1.);
}`

// Écarter les lots hors du champ de vision et réunir les plages adjacentes.
export function drawVisible(chunks,{pos,right,up,back,focal,d},w,h,draw){
  const u=w/(2*focal),v=h/(2*focal),a=Math.hypot(u,1),b=Math.hypot(v,1)
  let start=0,end=0
  for(const p of chunks){
    const x=p.x-pos[0],y=p.y-pos[1],z=p.z-pos[2],r=p.r
    const t=d-x*back[0]-y*back[1]-z*back[2]
    if(t+r<0||absDot(right)>t*u+r*a||absDot(up)>t*v+r*b)continue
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
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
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
  // Reconstruire la copie CPU uniquement pour la durée d'une partie de démolition.
  render.editable=()=>makeVillage(data,alt,trees,null,true)
  render.patch=(first,bytes)=>{
    gl.bindBuffer(gl.ARRAY_BUFFER,fixed)
    gl.bufferSubData(gl.ARRAY_BUFFER,16*first,bytes)
  }
  const loc=n=>gl.getUniformLocation(main,n)
  const uniforms=Object.fromEntries(['right','up','back','center','scale','timeOfDay','radius','playing','screen','feet','vf'].map(n=>[n,loc(n)]))
  for(const [i,n] of ['wideMap','nearMap','shadowMap'].entries())gl.uniform1i(loc(n),i)
  gl.uniform1i(loc('outerShadow'),4)
  gl.uniform1i(loc('streetMap'),1)
  const lampLocations=lamps.map(([x,z])=>[x,alt(x,z)+3.99,z])
  const lightSpots=loc('lanterns[0]')
  let street=false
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
    if(walking){
      if(!street){
        texture(3)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,streetTexture(data))
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
        gl.uniform1i(loc('streetMap'),3)
        street=true
      }
      gl.uniform2f(uniforms.feet,actor?pos[0]:-9999,pos[2])
    }
    gl.uniform3fv(uniforms.center,pos)
    gl.uniform3fv(uniforms.right,right)
    gl.uniform3fv(uniforms.up,up)
    gl.uniform3fv(uniforms.back,back)
    gl.uniform3f(uniforms.scale,focal*2/w,focal*2/h,d)
    gl.uniform1f(uniforms.radius,d)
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
    for(const part of groups){
      const x=part.x-pos[0],z=part.z-pos[2]
      const depth=d-back[0]*x-back[2]*z
      if(depth< -280||depth>d+Math.max(800,d*2.7)+260)continue
      if(Math.abs(x*right[0]+z*right[2])>(depth+280)*w/(2*focal)+240)continue
      if(Math.abs(x*up[0]+z*up[2])>(depth+280)*h/(2*focal)+300)continue
      gl.drawArrays(gl.TRIANGLES,part.first,part.count)
    }
    if(actor){
      const mesh=makeVillage(null,alt,null,actor)
      bind(dynamic)
      gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STREAM_DRAW)
      gl.uniform1f(uniforms.playing,-1)
      gl.drawArrays(gl.TRIANGLES,0,mesh.vertices.byteLength/16)
      bind(fixed)
    }
    if(back[1]<.5){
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
  }
}
