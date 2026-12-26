import {pi,rad,round} from './catalog.js'
import {createPart,rect,arc,rounded,tab,top,tongue,petal} from './geometry.js'
import {tuckEntry} from './kinematics.js'
import {addCrash} from './crash.js'
export function tubePart(s,c,d,asWrap=false,warn=()=>{}){
  const {L,D,H}=d, n=asWrap?4:c.n||4
  const lock=c.lockTuck&&!asWrap,t=s.t
  const widths=Array.from({length:n},(_,i)=>i%2===0||c.n&&!asWrap?L:D)
  if(lock)widths[3]-=d.seam??t
  const starts=widths.map((_,i)=>widths.slice(0,i).reduce((a,b)=>a+b,0))
  const k=asWrap?0:Math.floor(n/2)
  const part=createPart(asWrap?'外套':'盒坯',asWrap?'wrap':'tube',{L,D,H,x:starts[k],w:widths[k],n})
  const {child,hole,add}=part
  const walls=[]
  // In the rectangular families, H is the distance between the OUTER
  // closure scores. Each inner fold takes up one additional board layer.
  const box=asWrap||!c.n, fold=box&&!asWrap&&c.type!=='sleeve'
  const tuck=fold&&(c.type==='tuck'||c.type==='gable')
  const full=fold&&(c.over||c.type==='seal')
  const allowance=lock?(d.allowance??1.5*t):t+s.gap
  function drop(i,up){
    if(c.auto&&!up)return 0
    if(lock)return i===2?0:t
    if(!fold||up&&(c.open||c.type==='gable'))return 0
    if(i%2)return (full?2:1)*t
    return i===0&&full?t:0
  }
  const ys=widths.map((_,i)=>[drop(i,true),H-drop(i,false)])
  if(ys.some(([a,b])=>b-a<=0))throw Error('盒高不足以容纳内外摇盖错层，请增加盒高或减薄纸板')
  if(box){
    part.fit=[lock?'末侧板净宽 '+round(widths[3])+' mm，非主盖壁高 '+round(H-(c.auto?1:2)*t)+' mm。':'侧糊耳折轴内退 '+round(t)+' mm，避开接缝叠层。']
    if(fold)part.fit.push('内翼压痕低于外盖 '+round((full?2:1)*t)+' mm。'+(full?'内主盖退一层纸厚。':''))
    if(tuck)part.fit.push('主盖轴距 '+round(D-allowance)+' mm，插舌中面距接收壁 '+round(allowance)+' mm。')
  }
  const jointInset=box&&!lock?t:0
  const [edgeTop,edgeBottom]=ys[0],shoulder=Math.min((edgeBottom-edgeTop)*.18,jointInset)
  const jointTop=edgeTop+shoulder,jointBottom=edgeBottom-shoulder
  function wall(i,prev){
    const x=starts[i],w=widths[i],[y0,y1]=ys[i]
    const [v0,v1]=ys[prev?.wall]||ys[i],u=Math.max(y0,v0),v=Math.min(y1,v1)
    const a=i>k?[[x,u],[x,v]]:[[x+w,v],[x+w,u]]
    let role=i===k?'front':i===0?'back':'side'
    const outline=rect(x,y0,w,y1-y0)
    if(i===0&&jointInset)outline.push([jointInset,jointBottom],[jointInset,jointTop])
    const f=walls[i]=add(outline,role,prev?.idx,prev?a:null,prev?360/n:0,[.025,.46],{wall:i})
    if(!asWrap&&c.win&&i===k){
      let ww=w*s.window/100,hh=H*s.window/100
      hole(f,rounded(x+(w-ww)/2,(H-hh)/2,ww,hh,Math.min(8,w*.11)))
    }
    if(!asWrap&&c.handle&&i%2){
      const ww=Math.min(w*.58,91),hh=Math.min(27,(y1-y0)*.17)
      hole(f,rounded(x+(w-ww)/2,y0+(y1-y0)*.23,ww,hh,hh/2))
    }
  }
  wall(k);for(let i=k-1;i>=0;i--)wall(i,walls[i+1]);for(let i=k+1;i<n;i++)wall(i,walls[i-1])
  const jointH=jointBottom-jointTop
  const jointCut=lock?s.glue*Math.tan(s.glueAngle*rad):Math.min(.22*s.glue,.18*jointH)
  if(lock&&(!(jointCut>=0)||s.glueAngle>=90||2*jointCut>=jointH))throw Error('上下斜切超出糊口净高，请减小糊口角或糊口宽')
  // For the full-width back on a lock tuck, the closing side panel
  // lands one caliper short. Approximate glue-tab flex in the preview.
  const glueTurn=lock?90+Math.atan2(t,s.glue)/rad:box?90:360/n+1.4
  child(walls[0],[jointInset,jointBottom],[jointInset,jointTop],top(jointH,s.glue,jointCut),'glue',[0,.26],glueTurn)
  part.dims={x:[jointInset-s.glue,jointInset,...starts.slice(1),starts.at(-1)+widths.at(-1)],y:[0,H]}
  if(asWrap||c.type==='sleeve')return part
  const sep=box?allowance:Math.min(.13*Math.min(L,D),Math.max(.65,s.t+s.gap))
  if(c.type==='rsc')part.fit.push('开槽宽 '+round(sep)+' mm，按纸厚与避让量之和制图。')
  if(tuck&&D<=3*allowance)throw Error('插舌及防尘翼避让后没有足够折入空间，请加宽盒体或减小避让量')
  const wing=lock?(s.wing||Math.min(.63*D,.455*L)):0
  if(lock){
    if(!(s.shoulder>t&&2*s.shoulder<L&&s.tongue>t&&wing>0))throw Error('锁肩须大于纸厚且小于盒长的一半，插舌长度须大于纸厚，侧翼长须为正')
    if(D<=3.5*t+2*s.gap)throw Error('侧翼避让后净宽不足，请减小纸厚或避让量')
    part.fit.push('糊口角 '+round(s.glueAngle)+'°，两端各斜切 '+round(jointCut)+' mm。')
    part.fit.push('侧翼长 '+round(wing)+' mm，舌片宽 '+round(L-2*t)+' mm，锁肩各 '+round(s.shoulder)+' mm，横切 '+round(s.shoulder-t)+' mm，台阶 '+round(t)+' mm，中段压痕 '+round(L-2*s.shoulder)+' mm。')
    part.slits=[]
  }
  function flap(i,up,shape,role,timing,deg=90,extras={},clear=sep/2){
    const x=starts[i],w=widths[i],y=ys[i][up?0:1]
    if(w<=2*clear)throw Error('开槽或折边避让超过了该面宽度')
    const a=[up?x+clear:x+w-clear,y],b=[up?x+w-clear:x+clear,y]
    return child(walls[i],a,b,shape(w-2*clear),role,timing,deg,extras)
  }
  function major(i,up,done){
    const h=D-allowance, size=L-2*allowance
    const main=flap(i,up,w=>top(w,h),'lid',[done-.23,done],90,{},allowance)
    child(main,main.xy([0,h]),main.xy([size,h]),tongue(size,s.tongue),'tongue',[done-.27,done-.07],90,tuckEntry(main,h,s.tongue))
    part.dims.y.push(up?-h:H+h)
  }
  function lockingEnd(up,done){
    // A single L-shaped knife at each end of the tuck score. Both
    // faces share its path, so it must be added AFTER outline union.
    const h=D-allowance,a=s.shoulder,w=L-2*a,C=s.tongue
    const profile=[[0,0],[L,0],[L,h+t],[L-a,h+t],[L-a,h],[a,h],[a,h+t],[0,h+t]]
    const main=flap(2,up,()=>profile,'lid',c.auto?[.86,1]:[done-.23,done],90,{},0)
    // The outer t at each shoulder is already cut by the perimeter.
    for(const [x,edge] of [[a,t],[L-a,L-t]]){
      const corner=main.xy([x,h+t])
      part.slits.push([main.xy([edge,h+t]),corner],[corner,main.xy([x,h])])
    }
    const r=Math.min(.12*(L-2*t),(C-t)*.65,10),b=a-t
    const tip=[[0,0],[w,0],[w,t],[w+b,t],...arc(w+b-r,C-r,r,0,pi/2),...arc(r-b,C-r,r,pi/2,pi),[-b,t],[0,t]]
    child(main,main.xy([a,h]),main.xy([L-a,h]),tip,'tongue',c.auto?[.835,.965]:[done-.27,done-.07],90,tuckEntry(main,h,C))
    part.dims.y.push(up?-h:H+h)
    // Local u runs from receiving wall to main hinge. The root sits
    // beneath the shoulder, then pulls away to leave the tongue clear.
    for(const j of [1,3]){
      const w=widths[j],x=starts[j],y=ys[j][up?0:1]
      const inset=j===1?t:0,lead=t+s.gap,step=allowance+s.gap
      const u0=d.card?(j===1?d.card[1]:0):0,u1=d.card?w-d.card[2]:w
      const pocket=Math.min(wing*.45,a*.7),r=Math.min((wing-pocket)*.48,(w-inset-step-lead)*.28,9)
      const shoulderEdge=Math.min(u1,w-lead)
      let p=[[u0,0],[u1,0],[shoulderEdge,Math.min(wing*.35,lead*1.8)],[shoulderEdge,wing],
        ...arc(inset+step+r,wing-r,r,pi/2,pi),[inset+step,pocket],[inset,pocket*.68]]
      const flip=(j===3)===up
      const ua=flip?w-u1:u0,ub=flip?w-u0:u1
      p=p.map(([u,v])=>[(flip?w-u:u)-ua,v])
      child(walls[j],up?[x+ua,y]:[x+w-ua,y],up?[x+ub,y]:[x+w-ub,y],p,'ear',c.auto?[.81,.885]:[done-.34,done-.2])
    }
  }
  for(let up of [false,true]){
    let done=up?1:.715
    if(!up&&c.auto){addCrash(part,s,c,d,walls,warn);continue}
    if(!up&&s.coupon)continue
    if(c.type==='flower'&&up){
      const pet=part.pet=petal(s,L,n)
      for(let i=0;i<n;i++)flap(i,true,()=>pet.outline,'petal',[.545+.455*i/(n-1+1.25),.545+.455*(i+1.25)/(n-1+1.25)],90,{pet:i},0)
    }else if(c.n){
      const m=up?0:k, R=D/2
      for(let i=0;i<n;i++)if(i!==m){
        const h=Math.min(s.flap,.71*R)
        flap(i,up,w=>top(w,h,Math.min(w*.47,h*Math.max(Math.tan(pi/n),1/Math.tan(2*pi/n))+.45)),'ear',[done-.32,done-.16],92)
      }
      flap(m,up,w=>{
        const p=[[0,0],[w,0]]
        for(let j=1;j<n-1;j++){const v=p.at(-1);p.push([v[0]+w*Math.cos(2*pi*j/n),v[1]+w*Math.sin(2*pi*j/n)])}
        return p
      },'lid',[done-.18,done],90,{},Math.min(.25*sep,.005*L))
    }else if(lock){
      lockingEnd(up,done)
    }else if(c.type==='rsc'||c.type==='seal'){
      if(up&&c.open)continue
      for(let i=0;i<4;i++){
        const minor=i%2,seal=c.type==='seal'
        const h=seal?(minor?Math.min(L*.46,D*.67):.5*D+Math.min(s.flap/2,.4*D)):(!minor&&c.over&&i===0?D-allowance:!minor&&c.over?D:D/2)
        const delay=minor?.34:i===0?.235:.17
        flap(i,up,w=>seal?tab(w,h,3):top(w,h),minor?'ear':'lid',[done-delay,done-delay+.165])
      }
    }else if(c.type==='gable'&&up){
      const run=(D-s.t)/2,slope=Math.hypot(run,s.roof),a=Math.atan2(run,s.roof)/rad
      for(let i=0;i<4;i++)if(i%2){
        flap(i,up,w=>[[0,0],[w,0],[w/2,s.roof]],'gable',[0,1],0,{},0)
      }else{
        const f=flap(i,up,w=>top(w,slope),'lid',[.69,1],a)
        const g=child(f,f.xy([0,slope]),f.xy([L-sep,slope]),tab(L-sep,s.depth,8),'handle',[.74,1],-a)
        const ww=Math.min(.54*L,74),hh=Math.min(.46*s.depth,20)
        hole(g,rounded((L-sep-ww)/2,(s.depth-hh)/2,ww,hh,hh/2).map(g.xy))
      }
    }else{
      const i=up?(c.hang?2:0):c.straight?0:2
      major(i,up,done)
      // Keep a channel beside the receiving wall for the full tongue
      // thickness, including at the root before its rounded corners begin.
      for(let j of [1,3]){
        const left=up?j===(i+1)%4:j===(i+3)%4
        const a=left?allowance:2*allowance,b=3*allowance-a
        const x=starts[j],y=ys[j][up?0:1]
        const v=up?[x+a,y]:[x+D-a,y],z=up?[x+D-b,y]:[x+b,y]
        child(walls[j],v,z,tab(D-a-b,Math.min(D*.63,L*.455),Math.min(8,L*.08)),'ear',[done-.34,done-.2])
      }
      if(up&&c.hang){
        const f=flap(0,true,w=>tab(w,s.depth,6),'handle',[0,1],0)
        let ww=Math.min(.5*L,35),hh=Math.min(7,s.depth*.4)
        hole(f,rounded((L-sep-ww)/2,(s.depth-hh)/2,ww,hh,hh/2).map(f.xy))
      }
    }
  }
  return part
}
