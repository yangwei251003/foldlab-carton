import {Vector3} from 'three'

const pi=Math.PI,toDeg=180/pi
const ramp=(t,a,b)=>{
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return u*u*(3-2*u)
}

// Measured from the collapsed, glued blank. gamma is the angle by which
// the bottom leaves have moved away from the inside of the vertical walls.
// For the 45 degree score the two descriptions of its diagonal must agree:
//   -Xmain + Vmain = Xshort + Vshort.
// This requires sin(gamma) = tan(alpha/2), alpha the inside corner angle.
// A separate interpolation of each crease would pull the glue area apart.
export function crashState(t){
  const up=ramp(t,0,.18),reverse=ramp(t,.18,.29),press=ramp(t,.29,.48)
  const gamma=pi/2*ramp(t,.53,.81)
  const sine=Math.sin(gamma),cosine=Math.cos(gamma)
  const alpha=2*Math.atan(sine)*toDeg
  const diagonal=2*Math.atan2(cosine,Math.SQRT2*sine)*toDeg
  return {up,reverse,press,gamma,sine,cosine,alpha,
    flap:180*up-gamma*toDeg,
    tab:-reverse*diagonal,
    corner:180*press-alpha,
    cap:ramp(t,.81,1)}
}

export function crashAngle(f,part,state,defaultTurn){
  if(f.auto==='tab')return state.tab
  if(f.auto==='main'||f.auto==='short')return state.flap
  if(f.wall!==undefined&&f.parent!==null){
    const other=part.faces[f.parent].wall
    if(other!==undefined)return Math.max(f.wall,other)%2?state.corner:state.alpha
  }
  if(f.topGlue)return state.alpha+(180-state.alpha)*state.cap
  if(f.role==='glue'&&part.faces[f.parent]?.wall===0)return state.alpha
  return defaultTurn
}

const normal=matrix=>new Vector3().setFromMatrixColumn(matrix,2)
const vector=()=>new Vector3()

// Keep the score-line linkage in pose() dimensionally exact. For rendering,
// assign a finite caliper to the 180-degree folds and to the two glue
// contacts. Offsets are in world space, never accumulated from a prior frame.
export function crashOffsets(p,matrices,s,t){
  const state=crashState(t),{up,press,sine,cosine}=state
  const offsets=matrices.map(vector),walls=[],thick=s.t
  for(const f of p.faces)if(f.wall!==undefined&&!f.auto)walls[f.wall]=f
  const W=walls.map(f=>normal(matrices[f.idx]))
  // At the two outside folds four calipers fit between the neutral planes:
  // wall / main / adhesive tab / short flap / wall.
  // As the paper turns horizontal each skin still projects half a
  // caliper times cos(gamma) onto the approach direction. Keep over
  // one full projected caliper between opposite tips before seating.
  // The hinge roll-off is a visual allowance, not a die dimension.
  const k=cosine*cosine-.65*ramp(sine,.88,1)
  const step=thick*cosine*ramp(press,0,.32)
  const outer=W[0].clone().multiplyScalar(k+.5).addScaledVector(W[1],-k-1.5).multiplyScalar(step)
  const last=W[3].clone().multiplyScalar(k+1.5).addScaledVector(W[2],-k-.5).multiplyScalar(step)
  for(const f of p.faces){
    const off=offsets[f.idx],n=normal(matrices[f.idx])
    if(f.parent!==null)off.copy(offsets[f.parent])
    if(f.auto==='tab'){
      // Opposite sides of the reverse fold meet at the printed skin.
      off.addScaledVector(normal(matrices[f.parent]),thick/2).addScaledVector(n,-thick/2)
    }else if(f.auto==='main'||f.auto==='short'){
      const wall=W[f.wall]
      if(up<1)off.addScaledVector(n,thick/2).addScaledVector(wall,-thick/2)
      else off.addScaledVector(wall,-thick*cosine*k)
      if(f.auto==='short')off.y+=thick*sine
    }else if(f.wall===0||f.wall===3){
      off.copy(f.wall===0?outer:last)
    }else if(f.role==='glue'){
      // At the crown the final panel progressively takes over this
      // allowance before the reverse folds move (see twist-motion).
      const takeUp=f.topGlue?ramp(t,.70,.81):0
      off.addScaledVector(n,-thick*ramp(press,.55,1)*(1-takeUp))
    }
  }
  return offsets
}

