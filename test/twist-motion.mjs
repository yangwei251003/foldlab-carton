import assert from 'node:assert/strict'
import * as T from 'three'
import {build,fresh,area} from '../src/model.js'
import {project} from '../src/kinematics.js'
import {updateTwist} from '../src/twist-motion.js'
function setup(id){
  const m=build(fresh(id)),p=m.parts[0],group=new T.Group()
  for(const f of p.faces)group.add(new T.Mesh(new T.BufferGeometry()))
  function frame(t,changes={}){
    const pr=project(m,t,30,15,changes)
    pr.list.forEach(({matrix},i)=>group.children[i].matrix.copy(matrix))
    updateTwist(T,group,pr,m,t,changes)
    return pr
  }
  frame(0)
  function shape(f){
    const mesh=group.children[f.idx],g=mesh.geometry
    const {position:v}=g.attributes,top=g.groups[1]
    const size=Math.min(...g.index.array.slice(top.start,top.start+top.count))
    const rest=v.array.slice()
    const nodes=Array.from({length:size},(_,k)=>{
      const u=v.getX(k)-(f.ring||0)*p.twist.S,y=v.getY(k)
      const skin=sign=>new T.Vector3().fromBufferAttribute(v,k+(sign>0?size:0)).applyMatrix4(mesh.matrix)
      const point=()=>skin(1).lerp(skin(-1),.5)
      return {u,y,skin,point}
    })
    return {f,g,mesh,rest,nodes}
  }
  const list=role=>p.faces.filter(f=>f.role===role).sort((a,b)=>a.ring-b.ring).map(shape)
  const main=list('twist'),fold=list('gusset'),glue=shape(p.faces.find(f=>f.topGlue))
  return {m,p,main,fold,glue,frame}
}

const near=(a,b,tol=.00015)=>assert(Math.abs(a-b)<=tol,a+' vs '+b)
const maxDiff=(a,b)=>{
  assert.equal(a.length,b.length)
  let largest=0
  for(let k=0;k<a.length;k++)for(const side of [-1,1]){
    largest=Math.max(largest,a[k].skin(side).distanceTo(b[k].skin(side)))
  }
  return largest
}
function checkFlat(item,p){
  const {g,f}=item,{position:v,uv}=g.attributes,tri=g.index.array
  assert.deepEqual(g.groups.map(o=>o.materialIndex),[1,0,2])
  const {start,count}=g.groups[1]
  let surface=0
  for(let j=start;j<start+count;j+=3){
    const a=tri[j],b=tri[j+1],c=tri[j+2]
    const twice=(v.getX(b)-v.getX(a))*(v.getY(c)-v.getY(a))-
      (v.getY(b)-v.getY(a))*(v.getX(c)-v.getX(a))
    assert(twice>0)
    surface+=twice/2
    near(uv.getX(a),(v.getX(a)-p.b.x)/p.b.w)
    near(uv.getY(a),1+(v.getY(a)+p.b.y)/p.b.h)
  }
  near(surface/Math.abs(area(f.p)),1,.000002)
}

for(const id of ['TW04','TW05','TW06','TW08']){
  const {m,p,main,fold,glue,frame}=setup(id)
  const {S,R,n}=p.twist,items=[...main,...fold,glue],t=m.s.t
  const close=(x,y)=>Math.abs(x-y)<.0001
  const left=item=>item.nodes.filter(q=>close(q.u,0))
  const right=item=>item.nodes.filter(q=>close(q.u,item.f.w))
  const diag=item=>item.nodes.filter(q=>close(q.u,q.y*S/(2*R))&&q.y<=R+.0001)
  const tops=fold.map(item=>item.nodes.filter(q=>close(q.y,R)))
  const joins=[[left(fold[0]),left(glue)]]
  for(let i=0;i<n;i++){
    joins.push([diag(fold[i]),diag(main[i])])
    if(i>0)joins.push([left(fold[i]),right(main[i-1])])
  }
  for(const [a,b] of joins)assert(a.length===b.length&&a.length>5)
  for(const item of items)checkFlat(item,p)
  let worst=0,minArc=1,maxArc=1
  const times=[0,.1,.26,.42,.51,...Array.from({length:35},(_,i)=>.55+i*.45/34)]
  for(const time of times){
    frame(time)
    // Compare actual skin vertices on BOTH sides of every continuous fold.
    for(const [a,b] of joins)worst=Math.max(worst,maxDiff(a,b))
    for(const row of tops){
      let arc=0
      for(let i=1;i<row.length;i++)arc+=row[i].point().distanceTo(row[i-1].point())
      minArc=Math.min(minArc,arc/(S/2));maxArc=Math.max(maxArc,arc/(S/2))
    }
    for(const item of items){
      const {position,normal,uv}=item.g.attributes
      assert(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
      assert(uv.array.every(Number.isFinite))
      for(const q of item.nodes.filter((_,k)=>k%31===0))near(q.skin(-1).distanceTo(q.skin(1)),t)
    }
  }
  near(worst,0)
  assert(minArc>.965&&maxArc<1.035)
  // The far edge of the last panel is a cut, with one caliper of seam relief.
  const A=left(fold[0])[0].point(),B=right(main.at(-1))[0].point()
  near(A.distanceTo(B),t)
  const held=items.map(item=>item.g.attributes.position.array.slice())
  const last=frame(.74,{'0-0':10})
  for(const item of items){
    assert.deepEqual(item.g.attributes.position.array,item.rest)
    assert(item.mesh.matrix.equals(last.list[item.f.idx].matrix))
  }
  frame(.74)
  frame(1)
  for(let i=0;i<items.length;i++)assert.deepEqual(items[i].g.attributes.position.array,held[i])
  frame(0)
  for(const item of items)assert.deepEqual(item.g.attributes.position.array,item.rest)
  console.log(id,'max fold mismatch (mm)',worst.toFixed(6),'free edge / flat',minArc.toFixed(3),maxArc.toFixed(3))
}
