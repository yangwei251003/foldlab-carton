import assert from 'node:assert/strict'
import {pose} from '../src/kinematics.js'
import {area} from '../src/geometry.js'
import * as T from 'three'
import {build,fresh} from '../src/model.js'
import {preparePetal,bendPetal} from '../src/petal-motion.js'

// Match Stage's non-indexed extrusion, including distinct edge coordinates.
function extrude(f,p,s){
  const shape=new T.Shape(f.p.map(([x,y])=>new T.Vector2(x,-y)))
  const g=new T.ExtrudeGeometry(shape,{depth:s.t,bevelEnabled:false,steps:1})
  g.translate(0,0,-s.t/2)
  const {position:v,normal,uv}=g.attributes,b=p.b
  let bottom=0
  for(let i=0;i<v.count;i++){
    if(normal.getZ(i)<-.9)bottom++
    if(Math.abs(normal.getZ(i))<.5)uv.setXY(i,(v.getX(i)-v.getY(i))/18,v.getZ(i)/s.t+.5)
    else uv.setXY(i,(v.getX(i)-b.x)/b.w,1-(-v.getY(i)-b.y)/b.h)
  }
  const side=g.groups[1],caps=g.groups[0].count
  g.clearGroups()
  g.addGroup(0,bottom,1)
  g.addGroup(bottom,caps-bottom,0)
  g.addGroup(side.start,side.count,2)
  return g
}

const near=(x,y,tol=1e-5)=>assert(Math.abs(x-y)<=tol,x+' differs from '+y)
function closed(g){
  // Count by 3D location, not vertex index. The material seams intentionally
  // duplicate vertices but their deformed positions must match exactly.
  const keys=[],seen=new Map(),pos=g.attributes.position.array
  for(let i=0;i<pos.length;i+=3){
    const xyz=pos[i]+','+pos[i+1]+','+pos[i+2]
    if(!seen.has(xyz))seen.set(xyz,seen.size)
    keys.push(seen.get(xyz))
  }
  const edges=new Map(),idx=g.index.array
  for(let i=0;i<idx.length;i++){
    const a=keys[idx[i]],b=keys[idx[i%3===2?i-2:i+1]]
    assert.notEqual(a,b)
    const k=Math.min(a,b)*keys.length+Math.max(a,b)
    if(!edges.has(k))edges.set(k,[])
    edges.get(k).push(Math.sign(a-b))
  }
  for(const e of edges.values())assert(e.length===2&&e[0]+e[1]===0)
}

function inspect(g,f,p,s){
  const {position:v,uv}=g.attributes,idx=g.index.array
  assert.deepEqual(g.groups.map(o=>o.materialIndex),[1,0,2])
  for(const {start,count,materialIndex:kind} of g.groups){
    let surface=0
    for(let i=start;i<start+count;i++){
      const a=idx[i]
      if(kind===2){
        near(uv.getX(a),(v.getX(a)-v.getY(a))/18)
        near(uv.getY(a),v.getZ(a)/s.t+.5)
        continue
      }
      near(uv.getX(a),(v.getX(a)-p.b.x)/p.b.w)
      near(uv.getY(a),1-(-v.getY(a)-p.b.y)/p.b.h)
      if(i%3===0){
        const b=idx[i+1],c=idx[i+2]
        const area2=(v.getX(b)-v.getX(a))*(v.getY(c)-v.getY(a))-(v.getY(b)-v.getY(a))*(v.getX(c)-v.getX(a))
        assert(kind===1?area2<0:area2>0)
        surface+=Math.abs(area2)/2
      }
    }
    if(kind!==2)near(surface/Math.abs(area(f.p)),1,2e-6)
  }
}

// With closed hinges the local z axis points up. Interpolate skin height
// on the rendered triangles rather than reusing the deformation formula.


function level(mesh,m,x,z){
  const {position:v}=mesh.attributes,index=mesh.index.array,g=mesh.groups.find(g=>g.materialIndex===0)
  const local=new T.Vector3(x,0,z).applyMatrix4(m.clone().invert())
  for(let i=g.start;i<g.start+g.count;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    const dx=local.x-v.getX(a),dy=local.y-v.getY(a)
    const bx=v.getX(b)-v.getX(a),by=v.getY(b)-v.getY(a)
    const cx=v.getX(c)-v.getX(a),cy=v.getY(c)-v.getY(a)
    const det=bx*cy-by*cx,r=(dx*cy-dy*cx)/det,t=(bx*dy-by*dx)/det
    if(r>=-1e-6&&t>=-1e-6&&r+t<=1+1e-6)return v.getZ(a)*(1-r-t)+v.getZ(b)*r+v.getZ(c)*t
  }
}

