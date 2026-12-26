// Run with node test/twist.mjs. Checks ideal rigid end positions on the
// actual score axes, including the intentional caliper offset at the seam.
import assert from 'node:assert/strict'
import {area,build,distance,fresh,union} from '../src/model.js'
import {pose,V} from '../src/kinematics.js'
import {coordinates} from '../src/export.js'

const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' vs '+b)
const make=(id,settings={})=>build({...fresh(id),...settings})
const vec=([x,y])=>V(x,-y,0)
const surface=polys=>union(polys).reduce((sum,p)=>sum+area(p),0)
const targets={TW04:[495.50,370],TW05:[451.43,394.16],TW06:[431.19,380],TW08:[413.15,380]}
let count=0,joins=0
for(const id of Object.keys(targets)){
  for(const settings of [{},{t:.42},{t:.55},{basis:'outer',comp:1.2},{basis:'inner',L:94,H:125,t:1.1,glueAngle:8,topAngle:20}]){
    const m=make(id,settings),p=m.parts[0],{n,S,R,diag}=p.twist,{t,glue}=m.s,{H}=m.d
    assert(!m.blocked,id+' '+JSON.stringify(m.issues))
    assert.equal(m.lock,null)
    assert.equal(p.outer.length,1)
    assert.equal(p.cut.length,1)
    assert.equal(p.folds.length,5*n)
    assert.equal(p.slits.length,1)
    near(distance(...p.slits[0]),glue)
    near(p.b.w,n*S-t+glue,.00011)
    near(p.b.h,H+R*(2+(n%2?1/Math.cos(Math.PI/n):1))+(m.c.cap?S/4:0),.00011)
    if(!Object.keys(settings).length){
      near(p.b.w,targets[id][0],.00501)
      near(p.b.h,targets[id][1],.00501)
    }
    const csv=coordinates(p).split('\r\n').slice(1).map(row=>row.split(','))
    const length=type=>csv.reduce((v,r)=>v+(r[0]===type?Number(r[7]):0),0)
    near(length('CREASE'),p.crease,.001)
    near(length('CUT'),p.knife,.002)
    const faces=role=>p.faces.filter(f=>f.role===role)
    const panels=faces('twist'),gussets=faces('gusset'),ears=faces('ear'),base=faces('lid')[0]
    const glueTab=p.faces.find(f=>f.topGlue)
    const mat=pose(m,1)[0].matrices
    const point=(f,pt)=>vec(pt).applyMatrix4(mat[f.idx])
    const project=f=>f.p.map(v=>{const q=point(f,v);return [q.x,q.z]})
    const edge=gussets.at(-1)
    const a=point(edge,edge.p[0]),b=point(edge,edge.p[1]),tip=point(glueTab,glueTab.p[2])
    near(b.sub(a).cross(tip.sub(a)).length()/diag,p.twist.glueClearance)
    const floor=project(base)
    assert.equal(panels.length,n)
    assert.equal(gussets.length,n)
    assert.equal(ears.length,n-1)
    assert.equal(floor.length,n)
    near(Math.abs(area(floor)),n*S*R/2)
    for(const pt of base.p)near(point(base,pt).y,0)
    for(const f of ears)for(const pt of f.p)near(point(f,pt).y,t)
    const inner=ears.map(project)
    near(surface(inner),inner.reduce((v,p)=>v+Math.abs(area(p)),0),.07)
    near(surface([floor,...inner]),Math.abs(area(floor)),.07)
    // The assembled crown and the floor must cover the same cross section.
    const roof=[...panels,...gussets,glueTab].map(project)
    near(surface(roof),Math.abs(area(floor)),.07)
    near(surface([floor,...roof]),Math.abs(area(floor)),.07)
    for(let i=0;i<n;i++){
      const f=panels[i],g=gussets[i],prev=panels[(i+n-1)%n],w=i===n-1?S-t:S
      near(f.w,w)
      near(distance(f.p.at(-1),[i*S+S/2,-R]),0)
      near(distance(...g.axis),diag)
      near(point(g,g.p[1]).distanceTo(V(0,H,0)),0)
      near(point(f,f.p.at(-1)).distanceTo(V(0,H,0)),0)
      const root=point(g,g.p[0]),top=point(g,g.p[2]),edge=point(prev,prev.p[1]),end=point(prev,prev.p[2])
      near(root.distanceTo(edge),i===0?t:0)
      near(top.distanceTo(end),i===0?t:0)
      near(top.clone().sub(root).distanceTo(end.clone().sub(edge)),0)
      near(Math.min(...floor.map(v=>distance(v,[root.x,root.z]))),0)
      if(m.c.cap){
        near(f.capRadius,(w-S/2)/2)
        const center=[i*S+w-f.capRadius,-R]
        for(const v of f.p.slice(2))near(distance(v,center),f.capRadius)
      }
      if(i>0){
        const [a,b]=p.auxFolds[i-1].axis
        near(distance(a,g.p[0])+distance(b,g.p[2]),0)
        near(distance(a,prev.p[1])+distance(b,prev.p[2]),0)
      }
      joins++
    }
    for(let i=0;i<=40;i++){
      const sample=pose(m,i/40)[0].matrices
      for(const f of p.faces.filter(v=>v.axis))for(const pt of f.axis){
        const a=vec(pt).applyMatrix4(sample[f.parent]),b=vec(pt).applyMatrix4(sample[f.idx])
        near(a.distanceTo(b),0)
      }
    }
    count++
  }
}
assert(make('TW08',{flap:65}).blocked)
assert(make('TW06',{flap:4,t:2.1}).blocked)
assert(make('TW06',{glue:65,L:50}).blocked)
assert(make('TW08',{glue:26,topAngle:0}).blocked)
assert.throws(()=>make('TW05',{L:35,glue:45,topAngle:40}),/糊口/)
console.log(count+' continuous crowns / '+joins+' folded joins / 41 hinge samples each / boundary checks passed')
