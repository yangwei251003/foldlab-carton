import * as T from 'three'
import assert from 'node:assert/strict'
import {fresh,build} from '../src/model.js'
import {pose,project,V} from '../src/kinematics.js'
import {updateCrash,crashState} from '../src/crash-motion.js'
import {updateTwist} from '../src/twist-motion.js'

function geometry(f,s,p){
  const make=pts=>pts.map(([x,y])=>new T.Vector2(x,-y))
  const shape=new T.Shape(make(f.p))
  for(const h of f.holes)shape.holes.push(new T.Path(make(h)))
  const g=new T.ExtrudeGeometry(shape,{depth:s.t,bevelEnabled:false,steps:1})
  g.translate(0,0,-s.t/2)
  const {uv,position:v,normal}=g.attributes,b=p.b
  let bottom=0
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=-v.getY(i)
    if(Math.abs(normal.getZ(i))<.5)uv.setXY(i,(x+y)/18,v.getZ(i)/s.t+.5)
    else uv.setXY(i,(x-b.x)/b.w,1-(y-b.y)/b.h)
    if(normal.getZ(i)<-.9)bottom++
  }
  const side=g.groups[1],caps=g.groups[0].count
  g.clearGroups()
  g.addGroup(0,bottom,1)
  g.addGroup(bottom,caps-bottom,0)
  g.addGroup(side.start,side.count,2)
  return g
}
function fixture(id,patch={}){
  const m=build({...fresh(id),...patch}),p=m.parts[0],group=new T.Group()
  for(const f of p.faces)group.add(new T.Mesh(geometry(f,m.s,p)))
  function frame(t,changes={},withTop=false){
    const pr=project(m,t,32,26,changes)
    pr.list.forEach(({matrix},i)=>group.children[i].matrix.copy(matrix))
    updateCrash(T,group,pr,m,t,changes)
    if(p.twist&&withTop)updateTwist(T,group,pr,m,t<.70?0:t,changes)
    return group.children
  }
  return {m,p,frame,group}
}

// Test the rendered skins and median surfaces, after caliper transforms and tooth flex.
function surface(mesh,s,side){
  const g=mesh.geometry,v=g.attributes.position,k=g.groups[1]
  const n=V().setFromMatrixColumn(mesh.matrix,2).multiplyScalar((1-side)*s.t/2)
  const point=i=>V().fromBufferAttribute(v,g.index?g.index.getX(i):i).applyMatrix4(mesh.matrix).sub(n)
  const faces=[]
  for(let i=k.start;i<k.start+k.count;i+=3){
    const pts=[point(i),point(i+1),point(i+2)]
    const tri=new T.Triangle(...pts)
    if(tri.getArea()<1e-7)continue
    faces.push({pts,tri,plane:tri.getPlane(new T.Plane()),bounds:new T.Box3().setFromPoints(pts)})
  }
  return faces
}
function pierce(a,b){
  const eps=.0002
  for(let i=0;i<3;i++){
    const u=a.pts[i],v=a.pts[(i+1)%3],x=b.plane.distanceToPoint(u),y=b.plane.distanceToPoint(v)
    if(Math.min(x,y)>=-eps||Math.max(x,y)<=eps)continue
    const point=u.clone().lerp(v,x/(x-y))
    const bary=b.tri.getBarycoord(point,V())
    if(!bary)continue
    // Tessellation uses float32. A contact within 0.2 micrometres of
    // the edge is ambiguous, especially at the centre of square cartons.
    const [A,B,C]=b.pts,twice=b.tri.getArea()*2
    const margin=Math.min(bary.x/B.distanceTo(C),bary.y/A.distanceTo(C),bary.z/A.distanceTo(B))*twice
    if(margin>eps)return point
  }
}
function crossing(aa,bb){
  for(const a of aa)for(const b of bb){
    if(!a.bounds.intersectsBox(b.bounds))continue
    const hit=pierce(a,b)||pierce(b,a)
    if(hit)return hit
  }
}

function transformed(matrix,[x,y],z=0){
  return V(x,-y,z).applyMatrix4(matrix)
}
const near=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol,a+' vs '+b)

