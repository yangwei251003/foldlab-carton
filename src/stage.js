import * as T from 'three'
import {build,fresh,clamp,rad} from './model.js'
import {project,smooth,V} from './kinematics.js'
import {updateCrash} from './crash-motion.js'
import {updateTwist} from './twist-motion.js'
import {finishMaterials} from './finishes.js'
import {preparePetal,bendPetal} from './petal-motion.js'
import {paint,canvas} from './print.js'
function points(c,p){p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}
export function thumb(c){
  const m=build(fresh(c.id)),a=canvas(246,158)
  const time=c.type==='flower'?.85:c.lid?.81:c.drawer?.812:c.hinge?.819:c.type==='pyramid'?.86:c.type==='rsc'?.78:c.type==='sleeve'?1:c.hang||c.type==='gable'?1:.84
  raster(a,m,time,31,26,null,true);return a.toDataURL()
}
function raster(a,m,t,az,el,maps,mini=false,changes={},zoom=1){
  const c=a.getContext('2d'),pr=project(m,t,az,el,changes),W=a.width,H=a.height
  const sc=Math.min(W/pr.w,H/pr.h)*(mini?.83:.79)*zoom
  c.clearRect(0,0,W,H)
  c.save();c.translate(W/2,H/2)
  c.save();c.translate(2,pr.h*sc*.40);c.scale(pr.w*sc*.64,pr.h*sc*.15)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,'#18150c3d');g.addColorStop(1,'#45403b00');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  c.scale(sc,sc);c.translate(-pr.cx,pr.cy)
  for(const {j,f,screen} of pr.list.sort((a,b)=>a.depth-b.depth)){
    const {elements:e}=screen,outer=e[10]>0
    c.save();c.transform(e[0],-e[1],-e[4],e[5],e[12],-e[13])
    c.beginPath();points(c,f.p);f.holes.forEach(p=>points(c,p))
    const v=clamp((outer?1:-1)*(-.46*e[8]+.68*e[9]+.39*e[10])*.34+.76,.35,1.07)
    const stock=m.c.type==='rsc'||m.c.type==='poly'?'#dcb88b':'#f9f6ee'
    if(mini||!outer){
      c.fillStyle=outer?stock:'#cec4af';c.fill('evenodd')
    }else{const b=m.parts[j].b;c.clip('evenodd');c.drawImage(maps[j],b.x,b.y,b.w,b.h)}
    c.fillStyle='rgba(22,20,15,'+clamp(1-v,0,1)+')';c.fill('evenodd')
    c.lineWidth=(mini?1.05:.82)/sc;c.strokeStyle=mini?'#72644a94':'#352f286b';c.stroke();c.restore()
  }
  c.restore()
}
function meshGeometry(f,p,s){
  const make=pts=>pts.map(([x,y])=>new T.Vector2(x,-y))
  const shape=new T.Shape(make(f.p))
  for(const h of f.holes)shape.holes.push(new T.Path(make(h)))
  const geom=new T.ExtrudeGeometry(shape,{depth:s.t,bevelEnabled:false,steps:1})
  geom.translate(0,0,-s.t/2)
  const {uv,position:v,normal}=geom.attributes,b=p.b
  let bottom=0
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=-v.getY(i)
    if(Math.abs(normal.getZ(i))<.5)uv.setXY(i,(x+y)/18,v.getZ(i)/s.t+.5)
    else uv.setXY(i,(x-b.x)/b.w,1-(y-b.y)/b.h)
    if(normal.getZ(i)<-.9)bottom++
  }
  // Give the two broad sides separate materials, keeping board edges visible.
  const side=geom.groups[1], caps=geom.groups[0].count
  geom.clearGroups();geom.addGroup(0,bottom,1);geom.addGroup(bottom,caps-bottom,0);geom.addGroup(side.start,side.count,2)
  return f.role==='petal'?preparePetal(T,geom,f,p,s):geom
}
function contact(){
  const a=canvas(256,256),c=a.getContext('2d'),g=c.createRadialGradient(128,128,0,128,128,128)
  for(let [x,y] of [[0,.56],[.52,.39],[.72,.22],[.9,.034],[1,0]])g.addColorStop(x,'rgba(28,25,20,'+y+')')
  c.fillStyle=g;c.fillRect(0,0,256,256)
  return new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(a),transparent:true,depthWrite:false,side:T.DoubleSide}))
}
export class Stage{
 constructor(a){
  this.a=a;this.el=29;this.az=23;this.zoom=1;this.changes={};this.pan=[0,0]
  const gl=a.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true})
  if(!gl)return
  const renderer=this.renderer=new T.WebGLRenderer({canvas:a,alpha:true,antialias:true,preserveDrawingBuffer:true,context:gl})
  renderer.toneMapping=T.NeutralToneMapping
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,100000)
  const scene=this.scene=new T.Scene()
  const group=this.group=new T.Group();scene.add(group)
  const key=this.key=new T.DirectionalLight(0xfff6eb,2)
  key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.00017;key.shadow.radius=3
  const fill=this.fill=new T.DirectionalLight(0xd6e6ff,.93);fill.position.set(1,.8,-1.7)
  const amb=this.amb=new T.HemisphereLight(0xfffefa,0xf3e9df,1.67)
  scene.add(key,key.target,amb,fill)
  this.scores=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x625b4c,transparent:true,opacity:.48}))
  this.scores.frustumCulled=false
  scene.add(this.scores)
  this.shadow=contact();this.shadow.rotation.x=-Math.PI/2;scene.add(this.shadow)
  this.ground=new T.Mesh(new T.PlaneGeometry(50000,50000),new T.ShadowMaterial({opacity:.083,depthWrite:false}));this.ground.rotation.x=-Math.PI/2;scene.add(this.ground)
 }
 set(m,img){
  this.m=m;this.maps=m.parts.map(p=>paint(p,m.s,img))
  if(!this.renderer)return
  const s=m.s
  const gone=new Set()
  for(const mesh of this.group.children){
    mesh.geometry.dispose();for(let mat of mesh.material)gone.add(mat)
  }
  for(let mat of gone){mat.map?.dispose();mat.dispose()}
  this.group.clear()
  this.scores.geometry.dispose()
  this.scores.geometry=new T.BufferGeometry()
  this.scores.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(m.parts.reduce((n,p)=>n+p.folds.length*12,0)),3))
  this.key.intensity=s.light*.021;this.fill.intensity=s.light*.0085;this.amb.intensity=s.light*.0165
  m.parts.forEach((p,j)=>{
   const map=new T.CanvasTexture(this.maps[j]);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
   const [printed,inside,edge]=finishMaterials(T,s,map,p)
   for(let f of p.faces){
     const mesh=new T.Mesh(meshGeometry(f,p,s),[printed,inside,edge])
     if(f.role==='petal')mesh.userData.rest=mesh.geometry.attributes.position.array.slice()
     mesh.castShadow=true;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false
     this.group.add(mesh)
   }
  })
 }
 reset(){this.auto=true;this.az=this.m?.c.n?21:32;this.el=this.m?.c.type==='flower'?32:25;this.zoom=1;this.pan=[0,0]}
 draw(t,override){
   const m=this.m,a=this.a
   if(!m)return
   const d=Math.min(window.devicePixelRatio,2)
   const W=override?.[0]||Math.round(a.clientWidth*d),H=override?.[1]||Math.round(a.clientHeight*d)
   if(!W||!H)return
   const unfold=this.auto?smooth(t,0,.34):1,az=this.az-(m.c.n?21:32)*(1-unfold)+(m.c.auto&&this.auto?180*(1-smooth(t,.29,.5)):0),el=clamp(this.el-(m.c.auto&&this.auto?68*smooth(t,.39,.58)*(1-smooth(t,.78,.91)):0)+((m.parts[0].kind==='tray'?90:0)-(m.c.type==='flower'?32:25))*(1-unfold),-90,90)
   this.view={az,el}
   if(!this.renderer){
     a.width=W;a.height=H;raster(a,m,t,az,el,this.maps,false,this.changes,this.zoom);return
   }
   const r=this.renderer
   if(W!==a.width||H!==a.height)r.setSize(W,H,false)
   const pr=project(m,t,az,el,this.changes)
   const sc=Math.min(W/Math.max(1,pr.w),H/Math.max(1,pr.h))*.79*this.zoom
   const cam=this.camera,inv=pr.rot.clone().invert()
   let dim=Math.max(pr.w,pr.h,pr.high-pr.low,1)
   const target=V(pr.cx-this.pan[0]*W/sc,pr.cy+this.pan[1]*H/sc,0).applyMatrix4(inv)
   cam.left=-W/(2*sc);cam.right=-cam.left;cam.top=H/(2*sc);cam.bottom=-cam.top
   cam.position.copy(V(0,0,pr.z+dim*3).applyMatrix4(inv).add(target))
   cam.quaternion.setFromRotationMatrix(inv);cam.updateProjectionMatrix()
   const shade=this.shadow,{L,D}=m.d
   shade.position.set(0,pr.low-m.s.t*.6,0)
   shade.scale.set((m.c.n?Math.max(L,D)*1.14:L)*1.58,D*1.6,1)
   const {shadow,lightDir,lightHeight}=m.s
   shade.material.opacity=smooth(t,.27,.85)*smooth(el,0,21)*shadow/76
   this.ground.material.opacity=shadow*.0016
   this.key.shadow.intensity=Math.min(.95,shadow/75)
   this.ground.position.y=pr.low-m.s.t*.75
   this.ground.visible=el>0
   const key=this.key
   const h=lightHeight*rad,l=lightDir*rad
   key.position.copy(V(Math.sin(l)*Math.cos(h),Math.sin(h),Math.cos(l)*Math.cos(h)).multiplyScalar(dim*3.7))
   key.target.position.set(0,(pr.high+pr.low)/2,0)
   let box=key.shadow.camera
   Object.assign(box,{left:-dim,right:dim,top:dim,bottom:-dim,near:.1,far:8*dim})
   box.updateProjectionMatrix();key.shadow.normalBias=.0013*dim
   const attr=this.scores.geometry.attributes.position
   let n=0
   this.scores.material.opacity=.49*(1-smooth(t,.48,m.c.type==='twist'?.65:.98))
   pr.list.forEach(({f,matrix,j},i)=>{
     if(f.axis&&(f.deg||f.auto==='tab'))for(let sign of [-1,1])for(let [x,y] of f.axis){
       const v=V(x,-y,sign*.516*m.s.t).applyMatrix4(matrix)
       attr.setXYZ(n++,v.x,v.y,v.z)
     }
     const mesh=this.group.children[i]
     mesh.matrix.copy(matrix);mesh.matrixWorldNeedsUpdate=true
     if(f.role==='petal')bendPetal(mesh.geometry,mesh.userData.rest,f,m.parts[j],m.s,t)
   })
   if(m.c.auto)updateCrash(T,this.group,pr,m,t,this.changes)
   if(m.c.type==='twist')updateTwist(T,this.group,pr,m,m.c.auto&&t<.70?0:t,this.changes)
   attr.needsUpdate=true
   this.scores.geometry.setDrawRange(0,n)
   r.render(this.scene,cam)
 }
 still(t,width=2400,height=2000,sequence=false){
   const a=canvas(width,height),c=a.getContext('2d')
   if(sequence||!this.m.s.transparent){c.fillStyle=this.m.s.back;c.fillRect(0,0,width,height)}
   this.draw(t,[width,height]);c.drawImage(this.a,0,0);if(!sequence)this.draw(t);return a
 }
}
