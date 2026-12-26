import {pi,rad,round} from './catalog.js'
import {createPart,rect,arc} from './geometry.js'

import {addCrash} from './crash.js'
// A continuous, diagonally scored crown. Work from the nominal polygon
// first. The seam allowance shortens only the very last free edge.
export function twistPart(s,c,d,warn){
  const {L:S,D,H}=d,{n}=c,t=s.t,R=D/2-(c.auto?t:0),mid=S/2+(c.auto?t:0),seam=d.seam??t,edge=c.auto?H:H-t,G=s.glue,k=Math.floor(n/2)
  const delta=pi/n,beta=360/n,alpha=Math.atan2(R,mid)/rad
  const width=i=>i===n-1?S-seam:S,height=i=>c.auto||i===k?H:H-t
  const part=createPart('盒坯','tube',{L:S,D,H,x:k*S,w:S,n})
  const {add,child}=part,walls=[],auxFolds=[]
  const baseHeight=R+(n%2?R/Math.cos(delta):R)
  const crown=G*Math.tan(s.topAngle*rad),body=G*Math.tan(s.glueAngle*rad)
  if(!(crown>=0&&body>=0&&crown<R&&body<H-t))throw Error('糊口斜切超过花盖或筒身高度，请减小糊口角或宽度')
  if(G>=width(n-1)||G<=t)warn('糊口宽度须大于纸厚并小于末壁净宽。',true)
  // During gluing, the tip of the upper tab lands at (S-G,R-crown)
  // on the last panel. Its adhesive must not straddle the reverse fold.
  const glueClearance=(S-mid-G+crown*mid/R)*Math.sin(alpha*rad)
  if(glueClearance<=0)warn('上糊口压到末片反折斜线，请减小糊口宽度或增大上盖糊口倒角。',true)
  else if(glueClearance<t)warn('上糊口至末片反折斜线不足一层纸厚，需复核胶线和压痕净距。')
  if(S-seam<=mid)throw Error('末片太窄，无法保留名义顶边中点')
  function wall(i,prev){
    const x=i*S,w=width(i),h=height(i)
    const hinge=i>k?[[x,0],[x,edge]]:[[x+w,edge],[x+w,0]]
    walls[i]=add(rect(x,0,w,h),i===k?'front':i===0?'back':'side',
      prev?.idx,prev?hinge:null,prev?beta:0,[.025,.46],{wall:i})
  }
  wall(k)
  for(let i=k-1;i>=0;i--)wall(i,walls[i+1])
  for(let i=k+1;i<n;i++)wall(i,walls[i-1])

  // Split the side joint exactly at the crown hinge with a single open
  // knife. The upper tab moves with the triangular reverse fold.
  child(walls[0],[0,edge],[0,0],[[0,0],[edge,0],[edge,G],[body,G]],'glue',[.025,.46],beta+Math.atan2(t,G)/rad)
  part.slits=[[[0,0],[-G,0]]]
  for(let i=0;i<n;i++){
    const x=i*S,w=width(i)
    const split=c.auto&&i===n-1?mid-seam:mid
    const outline=[[0,0],[w,0],[w,R]],capRadius=c.cap?(w-split)/2:0
    if(capRadius){
      // Only decorate the free segment. Keep the shared score and
      // diagonal exactly where they are on the plain crown.
      const steps=2*Math.max(8,Math.ceil(pi/2*Math.sqrt(capRadius/.12)))
      outline.push(...arc(w-capRadius,R,capRadius,0,pi,steps).slice(1,-1))
    }
    outline.push([split,R])
    const panel=child(walls[i],[x,0],[x+w,0],outline,
      'twist',c.auto?[.81,1]:[.56,.98],90,{ring:i,w,mid:split,capRadius})
    const a=panel.p[0],m=panel.p.at(-1),b=panel.xy([0,R])
    const gusset=add([a,m,b],'gusset',panel.idx,[m,a],-180,c.auto?[.81,1]:[.55,.98],{ring:i,w,mid:split,xy:panel.xy})
    if(i===0){
      child(gusset,a,b,[[0,0],[R,0],[R-crown,G],[0,G]],'glue',[.025,.98],180,
        {topGlue:true,tubeAngle:beta})
    }else{
      // This edge closes a cycle. It must appear on the die even
      // though the animation tree uses the diagonal as its parent.
      auxFolds.push({axis:[a,b],deg:180,role:'gusset',idx:gusset.idx})
    }
  }

  if(c.auto){
    part.auxFolds=auxFolds
    part.folds.push(...auxFolds.map(f=>f.axis))
    part.dims={x:[-G,0,S,2*S,3*S,4*S-seam],y:[-R,0,H]}
    part.twist={n,S,R,mid,alpha,beta,diag:Math.hypot(mid,R),baseHeight:S/2+(d.autoBite??s.bite),glueClearance,seam,round:true}
    part.fit=[
      '内转制造每边加 '+round(d.side)+' mm，高加 '+round(d.high)+' mm，末壁独立减 '+round(seam)+' mm。外转制造扣 '+round(d.out)+' mm。'+(d.observed?'采用样本厚度档位。':'自定或估算档位，需试切。'),
      '旋盖定位高 '+round(R)+' mm，斜线水平投影 '+round(mid)+' mm，夹角 '+round(alpha)+'°。圆瓣半径 '+round(R/2)+' mm，末片斜线投影 '+round(mid-seam)+' mm，夹角 '+round(Math.atan2(R,mid-seam)/rad)+'°。',
      '反压四条斜线，糊侧缝与两组底翼。花瓣依靠旋叠与回弹保持，无独立插槽。先检验收紧与反复开合。']
    addCrash(part,s,c,d,walls,warn)
    return part
  }
  // The floor uses a complete regular polygon. For odd n the opposite
  // extreme is a vertex; even n has a full parallel opposite edge.
  const floor=[[0,0],[S,0]]
  for(let j=1;j<n-1;j++){
    const [u,v]=floor.at(-1)
    floor.push([u+S*Math.cos(2*j*delta),v+S*Math.sin(2*j*delta)])
  }
  child(walls[k],[(k+1)*S,H],[k*S,H],floor,'lid',[.535,.715])

  // In the folded plane, adjacent wings clear the vertex bisector.
  // On the flat sheet, wings beside the full floor must ALSO clear its
  // slant. Bottom local +u runs towards the left on the sheet.
  const margin=(s.gap+t)/2,bevel=Math.tan(delta)
  const side=Math.max(bevel,1/Math.tan(2*delta)),tip=2*t+s.gap
  const wings=[]
  for(let i=0;i<n;i++)if(i!==k){
    wings.push({i,w:width(i)-2*margin,left:i===k-1?side:bevel,right:i===k+1?side:bevel})
  }
  const wingMax=Math.min(R-t,...wings.map(({w,left,right})=>(w-tip)/(left+right)))
  if(wingMax<=tip)throw Error('底翼切角及糊合净边不足，请增加边长或减小纸厚、间隙')
  // Keep invalid settings inspectable, but never export a clipped job.
  const wing=Math.min(wingMax,Math.max(tip,s.flap))
  if(wing!==s.flap)warn('底翼长超出当前试样范围 '+round(tip)+'–'+round(wingMax)+' mm，预览按 '+round(wing)+' mm 限缩，请调整后出图。',true)
  for(const {i,w,left,right} of wings){
    const x=i*S+margin
    child(walls[i],[x+w,H-t],[x,H-t],[[0,0],[w,0],[w-right*wing,wing],[left*wing,wing]],
      'ear',[.365,.54])
  }
  part.auxFolds=auxFolds
  part.folds.push(...auxFolds.map(f=>f.axis))
  part.dims={x:[-G,...walls.map((_,i)=>i*S),n*S-t],y:[-R,0,H,H-t+wing]}
  part.twist={n,S,R,alpha,beta,diag:Math.hypot(S/2,R),baseHeight,wing,wingMax,glueClearance,seam:t,round:!!c.cap}
  part.fit=[
    '定位高 '+round(R)+' mm，名义边长 '+round(S)+' mm，末壁减一层纸厚至 '+round(S-t)+' mm。',
    '斜线从左下至名义顶中，长 '+round(part.twist.diag)+' mm，与盖根夹角 '+round(alpha)+'°。竖棱通顶，斜线反压。',
    '花盖糊口角 '+round(s.topAngle)+'°，筒身糊口角 '+round(s.glueAngle)+'°，交界横向单刀 '+round(G)+' mm。上糊口距末片斜线 '+round(glueClearance)+' mm。',
    '底盖全高 '+round(baseHeight)+' mm，短翼长 '+round(wing)+' mm，底翼折轴上移 '+round(t)+' mm。试糊并检查底部承重。',
    '先预折斜线，粘合两段侧缝，再试收花盖。用实纸检查末片叠厚、反折爆线及中心回弹。'
  ]
  if(c.cap)part.fit.push('装饰瓣为半圆，常规片半径 '+round(S/4)+' mm，末片半径 '+round(S/4-t/2)+' mm，底盖需糊合。')
  return part
}
