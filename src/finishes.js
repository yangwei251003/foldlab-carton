import {spotCoverage} from './print.js'

// Appearance presets, not measurements of particular grades. Height relief is
// for shading only. Paper thickness / fold geometry stay in the structural rig.
const papers={
  silk:  {inside:0xf6f0de,core:[198,172,132],height:.021,tone:.46,spec:.62},
  ivory: {inside:0xf9f6ef,core:[214,207,185],height:.010,tone:.25,spec:.52},
  kraft: {inside:0xc5a075,core:[148,108,69],height:.042,tone:.86,spec:.32},
  linen: {inside:0xe6d9c1,core:[193,166,125],height:.039,tone:.68,spec:.43},
  gloss: {inside:0xf3efeb,core:[209,201,179],height:.007,tone:.15,spec:.91},
  pearl: {inside:0xf8f2e9,core:[199,187,172],height:.014,tone:.31,spec:.83}
}
const unit=x=>Math.min(1,Math.max(0,x))
const TAU=2*Math.PI, N=256, pitch=18
const fibres=new Map()
const noise=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5

// One seamless tile in physical sheet coordinates. RGB stores the tangent
// normal, alpha stores fibre lightness. Both follow the same UV seam and mip.
function makeTile(paper,profile){
  if(fibres.has(paper))return fibres.get(paper)
  const random=noise(8301),values=new Float32Array(N*N)
  const ix=(x,y)=>(x&255)+N*(y&255)
  for(let i=0;i<values.length;i++)values[i]=random()*.42
  for(let j=0;j<(paper==='kraft'?2800:1200);j++){
    const x=N*(random()+.5),y=N*(random()+.5),a=random()*(paper==='silk'?.3:TAU)
    const len=3+(random()+.5)*19,k=random()*(paper==='kraft'?.9:.42)
    for(let t=0;t<len;t++){
      const xx=Math.floor(x+Math.cos(a)*t),yy=Math.floor(y+Math.sin(a)*t)
      values[ix(xx,yy)]+=k*Math.sin(Math.PI*t/len)
    }
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const u=x*TAU/N,v=y*TAU/N,i=ix(x,y)
    if(paper==='linen'){
      const warp=u*28+.20*Math.sin(3*v),weft=v*20+.12*Math.sin(u*4)
      const top=.5+.5*Math.cos(warp*.5)*Math.cos(weft*.5)
      values[i]+=.51*(top*Math.cos(warp)+(1-top)*Math.cos(weft))
    }
    if(paper==='silk')values[i]+=.24*Math.cos(v*48+.37*Math.sin(u*2))
  }
  const out=new Uint8Array(4*N*N),k=.5*profile.height*N/pitch
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=ix(x,y),dx=(values[ix(x-1,y)]-values[ix(x+1,y)])*k
    const dy=(values[ix(x,y-1)]-values[ix(x,y+1)])*k
    const mul=127.5/Math.hypot(dx,dy,1)
    out[4*i]=Math.round(127.5+mul*dx)
    out[4*i+1]=Math.round(127.5+mul*dy)
    out[4*i+2]=Math.round(127.5+mul)
    out[4*i+3]=Math.round(255*unit(.5+values[i]*.75))
  }
  fibres.set(paper,out)
  return out
}

function repeatTexture(T,bytes,w,h,rx,ry){
  const tex=new T.DataTexture(bytes,w,h)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(rx,ry)
  tex.generateMipmaps=true
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.anisotropy=4;tex.needsUpdate=true
  return tex
}

function edgeTexture(T,profile,thickness){
  const out=new Uint8Array(128*48*4),random=noise(401)
  const skin=Math.min(.22,.085/Math.max(thickness,.15))
  for(let y=0;y<48;y++)for(let x=0;x<128;x++){
    const v=(y+.5)/48,tone=.90+.2*random()+.08*Math.sin(TAU*3*v)
    const lamina=unit((skin-Math.min(v,1-v))*38+.5)
    const idx=4*(x+y*128)
    for(let k=0;k<3;k++)out[idx+k]=Math.min(255,profile.core[k]*tone+lamina*(245-profile.core[k]))
    out[idx+3]=255
  }
  const edge=repeatTexture(T,out,128,48,1,1)
  edge.colorSpace=T.SRGBColorSpace;edge.wrapT=T.ClampToEdgeWrapping
  return edge
}

// One local, synthetic HDR studio per Three.js instance. Three prefilters
// this environment by roughness. Never regenerate it on a slider update.
const studios=new WeakMap()
function softRoom(T){
  if(studios.has(T))return studios.get(T)
  const w=256,h=128,hdr=new Uint16Array(w*h*4)
  const panel=(u,v,w,h)=>Math.exp(-((u/w)**8+(v/h)**8))
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=(x+.5)/w,v=(y+.5)/h,i=(x+w*y)*4
    const front=panel(u-.75,v-.32,.105,.125)*2.9
    const left=panel(u-.87,v-.60,.042,.19)*4.4
    const high=panel(u-.26,v-.76,.164,.070)*3.5
    const rim=panel(u-.48,v-.52,.018,.26)*3.8
    const base=.085+.12*v
    const l=base+front+left+high+rim
    hdr[i]=T.DataUtils.toHalfFloat(l+.035*left)
    hdr[i+1]=T.DataUtils.toHalfFloat(l)
    hdr[i+2]=T.DataUtils.toHalfFloat(l+.073*rim-.038*left)
    hdr[i+3]=0x3c00
  }
  const env=new T.DataTexture(hdr,w,h,T.RGBAFormat,T.HalfFloatType)
  env.mapping=T.EquirectangularReflectionMapping
  env.magFilter=env.minFilter=T.LinearFilter;env.needsUpdate=true
  studios.set(T,env)
  return env
}

