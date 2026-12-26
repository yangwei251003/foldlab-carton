import assert from 'node:assert/strict'
import {build,fresh} from '../src/model.js'
import {engagement} from '../src/engagement.js'
import {distance} from '../src/geometry.js'

const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`)
const onEdge=(point,outline)=>outline.some(([x,y],i)=>{
  const a=[x,y],b=outline[(i+1)%outline.length]
  return Math.abs(distance(a,point)+distance(point,b)-distance(a,b))<1e-6
})

assert.equal(engagement(build(fresh('TU01'))),null)
for(const id of ['FL04','FL06','FL08']){
  const m=build(fresh(id)),p=m.parts[0],q=p.pet,a=engagement(m)
  assert.equal(a.n,m.c.n)
  assert.equal(a.count,a.pairs.filter(o=>o.passes).length)
  assert(a.stack>=2&&a.stack<=a.n)
  assert(a.openArea>=0&&a.openArea<m.d.L*m.d.D)
  near(a.clearance,m.s.slot-m.s.t)
  near(m.s.t/Math.tan(a.minTilt*Math.PI/360),m.s.slot)
  near(a.centerError,0)
  for(const o of a.pairs){
    assert.equal(o.mate,((o.slot+a.n-2)%a.n)+1)
    assert(o.cross&&onEdge(o.cross,o.target))
    near(o.depth,distance(o.O,o.cross))
    near(o.margin,distance(o.O,o.mouth)-o.depth)
    near(o.margin,a.margin)
    near(o.railMargin,a.railMargin)
    assert(o.span>0&&o.span<=o.depth)
  }
  // Synthetic probes change the reach of the measuring ray only. The mating
  // contour stays unchanged so the measured edge must remain at the same depth.
  const mouth=q.mouth.slice(),dir=mouth.map((v,i)=>(v-q.O[i])/distance(q.O,mouth))
  const probe=length=>{
    q.mouth=q.O.map((v,i)=>v+dir[i]*length)
    return engagement(m)
  }
  const tooShort=probe(a.depth*.7)
  assert.equal(tooShort.count,0)
  near(tooShort.centerError,0)
  near(tooShort.depth,a.depth)
  const beyond=probe(a.depth+m.d.L)
  assert.equal(beyond.count,a.n)
  near(beyond.margin,m.d.L)
  // Axis crossing alone cannot count if a slot rail is short.
  if(a.margin-a.railMargin>1e-4){
    const tangent=probe(a.depth+(a.margin-a.railMargin)/2)
    assert(tangent.margin>0&&tangent.railMargin<0)
    assert.equal(tangent.count,0)
  }
  q.mouth=mouth
  const thick=engagement({...m,s:{...m.s,t:m.s.slot*1.01}})
  assert(thick.clearance<0&&thick.minTilt>90)
  // Deliberately tilt only one petal. The checker must use actual fold matrices.
  const leaf=p.faces.find(f=>f.role==='petal')
  leaf.deg-=7
  const tilted=engagement(m)
  assert(tilted.centerError>.001)
  console.log(id,a.count+'/'+a.n,'axis',a.margin.toFixed(3),'rails',a.railMargin.toFixed(3),'layers',a.stack,'gap',a.openArea.toFixed(3))
}
