import {pi,rad} from './catalog.js'
import {createPart,rect,rounded,tab,top,tongue,petal} from './geometry.js'
export function tubePart(s,c,d,asWrap=false){
  const {L,D,H}=d, n=asWrap?4:c.n||4
  const widths=Array.from({length:n},(_,i)=>i%2===0||c.n&&!asWrap?L:D)
  const starts=widths.map((_,i)=>widths.slice(0,i).reduce((a,b)=>a+b,0))
  const k=asWrap?0:Math.floor(n/2)
  const part=createPart(asWrap?'外套':'盒坯',asWrap?'wrap':'tube',{L,D,H,x:starts[k],w:widths[k],n})
  const {child,hole,add}=part
  const walls=[]
  function wall(i,prev){
    let x=starts[i],w=widths[i],a=i>k?[[x,0],[x,H]]:[[x+w,H],[x+w,0]]
    let role=i===k?'front':i===0?'back':'side'
    const f=walls[i]=add(rect(x,0,w,H),role,prev?.idx,prev?a:null,prev?360/n:0,[.025,.46],{wall:i})
    if(!asWrap&&c.win&&i===k){
      let ww=w*s.window/100,hh=H*s.window/100
      hole(f,rounded(x+(w-ww)/2,(H-hh)/2,ww,hh,Math.min(8,w*.11)))
    }
    if(!asWrap&&c.handle&&i%2){
      const ww=Math.min(w*.58,91),hh=Math.min(27,H*.17)
      hole(f,rounded(x+(w-ww)/2,H*.23,ww,hh,hh/2))
    }
  }
  wall(k);for(let i=k-1;i>=0;i--)wall(i,walls[i+1]);for(let i=k+1;i<n;i++)wall(i,walls[i-1])
  child(walls[0],[0,H],[0,0],top(H,s.glue,Math.min(.22*s.glue,.18*H)),'glue',[0,.26],360/n+1.4)
  part.dims={x:[-s.glue,...starts,starts.at(-1)+widths.at(-1)],y:[0,H]}
  if(asWrap||c.type==='sleeve')return part
  const sep=Math.min(.13*Math.min(L,D),Math.max(.65,s.t+s.gap))
  function flap(i,up,shape,role,timing,deg=90,extras={},clear=sep/2){
    const x=starts[i],w=widths[i],y=up?0:H
    const a=[up?x+clear:x+w-clear,y],b=[up?x+w-clear:x+clear,y]
    return child(walls[i],a,b,shape(w-2*clear),role,timing,deg,extras)
  }
  function major(i,up,done){
    const h=D, size=L-sep
    const main=flap(i,up,w=>top(w,h),'lid',[done-.23,done])
    child(main,main.xy([0,h]),main.xy([size,h]),tongue(size,s.tongue),'tongue',[done-.27,done-.07],94)
  }
  for(let up of [false,true]){
    let done=up?1:.715
    if(!up&&s.coupon)continue
    if(c.type==='flower'&&up){
      const pet=part.pet=petal(s,L,n)
      for(let i=0;i<n;i++)flap(i,true,()=>pet.outline,'petal',[.55+.115*i/n,.94+.06*i/(n-1)],90,{pet:i},0)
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
    }else if(c.type==='rsc'||c.type==='seal'){
      if(up&&c.open)continue
      for(let i=0;i<4;i++){
        const minor=i%2,seal=c.type==='seal'
        const h=seal?(minor?Math.min(L*.46,D*.67):.5*D+Math.min(s.flap/2,.4*D)):(!minor&&c.over?D:D/2)
        const delay=minor?.34:i===0?.235:.17
        flap(i,up,w=>seal?tab(w,h,3):top(w,h),minor?'ear':'lid',[done-delay,done-delay+.165],minor?91:i===0&&(c.over||seal)?90.6:90)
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
      for(let j of [1,3])flap(j,up,w=>tab(w,Math.min(D*.63,L*.455),Math.min(8,L*.08)),'ear',[done-.34,done-.2],92)
      if(up&&c.hang){
        const f=flap(0,true,w=>tab(w,s.depth,6),'handle',[0,1],0)
        let ww=Math.min(.5*L,35),hh=Math.min(7,s.depth*.4)
        hole(f,rounded((L-sep-ww)/2,(s.depth-hh)/2,ww,hh,hh/2).map(f.xy))
      }
    }
  }
  return part
}
