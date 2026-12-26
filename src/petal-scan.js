// Offline diagnostic for the rendered petals, in millimetres. Each sample
// reuses Stage's indexed skins and rim, and their corresponding mid-surface.
import * as T from 'three'
import {pose} from './kinematics.js'
import {preparePetal,bendPetal} from './petal-motion.js'

function extrude(f,s){
  const shape=new T.Shape(f.p.map(([x,y])=>new T.Vector2(x,-y)))
  const g=new T.ExtrudeGeometry(shape,{depth:s.t,bevelEnabled:false,steps:1})
  g.translate(0,0,-s.t/2)
  const side=g.groups[1],count=g.groups[0].count/2
  g.clearGroups()
  g.addGroup(0,count,1)
  g.addGroup(count,count,0)
  g.addGroup(side.start,side.count,2)
  return g
}

const epsilon=1e-6
const edge1=new T.Vector3(),edge2=new T.Vector3(),line=new T.Vector3()
function tree(tris){
  const box=new T.Box3()
  if(tris.length<=6)return {box,tris}
  for(const tri of tris)box.expandByPoint(tri.center)
  const axis=box.max.x-box.min.x>box.max.y-box.min.y?'x':'y'
  tris.sort((a,b)=>a.center[axis]-b.center[axis])
  const split=tris.length>>1
  return {box,left:tree(tris.slice(0,split)),right:tree(tris.slice(split))}
}
function refit(node){
  if(!node.tris)return node.box.copy(refit(node.left)).union(refit(node.right))
  node.box.makeEmpty()
  for(const tri of node.tris){
    const {a,b,c,normal,box}=tri
    box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
    node.box.union(box)
    normal.crossVectors(edge1.subVectors(b,a),edge2.subVectors(c,a)).normalize()
    tri.offset=-normal.dot(a)
  }
  return node.box
}
// A line crosses the interior of each triangle only when both triangles
// straddle the opposite plane. Ignore tangencies, coincident faces and
// shared edges. Interpolate endpoints on the unit intersection line.
function chord(tri,plane,out){
  const {a,b,c}=tri,{normal:n,offset:d}=plane
  const x=n.dot(a)+d,y=n.dot(b)+d,z=n.dot(c)+d
  if(Math.min(x,y,z)>=-epsilon||Math.max(x,y,z)<=epsilon)return false
  if(x*y>=0){
    out[0].lerpVectors(c,a,z/(z-x))
    out[1].lerpVectors(c,b,z/(z-y))
  }else if(y*z>=0){
    out[0].lerpVectors(a,b,x/(x-y))
    out[1].lerpVectors(a,c,x/(x-z))
  }else{
    out[0].lerpVectors(b,a,y/(y-x))
    out[1].lerpVectors(b,c,y/(y-z))
  }
  return true
}
const first=[new T.Vector3(),new T.Vector3()],second=[new T.Vector3(),new T.Vector3()]
const point=new T.Vector3()
function compare(a,b,result){
  if(!a.box.intersectsBox(b.box))return
  if(!a.tris){compare(a.left,b,result);compare(a.right,b,result);return}
  if(!b.tris){compare(a,b.left,result);compare(a,b.right,result);return}
  for(const p of a.tris)for(const q of b.tris){
    if(!p.box.intersectsBox(q.box)||!chord(p,q,first)||!chord(q,p,second))continue
    line.crossVectors(p.normal,q.normal).normalize()
    const x=line.dot(first[0]),y=line.dot(first[1]),u=line.dot(second[0]),v=line.dot(second[1])
    const lo=Math.max(Math.min(x,y),Math.min(u,v)),hi=Math.min(Math.max(x,y),Math.max(u,v))
    if(hi-lo<=epsilon)continue
    point.copy(first[0]).addScaledVector(line,(hi+lo)/2-x)
    result.hit?.(point,hi-lo)
    // Isolate bulk at common scores, never silently omit a root clash.
    if(result.roots.some(r=>r.distanceToSquared(point)<=result.radius2))result.root+=hi-lo
    else result.length+=hi-lo
    result.triangles++
  }
}

function surface(g,mid){
  const idx=g.index.array,count=mid?g.groups[0].count:idx.length
  const n=mid?idx.subarray(0,count).reduce((v,i)=>Math.max(v,i+1),0):g.attributes.position.count
  const points=Array.from({length:n},(_,i)=>
    new T.Vector3().fromBufferAttribute(g.attributes.position,i))
  const tris=[]
  for(let i=0;i<count;i+=3){
    const a=points[idx[i]],b=points[idx[i+1]],c=points[idx[i+2]]
    tris.push({a,b,c,center:a.clone().add(b).add(c),box:new T.Box3(),normal:new T.Vector3(),offset:0})
  }
  return {points,node:tree(tris)}
}

export function petalScan(model,{bend=bendPetal,prepare=preparePetal,angle,hit}={}){
  const {parts:[p],s}=model
  const petals=p.faces.filter(f=>f.role==='petal').sort((a,b)=>a.pet-b.pet).map(f=>{
    const g=prepare(T,extrude(f,s),f,p,s)
    if(!g.index)throw Error('Missing indexed petal mesh')
    return {f,g,rest:g.attributes.position.array.slice(),shell:surface(g,false),mid:surface(g,true)}
  })
  if(!petals.length)throw Error('No slotted petals')
  function scan(t,stock=true){
    const changes=angle?Object.fromEntries(petals.map(({f})=>['0-'+f.idx,angle(f,t)])):{}
    const {matrices}=pose(model,t,changes)[0]
    for(const leaf of petals){
      const {g,rest,f,shell,mid}=leaf,m=matrices[f.idx]
      bend(g,rest,f,p,s,t)
      const xyz=g.attributes.position
      for(let i=0;i<(stock?shell.points.length:2*mid.points.length);i++)
        shell.points[i].fromBufferAttribute(xyz,i).applyMatrix4(m)
      for(let i=0;i<mid.points.length;i++)
        mid.points[i].lerpVectors(shell.points[i],shell.points[i+mid.points.length],.5)
      refit(mid.node)
      if(stock)refit(shell.node)
      leaf.hinge=f.axis.map(([x,y])=>new T.Vector3(x,-y,0).applyMatrix4(m))
    }
    const pairs=[]
    for(let i=0;i<petals.length;i++)for(let j=i+1;j<petals.length;j++){
      const a=petals[i],b=petals[j]
      const roots=a.hinge.filter(v=>b.hinge.some(w=>w.distanceToSquared(v)<epsilon))
      function measure(kind){
        const r={roots,radius2:(2*s.t)**2,length:0,root:0,triangles:0}
        if(hit)r.hit=(pt,len)=>hit(kind,i+1,j+1,pt,len)
        compare(a[kind].node,b[kind].node,r)
        return {length:r.length,root:r.root,triangles:r.triangles}
      }
      const mid=measure('mid'),shell=stock?measure('shell'):null
      if(mid.triangles||shell?.triangles)pairs.push({pair:[i+1,j+1],mid,shell})
    }
    return {t,pairs}
  }
  scan.dispose=()=>petals.forEach(x=>x.g.dispose())
  return scan
}
