// node test/petal-scan.mjs [steps] [--before] [--pairs]
// --before requires the git history. Normal regression checks work offline
// in a source archive and never load an older implementation.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {build,fresh} from '../src/model.js'
import {smooth} from '../src/kinematics.js'
import {petalScan} from '../src/petal-scan.js'

const args=process.argv.slice(2)
const steps=Number(args.find(x=>!x.startsWith('--'))||100)
assert(Number.isInteger(steps)&&steps>0)
const before=args.includes('--before')
const options={}
if(before){
  const version='061985408a5dcd3eceff4d256c14b1a10282aa24'
  const code=execFileSync('git',['show',version+':src/petal-motion.js'],{cwd:new URL('..',import.meta.url)})
  const old=await import('data:text/javascript;base64,'+code.toString('base64'))
  options.prepare=old.preparePetal
  options.bend=old.bendPetal
  options.angle=(f,t)=>{
    const q=smooth(t,...f.timing)
    return f.deg*(f.pet?q:.945*q-.075*smooth(t,.82,.91)+.13*smooth(t,.935,1))
  }
}

function stats(samples,filter){
  const rows=samples.map(({t,pairs})=>({t,hits:pairs.filter(p=>filter(p)>0)}))
    .filter(row=>row.hits.length)
  const lengths=rows.map(row=>row.hits.reduce((sum,p)=>sum+filter(p),0))
  const total=lengths.reduce((a,b)=>a+b,0)
  const max=Math.max(0,...lengths)
  const peak=rows[lengths.indexOf(max)]
  return {frames:rows.length,pairFrames:rows.reduce((sum,row)=>sum+row.hits.length,0),
    sumMm:+total.toFixed(3),peakMm:+max.toFixed(3),peakT:peak?.t,
    peakPairs:peak?.hits.map(p=>p.pair.join('-')),first:rows[0]?.t,last:rows.at(-1)?.t}
}

// Analytical fixtures exercise transverse, tangent, and stock-only contact.
// The two midsheets are on z=0 and x=0. Their common chord is y in [-1,1].
function probe(other){
  const model=build(fresh('FL04')),p=model.parts[0]
  p.faces=p.faces.filter(f=>f.role==='petal').slice(0,2)
    .map((f,idx)=>({...f,idx,parent:null}))
  const scan=petalScan(model,{bend(){},prepare(T,original,f){
    original.dispose()
    const tri=f.idx?other:[[-2,-2,0],[2,-2,0],[0,2,0]]
    const points=[-.25,.25].flatMap(d=>tri.flatMap(([x,y,z])=>f.idx?[x+d,y,z]:[x,y,z+d]))
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.addGroup(0,3,1)
    g.addGroup(3,3,0)
    g.setIndex([0,1,2,3,5,4])
    return g
  }})
  const result=scan(0).pairs[0]
  scan.dispose()
  return result
}
assert.equal(probe([[0,-1,-1],[0,1,0],[0,-1,1]]).mid.length,2)
assert.equal(probe([[0,-1,0],[0,1,0],[0,-1,1]]).mid.triangles,0)
const shallow=probe([[0,-1,.1],[0,1,.1],[0,-1,1]])
assert.equal(shallow.mid.triangles,0)
assert(shallow.shell.length>0)
assert.equal(probe([[0,-1,1],[0,1,1],[0,-1,2]]),undefined)

for(const id of ['FL04','FL06','FL08']){
  const model=build(fresh(id)),{parts:[p],s}=model
  const leaves=p.faces.filter(f=>f.role==='petal')
  if(before)for(const f of leaves){
    const u=f.pet/(leaves.length-1)
    f.timing=[.545+.14*u,.81+.17*u]
  }
  const scan=petalScan(model,options)
  const samples=Array.from({length:steps+1},(_,i)=>scan(i/steps))
  scan.dispose()
  const mid=stats(samples,p=>p.mid.length+p.mid.root)
  const skin=stats(samples,p=>p.shell.length)
  const stockOnly=stats(samples,p=>p.mid.triangles?0:p.shell.length)
  const root=stats(samples,p=>p.shell.root)
  const end=samples.at(-1).pairs
  const finish={skinMm:+end.reduce((a,p)=>a+p.shell.length,0).toFixed(3),
    rootMm:+end.reduce((a,p)=>a+p.shell.root,0).toFixed(3)}
  console.log(JSON.stringify({id,before,samples:samples.length,rootRadius:2*s.t,mid,skin,stockOnly,root,finish}))
  if(args.includes('--pairs'))for(const row of samples){
    const pairs=row.pairs.filter(p=>p.mid.triangles)
    if(pairs.length)console.log(id,row.t,pairs.map(p=>p.pair.join('-')+'='+(p.mid.length+p.mid.root).toFixed(3)).join(' '))
  }
  assert.equal(samples[0].pairs.length,0)
  assert(!end.some(p=>p.mid.triangles))
  if(!before){
    assert(!end.some(p=>p.shell.length),'Final skins intersect outside score corners')
    if(steps>=100){
      assert(mid.frames/steps<.20,'Too many samples with through-crossings')
      assert(mid.sumMm/steps<5,'Total crossing length has regressed')
    }
  }
}
