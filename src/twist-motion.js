// The crown has a closed loop of scores. A tree of independent rigid
// rotations opens a gap along one side of every reverse-fold triangle.
const cache=new WeakMap()
const steps=14
const ramp=(x,a,b)=>{
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return u*u*(3-2*u)
}

// Let b be the primary fold angle, delta = pi/n and (x,y) be measured
// from the bottom left. The main and previous planes intersect along
// x = y tan(delta) sin(b). Both maps
//     A + x X + y Y     and     A - x Xprev + y Yprev
// agree there, and each preserves the entire blank metric. A moving bend
// along that ray keeps the uncut side shared without pulling the triangle
// through the previous panel. No extra physical crease goes into the die.
// Shared folds have identical samples on the two adjoining meshes. Keep
// the side-wall UVs separate, and hide internal walls along uncut scores.
function shift(u,fold){
  return u<.5?2*u*fold:fold+(2*u-1)*(1-fold)
}
function grid(T,mesh,f,p,s){
  const {R,S,n}=p.twist,mid=f.mid??p.twist.mid??S/2,N=steps,main=f.role==='twist',glue=!!f.topGlue
  const x0=glue?0:f.ring*S
  const nodes=[],tri=[],outside=[],inside=[],rows=[]
  function node(x,y,fraction){
    nodes.push({x,y,fraction})
    return nodes.length-1
  }
  for(let j=0;j<=N;j++){
    const v=j/N,row=[],prev=rows[j-1]
    for(let i=0;i<=(main||glue||j?N:0);i++){
      const u=i/N
      if(main)row.push(node(v*mid*(1-u)+f.w*u,v*R))
      else if(glue){
        const w=-f.p[2][0],cut=R+f.p[2][1]
        const r=i===0?0:s.t/w+(1-s.t/w)*(i-1)/(N-1)
        row.push(node(-w*r,v*(R-cut*r)))
      }else row.push(node(shift(u,.08)*v*mid,v*R,u))
      if(i&&j){
        const a=prev.length===1?prev[0]:prev[i-1],b=prev[i],c=row[i],d=row[i-1]
        if(b!==undefined)tri.push(a,b,c)
        tri.push(a,c,d)
      }
    }
    rows.push(row)
  }
  const left=rows.map(row=>row[0]),right=rows.map(row=>row.at(-1))
  function edge(path,shared){
    const to=shared?inside:outside
    for(let i=1;i<path.length;i++)to.push([path[i-1],path[i]])
  }
  if(main){
    edge(rows[0],true)
    edge(right,f.ring!==n-1)
    edge(left.slice().reverse(),true)
    if(f.capRadius){
      // The optional round overhang follows the actual sampled die edge.
      const arc=[right.at(-1),...f.p.slice(3,-1).map(([x,y])=>node(x-x0,-y)),left.at(-1)]
      const center=node(f.w-f.capRadius,R+.38*f.capRadius)
      for(const path of [rows[N],arc])for(let i=1;i<path.length;i++)tri.push(center,path[i-1],path[i])
      edge(arc)
    }else edge(rows[N].slice().reverse())
  }else if(glue){
    tri.reverse()
    edge(left,true);edge(rows[N]);edge(right.slice().reverse());edge(rows[0].slice().reverse())
  }else{
    edge(right,true);edge(rows[N].slice().reverse());edge(left.slice().reverse(),true)
  }
  const xyz=[],uv=[],idx=[],refs=[],b=p.b
  function add(k,sign,edge){
    const v=nodes[k],x=v.x+x0,y=v.y,z=sign*s.t/2
    if(edge)uv.push((x-y)/18,sign>0?1:0)
    else uv.push((x-b.x)/b.w,1+(y+b.y)/b.h)
    refs.push([k,sign,edge?18:b.w])
    return xyz.push(x,y,z)/3-1
  }
  for(const sign of [-1,1])for(let k=0;k<nodes.length;k++)add(k,sign)
  for(let i=tri.length-1;i>=0;i--)idx.push(tri[i])
  for(const i of tri)idx.push(i+nodes.length)
  function walls(list){
    for(const [i,j] of list){
      const a=add(i,-1,true),b=add(j,-1,true),c=add(j,1,true),d=add(i,1,true)
      idx.push(a,b,d,b,c,d)
    }
  }
  walls(outside)
  const visible=idx.length
  walls(inside)
  const g=new T.BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.addGroup(0,tri.length,1)
  g.addGroup(tri.length,tri.length,0)
  g.addGroup(2*tri.length,idx.length-2*tri.length,2)
  g.computeVertexNormals()
  g.attributes.normal.setUsage(T.DynamicDrawUsage)
  mesh.geometry.dispose()
  mesh.geometry=g
  return {mesh,f,nodes,refs,left,right,visible,rest:g.attributes.position.array.slice(),tex:g.attributes.uv.array.slice()}
}

