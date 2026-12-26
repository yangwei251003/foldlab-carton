
import {pi,rad,round,dimensions,find} from './catalog.js'
import {area,bounds,rect,createPart,arc,rounded,top,tongue,tab,union,offset,distance} from './geometry.js'
import {tubePart} from './tube.js'
import {twistPart} from './twist.js'
import {crownFit} from './crown-fit.js'
import {engagement} from './engagement.js'
import {tuckEntry} from './kinematics.js'
export * from './catalog.js'
export * from './geometry.js'
function trayPart(s,c,d,lid=false){
  const {L,D,H}=d,part=createPart(lid?'上盖':c.lid||c.drawer?'内托':'盒坯',lid?'cover':'tray',{L,D,H})
  const {add,child,hole}=part
  const base=add(rect(0,0,L,D),lid?'hero':'base')
  const a=Math.min(s.glue*1.7,D*.43,H*.93),g=Math.max(.55,s.t*.85)
  const span=2.7*s.t+s.gap,tabWidth=Math.min(24,.16*D),slotWidth=s.t+s.gap
  const earInset=c.roll?span/2:s.t,cut=Math.min(g*2,H*.19)
  part.fit=['角耳折轴内退 '+round(earInset)+' mm，耳长 '+round(a)+' mm。']
  if(c.roll)part.roll={span,tabWidth,slotWidth,slotLength:tabWidth+2*s.gap}
  for(let i=0;i<4;i++){
    const w=i%2?D:L, notched=lid?c.deep&&i%2:c.notch&&i===2, r=Math.min(.16*w,H*.43,18)
    // Glue tabs go inside the walls. Trapped ears sit between the rolled skins.
    const outline=[[0,0],[w,0]]
    if(i%2===0)outline.push([w-earInset,cut],[w-earInset,H-cut])
    outline.push([w,H])
    if(notched)outline.push(...arc(w/2,H,r,0,-pi))
    outline.push([0,H])
    if(i%2===0)outline.push([earInset,H-cut],[earInset,cut])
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
        const p=right?[w-earInset,H-cut]:[earInset,cut],q=right?[w-earInset,cut]:[earInset,H-cut]
        child(f,f.xy(p),f.xy(q),top(H-2*cut,a,Math.min((H-2*cut)*.22,3)),c.roll?'ear':'glue',[.085,.32])
      }
      if(c.double&&!lid){
        const span=2*s.t+s.gap
        let j=child(f,f.xy([0,H]),f.xy([L,H]),top(L,span),'rim',[.61,.82])
        child(j,j.xy([0,span]),j.xy([L,span]),top(L,H-span,1.1),'liner',[.75,1])
      }
      if(c.hinge&&!lid&&i===0){
        // Allow a separate channel for the tuck and each side wing.
        const margin=s.t+s.gap,depth=D-margin,wingInset=(c.roll?span:s.t)+margin,k=wingInset+(c.wings?margin:0)
        if(L<=2*k||depth<=2*margin)throw Error('扣除盖翼和前舌避让后净宽不足，请减小纸厚、避让量或放大盒体')
        const profile=c.wings?[[0,0],[L,0],[L-wingInset,margin],[L-wingInset,depth],[wingInset,depth],[wingInset,margin]]:top(L,depth)
        const cover=child(f,f.xy([0,H]),f.xy([L,H]),profile,'hero',[.665,1])
        part.fit.push('盖面轴距 '+round(depth)+' mm，前舌两端各内退 '+round(k)+' mm。')
        child(cover,cover.xy([k,depth]),cover.xy([L-k,depth]),tongue(L-2*k,s.tongue),'tongue',[.58,.86],90,tuckEntry(cover,depth,s.tongue))
        if(c.wings)for(let r of [0,1]){
          const p=r?[L-wingInset,depth-margin]:[wingInset,margin],q=r?[L-wingInset,margin]:[wingInset,depth-margin]
          child(cover,cover.xy(p),cover.xy(q),tab(depth-2*margin,Math.min(.8*H,s.tongue),6),'ear',[.55,.78])
        }
        if(c.wings)part.fit.push('侧插翼折轴内退 '+round(wingInset)+' mm，净宽 '+round(depth-2*margin)+' mm。')
        if(c.win){
          const frac=s.window/100,ww=(L-(c.wings?2*wingInset:0))*frac
          hole(cover,rounded((L-ww)/2,depth*(1-frac)/2,ww,depth*frac,6).map(cover.xy))
        }
      }
    }
  }
  part.dims={x:[-H,0,L,L+H],y:[-H,0,D,D+H]}
  if(c.hinge)part.dims.y.push(-H-(D-s.t-s.gap))
  if(c.roll)part.dims.x.push(-H-span,L+H+span)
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
  for(const [a,b] of p.slits||[])p.knife+=distance(a,b)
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
// Reserve each local intrusion as a continuous strip. This conservative
// rectangular fit is distinct from nominal dimensions and a load test.
function clearDimensions(s,c,d){
  const t=s.t,margin=t+s.gap
  let [l,w,h]=d.inner
  if(c.type==='tray'){
    l-=2*((c.roll?2.7*t+s.gap:t)+(c.wings?margin:0))
    if(c.double)w-=2*(2*t+s.gap)
    if(c.hinge)w-=margin
  }else{
    l-=t
    const ends=c.type==='sleeve'?0:c.open||c.type==='gable'?1:2
    if(c.auto)h-=(c.n?4:2)*t
    else h-=ends*(c.over||c.type==='seal'?2:1)*t
    if(c.type==='tuck'||c.type==='gable'){
      const sides=c.type==='tuck'&&!c.straight&&!c.hang&&!c.lockTuck?2:1
      w-=sides*(c.lockTuck?(d.allowance??1.5*t):margin)
    }
  }
  return [l,w,h].map(a=>round(a,5))
}
export function build(s){
  const c=find(s.id),d=dimensions(s,c),parts=[],issues=[]
  if(c.auto&&s.bite===0)d.autoBite=Math.round(.60*d.D)/2
  const {L,D,H,k,inner}=d, warn=(text,bad=false)=>issues.push({text,bad})
  if(Math.min(...inner)<5||Math.min(L,D,H)<=s.t*2+3)throw Error('尺寸太小，请减小纸厚或增大盒体')
  if(c.type==='tray'){
    if(c.roll&&(L<6*(2.7*s.t+s.gap)||D<8*(s.t+s.gap)||H<4*s.t))throw Error('底板空间不足以布置插槽，请减小纸厚、间隙或放大盒体')
    if(c.double&&H<=2*s.t+s.gap+1)throw Error('盒高不足以容纳回折边')
    parts.push(trayPart(s,c,d))
    const fit=2*(s.gap+s.t)
    // The cover has two extra skins at the glued corners. Center the
    // sleeve as well, allowing its thicker seam on either side.
    if(c.lid)parts.push(trayPart(s,c,{L:L+fit+2*s.t,D:D+fit,H:c.deep?H+s.t:s.depth},true))
    if(c.drawer)parts.push(tubePart(s,c,{L:D+fit+2*s.t,D:H+fit,H:L},true))
    if(c.lid||c.drawer)parts[1].fit.push('内糊耳方向两侧各加放一层纸厚，居中套合最小侧隙估算 '+round(s.gap)+' mm。')
    if(c.lid&&!c.deep&&s.depth>H+s.t)warn('盖深超过底托，需检查盖边是否触底。',true)
    if((c.lid||c.drawer)&&s.gap<s.t)warn('侧隙小于纸厚，复测糊耳叠厚、覆膜和回弹。')
    if(c.hinge&&s.tongue>H-s.t)warn('前插舌长于可用盘深。',true)
    if(c.hinge&&s.t+s.gap>=D*.4)warn('插翼净宽不足，减小避让。',true)
  }else if(c.type==='pyramid'){
    if(s.slot>L/6)throw Error('穿绳孔过大，请减小孔径')
    parts.push(pyramid(s,c,d))
  }else if(c.type==='twist'){
    if(c.auto){
      if(s.t<.2||s.t>1)warn('花盖自动底超出参考纸厚 0.20–1.00 mm，需另建试样。')
      if(!d.observed)warn('当前补偿采用自定或推算值，先按本批纸张复测。')
      if(d.out<0||d.high<0)warn('补偿导致外尺寸小于制造尺寸或内高过大，请修正系数和高度补偿。',true)
      if(d.seam<s.t-.001)warn('末片收量小于一层纸厚，核对侧缝叠厚。')
    }
    parts.push(twistPart(s,c,d,warn))
  }else{
    if(c.type==='flower'){
      const len=s.slotDepth||Math.min(.4*L,1.15*s.reach),dx=Math.cos(s.angle*rad),dy=Math.sin(s.angle*rad)
      if(len*dx+Math.abs(dy)*s.slot/2>=L/2||len*dy+dx*s.slot/2>=s.reach)warn('槽口已伸出单瓣宽度或瓣端高度，请缩短槽长或改变槽角。',true)
      if(s.reach>L*.43||s.reach<L*.12||s.slot>Math.min(L*.075,s.reach*.3))warn('花瓣超出试算区间，伸出量建议边长的 12%–43%，切口需窄于瓣端。',true)
      if(s.slot<s.t)warn('槽宽小于单层纸厚，须放宽后再试插。',true)
      if(s.slot>s.t*2.8)warn('槽口较松，检查锁合保持力。')
      if(s.t>L*.02)warn('中心叠层较厚，试折时检查翘盖和爆线。')
    }
    if(c.n&&s.flap>L*.37)warn('多边形短翼较长，请核对相邻翼搭接和避让。')
    if(s.glue>=Math.min(L,D)*.65)warn('糊口侵占相邻版面，请减小糊口。',true)
    if((c.type==='tuck'||c.type==='gable')&&s.tongue>=H*.92)warn('插舌接近或超过盒高。',true)
    if(!c.auto&&c.type==='tuck'&&(c.straight||c.hang||c.lockTuck)&&2*s.tongue>=H)warn('同侧上下舌相遇，请缩短插舌。',true)
    if(c.lockTuck){
      if(d.allowance<s.t-1e-7)warn('盖面退让小于单层纸厚，插舌会侵入接收壁。',true)
      if(d.seam>=D/3||d.allowance*3>=D)warn('末壁或盖面退让过大，请核对。',true)
      const wing=s.wing||Math.min(.63*D,.455*L)
      if(2*wing>=L)warn('两侧防尘翼相遇，请缩短侧翼长。',true)
      if(wing<=s.shoulder)warn('侧翼长没有超过锁肩宽，无法形成完整咬合。',true)
      if(s.shoulder<2*s.t+s.gap)warn('锁肩较窄，需用实纸检查扣合和撕裂。')
    }
    if(c.handle&&s.glue>(D-Math.min(D*.58,91))/2)warn('糊口覆盖提手孔，请缩短糊口或加宽侧壁。',true)
    if(c.type==='seal'&&s.flap>.8*D)warn('封口搭接量已按侧宽限缩至 '+round(.8*D)+' mm。')
    if(c.type==='rsc'&&L<D)warn('短摇盖会互相重叠，请把较长一边设为长。',true)
    if(c.type==='gable'&&s.depth<18)warn('提片窄，先检查提孔边距。')
    parts.push(tubePart(s,c,d,false,warn))
  }
  if(c.auto&&s.gap<s.t/2-1e-7)warn('底翼避让小于半纸厚，撑底会侵入邻壁，请加大避让。',true)
  if(c.id==='TU08'&&s.profile==='card'&&!d.card)warn('白卡样本未覆盖该厚度，采用通用退让。')
  if(c.lockTuck&&Math.abs(d.allowance-s.t)<1e-7)warn('盖面退让仅容一层纸厚，名义净隙为零。请试插，按实纸放宽。')
  if(c.auto)warn('自动底按折轴和粘接区试算。动画不验证纸板回弹和锁紧力，须复测压平、撑开和实载。')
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
  if(!c.n||c.auto){
    d.clear=clearDimensions(s,c,d)
    const goods=[s.productL,s.productD,s.productH]
    if(d.clear.some(a=>a<=0))warn('扣除叠层和插舌后净空不足，请增大盒体。',true)
    if(goods.some((a,i)=>a>inner[i]+1e-7))warn('内装物超出估算内尺寸，请放大盒体。',true)
    else if(goods.some((a,i)=>a>d.clear[i]+1e-7))warn('内装物大于扣除糊耳、插舌及摇盖后的保守净空，请试装核对局部干涉。')
  }
  const m={c,s,d,parts,issues}
  if(c.id==='AB04'){
    m.crown=crownFit(parts[0])
    if(m.crown.count<4)warn('四瓣未全部覆盖下一主片，请检查盖片宽高。',true)
  }
  m.lock=engagement(m)
  if(m.lock&&m.lock.count<m.lock.n)warn('花锁槽口投影仅 '+m.lock.count+' / '+m.lock.n+' 组跨过邻瓣外缘，请调整槽长、角度或伸出量。',true)
  m.blocked=issues.some(i=>i.bad)
  return m
}
