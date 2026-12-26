import C from 'clipper-lib'
import {pi,rad} from './catalog.js'
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export const bounds=paths=>{
  const points=paths.flat(), xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
  const x=Math.min(...xs), y=Math.min(...ys),r=Math.max(...xs),b=Math.max(...ys)
  return {x,y,r,b,w:r-x,h:b-y,cx:(x+r)/2,cy:(y+b)/2}
}
const scale=10000
const encode=path=>path.map(([x,y])=>({X:Math.round(x*scale),Y:Math.round(y*scale)}))
const decode=path=>path.map(v=>[v.X/scale,v.Y/scale])
export function union(paths){
  const task=new C.Clipper(),out=[]
  for(const p of paths){const q=encode(p);if(!C.Clipper.Orientation(q))q.reverse();task.AddPath(q,C.PolyType.ptSubject,true)}
  task.Execute(C.ClipType.ctUnion,out,C.PolyFillType.pftNonZero,C.PolyFillType.pftNonZero)
  return out.map(decode).filter(p=>Math.abs(area(p))>.0001)
}
export function offset(paths,amount){
  if(!amount)return []
  let o=new C.ClipperOffset(2,.04*scale),out=[]
  o.AddPaths(paths.map(encode),C.JoinType.jtRound,C.EndType.etClosedPolygon)
  o.Execute(out,amount*scale)
  return out.map(decode)
}
export function area(p){return p.reduce((sum,[x,y],i)=>{let [u,v]=p[(i+1)%p.length];return sum+x*v-u*y},0)/2}
export function rect(x,y,w,h){return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]}
export function arc(x,y,r,a,b,steps=Math.max(8,Math.ceil(Math.abs(b-a)*Math.sqrt(r/.12)))){
  return Array.from({length:steps+1},(_,i)=>[x+r*Math.cos(a+(b-a)*i/steps),y+r*Math.sin(a+(b-a)*i/steps)])
}
export function rounded(x,y,w,h,r){
  r=Math.min(r,w*.499,h*.499)
  return [[x+w-r,y+r],[x+w-r,y+h-r],[x+r,y+h-r],[x+r,y+r]].flatMap(([u,v],i)=>arc(u,v,r,(i-1)*pi/2,i*pi/2))
}
function bez(a,b,c,d,n=25){
  return Array.from({length:n},(_,i)=>{const t=(i+1)/n,u=1-t;return a.map((v,j)=>v*u**3+3*b[j]*u*u*t+3*c[j]*u*t*t+d[j]*t**3)})
}
export function petal(s,w,n){
  const R=w/(2*Math.tan(pi/n)),x=w/2,angle=s.angle*rad,h=s.reach,r=s.slot/2,
    len=s.slotDepth||Math.min(.40*w,1.15*h),dx=Math.cos(angle),dy=Math.sin(angle)
  const O=[x,R], mouth=[x+len*dx,R+len*dy],lip=[mouth[0]+dy*r,mouth[1]-dx*r],end=[mouth[0]-dy*r,mouth[1]+dx*r]
  const tip=[x-.06*w,R+h],heel=[.085*w,R*.88]
  const outline=[[0,0],[w,0],[w-.9,.06*R],
    ...bez([w-.9,.06*R],[w-.1*w,R*.62],[w*.92,lip[1]-.09*w],lip),
    ...arc(x,R,r,angle-pi/2,angle-3*pi/2),end,
    ...bez(end,[end[0]-.016*w,end[1]+.32*h],[.66*w,R+h],tip),
    ...bez(tip,[.16*w,R+h],[.065*w,R+.37*h],heel),
    ...bez(heel,[.1*w,.51*R],[.06*w,.19*R],[0,0])].slice(0,-1)
  return {outline,O,mouth,len,R,alpha:90-180/n,beta:360/n,w}
}
export const top=(w,h,cut=0)=>[[0,0],[w,0],[w-cut,h],[cut,h]]
export const tab=(w,h,bevel)=>{let b=Math.min(bevel,h*.46,w*.2);return [[0,0],[w,0],[w,h-b],[w-b,h],[b,h],[0,h-b]]}
export function tongue(w,h){
  const a=Math.min(w*.1,h*.28,5),r=Math.min(w*.14,h*.42,6)
  return [[0,0],[w,0],[w-a,.27*h],...arc(w-a-r,h-r,r,0,pi/2),...arc(a+r,h-r,r,pi/2,pi),[a,.27*h]]
}
export function createPart(name,kind,pose){
  const faces=[],folds=[],holes=[]
  const add=(p,role,parent=null,axis=null,deg=0,timing=[0,1],extras={})=>{
    const f={idx:faces.length,p,role,parent,axis,deg,timing,holes:[],...extras}
    faces.push(f);if(axis&&deg)folds.push(axis);return f
  }
  const hole=(f,p)=>{f.holes.push(p);holes.push(p)}
  const child=(parent,a,b,local,role,timing,deg=90,extras={})=>{
    const w=distance(a,b),u=(b[0]-a[0])/w,v=(b[1]-a[1])/w
    const xy=([x,y])=>[a[0]+u*x+v*y,a[1]+v*x-u*y]
    const f=add(local.map(xy),role,parent.idx,[a,b],deg,timing,extras);f.xy=xy
    return f
  }
  return {name,kind,pose,faces,folds,holes,add,child,hole}
}
