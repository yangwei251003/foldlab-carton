// Per-vertex bending in blank coordinates. The rigid score rotation is applied
// by the parent mesh. Keep the die line and its flat engagement check intact.
const controls=new WeakMap()
const tau=2*Math.PI
const ramp=(v,a,b)=>{
  const x=Math.max(0,Math.min(1,(v-a)/(b-a)))
  return x*x*(3-2*x)
}

// Prepare the triangulation once per blank. Every petal has identical
// topology but different global positions and print/side-wall UVs.
// Reuse the same plan on lighting, finish, or inspection-only changes.
let cachedOutline='',cachedPlan
const key=(i,j)=>Math.min(i,j)*0x1000000+Math.max(i,j)
const avg=(a,b)=>a.map((x,i)=>(x+b[i])*.5)
function makePlan(pet,slot,triangles){
  const xy=pet.outline.slice(),pairs=[],cuts=new Map()
  const max2=(pet.w*.11)**2,min2=Math.max(.19*slot,pet.w/340)**2
  function half(i,j){
    const id=key(i,j)
    if(!cuts.has(id)){
      cuts.set(id,xy.length)
      pairs.push([i,j])
      xy.push(avg(xy[i],xy[j]))
    }
    return cuts.get(id)
  }
  function length(i,j){
    const [x,y]=xy[i],[u,v]=xy[j]
    // The two corners fold through the board thickness within a few
    // millimetres. Refine there without densifying the full crease.
    const corner=Math.min(y,v)<.022*pet.w&&Math.abs((x+u)/2-pet.O[0])>.46*pet.w
    const d=((x-u)**2+(y-v)**2)*(corner?100:1)
    const r2=((x+u)*.5-pet.O[0])**2+((y+v)*.5-pet.O[1])**2
    return d>max2||d>min2+.16*r2?d:0
  }
  // Ear clipping tends to emit full-width slivers along the sampled arcs.
  // Flip a shared diagonal only inside a convex pair, never a boundary edge.
  function compact(triangles){
    function cross(a,b,c){
      return (xy[b][0]-xy[a][0])*(xy[c][1]-xy[a][1])-
        (xy[b][1]-xy[a][1])*(xy[c][0]-xy[a][0])
    }
    function dist(i,j){
      return (xy[i][0]-xy[j][0])**2+(xy[i][1]-xy[j][1])**2
    }
    for(let pass=0;pass<2;pass++){
      const edges=new Map()
      let changed=false
      for(const tri of triangles){
        for(let i=0;i<3;i++){
          const a=tri[i],b=tri[(i+1)%3],c=tri[(i+2)%3]
          const other=edges.get(b*0x1000000+a)
          if(!other){edges.set(a*0x1000000+b,tri);continue}
          const j=other.indexOf(b)
          if(j<0||other[(j+1)%3]!==a)continue
          const d=other[(j+2)%3]
          if(dist(a,b)<=dist(c,d)||cuts.has(key(c,d)))continue
          const eps=pet.w**2*1e-9
          if(cross(c,d,a)>=-eps||cross(c,d,b)<=eps)continue
          tri[0]=a;tri[1]=d;tri[2]=c
          other[0]=b;other[1]=c;other[2]=d
          changed=true
          break
        }
      }
      if(!changed)break
    }
  }
  // Split an edge once both incident faces agree. A common edge key breaks
  // length ties. The same split tree is replayed on the two skins and rim.
  for(let round=0;round<36;round++){
    compact(triangles)
    const blocked=new Set(),choices=[]
    for(const tri of triangles){
      let chosen=-1,best=0,bestKey=0
      for(let i=0;i<3;i++){
        const a=tri[i],b=tri[(i+1)%3],d=length(a,b),k=key(a,b)
        if(d>best||(d===best&&d&&k>bestKey)){
          if(chosen>=0)blocked.add(bestKey)
          chosen=i;best=d;bestKey=k
        }else blocked.add(k)
      }
      choices.push(chosen)
    }
    let done=true
    for(let j=0;j<choices.length;j++){
      const tri=triangles[j],i=choices[j]
      if(i<0)continue
      const a=tri[i],b=tri[(i+1)%3],c=tri[(i+2)%3]
      if(blocked.has(key(a,b)))continue
      const m=half(a,b)
      triangles[j]=[a,m,c]
      triangles.push([m,b,c])
      done=false
    }
    if(done)break
  }
  return {triangles,pairs,cuts}
}