// Only the free tooth flexes. A uniform offset of a pair would put
// BOTH its teeth above the mating leaves, breaking the intended weave.
const bends=new WeakMap()
function splitAt(poly,axis,level){
  const lo=[],hi=[]
  let a=poly.at(-1)
  for(const b of poly){
    const u=a[axis]-level,v=b[axis]-level
    if(u*v<0){
      const q=a.map((val,i)=>val+(b[i]-val)*u/(u-v))
      q[axis]=level
      lo.push(q);hi.push(q)
    }
    if(v<=0)lo.push(b)
    if(v>=0)hi.push(b)
    a=b
  }
  return [lo,hi].filter(q=>q.length>=3)
}

function prepareTooth(T,mesh,f,p){
  const src=mesh.geometry,{position,uv}=src.attributes
  if(!position||!uv||!src.groups.length)return null
  const {gap,R}=p.crash.geo,{L}=p.pose
  const [x,y]=f.xy([0,0]),q=L/2
  const start=2*gap,end=L-R+gap
  const levels=[[0,q],[0,q+gap],[0,end],[1,start]]
  const g=new T.BufferGeometry(),xyz=[],tex=[],weight=[],indices=[]
  for(const group of src.groups){
    const base=indices.length,ids=new Map()
    function index(a){
      const [u,v,z,s,t]=a
      const key=[u,v,z,s,t].map(n=>Math.round(n*1e5)).join(',')
      if(ids.has(key))return ids.get(key)
      const i=xyz.length/3
      xyz.push(x-u,-y-v,z);tex.push(s,t)
      // One ply for the opposite major, another over the short flap.
      weight.push(ramp(v,0,start)*(ramp(u,q,q+gap)+ramp(u,q,end)))
      ids.set(key,i)
      return i
    }
    for(let j=group.start;j<group.start+group.count;j+=3){
      if(group.materialIndex===2&&(j-group.start)%6===0)ids.clear()
      const triangle=[j,j+1,j+2].map(i=>{
        const k=src.index?src.index.getX(i):i
        return [x-position.getX(k),-y-position.getY(k),position.getZ(k),uv.getX(k),uv.getY(k)]
      })
      let polys=[triangle]
      for(const [axis,value] of levels)polys=polys.flatMap(poly=>{
        if(!poly.some(a=>a[axis]>value+1e-5)||!poly.some(a=>a[axis]<value-1e-5))return [poly]
        return splitAt(poly,axis,value)
      })
      for(const poly of polys){
        const verts=poly.map(index)
        for(let j=2;j<verts.length;j++)indices.push(verts[0],verts[j-1],verts[j])
      }
    }
    g.addGroup(base,indices.length-base,group.materialIndex)
  }
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  g.computeVertexNormals()
  mesh.geometry=g
  src.dispose()
  const bend={rest:g.attributes.position.array.slice(),weight}
  bends.set(mesh,bend)
  return bend
}

function liftTooth(T,mesh,f,p,amount){
  const bend=bends.get(mesh)||prepareTooth(T,mesh,f,p)
  if(!bend)return
  const {rest,weight}=bend,g=mesh.geometry,v=g.attributes.position
  const a=mesh.matrix.elements
  for(let i=0;i<weight.length;i++){
    const d=weight[i]*amount,k=3*i
    v.setXYZ(i,rest[k]+d*a[1],rest[k+1]+d*a[5],rest[k+2]+d*a[9])
  }
  v.needsUpdate=true
  g.computeVertexNormals()
  g.boundingSphere=null;g.boundingBox=null
}

export function updateCrash(T,group,pr,m,t,changes={}){
  if(!m.c.auto)return
  const p=m.parts[0],manual=!!changes&&Object.keys(changes).length>0
  const offsets=manual?null:crashOffsets(p,pr.list.map(item=>item.matrix),m.s,t)
  const lift=manual?0:1.045*m.s.t*ramp(crashState(t).sine,.45,.94)
  pr.list.forEach(({matrix},i)=>{
    const mesh=group.children[i],f=pr.list[i].f
    mesh.matrix.copy(matrix)
    if(offsets){
      const e=mesh.matrix.elements,v=offsets[i]
      e[12]+=v.x;e[13]+=v.y;e[14]+=v.z
    }
    if(f.auto==='main')liftTooth(T,mesh,f,p,lift)
    mesh.matrixWorldNeedsUpdate=true
  })
}