function redraw(item,flat,t){
  const {geometry:g,matrix}=item.mesh,v=g.attributes.position
  const warp=item.f.role==='gusset',uv=g.attributes.uv
  if(flat){
    v.array.set(item.rest)
    if(warp)uv.array.set(item.tex)
    g.setDrawRange(0,Infinity)
  }else{
    const inv=matrix.clone().invert()
    for(const q of item.nodes){
      q.low=q.point.clone().addScaledVector(q.normal,-t/2).applyMatrix4(inv)
      q.high=q.point.clone().addScaledVector(q.normal,t/2).applyMatrix4(inv)
    }
    for(let i=0;i<item.refs.length;i++){
      const [k,sign,scale]=item.refs[i],q=item.nodes[k],a=sign===1?q.high:q.low
      if(warp)uv.setX(i,item.tex[i*2]+(q.live-q.x)/scale)
      v.setXYZ(i,a.x,a.y,a.z)
    }
    g.setDrawRange(0,item.visible)
  }
  if(warp)uv.needsUpdate=true
  v.needsUpdate=true
  g.computeVertexNormals()
  g.boundingSphere=null
  g.boundingBox=null
}

function init(T,group,pr,m){
  const main=[],fold=[],items=[],p=m.parts[0]
  let glue
  pr.list.forEach(({f},i)=>{
    if(!(f.role==='twist'||f.role==='gusset'||f.topGlue))return
    const item=grid(T,group.children[i],f,p,m.s)
    items.push(item)
    if(f.role==='twist')main[f.ring]=item
    else if(f.role==='gusset')fold[f.ring]=item
    else glue=item
  })
  const state={main,fold,glue,items,p,first:group.children[0]}
  cache.set(group,state)
  return state
}

