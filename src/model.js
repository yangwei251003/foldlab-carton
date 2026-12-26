
import {pi,rad,round,dimensions,find} from './catalog.js'
import {area,bounds,rect,createPart,arc,rounded,top,tongue,tab,union,offset,distance} from './geometry.js'
import {tubePart} from './tube.js'
export * from './catalog.js'
export * from './geometry.js'
function trayPart(s,c,d,lid=false){
  const {L,D,H}=d,part=createPart(lid?'上盖':c.lid||c.drawer?'内托':'盒坯',lid?'cover':'tray',{L,D,H})
  const {add,child,hole}=part
  const base=add(rect(0,0,L,D),lid?'hero':'base')
  const a=Math.min(s.glue*1.7,D*.43,H*.93),g=Math.max(.55,s.t*.85)
  const span=2.7*s.t+s.gap,tabWidth=Math.min(24,.16*D),slotWidth=s.t+s.gap
  if(c.roll)part.roll={span,tabWidth,slotWidth,slotLength:tabWidth+2*s.gap}
  for(let i=0;i<4;i++){
    const w=i%2?D:L, notched=lid?c.deep&&i%2:c.notch&&i===2, r=Math.min(.16*w,H*.43,18)
    const outline=notched?[[0,0],[w,0],[w,H],...arc(w/2,H,r,0,-pi),[0,H]]:top(w,H)
    const f=child(base,base.p[i],base.p[(i+1)%4],outline,i===2?'front':'side',i%2?[.26,.6]:[.055,.39])
    if(i%2===1&&c.roll){
      // Roll edges turn through three right angles. The tips center on the floor slots.
      const r=child(f,f.xy([0,H]),f.xy([w,H]),top(w,span),'rim',[.43,.585])
      const l=H-.65*s.t,e=1.2*s.t+s.gap
      const v=[[0,0],[w,0],[w-e,l]]
      const raised=l+1.4*s.t,taper=Math.min(tabWidth*.11,s.t*.5)
      const joints=[]
      for(let u of [w*.75,w*.25]){
        const left=u-tabWidth/2,right=u+tabWidth/2
        v.push([right,l],[right-taper,raised],[left+taper,raised],[left,l])
        const slotX=i===1?L-span:span,slotY=i===1?u:D-u
        hole(base,rect(slotX-slotWidth/2,slotY-tabWidth/2-s.gap,slotWidth,tabWidth+2*s.gap))
        joints.push({u,slotX,slotY,H})
      }
      v.push([e,l])
      const liner=child(r,r.xy([0,span]),r.xy([w,span]),v,'liner',[.515,.666])
      liner.locks=joints.map(({u,slotX,slotY,H})=>({tip:liner.xy([u,H]),floor:[slotX,slotY]}))
    }
    if(i%2===0){
      for(let right of [true,false]){
        const cut=Math.min(g*2,H*.19)
        const p=right?[w,H-cut]:[0,cut],q=right?[w,cut]:[0,H-cut]
        child(f,f.xy(p),f.xy(q),top(H-2*cut,a,Math.min((H-2*cut)*.22,3)),c.roll?'ear':'glue',[.085,.32],c.roll?91:92)
      }
      if(c.double&&!lid){
        const span=2*s.t+s.gap
        let j=child(f,f.xy([0,H]),f.xy([L,H]),top(L,span),'rim',[.61,.82])
        child(j,j.xy([0,span]),j.xy([L,span]),top(L,H-span,1.1),'liner',[.75,1])
      }
      if(c.hinge&&!lid&&i===0){
        const cover=child(f,f.xy([0,H]),f.xy([L,H]),top(L,D),'hero',[.665,1])
        const k=Math.min(.13*L,s.gap+s.t+(c.roll?span:0))
        child(cover,cover.xy([k,D]),cover.xy([L-k,D]),tongue(L-2*k,s.tongue),'tongue',[.58,.86],94)
        if(c.wings)for(let r of [0,1]){
          const p=r?[L,D-k]:[0,k],q=r?[L,k]:[0,D-k]
          child(cover,cover.xy(p),cover.xy(q),tab(D-2*k,Math.min(.8*H,s.tongue),6),'ear',[.55,.78],94)
        }
        if(c.win){const a=s.window/100;hole(cover,rounded(L*(1-a)/2,D*(1-a)/2,L*a,D*a,6).map(cover.xy))}
      }
    }
  }
  part.dims={x:[-H,0,L,L+H],y:[-H,0,D,D+H]}
  return part
}
function pyramid(s,c,d){
  const n=c.n,{L,D,H}=d,h=Math.hypot(D/2,H)
  const part=createPart('盒坯','tray',{L,D,H})
  const base=[[0,0],[L,0]]
  for(let i=1;i<n-1;i++){
    const q=base.at(-1);base.push([q[0]+L*Math.cos(2*pi*i/n),q[1]+L*Math.sin(2*pi*i/n)])
  }
  const b=part.add(base,'base')
  for(let i=0;i<n;i++){
    const f=part.child(b,base[i],base[(i+1)%n],[[0,0],[L,0],[L/2,h]],i===0?'front':'side',[.03+.06*i,.88+.12*i/(n-1)],90+Math.atan2(D/2,H)/rad)
    const y=h*(1-3*s.slot/L)
    part.hole(f,arc(L/2,y,s.slot/2,0,2*pi,32).slice(0,-1).map(f.xy))
  }
  part.dims={x:[0,L],y:[-h,0]}
  return part
}
function finishPart(p,s){
  const outlines=union(p.faces.map(f=>f.p))
  const outer=outlines.filter(a=>area(a)>0)
  const netArea=p.faces.reduce((sum,f)=>sum+Math.abs(area(f.p)),0)
  p.overlap=netArea-outlines.reduce((sum,f)=>sum+area(f),0)
  p.b=bounds(outlines);p.outer=outer
  p.cut=[...outlines,...p.holes]
  p.bleed=offset(outer,s.bleed)
  p.safe=p.faces.filter(f=>!['glue','rim','ear','tongue'].includes(f.role)).flatMap(f=>{
    let outer=area(f.p)>0?f.p:f.p.slice().reverse()
    return offset([outer,...f.holes.map(h=>area(h)>0?h.slice().reverse():h)],-s.safe)
  })
  p.netArea=netArea-p.holes.reduce((v,h)=>v+Math.abs(area(h)),0)
  p.knife=p.cut.reduce((sum,f)=>sum+f.reduce((v,a,i)=>v+distance(a,f[(i+1)%f.length]),0),0)
  p.crease=p.folds.reduce((s,[a,b])=>s+distance(a,b),0)
  const {x,y,r,b}=p.b
  const clean=arr=>[...new Set(arr.map(a=>round(a,3)))].sort((a,b)=>a-b)
  p.dims={x:clean([x,...p.dims.x,r]),y:clean([y,...p.dims.y,b])}
  return p
}
export function nesting(s,p){
  const m=s.margin,sep=Math.max(s.spacing,2*s.bleed),w=s.stockW-2*m,h=s.stockH-2*m
  function option(rot){
    const W=rot?p.b.h:p.b.w,H=rot?p.b.w:p.b.h
    const nx=Math.max(0,Math.floor((w+sep-2*s.bleed)/(W+sep))),ny=Math.max(0,Math.floor((h+sep-2*s.bleed)/(H+sep)))
    const count=nx*ny
    return {nx,ny,rot,count,sheets:count?Math.ceil(s.qty/count):null,eff:count*p.netArea/(s.stockW*s.stockH),sep,W,H}
  }
  const u=option(false),v=option(true)
  return s.grain==='rotate'||s.grain==='free'&&v.count>u.count?v:u
}
export function build(s){
  const c=find(s.id),d=dimensions(s,c),parts=[],issues=[]
  const {L,D,H,k,inner}=d, warn=(text,bad=false)=>issues.push({text,bad})
  if(Math.min(...inner)<5||Math.min(L,D,H)<=s.t*2+3)throw Error('尺寸太小，请减小纸厚或增大盒体')
  if(c.type==='tray'){
    if(c.roll&&(L<6*(2.7*s.t+s.gap)||D<8*(s.t+s.gap)||H<4*s.t))throw Error('底板空间不足以布置插槽，请减小纸厚、间隙或放大盒体')
    if(c.double&&H<=2*s.t+s.gap+1)throw Error('盒高不足以容纳回折边')
    parts.push(trayPart(s,c,d))
    const fit=2*(s.gap+s.t)
    if(c.lid)parts.push(trayPart(s,c,{L:L+fit,D:D+fit,H:c.deep?H+s.t:s.depth},true))
    if(c.drawer)parts.push(tubePart(s,c,{L:D+fit,D:H+fit,H:L},true))
    if(c.lid&&!c.deep&&s.depth>H+s.t)warn('盖深超过底托，需检查盖边是否触底。',true)
    if((c.lid||c.drawer)&&s.gap<s.t)warn('单边间隙偏紧，复测糊耳叠厚、覆膜和回弹。')
    if(c.roll&&2*(3.7*s.t+2*s.gap)>L*.26)warn('前舌可能与卷边冲突，请增加盒长。',true)
    if(c.hinge&&s.tongue>H-s.t)warn('前插舌长于可用盘深。',true)
    if(c.hinge&&s.t+s.gap>=D*.4)warn('插翼净宽不足，减小避让。',true)
  }else if(c.type==='pyramid'){
    if(s.slot>L/6)throw Error('穿绳孔过大，请减小孔径')
    parts.push(pyramid(s,c,d))
  }else{
    if(c.type==='flower'){
      if(s.reach>L*.43||s.reach<L*.12||s.slot>Math.min(L*.075,s.reach*.3))warn('花瓣超出试算区间，伸出量建议边长的 12%–43%，切口需窄于瓣端。',true)
      if(s.slot<s.t)warn('槽宽小于单层纸厚，须放宽后再试插。',true)
      if(s.slot>s.t*2.8)warn('槽口较松，检查锁合保持力。')
      if(s.t>L*.02)warn('中心叠层较厚，试折时检查翘盖和爆线。')
    }
    if(c.n&&s.flap>L*.37)warn('多边形短翼较长，请核对相邻翼搭接和避让。')
    if(s.glue>=Math.min(L,D)*.65)warn('糊口侵占相邻版面，请减小糊口。',true)
    if((c.type==='tuck'||c.type==='gable')&&s.tongue>=H*.92)warn('插舌接近或超过盒高。',true)
    if(c.type==='tuck'&&c.straight&&2*s.tongue>=H)warn('同侧上下舌相遇，请缩短插舌。',true)
    if(c.type==='rsc'&&L<D)warn('短摇盖会互相重叠，请把较长一边设为长。',true)
    if(c.type==='gable'&&s.depth<18)warn('提片窄，先检查提孔边距。')
    parts.push(tubePart(s,c,d))
  }
  if(s.t>1.4&&c.type!=='rsc')warn('厚板需试压，复核折弯补偿和各层净空。')
  if(s.bleed<3)warn('出血不足 3 mm，请核对印厂要求。')
  if(c.win&&Math.min(L,c.hinge?D:H)*(100-s.window)/200<s.safe)warn('窗口边框小于当前安全边距。')
  for(const p of parts){
    finishPart(p,s)
    if(p.outer.length!==1||Math.abs(p.overlap)>Math.max(.025,p.b.w*.0004))warn(p.name+'出现重叠或轮廓断开，请调整结构。',true)
    p.nest=nesting(s,p)
    if(!p.nest.count)warn(p.name+'超出当前纸张可排范围。')
    if(p.kind==='tray'&&c.type==='tray'&&s.glue*1.7>Math.min(p.pose.D*.43,p.pose.H*.93))warn(p.name+'角耳已按盘深和盘宽限缩，实长 '+round(Math.min(p.pose.D*.43,p.pose.H*.93),2)+' mm。')
  }
  if(!c.n&&[s.productL,s.productD,s.productH].some((a,i)=>a>inner[i]))warn('内装物超出估算内尺寸，请放大盒体。',true)
  return {c,s,d,parts,issues,blocked:issues.some(i=>i.bad)}
}
