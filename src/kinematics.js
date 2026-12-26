import {Matrix4,Vector3} from 'three'
import {clamp,pi,rad} from './catalog.js'
export const V=(x,y,z)=>new Vector3(x,y,z), M=()=>new Matrix4()
export const smooth=(t,a=0,b=1)=>{let x=clamp((t-a)/(b-a),0,1);return x*x*(3-2*x)}
const move=(x,y,z)=>M().makeTranslation(x,y,z)
const base=(u,v,w)=>M().makeBasis(V(...u),V(...v),V(...w))
function place(part,m,t){
  const {L,D,H}=part.pose,{c,d,s}=m
  const assemble=1-smooth(t,.63,1)
  if(part.kind==='tube')return move(-part.pose.x-L/2,H,d.D/2)
  if(part.kind==='cover'){
    // Keep the two blanks side by side until both trays have erected.
    const space=(L/2+H+d.L/2+d.H+12)*(1-smooth(t,.54,.80))
    return move(space-L/2,d.H+s.t+(1-smooth(t,.8,1))*(H+D*.42),-D/2).multiply(M().makeRotationX(-pi/2))
  }
  if(part.kind==='wrap'){
    // The long axis of the sleeve maps to the direction of travel.
    return move(-H/2+(H+d.H+10)*assemble,D-s.gap-s.t,L/2).multiply(base([0,0,-1],[-1,0,0],[0,1,0]))
  }
  if(c.type==='tray')return move(L/2,0,-D/2).multiply(M().makeRotationY(pi)).multiply(M().makeRotationX(pi/2))
  return move(-L/2,0,D/2).multiply(M().makeRotationX(pi/2))
}
// Complete the initial tuck before its tip can reach the receiver's
// height. Invert cubic smoothstep to find that instant on the lid track.
export function tuckEntry(lid,run,length){
  const [a,b]=lid.timing
  const phase=1-2*Math.asin(Math.min(1,length/run))/pi
  const u=.5+Math.sin(Math.asin(2*phase-1)/3)
  return {entry:{a,b,run,length,ready:a+(b-a)*u}}
}
export function foldedAngle(f,t){
  if(f.topGlue)return f.tubeAngle*smooth(t,.025,.46)+(180-f.tubeAngle)*smooth(t,.55,.98)
  if(f.entry){
    const {a,b,run,length,ready}=f.entry
    const q=smooth(t,f.timing[0],Math.min(ready,f.timing[1]))
    const open=(1-smooth(t,a,b))*pi/2
    // The free edge may advance at most run*(1-cos(open)). Choosing
    // atan2 keeps its projection below that bound, then releases the
    // temporary overfold continuously as the main lid seats.
    const lean=Math.atan2(run*(1-Math.cos(open)),length)
    return q*(f.deg+(open-lean)/rad)
  }
  // The first petal stays raised for the final tuck. Keep every hinge
  // exactly on its crease. The separate mesh bend is illustrative only.
  const q=smooth(t,...f.timing)
  if(f.role!=='petal'||f.pet!==0)return f.deg*q
  return f.deg*(.945*q-.075*smooth(t,.82,.91)+.13*smooth(t,.935,1))
}
export function pose(m,t,changes={}){
  return m.parts.map((part,partNo)=>{
    const matrices=[],angles=[]
    const mount=place(part,m,t)
    for(let f of part.faces){
      const turn=changes[partNo+'-'+f.idx]??foldedAngle(f,t)
      angles.push(turn)
      if(f.parent===null){matrices.push(mount);continue}
      const [[x,y],[u,v]]=f.axis,dir=V(u-x,y-v,0).normalize()
      const joint=move(x,-y,0).multiply(M().makeRotationAxis(dir,-turn*rad)).multiply(move(-x,y,0))
      matrices.push(matrices[f.parent].clone().multiply(joint))
    }
    return {matrices,angles}
  })
}
export function lockError(m){
  const p=m.parts[0]
  if(!p.pet)return 0
  const mat=pose(m,1)[0].matrices,center=V(0,m.d.H,0)
  return Math.max(...p.faces.filter(f=>f.role==='petal').map(f=>{
    const [x,y]=f.xy(p.pet.O)
    return V(x,-y,0).applyMatrix4(mat[f.idx]).distanceTo(center)
  }))
}
export const faceNames={twist:'旋折主片',gusset:'反折三角',petal:'花瓣',ear:'内翼',tongue:'插舌',glue:'糊口',front:'正面',side:'侧板',back:'背板',lid:'主盖',hero:'盖面',handle:'提片',gable:'山墙',base:'底板',rim:'折边',liner:'回折板'}
export function project(m,t,ang,elev,changes={}){
  const rot=M().makeRotationX(elev*rad).multiply(M().makeRotationY(-ang*rad))
  const data=pose(m,t,changes),list=[]
  let x=Infinity,y=Infinity,r=-Infinity,b=-Infinity,z=-Infinity,low=Infinity,high=-Infinity
  const scratch=V()
  m.parts.forEach((p,j)=>p.faces.forEach((f,i)=>{
    const matrix=data[j].matrices[i], screen=rot.clone().multiply(matrix)
    let sum=0
    for(const a of f.p){
      const v=scratch.set(a[0],-a[1],0).applyMatrix4(matrix)
      low=Math.min(low,v.y);high=Math.max(high,v.y)
      v.applyMatrix4(rot)
      x=Math.min(x,v.x);r=Math.max(r,v.x);y=Math.min(y,v.y);b=Math.max(b,v.y);z=Math.max(z,v.z)
      sum+=v.z
    }
    list.push({j,i,f,matrix,screen,depth:sum/f.p.length,angle:data[j].angles[i]})
  }))
  return {list,rot,w:r-x,h:b-y,cx:(x+r)/2,cy:(y+b)/2,low,high,z}
}