for(const id of ['FL04','FL06','FL08']){
  const model=build(fresh(id)),{parts:[p],s}=model,mat=pose(model,1)[0].matrices
  const wall=p.faces.find(f=>f.role==='front'),rigid=extrude(wall,p,s)
  assert.equal(preparePetal(T,rigid,wall,p,s),rigid)
  const data=p.faces.filter(f=>f.role==='petal').sort((a,b)=>a.pet-b.pet).map(f=>{
    const original=extrude(f,p,s)
    let released=false
    original.addEventListener('dispose',()=>released=true)
    const mesh=preparePetal(T,original,f,p,s)
    assert(released)
    const v=mesh.attributes.position,rest=v.array.slice()
    if(f.pet===0){
      inspect(mesh,f,p,s)
      closed(mesh)
    }
    const [a,b]=f.timing
    const at=(time,stackLift=0)=>bendPetal(mesh,rest,f,p,{...s,stackLift},time)
    at(a)
    assert.deepEqual(v.array,rest)
    at(a+.76*(b-a))
    const peak=Math.max(...v.array.filter((_,i)=>i%3===2))
    if(f.pet===0){
      at(.94)
      near(Math.max(...v.array.filter((_,i)=>i%3===2)),peak,.4)
      closed(mesh)
    }
    at(1)
    const normal=mesh.attributes.normal,finish=v.array.slice()
    const seated=Math.max(...finish.filter((_,i)=>i%3===2))
    assert(peak>seated)
    for(let i=0;i<v.count;i++){
      if(v.getY(i)===0)assert.equal(v.getZ(i),rest[3*i+2])
      near(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i)),1)
    }
    at(1,100)
    assert(Math.max(...v.array.filter((_,i)=>i%3===2))>seated)
    if(f.pet===0)closed(mesh)
    at(0)
    assert.deepEqual(v.array,rest)
    at(1)
    assert.deepEqual(v.array,finish)
    return {mesh,m:mat[f.idx],f}
  })
  const q=p.pet,n=data.length,angle=s.angle*Math.PI/180,c=Math.cos(angle),h=Math.sin(angle)
  // Probe the two banks of EACH cut against its intended mating leaf.
  for(const item of data){
    const prev=data[(item.f.pet+n-1)%n]
    for(const side of [1,-1]){
      const [x,y]=item.f.xy([q.O[0]+.55*q.len*c-side*s.slot*h,q.O[1]+.55*q.len*h+side*s.slot*c])
      const point=new T.Vector3(x,-y,0).applyMatrix4(item.m)
      const heights=[item,prev].map(({mesh,m})=>level(mesh,m,point.x,point.z))
      near((heights[0]-heights[1])/s.t,1.06*(side===1?1:1-n),.075)
    }
  }
  const gaps=[]
  for(let j=0;j<40;j++){
    const a=(j+.1)*Math.PI*2/40,r=s.reach*.6
    const levels=data.map(({mesh,m})=>level(mesh,m,r*Math.cos(a),-r*Math.sin(a))).filter(x=>x!==undefined).sort((a,b)=>a-b)
    if(levels.length===n)for(let i=1;i<n;i++)gaps.push((levels[i]-levels[i-1])/s.t)
  }
  assert(gaps.length>=20*(n-1))
  assert(Math.min(...gaps)>=1&&Math.max(...gaps)<1.12)
  console.log(id,'slot pairs',n,'layer pitch / board thickness',Math.min(...gaps).toFixed(3),Math.max(...gaps).toFixed(3))
}

// A non-default notch, off-centre in sheet coordinates. Also exercise
// repeated changes of direction while a layer-spacing inspection is active.
{
  const s={...fresh('FL06'),L:74.25,reach:25,slot:1.2,angle:-7,slotDepth:28,t:.65,stackLift:45}
  const p=build(s).parts[0],f=p.faces.filter(f=>f.role==='petal').at(-1)
  const mesh=preparePetal(T,extrude(f,p,s),f,p,s)
  inspect(mesh,f,p,s)
  const rest=mesh.attributes.position.array.slice()
  let last=rest
  for(let i=0;i<=60;i++){
    const t=1-Math.abs(i-30)/100
    bendPetal(mesh,rest,f,p,s,t)
    const values=mesh.attributes.position.array
    for(let j=2;j<values.length;j+=3)assert(Math.abs(values[j]-last[j])<s.L*.036)
    last=values.slice()
    if(i%15===0)closed(mesh)
  }
}
