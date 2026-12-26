// Run with node test/manufacturing.mjs. Coordinates in mm.
import assert from 'node:assert/strict'
import {build, fresh, catalog, distance, bounds} from '../src/model.js'
import {pose, V} from '../src/kinematics.js'

const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const make=(id,overrides={})=>build({...fresh(id),profile:'standard',...overrides})
function planes(m,j=0){
  const mat=pose(m,1)[j].matrices
  return m.parts[j].faces.map(f=>f.p.map(([x,y])=>V(x,-y,0).applyMatrix4(mat[f.idx])))
}
function distanceToSide(points,key,half,expected){
  for(const p of points)near(half-Math.abs(p[key]),expected)
}
function alignedLength(a,b){
  const len=distance(...a)
  const [x,y]=a[0],dx=(a[1][0]-x)/len,dy=(a[1][1]-y)/len
  const coord=b.map(([u,v])=>[(u-x)*dx+(v-y)*dy,(u-x)*dy-(v-y)*dx])
  if(coord.some(v=>Math.abs(v[1])>1e-6))return 0
  const along=coord.map(v=>v[0])
  return Math.max(0,Math.min(len,Math.max(...along))-Math.max(0,Math.min(...along)))
}

// Two independent nominal jobs, using the manufacturing-size basis.
for(const [L,D,H,width,height] of [[145.6,40.6,211.6,387.9,331.3],[105,67,135,359.5,307.5]]){
  const m=make('TU08',{L,D,H,t:.5,glue:16,glueAngle:15,tongue:20,wing:31,shoulder:8})
  const p=m.parts[0]
  assert(!m.blocked)
  near(p.b.w,width)
  near(p.b.h,height)
  assert.equal(p.cut.length,1)
  assert.equal(p.slits.length,8)
  const wall=i=>bounds([p.faces.find(f=>f.wall===i).p])
  near(wall(3).w,D-.5)
  for(const i of [0,1,3])near(wall(i).h,H-1)
  near(wall(2).h,H)
  for(const f of p.faces.filter(f=>f.role==='tongue')){
    near(bounds([f.p]).w,L-1)
    near(distance(...f.axis),L-16)
  }
  for(const f of p.faces.filter(f=>f.role==='ear'))near(bounds([f.p]).h,31)
  const joint=p.faces.find(f=>f.role==='glue')
  near(Math.atan2(Math.abs(joint.p[2][1]-joint.p[1][1]),16)*180/Math.PI,15)
  const contour=p.outer[0],edges=contour.map((v,i)=>[v,contour[(i+1)%contour.length]])
  near(p.knife-edges.reduce((s,e)=>s+distance(...e),0),4*8)
  for(const [i,s] of p.slits.entries()){
    near(distance(...s),i%2===0?7.5:.5)
    for(const e of [...edges,...p.folds,...p.slits.slice(0,i)])near(alignedLength(s,e),0)
  }
}

let cases=0
for(const t of [.15,.42,.5,.55,1.4,3,6]){
  for(const c of catalog.filter(c=>!c.n&&!c.auto)){
    const m=make(c.id,{t}),{L,D,H,clear,inner}=m.d,p=m.parts[0],world=planes(m)
    const margin=t+m.s.gap
    assert(!m.blocked,c.id+' at '+t+' mm '+JSON.stringify(m.issues))
    assert(clear.every((v,i)=>v>0&&v<=inner[i]+1e-6))
    for(const part of m.parts){
      assert.equal(part.outer.length,1)
      assert.ok(part.knife>0&&part.netArea>0&&part.crease>0)
    }
    for(const f of p.faces){
      const pts=world[f.idx],parent=p.faces[f.parent]
      if(f.role==='tongue')distanceToSide(pts,'z',D/2,c.lockTuck?1.5*t:margin)
      if(c.type==='tray'){
        if(f.role==='glue'||f.role==='ear'&&parent.role!=='hero')
          distanceToSide(pts,'x',L/2,c.roll?p.roll.span/2:t)
        if(f.role==='ear'&&parent.role==='hero')
          distanceToSide(pts,'x',L/2,(c.roll?p.roll.span:t)+margin)
      }else{
        if(f.role==='glue'&&!c.lockTuck)distanceToSide(pts,'x',L/2,t)
        if(f.role==='ear'){
          for(const v of pts)near(Math.min(v.y,H-v.y),c.over||c.type==='seal'?2*t:t)
        }
      }
    }
    if(c.lid||c.drawer){
      const hull=planes(m,1)
      for(const f of m.parts[1].faces.filter(f=>f.role==='glue')){
        if(c.lid)distanceToSide(hull[f.idx],'x',L/2,-margin)
        else distanceToSide(hull[f.idx],'z',D/2,-margin)
      }
    }
    cases++
  }
}
assert(!make('TU08',{glueAngle:0,wing:0}).blocked)
assert(!make('TU08',{glueAngle:40}).blocked)
assert(make('TU08',{wing:8}).blocked)
assert(make('TU08',{wing:80}).blocked)
assert(make('TU04',{H:24}).blocked)
assert(make('SC04',{D:100,glue:22}).blocked)
assert(make('FL06',{slotDepth:200}).blocked)
assert.throws(()=>make('TU08',{H:20,glueAngle:40}),/糊口/)
assert.throws(()=>make('TU08',{L:30,shoulder:15}),/锁肩/)
assert.throws(()=>make('TU01',{D:20,t:4,gap:4}),/避让/)
const small=make('TU01',{productH:134})
assert(small.issues.some(i=>!i.bad&&i.text.includes('保守净空')))
assert(make('TU01',{productH:136}).blocked)

// Test each moving tongue below the receiver's rim, after the carton
// walls stand up. This does not model dust-flap flex or friction.
let sweeps=0
for(const c of catalog.filter(c=>!c.auto&&(c.hinge||c.type==='tuck'||c.type==='gable'))){
  for(const settings of [{},{t:1.4,tongue:23}]){
    const m=make(c.id,settings),p=m.parts[0],{D,H}=m.d
    assert(!m.blocked)
    const allowance=c.lockTuck?1.5*m.s.t:m.s.t+m.s.gap
    for(const f of p.faces.filter(f=>f.role==='tongue')){
      let peak=0,last=0,entered=false
      for(let i=0;i<=500;i++){
        const t=i/500,{angles,matrices}=pose(m,t)[0],a=angles[f.idx]
        peak=Math.max(peak,a)
        assert(Math.abs(last-a)<2.5,c.id+' abrupt tuck velocity')
        last=a
        if(t<Math.max(.46,f.timing[0]))continue
        for(const [x,y] of f.p){
          const v=V(x,-y,0).applyMatrix4(matrices[f.idx])
          if(v.y<=0||v.y>=H)continue
          entered=true
          assert(D/2-Math.abs(v.z)>=allowance-1e-6,c.id+' entered receiver at '+t)
        }
      }
      assert(entered&&peak>90&&peak<115)
      near(last,90)
      sweeps++
    }
  }
}
console.log(cases+' rectangular fit checks, 2 lock-tuck jobs, '+sweeps+' tongue sweeps at 501 samples each, and boundary checks passed')
