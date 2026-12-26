import {strict as assert} from 'node:assert'
import {writeFileSync,mkdirSync} from 'node:fs'
import {catalog,fresh,build,distance} from '../src/model.js'
import {lockError,pose,V,project} from '../src/kinematics.js'
import {packet} from '../src/export.js'
const dir=process.argv[2]
if(dir)mkdirSync(dir,{recursive:true})
const archive=[],result=[]
for(let c of catalog){
 const m=build(fresh(c.id))
 assert(!m.blocked,c.id+' '+JSON.stringify(m.issues))
 const cases=[m,build({...fresh(c.id),basis:'inner',t:c.type==='rsc'?2:.38,comp:1.1,H:c.defaults.H*1.25,L:c.defaults.L*1.09}),build({...fresh(c.id),basis:'outer',angle:6,comp:.88,safe:3})]
 for(const model of cases){
  const {parts,s}=model
  assert(!model.blocked,c.id+' '+JSON.stringify(model.issues))
  if(c.type==='flower'){
    assert(lockError(model)<1e-6)
    const {O,mouth,alpha,w,R}=parts[0].pet
    assert(Math.abs(Math.atan2(mouth[1]-O[1],mouth[0]-O[0])*180/Math.PI-s.angle)<1e-7)
    assert(Math.abs(w/2*Math.tan(Math.PI*alpha/180)-R)<1e-7)
  }
  if(c.roll){
    const mat=pose(model,1)[0].matrices
    const locks=parts[0].faces.flatMap(f=>(f.locks||[]).map(({tip,floor})=>{
      const a=V(tip[0],-tip[1],0).applyMatrix4(mat[f.idx])
      const b=V(floor[0],-floor[1],0).applyMatrix4(mat[0])
      return a.distanceTo(b)
    }))
    assert(locks.length===4&&Math.max(...locks)<1e-6,'lock projection '+locks)
  }
  for(const p of parts){
    assert.equal(p.outer.length,1)
    assert.equal(p.cut.length,p.holes.length+1,c.id)
    assert(p.knife>0&&p.netArea>0)
    for(const poly of p.cut)for(let i=0;i<poly.length;i++)assert(distance(poly[i],poly[(i+1)%poly.length])>.00001,c.id)
    for(const line of p.folds)assert(distance(...line)>0)
  }
  for(let i=0;i<=40;i++){
    const tr=pose(model,i/40),pr=project(model,i/40,27,32)
    assert(Number.isFinite(pr.w+pr.h)&&pr.w>0&&pr.h>0)
    parts.forEach((p,j)=>p.faces.forEach((f,k)=>{
      if(!f.axis)return
      const a=tr[j].matrices[k],b=tr[j].matrices[f.parent]
      for(const [x,y] of f.axis){
        const err=V(x,-y,0).applyMatrix4(a).distanceTo(V(x,-y,0).applyMatrix4(b))
        assert(err<1e-6,c.id+' hinge')
      }
    }))
  }
  if(dir)archive.push({id:c.id,parts:parts.map(({faces,cut,folds,slits,outer,netArea,b,knife,crease})=>({faces,cut,folds,slits,outer,netArea,b,knife,crease}))})
 }
 if(dir)writeFileSync(dir+'/'+c.id+'.zip',packet(m))
 result.push({id:c.id,name:c.name,parts:m.parts.length,lockError:lockError(m),knife:m.parts.map(p=>p.knife)})
}
assert(build({...fresh('FL06'),slot:.2,t:.6}).blocked)
assert(build({...fresh('TU02'),H:24}).blocked)
assert(build({...fresh('TR04'),depth:90}).blocked)
if(dir)writeFileSync(dir+'/geometry.json',JSON.stringify(archive))
console.log(result.length+' templates / '+result.reduce((n,r)=>n+r.parts,0)+' blanks / '+result.length*3+' configurations / 41 motion samples each')

