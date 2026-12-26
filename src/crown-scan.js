// Offline crown diagnostic. Examples:
//   node test/crown-scan.mjs
//   node test/crown-scan.mjs .93 .97 1 --pairs
//   node test/crown-scan.mjs --frames=191 --json
// Lengths are lengths of transverse intersections, NOT penetration depths.
// Shared edges, coplanar contact and near-grazing vertices are excluded.
import * as T from 'three'
import {project} from './kinematics.js'
import {updateTwist} from './twist-motion.js'
import {updateCrash} from './crash-motion.js'

const EPS=.0001 // mm, above the float32 position noise of the sample meshes
const V=()=>new T.Vector3(),e=V(),h=V(),axis=V(),point=V()
function split(items){
  const box=new T.Box3()
  if(items.length<=6)return {items,box}
  for(const item of items)box.expandByPoint(item.center)
  const d=box.getSize(V()),k=d.x>d.y?'x':'y'
  items.sort((a,b)=>a.center[k]-b.center[k])
  const j=items.length>>1
  return {box,l:split(items.slice(0,j)),r:split(items.slice(j))}
}
function update(node){
  if(!node.items)return node.box.copy(update(node.l)).union(update(node.r))
  node.box.makeEmpty()
  for(const f of node.items){
    const {a,b,c,n}=f
    f.box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
    n.crossVectors(e.subVectors(b,a),h.subVectors(c,a)).normalize()
    f.k=-n.dot(a)
    node.box.union(f.box)
  }
  return node.box
}
function triangles(indices,count,points){
  const list=[]
  for(let j=0;j<count;j+=3){
    const a=points[indices[j]],b=points[indices[j+1]],c=points[indices[j+2]]
    list.push({a,b,c,center:a.clone().add(b).add(c),n:V(),box:new T.Box3()})
  }
  return split(list)
}
function sheet(mesh,f){
  const g=mesh.geometry,idx=g.index.array,pos=g.attributes.position,count=g.groups[0].count
  const N=idx.subarray(0,count).reduce((n,k)=>Math.max(n,k+1),0)
  const shell=Array.from({length:pos.count},(_,i)=>V().fromBufferAttribute(pos,i))
  const mid=shell.slice(0,N).map(p=>p.clone())
  const skin=triangles(idx,Math.min(g.drawRange.count,idx.length),shell)
  const neutral=triangles(idx,count,mid)
  const type=f.topGlue?'L':f.role==='twist'?'M':'G',name=type+((f.ring??0)+1)
  return {skin,neutral,type,name,refresh(){
    for(let j=0;j<shell.length;j++)shell[j].fromBufferAttribute(pos,j).applyMatrix4(mesh.matrix)
    for(let j=0;j<N;j++)mid[j].lerpVectors(shell[j],shell[j+N],.5)
    update(skin);update(neutral)
  }}
}

// A genuine cut needs vertices strictly on BOTH sides of the other
// plane. A point or edge alone on that plane is insufficient.
function section(f,p,out){
  const {a,b,c}=f
  const x=p.n.dot(a)+p.k,y=p.n.dot(b)+p.k,z=p.n.dot(c)+p.k
  if(Math.max(x,y,z)<=EPS||Math.min(x,y,z)>=-EPS)return false
  if(x*y>=0){
    out[0].lerpVectors(c,a,z/(z-x));out[1].lerpVectors(c,b,z/(z-y))
  }else if(y*z>=0){
    out[0].lerpVectors(a,b,x/(x-y));out[1].lerpVectors(a,c,x/(x-z))
  }else{
    out[0].lerpVectors(b,a,y/(y-x));out[1].lerpVectors(b,c,y/(y-z))
  }
  return true
}
const A=[V(),V()],B=[V(),V()]
function measure(u,v,out){
  if(!u.box.intersectsBox(v.box))return
  if(u.l){measure(u.l,v,out);measure(u.r,v,out);return}
  if(v.l){measure(u,v.l,out);measure(u,v.r,out);return}
  for(const a of u.items)for(const b of v.items){
    if(!a.box.intersectsBox(b.box)||!section(a,b,A)||!section(b,a,B))continue
    axis.crossVectors(a.n,b.n).normalize()
    const x=axis.dot(A[0]),y=axis.dot(A[1]),s=axis.dot(B[0]),t=axis.dot(B[1])
    const lo=Math.max(Math.min(x,y),Math.min(s,t)),hi=Math.min(Math.max(x,y),Math.max(s,t))
    const len=hi-lo
    if(len<=EPS)continue
    out.count++
    out.length+=len
    if(len>out.longest){
      out.longest=len
      out.xyz=point.copy(A[0]).addScaledVector(axis,(lo+hi)/2-x).toArray()
    }
  }
}
const empty=()=>({count:0,length:0,longest:0})
export const types=['MM','MG','GG','ML','GL']
export function crownScan(model){
  const p=model.parts[0],group=new T.Group()
  for(const f of p.faces)group.add(new T.Mesh(new T.BufferGeometry()))
  // project() obtains the actual pose matrices. Apply both rig updates
  // in the renderer's order, respecting hidden interior walls.
  function frame(t){
    const pr=project(model,t,30,15,{})
    pr.list.forEach(({matrix},i)=>group.children[i].matrix.copy(matrix))
    if(model.c.auto)updateCrash(T,group,pr,model,t,{})
    updateTwist(T,group,pr,model,model.c.auto&&t<.70?0:t,{})
  }
  frame(.81)
  const sheets=p.faces.filter(f=>f.role==='twist'||f.role==='gusset'||f.topGlue)
    .map(f=>sheet(group.children[f.idx],f))
  if(!sheets.length)throw Error('No continuous crown')
  const scan=t=>{
    frame(t)
    for(const s of sheets)s.refresh()
    const totals=Object.fromEntries(types.map(k=>[k,{mid:0,skin:0}]))
    const pairs=[]
    for(let i=0;i<sheets.length;i++)for(let j=i+1;j<sheets.length;j++){
      const a=sheets[i],b=sheets[j],pair=a.name+'-'+b.name,relation=a.type+b.type
      const type=types.includes(relation)?relation:b.type+a.type
      const mid=empty(),skin=empty()
      measure(a.neutral,b.neutral,mid)
      measure(a.skin,b.skin,skin)
      totals[type].mid+=mid.length
      totals[type].skin+=skin.length
      if(mid.count||skin.count)pairs.push({type,pair,mid,skin})
    }
    return {t,totals,pairs}
  }
  scan.dispose=()=>group.children.forEach(mesh=>{mesh.geometry.dispose();mesh.material.dispose()})
  return scan
}