function testMechanism(id,patch={}){
  const {p,m,frame}=fixture(id,patch),{pairs}=p.crash
  const bottom=p.faces.filter(f=>f.auto||f.wall!==undefined)
  const tests=[]
  for(let i=0;i<bottom.length;i++)for(let j=0;j<i;j++){
    const a=bottom[i],b=bottom[j]
    // At a shared score the two finite-thickness skins converge. The
    // actual die data specifies its centreline, not a bend radius.
    if((!a.auto&&!b.auto)||a.parent===b.idx||b.parent===a.idx)continue
    tests.push([a,b])
  }
  let glue=0,crease=0,overlap=0,previous=0
  const times=[...new Set([0,.18,.29,.48,.53,.81,.87,1,
    ...Array.from({length:101},(_,j)=>j*.81/100),
    ...Array.from({length:17},(_,j)=>.794+.001*j)])].sort((a,b)=>a-b)
  for(const time of times){
    const {angles,matrices}=pose(m,time)[0],meshes=frame(time)
    const state=crashState(time)
    assert(state.alpha>=previous-1e-9)
    previous=state.alpha
    for(const f of p.faces){
      if(!f.axis)continue
      for(const point of f.axis){
        const a=transformed(matrices[f.idx],point),b=transformed(matrices[f.parent],point)
        crease=Math.max(crease,a.distanceTo(b))
      }
    }
    for(const {main,tab,short,zone,mate} of pairs){
      const A=meshes[main].matrix,B=meshes[short].matrix,T=meshes[tab].matrix,h=m.s.t/2
      for(const point of p.faces[tab].axis){
        const a=transformed(A,point,h),b=transformed(T,point,h)
        crease=Math.max(crease,a.distanceTo(b))
      }
      if(time===.48||time===.53){
        near(angles[main],180);near(angles[tab],-180);near(angles[short],180)
      }
      if(time>=.81){
        near(angles[main],90);near(angles[tab],0);near(angles[short],90)
      }
      if(time>=.48){
        assert(zone.length>=3&&zone.length===mate.length)
        for(let j=0;j<zone.length;j++){
          const a=transformed(T,zone[j],-h),b=transformed(B,mate[j],h)
          glue=Math.max(glue,a.distanceTo(b))
        }
      }
    }


    if(time>=.48&&time<.81){
      for(const f of p.faces.filter(q=>q.role==='glue'&&!q.auto)){
        if(f.topGlue&&time>.70)continue // The crown mesh takes over.
        const mate=p.faces.find(q=>f.topGlue?q.role==='twist'&&q.ring===3:q.wall===3&&!q.auto)
        const [x,y]=f.p.reduce(([x,y],[u,v])=>[x+u/f.p.length,y+v/f.p.length],[0,0])
        const a=transformed(meshes[f.idx].matrix,[x,y],m.s.t/2)
        const b=transformed(meshes[mate.idx].matrix,[x+2*(m.d.L+m.d.D),y],-m.s.t/2)
        glue=Math.max(glue,a.distanceTo(b))
      }
    }
    if(time>.81)continue
    // Check both broad skins and the median surface after mesh deformation.
    const surfaces=[]
    for(const f of bottom){
      const mesh=meshes[f.idx]
      surfaces[f.idx]=[-1,0,1].map(side=>surface(mesh,m.s,side))
    }
    for(const [a,b] of tests){
      for(const i of [0,1,2])for(const j of i===1?[1]:[0,2]){
        const hit=crossing(surfaces[a.idx][i],surfaces[b.idx][j])
        if(hit){
          overlap++
          if(overlap<=3)console.log('piercing',id,time,a.idx,b.idx,i,j,hit.toArray())
        }
      }
    }
  }
  assert(crease<1e-6&&glue<1e-6)
  assert.equal(overlap,0)
  const copy=()=>frame(.73).map(mesh=>[mesh.matrix.toArray(),mesh.geometry.attributes.position.array.slice()])
  const snapshot=copy()
  const index=p.crash.pairs[0].tab
  const override={['0-'+index]:-70}
  const adjusted=frame(.73,override)
  assert(adjusted[index].matrix.equals(pose(m,.73,override)[0].matrices[index]))
  frame(1);frame(0)
  assert.deepEqual(copy(),snapshot)
  console.log(id,'samples',times.length,'crease mm',crease.toExponential(2),'glue mm',glue.toExponential(2),'piercings',overlap)
}
for(const id of ['AB04','AB01','AB02'])testMechanism(id)

testMechanism('AB04',{L:65,t:.35,bite:16})
testMechanism('AB01',{L:150,D:88,t:.8,gap:.6,bite:24})
testMechanism('AB02',{L:160,D:102,t:.38,gap:.35,bite:30})

// AB04 uses the same twist mesh as the crown-only family. Measure the
// actual cap vertices either side of the handoff, including the upper tab.
{
  const {p,frame}=fixture('AB04')
  const crown=p.faces.filter(f=>f.role==='twist'||f.role==='gusset'||f.topGlue)
  const sample=t=>{
    const meshes=frame(t,{},true)
    return crown.flatMap(f=>{
      const {geometry:g,matrix}=meshes[f.idx],v=g.attributes.position
      return Array.from({length:v.count},(_,i)=>V().fromBufferAttribute(v,i).applyMatrix4(matrix))
    })
  }
  const jump=(a,b)=>Math.max(...a.map((q,i)=>q.distanceTo(b[i])))
  for(const handoff of [.70,.81,.825]){
    const a=sample(handoff-1e-6),b=sample(handoff),c=sample(handoff+1e-6)
    const error=Math.max(jump(a,b),jump(b,c))
    assert(error<.001)
    console.log('AB04 transition',handoff,'max movement (mm)',error.toExponential(2))
  }
  const ref=sample(.817)
  sample(1);sample(.52)
  assert(jump(ref,sample(.817))<1e-7)
}