function refine(T,source,f,pet,s){
  const {position,uv}=source.attributes
  const vertices=[],tex=[],indices=[],out=new T.BufferGeometry()
  const rim=new Map(f.p.map(([x,y],i)=>[[Math.fround(x),Math.fround(-y)].join(','),i]))
  if(rim.size!==f.p.length)return null
  const vertex=i=>{
    const j=source.index?source.index.getX(i):i
    return [position.getX(j),position.getY(j),position.getZ(j),uv.getX(j),uv.getY(j)]
  }
  const id=v=>rim.get(v[0]+','+v[1])
  const add=([x,y,z,u,v])=>{tex.push(u,v);return vertices.push(x,y,z)/3-1}
  const signature=JSON.stringify([pet.outline,s.slot])
  let plan=signature===cachedOutline?cachedPlan:null
  function wall(i,j,a,b,c,d){
    const m=plan.cuts.get(key(i,j))
    if(m!==undefined){
      const e=avg(a,b),h=avg(c,d)
      wall(i,m,a,e,h,d)
      wall(m,j,e,b,c,h)
      return
    }
    const A=add(a),B=add(b),C=add(c),D=add(d)
    indices.push(A,B,D,B,C,D)
  }
  for(const group of source.groups){
    const start=indices.length,end=group.start+group.count
    if(group.materialIndex===2){
      // Three.js ExtrudeGeometry writes a,b,d / b,c,d for each cut wall.
      for(let i=group.start;i<end;i+=6){
        const a=vertex(i),b=vertex(i+1),c=vertex(i+4),d=vertex(i+2)
        if(!plan||id(a)===undefined||id(b)===undefined)return null
        wall(id(a),id(b),a,b,c,d)
      }
    }else{
      const points=[],triangles=[],back=group.materialIndex===1
      for(let i=group.start;i<end;i+=3){
        const tri=[vertex(i),vertex(i+1),vertex(i+2)]
        for(const v of tri)points[id(v)]=v
        if(!plan)triangles.push((back?tri.reverse():tri).map(id))
      }
      // Preserve the source when a user has entered a malformed outline
      // that Earcut could not close. Do not invent missing cut segments.
      if(group.count!==3*(f.p.length-2)||points.filter(Boolean).length!==f.p.length)return null
      if(!plan){
        plan=makePlan(pet,s.slot,triangles)
        cachedOutline=signature;cachedPlan=plan
      }
      const base=vertices.length/3
      for(const [i,j] of plan.pairs)points.push(avg(points[i],points[j]))
      for(const v of points)add(v)
      for(const [a,b,c] of plan.triangles)indices.push(base+a,base+(back?c:b),base+(back?b:c))
    }
    out.addGroup(start,indices.length-start,group.materialIndex)
  }
  out.setIndex(indices)
  out.setAttribute('position',new T.Float32BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage))
  out.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  out.computeVertexNormals()
  out.attributes.normal.setUsage(T.DynamicDrawUsage)
  return out
}

export function preparePetal(T,geom,f,p,s){
  if(f.role!=='petal'||!p.pet)return geom
  const pet=p.pet,center=f.xy(pet.O),[a,b]=f.axis
  const mesh=refine(T,geom,f,pet,s)
  if(!mesh)return geom
  const u=(b[0]-a[0])/pet.w,v=(b[1]-a[1])/pet.w
  const angle=Math.atan2(pet.mouth[1]-pet.O[1],pet.mouth[0]-pet.O[0])
  const step=pet.beta*Math.PI/180
  const attr=mesh.attributes.position,data=new Float32Array(3*attr.count)
  for(let i=0;i<attr.count;i++){
    const dx=attr.getX(i)-center[0],dy=attr.getY(i)+center[1]
    const x=dx*u-dy*v,y=dx*v+dy*u,r=Math.hypot(x,y)
    // Helical order. One pitch per panel, with a discontinuity *inside the
    // cut*, so the two lips can straddle the preceding panel. Taper to the
    // rigid score. This illustrates layering, it is not a contact solver.
    const phi=(Math.atan2(y,x)-angle+tau)%tau
    const hinge=ramp(y+pet.R,1e-4,.004*pet.w)
    // Near the wall, rotate the neutral height to the middle of the score.
    // All leaves use the same radial bias, so the pitch is unchanged.
    const neutral=(Math.PI/2-angle)*ramp(r,.42*pet.R,.9*pet.R)
    // Extra separation at the shoulders compensates for the converging
    // crease endpoints. Keep the lock and its central pitch untouched.
    const shoulder=1+.28*ramp(r,.40*pet.R,.90*pet.R)
    const layer=hinge*shoulder*(Math.PI+neutral-phi)/step
    const root=ramp(r,0,Math.max(s.slot*3,pet.w*.08))
    data[3*i]=layer
    data[3*i+1]=layer*root
    data[3*i+2]=1-ramp(r,.25*pet.R,.86*pet.R)
  }
  controls.set(mesh,{data})
  geom.dispose()
  return mesh
}

export function bendPetal(geom,pos,f,p,s,t){
  const state=controls.get(geom)
  if(!state)return
  const [a,b]=f.timing,q=(t-a)/(b-a)
  const seat=ramp(q,.22,.72),lift=ramp(s.stackLift||0,0,100)
  // Keep previously tucked lips slightly sprung until the last leaf
  // arrives. A shared radial profile seats all layers together.
  const open=1-ramp(t,.94,1)
  const pet=p.pet,n=360/pet.beta
  // A 6% visual allowance keeps adjacent triangulated skins distinct.
  // Neither this nor the optional inspection spacing is a cutting allowance.
  const pitch=seat*s.t*1.06
  const space=seat*(lift*.18+open*.014)*pet.w/n
  const arch=seat*open*.012*pet.w
  if(state.pitch===pitch&&state.space===space&&state.arch===arch)return
  state.pitch=pitch;state.space=space;state.arch=arch
  const v=geom.attributes.position,{data}=state
  for(let i=0;i<data.length;i+=3){
    v.array[i+2]=pos[i+2]+pitch*data[i]+space*data[i+1]+arch*data[i+2]
  }
  v.needsUpdate=true
  geom.computeVertexNormals()
  geom.boundingSphere=null
  geom.boundingBox=null
}
