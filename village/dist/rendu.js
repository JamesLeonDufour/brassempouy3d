import {groundTextures,streetTexture,clamp} from './terrain.js'
import {makeVillage} from './maquette.js'

// Caméra orbitale. La même projection est utilisée par WebGL et par les repères HTML.
export function projection({x,z,yaw,pitch,d,lift=3},alt,w,h) {
  const pos=[x,alt(x,z)+lift,z]
  const c=Math.cos(yaw),s=Math.sin(yaw),v=Math.sin(pitch),u=Math.cos(pitch)
  const right=[c,0,-s],up=[-s*v,u,-c*v],back=[s*u,v,c*u]
  const focal=Math.max(h*1.48,w*.71)
  function project(x,y,z) {
    const X=x-pos[0],Y=y-pos[1],Z=z-pos[2]
    const b=s*X+c*Z,depth=d-b*u-Y*v
    return [w/2+(X*c-Z*s)*focal/depth,h/2+(v*b-u*Y)*focal/depth,depth]
  }
  return {pos,right,up,back,project,focal,d}
}
const common=`
precision highp float;
attribute vec3 aPos;
attribute vec4 aData;
vec3 shadow(vec3 p) {
  return vec3((p.x+.568*p.y)/550.,(p.z-.716*p.y-113.)/550.,.45-p.y/256.);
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
const fragment=`
precision highp float;
varying vec3 world;
varying vec4 shade;
varying float depth;
uniform float timeOfDay;
uniform float radius,playing;
uniform vec2 screen,feet;
uniform sampler2D wideMap, nearMap, shadowMap, streetMap;
float occlusion(vec2 p,float height){
  vec2 tex=texture2D(shadowMap,p).rg;
  return step(dot(tex,vec2(1.,1./255.))+.0019,height);
}
void main() {
  vec3 col=shade.rgb;
  float k=shade.a*255.;
  vec2 loc=world.xz;
  // Dévoiler le personnage lorsque le bâti masque la caméra.
  if(playing>.5 && k>.5 && depth<radius-1.6 && distance(gl_FragCoord.xy/screen,vec2(.5,.53))<.2)discard;
  float edge=max(abs(loc.x),abs(loc.y));
  if(k<.5) {
    vec3 wide=texture2D(wideMap,.5+loc/7200.).rgb;
    vec3 close=texture2D(nearMap,.5+loc/800.).rgb;
    vec3 surface=mix(close,wide,smoothstep(372.,400.,edge));
    if(playing>.5){
      vec2 uv=(loc-vec2(-100.,-40.))/vec2(200.,400.);
      if(min(uv.x,uv.y)>0.&&max(uv.x,uv.y)<1.)surface=texture2D(streetMap,uv).rgb;
      float contact=1.-smoothstep(.2,.68,length((loc-feet-vec2(.17,-.22))*vec2(1.05,.81)));
      surface*=1.-contact*.37;
    }
    col*=surface;
  } else if (abs(k-2.)<.2) {
    float bands=sin(world.y*39.);
    float rows=sin(loc.x*27.+loc.y*5.)*sin(loc.y*29.-loc.x*4.);
    col*=1.+(.069*bands+.115*rows)*(1.-smoothstep(48.,165.,depth));
  } else if(abs(k-5.)<.2) {
    vec2 block=vec2((loc.x+loc.y)*1.61,world.y*3.);
    block.x+=.5*mod(floor(block.y),2.);
    float stone=fract(sin(dot(floor(block),vec2(24.23,66.06)))*1545.8);
    vec2 joint=smoothstep(vec2(.0),vec2(.058),fract(block));
    col*=1.+(.07*(stone-.5)+.055*(1.-joint.x*joint.y))*(1.-smoothstep(35.,133.,depth));
  }
  vec2 suv=(loc+world.y*vec2(.568,-.716)-vec2(0.,113.))/550.+.5;
  float falloff=smoothstep(.0,.08,min(min(suv.x,1.-suv.x),min(suv.y,1.-suv.y)));
  if(falloff>.001) {
    float h=.45-world.y/256.;
    vec2 delta=vec2(.00032,0.);
    float occ=occlusion(suv-delta.xy,h)+occlusion(suv+delta.xy,h)+occlusion(suv-delta.yx,h)+occlusion(suv+delta.yx,h);
    col*=1.-vec3(.39,.335,.245)*.25*occ*falloff;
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
      if(abs(k-3.)<.2) col=vec3(1.,.785,.392);
    }
  }
  float haze=max(0.,(depth-radius*.83)/max(295.,radius*1.33));
  col=mix(col,mist,1.-exp(-haze*.76-haze*haze*.53));
  gl_FragColor=vec4(col,1.);
}`

export function renderer(canvas,data,alt) {
  const gl=canvas.getContext('webgl',{alpha:false, antialias:true,preserveDrawingBuffer:false})
  if(!gl) return null
  const {layers,trees}=groundTextures(data)
  const {vertices,groundEnd,shadowEnd,forestStart,groups}=makeVillage(data,alt,trees)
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
  // L'ombre est calculée une fois sur la colline du bourg.
  const size=2048
  const color=texture(2)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  const fb=gl.createFramebuffer(),rb=gl.createRenderbuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0)
  gl.bindRenderbuffer(gl.RENDERBUFFER,rb)
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,size,size)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb)
  gl.viewport(0,0,size,size)
  gl.clearColor(1,1,1,1)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.useProgram(sun)
  gl.drawArrays(gl.TRIANGLES,groundEnd,shadowEnd-groundEnd)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.deleteFramebuffer(fb)
  gl.deleteRenderbuffer(rb)
  gl.useProgram(main)
  const loc=n=>gl.getUniformLocation(main,n)
  const uniforms=Object.fromEntries(['right','up','back','center','scale','timeOfDay','radius','playing','screen','feet'].map(n=>[n,loc(n)]))
  for(const [i,n] of ['wideMap','nearMap','shadowMap'].entries())gl.uniform1i(loc(n),i)
  gl.uniform1i(loc('streetMap'),1)
  let street=false
  return function render(view,light,w,h,dpr,actor){
    const {pos,right,up,back,focal,d}=view
    const width=Math.round(w*dpr),height=Math.round(h*dpr)
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width
      canvas.height=height
    }
    gl.viewport(0,0,width,height)
    if(actor){
      if(!street){
        texture(3)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,streetTexture(data))
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
        gl.uniform1i(loc('streetMap'),3)
        street=true
      }
      gl.uniform2f(uniforms.feet,pos[0],pos[2])
    }
    gl.uniform3fv(uniforms.center,pos)
    gl.uniform3fv(uniforms.right,right)
    gl.uniform3fv(uniforms.up,up)
    gl.uniform3fv(uniforms.back,back)
    gl.uniform3f(uniforms.scale,focal*2/w,focal*2/h,d)
    gl.uniform1f(uniforms.radius,d)
    gl.uniform1f(uniforms.playing,actor?1:0)
    gl.uniform2f(uniforms.screen,width,height)
    gl.uniform1f(uniforms.timeOfDay,light)
    gl.clearColor(...[[.88,.917,.823,1],[1,.759,.581,1],[.126,.218,.323,1]][light])
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES,0,forestStart)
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
      gl.uniform1f(uniforms.playing,0)
      gl.drawArrays(gl.TRIANGLES,0,mesh.vertices.byteLength/16)
      bind(fixed)
    }
  }
}