// These additions modify the physical lighting inputs. They are deliberately
// absent from the exported 2D artwork and never move a cutting or fold vertex.
const inputs=`
uniform sampler2D spotPlate;
uniform vec4 spotEffects;
uniform vec3 substrate;
`
const effects=`
float mark = texture2D(spotPlate,vMapUv).r;
float foil = mark * spotEffects.x;
float varnish = mark * spotEffects.y;
float fibreTone = texture2D(normalMap,vNormalMapUv).a - .5;
diffuseColor.rgb *= 1.0 + fibreTone * substrate.z * (1.0 - foil);
metalnessFactor = mix(metalnessFactor,.92,foil);
roughnessFactor = clamp(roughnessFactor + fibreTone*substrate.z*.23,.06,1.);
roughnessFactor = mix(roughnessFactor,.21,foil);
roughnessFactor = mix(roughnessFactor,.125,varnish);
`
const relief=`
normal = normalize(mix(normal,nonPerturbedNormal,.72*max(foil,varnish)));
if(spotEffects.z>0.){
  vec2 radius = substrate.xy;
  float dx = texture2D(spotPlate,vMapUv+vec2(radius.x,0.)).r-texture2D(spotPlate,vMapUv-vec2(radius.x,0.)).r;
  float dy = texture2D(spotPlate,vMapUv+vec2(0.,radius.y)).r-texture2D(spotPlate,vMapUv-vec2(0.,radius.y)).r;
  normal = normalize(normal - (tbn[0]*dx+tbn[1]*dy)*spotEffects.z);
}
`
const coating=`
#ifdef USE_CLEARCOAT
  material.clearcoat = mix(material.clearcoat,1.,varnish);
  material.clearcoatRoughness = mix(material.clearcoatRoughness,.089,varnish);
#endif
`

export function finishMaterials(T,s,map,p){
  const profile=papers[s.paper]||papers.silk,amount=unit((s.texture??55)/100)
  const effect=unit((s.effect??75)/100)
  const foil=s.finish==='foil'?effect:0,uv=s.finish==='uv'?effect:0
  const emboss=s.finish==='emboss'?effect*.72:0
  const gloss=s.coating==='gloss'||s.coating!=='matte'&&s.paper==='gloss'
  const matte=s.coating==='matte'
  const coatStrength=gloss?.91:matte?.45:0,attenuation=gloss?.25:matte?.66:1
  const grain=repeatTexture(T,makeTile(s.paper,profile),N,N,p.b.w/pitch,p.b.h/pitch)
  const edgeMap=edgeTexture(T,profile,s.t)
  let mask
  if((foil||uv||emboss)&&s.art!=='plain'){
    mask=new T.CanvasTexture(spotCoverage(p,s,map.image))
    mask.anisotropy=4
  }else{
    mask=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1)
    mask.needsUpdate=true
  }
  const textureScale=amount*attenuation*1.68
  const rough=unit(s.rough/100),pearl=s.paper==='pearl'
  const printed=new T.MeshPhysicalMaterial({
    map,normalMap:grain,normalScale:new T.Vector2(textureScale,textureScale),
    roughness:matte?.55+.44*rough:gloss?.06+.58*rough:rough,
    specularIntensity:matte?.38:profile.spec,metalness:pearl?.17:.005,
    clearcoat:Math.max(coatStrength,uv?.001:0),
    clearcoatRoughness:matte?.73:gloss?.055+.28*rough:.32,
    sheen:pearl?.24:0,sheenColor:0xe7cfff,sheenRoughness:.48,
    envMap:softRoom(T),envMapIntensity:.54*unit(s.light/180)*1.8
  })
  printed.envMapRotation.y=((s.lightDir??-43)+43)*Math.PI/180
  printed.onBeforeCompile=shader=>{
    shader.uniforms.spotPlate={value:mask}
    shader.uniforms.spotEffects={value:new T.Vector4(foil,uv,emboss,0)}
    shader.uniforms.substrate={value:new T.Vector3(
      Math.max(.115/p.b.w,.85/mask.image.width),
      Math.max(.115/p.b.h,.85/mask.image.height),
      amount*profile.tone*attenuation
    )}
    shader.fragmentShader=inputs+shader.fragmentShader
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+effects)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+relief)
      .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n'+coating)
  }
  const inside=new T.MeshStandardMaterial({
    color:s.showInside?s.color:profile.inside,roughness:.91,
    normalMap:grain,normalScale:new T.Vector2(amount,amount)
  })
  const edge=new T.MeshStandardMaterial({map:edgeMap,roughness:.96})
  printed.addEventListener('dispose',()=>{grain.dispose();mask.dispose()})
  return [printed,inside,edge]
}