export function updateTwist(T,group,pr,m,t,changes){
  const p=m.parts[0]
  if(!p.twist)return
  let state=cache.get(group)
  if(state?.p!==p||state.first!==group.children[0])state=init(T,group,pr,m)
  const {main,fold,glue,items}=state
  const manual=!!changes&&Object.keys(changes).length!==0
  if(state.time===t&&state.manual===manual)return
  state.time=t;state.manual=manual
  if(manual||t===0){
    for(const item of items)redraw(item,true)
    return
  }
  const {R,S,n,mid=S/2}=p.twist,delta=Math.PI/n,thick=m.s.t
  const crash=m.c.id==='AB04'
  const up=new T.Vector3(0,1,0)
  const frames=main.map(({mesh,f})=>{
    const basis=mesh.matrix
    const A=new T.Vector3(f.ring*S,0,0).applyMatrix4(basis)
    const X=new T.Vector3().setFromMatrixColumn(basis,0)
    const Y=new T.Vector3().setFromMatrixColumn(basis,1)
    const Z=new T.Vector3().setFromMatrixColumn(basis,2)
    return {A,X,Y,Z,w:f.w}
  })
  const roll=ramp(t,.025,.46)
  const seam=roll===1?frames[n-1]:{
    X:frames[0].X.clone().applyAxisAngle(up,-2*delta*roll),
    Y:up,w:frames[n-1].w
  }
  if(!seam.Z)seam.Z=seam.X.clone().cross(up)
  const close=Math.max(0,Math.min(1,frames[0].Z.y))
  const seat=crash?ramp(close,.70,.93):ramp(close,.83,1),turn=ramp(close,0,.14)
  const sin=Math.sin(2*delta),cos=Math.cos(2*delta)
  const band=.13*S,tab=glue?-glue.f.p[2][0]:0
  const thicknessRise=ramp(t,.70,.81)
  const seamHeight=(x,y)=>thicknessRise*thick*1.1*ramp(y,0,.03*S)*ramp(x,S-tab-band,S-tab)
  if(crash&&t<.81){
    for(const item of items){
      redraw(item,true)
      if(item!==main[n-1])continue
      const attr=item.mesh.geometry.attributes.position
      for(let j=0;j<item.refs.length;j++){
        const q=item.nodes[item.refs[j][0]]
        attr.setZ(j,attr.getZ(j)+seamHeight(q.x,q.y))
      }
      item.mesh.geometry.computeVertexNormals()
    }
    return
  }
  // The compensated four-panel crown has different top corners at the
  // seam. Across the centre the order must change continuously. Keep
  // this transition at least 18 calipers wide to bound its slope.
  const transition=Math.max(.075*S,18*thick)
  const abLayer=(x,y)=>seat*thick*2.55*Math.max(-1,Math.min(1,(x-S/2)/transition))*ramp(y,0,.04*S)
  // Along the side seam a narrow glued strip adds one more ply.
  const seamLift=(x,y)=>seat*thick*1.1*ramp(y,0,band)*ramp(x,S-tab-band,S-tab)
  // Local angular layer order of the closed crown. Each main sheet is
  // separated by two plies, with a reverse fold in between. Both offsets
  // converge to the common centreline at the crease. Inspection only.
  function height(x,y,w,reverse){
    if(crash)return abLayer(x,y)
    const u=(reverse?-x*cos+y*sin:x)-S*.5
    const v=(reverse?x*sin+y*cos:y)-R
    const r=Math.hypot(u,v)
    const phase=(Math.atan2(Math.min(v,0),u)+Math.PI/2+delta)/(2*delta)
    const diag=1-ramp(Math.abs(x*Math.cos(delta)-y*Math.sin(delta)),0,band)
    const side=1-ramp(reverse?x:w-x,0,band)
    const pitch=(reverse?0:1)-2*phase+(reverse?1:-1)*.5*(diag-side)
    return -seat*thick*1.12*pitch*ramp(y,0,band)*ramp(r,0,band)
  }
  for(let i=0;i<n;i++){
    const a=frames[i],prev=i?frames[i-1]:seam
    a.ray=a.Y.clone().addScaledVector(a.X,close*Math.tan(delta)).normalize()
    a.turn=Math.acos(Math.max(-1,Math.min(1,-a.Z.dot(prev.Z))))
    const inward=a.X.clone().multiplyScalar(Math.cos(delta)).addScaledVector(a.Y,-Math.sin(delta))
    a.diag=crash?a.Z:a.Z.clone().lerp(inward,ramp(close,.87,1)).normalize()
    a.side=prev.Z.clone().add(a.Z).normalize().lerp(prev.X,turn).normalize()
    a.base=prev.X.clone().add(a.X).cross(up).normalize()
  }
  for(let i=0;i<n;i++){
    const a=frames[i],next=frames[(i+1)%n],item=main[i]
    for(const q of item.nodes){
      q.point=a.A.clone().addScaledVector(a.X,q.x).addScaledVector(a.Y,q.y)
      q.point.y+=height(q.x,q.y,a.w,false)
      if(i===n-1){
        if(crash)q.point.addScaledVector(a.Z,seamHeight(q.x,q.y))
        else q.point.y+=seamLift(q.x,q.y)
      }
      q.normal=a.Z
      if(crash&&item.f.capRadius&&q.y>R&&close>.3){
        // Tilt each cap point about its own chord foot, preserving that
        // distance throughout the turn instead of raising it vertically.
        const r=item.f.capRadius,d=q.y-R,b=(.27-.08*d/r)*ramp(close,.3,1)
        q.point.addScaledVector(a.Y,d*(Math.cos(b)-1)).addScaledVector(a.Z,d*Math.sin(b))
        q.normal=a.Z.clone().multiplyScalar(Math.cos(b)).addScaledVector(a.Y,-Math.sin(b))
      }else if(!crash&&item.f.capRadius&&q.y>R){
        const r=item.f.capRadius
        q.point.y+=seat*(.16*r+thick)*Math.sin((q.y-R)*Math.PI/(2*r))
      }
    }
    for(const k of item.left)item.nodes[k].normal=a.diag
    if(i!==n-1)for(const k of item.right)item.nodes[k].normal=next.side
    item.nodes[item.left[0]].normal=a.base
    if(i!==n-1)item.nodes[item.right[0]].normal=next.base
  }
  for(let i=0;i<n;i++){
    const item=fold[i],a=frames[i],prev=i?frames[i-1]:seam
    // Track the moving ray with a column of vertices. Move their UVs by
    // the same amount so the print stays registered on the paper.
    // Reserve the first column for the return fold near the glue line.
    function near(u,w){
      const k=steps*u/2,r=Math.min(w*.14,1.1*thick),h=steps/2
      const x=k<=1?r*k:r+(w-r)*(k-1)/(h-1)
      return w*u+(x-w*u)*ramp(close,.05,.3)
    }
    const tip=item.f.mid??mid
    const split=crash?Math.max(.08,Math.min(.995,close*R*Math.tan(delta)/tip)):Math.max(.08,Math.min(.92,close))
    for(const q of item.nodes){
      const reach=q.y*tip/R,x=q.live=crash&&q.fraction<=.5?near(2*q.fraction,reach*split):reach*shift(q.fraction,split)
      const distance=close*q.y*Math.tan(delta)-x
      q.point=distance>0?
        a.A.clone().addScaledVector(prev.X,-x).addScaledVector(prev.Y,q.y):
        a.A.clone().addScaledVector(a.X,x).addScaledVector(a.Y,q.y)
      // The intermediate fold lies just inside the previous face. Ease
      // the visual thickness offset into the ordered stack as it seats.
      const folded=ramp(distance,-.08*reach-.001,.08*reach+.001)
      const ply=i?1:2-ramp(x,tab,tab+band)
      const clearance=crash?turn*(1-seat)*thick*1.2*ramp(x,0,2*thick)*ramp(reach-x,0,.045*S):
        ply*turn*(1-seat)*thick*1.15*ramp(x,0,.06*S)*ramp(reach-x,0,.06*S)
      q.point.addScaledVector(prev.Z,-clearance)
      if(crash){
        // Fold the triangle into the space between both neighbouring
        // panels. The two free heights meet the actual hinge vertices.
        const lower=abLayer(reach,Math.min(x,q.y)),upper=abLayer(S,q.y)
        const blend=(abLayer(S-x,q.y)+abLayer(q.y,x))/2
        const foldMix=ramp(distance,-1.4*thick,1.4*thick),weight=ramp(x,0,1.3*thick)
        q.point.y+=(lower*(1-foldMix)+blend*foldMix)*weight+upper*(1-weight)
        const k=ramp(Math.abs(distance),1.4*thick,0)*seat*ramp(q.y,0,.04*S)
        q.point.addScaledVector(a.X,.07*thick*k).addScaledVector(a.Y,-.07*thick*k)
      }else q.point.y+=height(x,q.y,a.w,true)
      q.normal=a.Z.clone().applyAxisAngle(a.ray,a.turn*(crash?ramp(distance,-thick,thick):folded))
    }
    for(let j=0;j<=steps;j++){
      const diagonal=main[i].nodes[main[i].left[j]]
      const right=item.nodes[item.right[j]],left=item.nodes[item.left[j]]
      right.point=diagonal.point;right.normal=diagonal.normal
      if(i){
        const join=main[i-1].nodes[main[i-1].right[j]]
        left.point=join.point;left.normal=join.normal
      }else{
        left.point=a.A.clone().addScaledVector(prev.Y,left.y)
        left.point.y+=crash?height(S,left.y,prev.w,false):height(left.x,left.y,a.w,true)
        left.normal=j?a.side:a.base
      }
    }
  }
  if(glue){
    const first=fold[0],origin=frames[0]
    for(const q of glue.nodes){
      q.point=origin.A.clone().addScaledVector(seam.Y,q.y).addScaledVector(seam.X,q.x)
      if(crash)q.point.y+=abLayer(S+q.x,q.y)
      else{
        q.point.y+=height(Math.min(S+q.x,seam.w),q.y,seam.w,false)+seamLift(S+q.x,q.y)
        q.point.addScaledVector(seam.Z,-1.1*thick*roll*ramp(-q.x,0,thick))
      }
      q.normal=seam.Z
    }
    for(let j=0;j<=steps;j++){
      const q=glue.nodes[glue.left[j]],link=first.nodes[first.left[j]]
      q.point=link.point;q.normal=link.normal
    }
  }
  for(const item of items){
    if(crash&&t<.825){
      const mat=item.mesh.matrix,N=new T.Vector3().setFromMatrixColumn(mat,2)
      for(const q of item.nodes){
        q.normal=q.normal.clone().lerp(N,1-ramp(t,.81,.825)).normalize()
      }
    }
    redraw(item,false,thick)
  }
}
