// Run with node test/crash.mjs. All geometric tests concern neutral
// surfaces. Adhesive strength and load capacity require a physical sample.
import assert from 'node:assert/strict'
import {build,fresh,area,distance,bounds} from '../src/model.js'
import {pose,V} from '../src/kinematics.js'
import {coordinates} from '../src/export.js'
const near=(x,y,tolerance=1e-6)=>assert(Math.abs(x-y)<tolerance,x+' vs '+y)
const make=(id,opts={})=>build({...fresh(id),...opts})
const vec=([x,y])=>V(x,-y,0)
function interior([x,y],polygon){
  let hit=false,dist=Infinity
  for(let i=0;i<polygon.length;i++){
    const [a,b]=polygon[i],[u,v]=polygon[(i+1)%polygon.length],dx=u-a,dy=v-b
    const r=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)))
    dist=Math.min(dist,Math.hypot(x-a-r*dx,y-b-r*dy))
    if((b>y)!==(v>y)&&x<a+(y-b)*dx/dy)hit=!hit
  }
  return hit?dist:-dist
}
function crosses(p,q,mat){
  const transfer=mat[q.idx].clone().invert().multiply(mat[p.idx])
  const world=p.p.map(v=>vec(v).applyMatrix4(transfer))
  for(let i=0;i<world.length;i++){
    const a=world[i],b=world[(i+1)%world.length]
    if(a.z*b.z>=0||Math.min(Math.abs(a.z),Math.abs(b.z))<1e-7)continue
    const c=a.clone().lerp(b,a.z/(a.z-b.z))
    if(interior([c.x,-c.y],q.p)>1e-5)return true
  }
  return false
}

function inspect(m,samples){
  const {s,d}=m,p=m.parts[0],c=p.crash
  assert(!m.blocked,s.id+' '+JSON.stringify(m.issues))
  assert.equal(c.pairs.length,2)
  assert.equal(c.glueZones.length,2)
  assert.equal(p.outer.length,1)
  assert(c.contactArea>0&&c.minWidth>0&&c.glueArea>0)
  near(c.actualBite,(d.autoBite??s.bite),.00011)
  near(c.innerVoid,0,.02)
  near(p.b.b,d.H+d.D/2+(d.autoBite??s.bite),.00011)
  const csv=coordinates(p).split('\r\n').slice(1).map(row=>row.split(','))
  const length=type=>csv.reduce((v,r)=>r[0]===type?v+Number(r[7]):v,0)
  near(length('CREASE'),p.crease,.004)
  near(length('CUT'),p.knife,.004)
  const fs=p.faces.filter(f=>f.auto||f.wall!==undefined)
  const flap=fs.filter(f=>f.auto)
  assert.equal(flap.length,6)
  for(const pair of c.pairs){
    const a=p.faces[pair.main],b=p.faces[pair.tab],q=p.faces[pair.short]
    assert.equal(b.parent,a.idx)
    near(bounds([a.p,b.p]).w,d.L-2*s.gap)
    near(bounds([a.p,b.p]).h,d.D/2+(d.autoBite??s.bite))
    near(bounds([q.p]).h,d.D/2)
    near(bounds([q.p]).w,bounds([p.faces[q.parent].p]).w-2*s.gap)
    const [v,w]=b.axis
    near(Math.atan2(w[1]-v[1],v[0]-w[0])*180/Math.PI,45)
    assert.equal(p.folds.filter(([i,j])=>distance(i,v)+distance(j,w)<1e-6).length,1)
    near(Math.abs(area(pair.zone)),pair.glueArea)
    near(Math.abs(area(pair.mate)),pair.glueArea)
    for(const [path,face] of [[pair.zone,b],[pair.mate,q]]){
      for(let i=0;i<path.length;i++){
        const begin=path[i],end=path[(i+1)%path.length]
        for(const v of [begin,[(begin[0]+end[0])/2,(begin[1]+end[1])/2]]){
          assert(interior(v,face.p)>=c.geo.glueInset-.045,'glue clearance')
        }
      }
    }
  }
  near(c.glueArea,c.pairs.reduce((v,p)=>v+p.glueArea,0))
  // Test every bottom edge against the other bottom panels and body
  // planes throughout pre-folding, bonding and opening. Shared edges
  // and final coplanar contact are intentional, strict crossings are not.
  for(let i=0;i<=samples;i++){
    const progress=i/samples
    const mat=pose(m,progress)[0].matrices
    for(const a of fs)for(const b of fs){
      if(a===b||!(a.auto||b.auto))continue
      assert(!crosses(a,b,mat),s.id+' crossing '+a.idx+' / '+b.idx+' at '+progress)
    }
    if(progress>=.48)for(const p of c.pairs)for(let k=0;k<p.zone.length;k++){
      const tab=vec(p.zone[k]).applyMatrix4(mat[p.tab])
      const short=vec(p.mate[k]).applyMatrix4(mat[p.short])
      near(tab.distanceTo(short),0)
    }
    if(i===samples)for(const f of flap)for(const v of f.p){
      const pos=vec(v).applyMatrix4(mat[f.idx])
      near(pos.y,0)
      assert(Math.abs(pos.x)<=d.L/2+1e-6&&Math.abs(pos.z)<=d.D/2+1e-6)
    }
  }
}

const sample=make('AB04',{L:120,H:160,bite:36,gap:.4,t:.5,basis:'inner'})
const c=sample.parts[0].crash
near(c.geo.mainWidth,119.8)
near(c.geo.depth,96.3)
near(c.geo.shortDepth,60.3)
near(c.geo.angle,45)
inspect(sample,200)
let count=1
for(const id of ['AB01','AB02','AB04']){
  for(const opts of [{},{t:.42},{t:.55},{t:1.4,gap:.75},{basis:'outer',comp:1.1},{basis:'inner',comp:1.1}]){
    inspect(make(id,opts),100)
    count++
  }
}
for(const opts of [{L:190,D:60,H:120,bite:13},{L:80,D:80,H:115,bite:16}]){
  inspect(make('AB01',opts),100)
  count++
}
assert(make('AB01',{bite:60}).blocked)
assert(make('AB04',{bite:.01}).blocked)
assert(make('AB04',{H:60}).blocked)
assert.throws(()=>make('AB01',{L:80,D:100}),/长边/)
console.log(count+' automatic-bottom jobs / '+(count*101+100)+' states / adhesive, projection, crossing and boundary checks passed')
