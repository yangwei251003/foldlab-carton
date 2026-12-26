// A manufacturing-screening calculation on the projected *cut* outlines.
// This excludes skin offsets, elastic deformation, assembly order and friction.
import C from 'clipper-lib'
import { pose, V } from './kinematics.js'

const eps=1e-7
const sub=([x,y],[u,v])=>[x-u,y-v]
const dot=([x,y],[u,v])=>x*u+y*v
const advance=([x,y],[u,v],k)=>[x+u*k,y+v*k]

// Scan a full line. Its signed coordinate x is measured from the lock point.
// Half-open edge tests avoid double counts at vertices. A slit can cause
// several intervals, so using the first intersection would detect the root.
function sections(path,origin,dir,side,offset=0){
  const cuts=[]
  let a=sub(path.at(-1),origin),u=dot(a,side)-offset
  for(const point of path){
    const b=sub(point,origin),v=dot(b,side)-offset
    if((u>0)!==(v>0))cuts.push((v*dot(a,dir)-u*dot(b,dir))/(v-u))
    a=b;u=v
  }
  cuts.sort((a,b)=>a-b)
  const intervals=[]
  for(let i=1;i<cuts.length;i+=2){
    const start=Math.max(0,cuts[i-1]),end=cuts[i]
    if(end>start+eps)intervals.push([start,end])
  }
  return intervals
}

function pair(a,b,q,width){
  const dx=sub(a.mouth,a.O),len=Math.hypot(...dx)
  const axis=[dx[0]/len,dx[1]/len],side=[-axis[1],axis[0]]
  const measure=offset=>{
    const run=sections(b.p,a.O,axis,side,offset).at(-1)
    if(!run)return {hit:false,depth:0,margin:-len,span:0}
    return {hit:true,depth:run[1],margin:len-run[1],span:run[1]-run[0]}
  }
  const core=measure(0),rails=[measure(-width/2),measure(width/2)]
  const railMargin=Math.min(...rails.map(o=>o.margin))
  const local=world=>{
    const delta=sub(world,a.O)
    return [q.O[0]+dot(a.x,delta),q.O[1]+dot(a.y,delta)]
  }
  return {
    slot:a.id+1,mate:b.id+1,O:q.O,mouth:q.mouth,
    cross:core.hit?local(advance(a.O,axis,core.depth)):null,
    target:b.p.map(local),len,depth:core.depth,margin:core.margin,
    span:core.span,railMargin,rails,
    passes:core.hit&&core.margin>eps&&rails.every(o=>o.hit&&o.margin>eps)
  }
}

function uncovered(faces){
  // Difference avoids cancellation if part of a lobe extends past the rim.
  const SCALE=10000
  const path=points=>points.map(([x,y])=>({X:Math.round(x*SCALE),Y:Math.round(y*SCALE)}))
  const op=new C.Clipper(),result=[]
  op.AddPath(path(faces.map(f=>f.corner)),C.PolyType.ptSubject,true)
  for(const f of faces){
    const shape=path(f.p)
    if(!C.Clipper.Orientation(shape))shape.reverse()
    op.AddPath(shape,C.PolyType.ptClip,true)
  }
  op.Execute(C.ClipType.ctDifference,result,C.PolyFillType.pftNonZero,C.PolyFillType.pftNonZero)
  return Math.abs(result.reduce((sum,p)=>sum+C.Clipper.Area(p),0))/(SCALE*SCALE)
}

// Peak projected layer count on sampled radial sections. A count of n is
// conclusive for the flat projection. A lower count is only a lower bound.
function layers(faces){
  let peak=0
  for(let i=0;i<72;i++){
    const angle=(i+.5)*Math.PI/36,dir=[Math.cos(angle),Math.sin(angle)]
    const events=[]
    for(const f of faces){
      for(const [a,b] of sections(f.p,[0,0],dir,[-dir[1],dir[0]])){
        events.push([a,1],[b,-1])
      }
    }
    events.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
    let level=0
    for(const [,delta] of events)peak=Math.max(peak,level+=delta)
    if(peak===faces.length)break
  }
  return peak
}

export function engagement(model){
  const part=model.parts[0],q=part?.pet
  if(!q)return null
  const {s}=model,matrices=pose(model,1)[0].matrices
  const faces=part.faces.filter(f=>f.role==='petal').map(f=>{
    const world=([x,y])=>{
      const v=V(x,-y,0).applyMatrix4(matrices[f.idx])
      return [v.x,-v.z]
    }
    const point=p=>world(f.xy(p))
    const corner=point([0,0])
    return {id:f.pet,O:point(q.O),mouth:point(q.mouth),corner,p:f.p.map(world),
      x:sub(point([1,0]),corner),y:sub(point([0,1]),corner)}
  }).sort((a,b)=>a.id-b.id)
  const n=faces.length
  const pairs=faces.map((f,i)=>pair(f,faces[(i+n-1)%n],q,s.slot))
  const count=pairs.filter(p=>p.passes).length
  const min=k=>Math.min(...pairs.map(p=>p[k]))
  const clearance=s.slot-s.t,stack=layers(faces),openArea=uncovered(faces)
  const centerError=Math.max(...faces.map(f=>Math.hypot(...f.O)))
  // Rigid equal-thickness sheets, aligned slot and edge. The rectangular
  // through-channel must fit t*(1+cos(theta))/sin(theta) = t*cot(theta/2).
  // A result over 90 degrees flags infeasibility for this ideal section only.
  const minTilt=2*Math.atan2(s.t,s.slot)*180/Math.PI
  const note=count<n?'槽口未完全跨过前邻瓣外缘，需复核进槽路径。':
    clearance<0?'槽宽小于纸厚，理想刚片无法通过。':
    '投影满足跨边条件。须用实纸验证穿入顺序、回弹、脱锁及撕裂。'
  return {n,count,pairs,margin:min('margin'),railMargin:min('railMargin'),
    depth:min('depth'),span:min('span'),clearance,centerError,stack,excess:stack,
    minTilt,openArea,note}
}
