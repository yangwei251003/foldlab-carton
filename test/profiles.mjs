import assert from 'node:assert/strict'
import {build,refit,fresh,bounds} from '../src/model.js'
import {packet} from '../src/export.js'
import {baseTrials} from '../src/base-trials.js'
import {unzipSync,strFromU8} from 'fflate'
import {crownScan} from '../src/crown-scan.js'
const near=(a,b,tol=.0001)=>assert(Math.abs(a-b)<tol,a+' vs '+b)
const job=(id,x)=>build({...fresh(id),...x})
// Samples taken from the rendered dimensions panel (mm), not caliper measurements.
for(const [t,S,H,last,bw,bh] of [
  [.2,120.2,160.6,119.7,496.3,346.55],[.25,120.3,160.8,119.8,496.7,346.8],
  [.33,120.4,161.06,119.9,497.1,347.065],[.42,120.5,161.34,120,497.5,347.335],
  [.5,120.6,161.6,120.1,497.9,347.6],[.55,120.7,161.8,120.2,498.3,347.85],
  [.6,120.7,161.9,119.7,497.8,347.875],[.7,120.9,162.3,119.9,498.6,348.875],
  [.8,121,162.6,120,499,349.15]]){
  const m=job('AB04',{t}),[p]=m.parts
  assert(!m.blocked&&m.crown.count===4&&m.crown.min>1300)
  near(m.d.L,S);near(m.d.H,H)
  near(p.b.w,bw);near(p.b.h,bh)
  for(const f of p.faces.filter(f=>f.role==='twist')){
    near(f.w,f.ring===3?last:S)
    near(f.mid,f.w-S/2+t)
    near(f.capRadius,(S/2-t)/2)
  }
  for(const basis of ['make','outer']){
    const d=job('AB04',{t,basis,L:m.d[basis][0],H:m.d[basis][2]}).d
    near(d.L,S);near(d.H,H)
  }
}
for(const [t,w,h] of [[.42,494.14,344.605],[.5,493.9,344.35],[.6,493,343.975]]){
  const {b}=job('AB04',{basis:'outer',t}).parts[0];near(b.w,w);near(b.h,h)
}
for(const [t,h,first,last] of [[.35,331.8,39.67,39.37],[.42,331.5,39.58,39.33],[.5,331.3,39.23,39.03],[.55,331.7,39.05,39.1]]){
 const m=job('TU08',{t}),p=m.parts[0]
 assert(!m.blocked)
 near(p.b.w,387.9);near(p.b.h,h)
 for(const f of p.faces.filter(f=>f.role==='ear')){
   const w=p.faces[f.parent].wall===1?first:last
   near(Math.abs(f.axis[0][0]-f.axis[1][0]),w)
   near(bounds([f.p]).w,w)
 }
}
assert(job('AB04',{gap:.24}).blocked)
assert(job('AB04',{t:.49}).d.observed===false)
near(job('AB04',{seamTrim:.8,hTrim:.2}).parts[0].b.w,497.6)
near(job('AB04',{seamTrim:.8,hTrim:.2}).parts[0].b.h,347.8)
assert(job('AB01',{capTrim:.25}).blocked)
for(const id of ['AB04','AB01','AB02']){
 const s={...fresh(id),bottomTrial:'pass',loadG:1500,holdMin:15}
 const m=build(s),zip=unzipSync(packet(m)),html=strFromU8(zip['read-first.html'])
 assert(html.includes('1500 g × 15 min'))
 for(const f of ['glue-back','knockout-front'])assert(strFromU8(zip[id+'-01-'+f+'.svg']).includes('transform'))
 const files=unzipSync(baseTrials(s))
 const trials=Object.keys(files).filter(k=>k.endsWith('project.fold.json')).map(k=>JSON.parse(strFromU8(files[k])).settings)
 assert.equal(new Set(trials.map(s=>s.bite)).size,3)
 assert(trials.every(v=>v.bottomTrial==='pending'&&!v.loadG&&!v.holdMin))
}
const refitted=build(refit(fresh('AB04'),119.8,159.6))
near(refitted.d.L,120.8,.001);near(refitted.d.H,162,.001)
assert.throws(()=>refit(fresh('AB04'),114,150))
const scan=crownScan(job('AB04',{}))
const sums=Array.from({length:39},(_,i)=>scan(.81+.005*i).pairs.reduce((z,p)=>[z[0]+p.mid.length,z[1]+p.skin.length],[0,0]))
scan.dispose()
assert(sums.flat().every(Number.isFinite))
assert(sums.every(row=>row[0]<.0001),'AB04 transverse mid-surface crossing')
assert(sums.at(-1)[1]<200,'Unexpected AB04 skin interference at closure')
console.log('AB04 9 inner / 3 outer, TU08 4 stock profiles, glue masks and trial jobs passed. AB04 crossing frames (neutral / skins)',[0,1].map(i=>sums.filter(v=>v[i]>.0001).length),'end mm',sums.at(-1))
