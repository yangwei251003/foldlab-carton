import assert from 'node:assert/strict'
import {fresh,build} from '../src/model.js'
import {packet,json,spec} from '../src/export.js'
import {trialPack} from '../src/coupons.js'
import {unzipSync,strFromU8} from 'fflate'
import {outputSize} from '../src/sequence.js'
for(const [id,dims] of Object.entries({TU08:[387.9,331.3],TW05:[451.43,394.16],TW06:[431.19,380],TW08:[413.15,380]})){
  const m=build(fresh(id)),{w,h}=m.parts[0].b
  assert(Math.abs(w-dims[0])<.0051&&Math.abs(h-dims[1])<.0051)
}
for(const id of ['FL04','FL06','FL08']){
 const s=fresh(id),m=build(s)
 assert.equal(m.lock.n,m.lock.count)
 assert(m.lock.railMargin>2)
 const fail=build({...s,slotDepth:Math.min(.31*s.L,.79*s.reach)})
 assert(fail.blocked&&fail.lock.count===0&&fail.lock.centerError<.00001)
 assert.throws(()=>packet(fail))
 const work=spec(build({...s,testNote:'<img src=x onerror=1>',cycles:6,trial:'pass'}))
 assert(!work.includes('<img src=x')&&work.includes('手工试锁通过')&&work.includes('6 次'))
 assert.equal(JSON.parse(json(s)).version,2)
 for(const angles of [false,true]){
  const zip=unzipSync(trialPack({...s,cycles:6,testNote:'old',trial:'pass'},angles))
  const cases=Object.keys(zip).filter(k=>k.endsWith('.json')).map(k=>JSON.parse(strFromU8(zip[k])).settings)
  assert.equal(new Set(cases.map(o=>angles?o.angle:o.slot)).size,3)
  assert.equal(new Set(cases.map(o=>angles?o.slot:o.angle)).size,1)
  for(const o of cases)assert(o.trial==='pending'&&o.cycles===0&&o.testNote===''&&!build(o).blocked)
 }
}
assert.deepEqual(outputSize({ratio:'wide',resolution:4}),[4096,2304])
assert.deepEqual(outputSize({ratio:'tall',resolution:1}),[576,1024])
console.log('Four benchmark envelopes, short-slot rejection, work order, two trial series and image sizes passed')
