import C from 'clipper-lib'
import {pi,round} from './catalog.js'
import {arc,area,bounds,offset,rect,union} from './geometry.js'

// Use the same 0.0001 mm grid as the die-line union.
function overlap(a,b){
  const scale=10000,task=new C.Clipper(),result=[]
  for(const [path,kind] of [[a,C.PolyType.ptSubject],[b,C.PolyType.ptClip]]){
    const p=path.map(([u,v])=>({X:Math.round(u*scale),Y:Math.round(v*scale)}))
    task.AddPath(p,kind,true)
  }
  task.Execute(C.ClipType.ctIntersection,result,C.PolyFillType.pftNonZero,C.PolyFillType.pftNonZero)
  return result.map(line=>line.map(({X,Y})=>[X/scale,Y/scale]))
}
const total=paths=>Math.abs(paths.reduce((sum,p)=>sum+area(p),0))
const swap=([u,v])=>[v,u]
function straightTip(path,depth){
  const xs=path.filter(p=>Math.abs(p[1]-depth)<.00011).map(p=>p[0])
  return xs.length>1?Math.max(...xs)-Math.min(...xs):0
}

// Each pair is drawn about its common bottom corner, in millimetres.
// Major u points left, short u points right and both v point down.
// [u,v] on the glued tab coincides with [v,u] on the short flap.
export function addCrash(part,s,c,d,walls,warn){
  const {L,D,H}=d,t=s.t,g=s.gap,R=D/2,Q=L/2
  if(walls.length!==4||L<D-1e-7)throw Error('自动底要求长边不小于宽边，请调换长宽或增加长边')
  const issues=[]
  const report=(text,bad=true)=>{issues.push({text,bad});warn(text,bad)}
  const relief=t+g,tipLimit=2*t+g,radius=Math.min(3,R*.06)
  const tabTrim=Math.max(relief,R*.025),outerTrim=g+Math.max(t,.06*R)
  const minBite=tipLimit,maxBite=R-relief-tipLimit-Math.max(tabTrim+radius,outerTrim)
  if(!(g>0&&t>0&&minBite<maxBite&&Number.isFinite(s.bite)))throw Error('纸厚、避让及锁齿所需空间超过半宽，请加宽盒底或减小间隙')
  const requested=d.autoBite??s.bite,bite=Math.max(minBite,Math.min(maxBite,requested)),depth=R+bite
  if(bite!==requested)report('当前锁底搭接深试算范围 '+round(minBite)+'–'+round(maxBite)+' mm，预览按 '+round(bite)+' mm 示意，请调回范围再出图。')
  if(depth+t>=H)report('预糊压平时锁底翼将顶到上盖折轴，请增加盒高或减小搭接深。')

  // At internal wall angle phi the two major wings can intersect only
  // at v=R(1+cos(phi)), u0+u2=L+2(v-R). Keep 2*relief free between
  // them above v=R. The tab hinge is u=v. Its tooth stays at u+v<D.
  const main=[[g,0],[L-g,0],[L-outerTrim,depth],[Q+bite+relief,depth],
    [Q+relief,R],[R,R],[g,g]]
  const tab=[[g,g],[R,R],[R-relief,R],[R-bite-relief,depth],
    ...arc(tabTrim+radius,depth-radius,radius,pi/2,pi),[tabTrim,tabTrim+relief]]
  const reverse=p=>p.map(([u,v])=>[L-u,D-v])
  const contact=overlap(main,reverse(tab))
  const toothWidth=Math.min(straightTip(main,depth),straightTip(tab,depth))
  const lockWidth=Math.max(0,...contact.map(p=>straightTip(p,depth)))
  const minWidth=Math.min(toothWidth,lockWidth)
  const actualBite=contact.length?Math.max(0,bounds(contact).b-R):0
  if(minWidth<tipLimit-.00011||actualBite<bite-.00011)report('锁齿露空或对面承接宽度不足，请减小搭接深、纸厚或避让。')

  const glueInset=Math.max(1.5,2*t+g),glueZones=[],pairs=[]
  const footprint=[main,tab,reverse(main),reverse(tab)]
  const mainWidth=L-2*g
  part.auxFolds??=[]
  for(let pair=0;pair<2;pair++){
    const i=pair*2,X=pair?2*L+D:L,w=bounds([walls[i+1].p]).w
    const left=([u,v])=>[X-u,H+v],right=([u,v])=>[X+u,H+v]
    // Distance from the adjacent main wall is proportional to
    // u - v*cos(phi)/(1+cos(phi)). The limiting slope is 1/2 as
    // the carton starts opening from flat. A gentler bevel pierces it.
    const upper=[[g,0],[w-g,0],[w-g-R,R],[g+.5*R,R]]
    if(upper[2][0]-upper[3][0]<tipLimit)throw Error('短翼端部净宽不足，请增加侧宽或减小避让')
    const bond=overlap(tab,upper.map(swap))
    const zone=offset(bond,-glueInset).sort((a,b)=>Math.abs(area(b))-Math.abs(area(a)))[0]||[]
    if(zone.length<3)report('第 '+(pair+1)+' 组预糊区内缩后为空，需放大盒底。')
    const sheet=zone.map(left),mate=zone.map(p=>right(swap(p)))
    const major=part.add(main.map(left),'lid',walls[i].idx,[left(main[0]),left(main[1])],90,[0,.18],
      {auto:'main',pair,wall:i,xy:left})
    const axis=[left(tab[0]),left(tab[1])]
    const fold=part.add(tab.map(left),'glue',major.idx,axis,0,[.18,.29],
      {auto:'tab',pair,wall:i,xy:left,glueZone:sheet})
    // Scored and reversed during pre-gluing, then coplanar again.
    part.folds.push(axis)
    part.auxFolds.push({axis,deg:0,role:'glue',idx:fold.idx})
    const minor=part.add(upper.map(right),'ear',walls[i+1].idx,[right(upper[1]),right(upper[0])],90,[0,.18],
      {auto:'short',pair,wall:i+1,xy:right})
    glueZones.push(sheet)
    pairs.push({main:major.idx,tab:fold.idx,short:minor.idx,zone:sheet,mate,glueArea:Math.abs(area(zone))})
    footprint.push(pair?reverse(upper.map(swap)):upper.map(swap))
  }

  const geo={R,depth,bite,gap:g,relief,angle:45,mainWidth,shortDepth:R,minBite,maxBite,glueInset}
  const glueArea=pairs.reduce((v,p)=>v+p.glueArea,0)
  const closed=union(footprint)
  const openArea=Math.max(0,L*D-total(closed))
  const inner=rect(relief,relief,L-2*relief,D-2*relief)
  const innerVoid=Math.max(0,total(union([...footprint,inner]))-total(closed))
  if(innerVoid>.02)report('自动底中心区域仍有漏空，请复核纸厚、避让和齿形。')
  part.crash={geo,pairs,glueZones,glueArea,minWidth,lockWidth,toothWidth,actualBite,
    contactArea:2*total(contact),openArea,innerVoid,issues}
  part.fit??=[]
  part.fit.push(
    '自动底主翼净宽 '+round(mainWidth)+' mm，主翼深 '+round(depth)+' mm，短翼深 '+round(R)+' mm，反折线 45°。',
    '搭接深 '+round(actualBite)+' mm，锁齿端部与承接段最窄 '+round(minWidth)+' mm，两组咬合投影合计 '+round(part.crash.contactArea,1)+' mm²。',
    '两组粘接区按片间交集内缩 '+round(glueInset)+' mm，合计 '+round(glueArea,1)+' mm²。反折片背面上胶，短翼印面对应处留白并避膜，胶线避开斜压痕。',
    '先预折两组底翼及反折片，依标记粘至相邻短翼，压平固化后撑开。试样须核对脱扣、漏底、胶层剥离和实物承重。')
  if(part.dims)part.dims.y.push(H,H+R,H+depth)
  return part.crash
}
