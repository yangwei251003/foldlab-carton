import {engagement} from './engagement.js'

const fmt=(v,k=2)=>Number.isFinite(v)?v.toFixed(k):'—'
const sign=x=>Number.isFinite(x)?(Math.abs(x)<1e-7?'0.000':(x>0?'+':'−')+(Math.abs(x)<.0005?Math.abs(x).toExponential(1):fmt(Math.abs(x),3))):'—'

// Local physical coordinates rotated onto the slot axis. Both cut outlines
// and all three crossing markers use a common isotropic scale.
function detail(q,p,width){
  const [ox,oy]=p.O,dx=(p.mouth[0]-ox)/p.len,dy=(p.mouth[1]-oy)/p.len
  const span=Math.max(p.len,p.depth,...p.rails.map(r=>r.depth))
  const scale=302/Math.max(span,width*2),X=x=>44+x*scale
  const point=([x,y])=>[fmt(X((x-ox)*dx+(y-oy)*dy),4),fmt(103-((y-oy)*dx-(x-ox)*dy)*scale,4)].join(' ')
  const path=poly=>'M'+poly.map(point).join('L')+'Z'
  const m=X(p.len),c=X(p.depth),ink=p.passes?'#046c59':'#a84d0c'
  const dots=p.rails.map((r,i)=>r.hit?'<circle cx="'+X(r.depth)+'" cy="'+(103+(i?-.5:.5)*scale*width)+'" r="2.1" fill="#096b62" stroke="white" stroke-width=".8"/>':'').join('')
  function mark(x,y,text,color){
    const w=10+text.length*11,x0=Math.max(4,Math.min(386-w,x-w/2))
    return '<path d="M'+x+' 103V'+y+'" stroke="'+color+'" stroke-width="1.2" stroke-dasharray="3 2"/><rect x="'+x0+'" y="'+(y-11)+'" width="'+w+'" height="22" rx="4" fill="white" stroke="'+color+'" stroke-opacity=".35"/><text x="'+(x0+w/2)+'" y="'+(y+4.2)+'" text-anchor="middle" fill="'+color+'" font-size="12" font-weight="600">'+text+'</text>'
  }
  return '<svg viewBox="0 0 390 196" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="第 '+p.slot+' 瓣切口与第 '+p.mate+' 瓣外缘的闭盖投影">'+
    '<path d="'+path(q.outline)+'" fill="#4076cd" fill-opacity=".12" stroke="#315fb8" stroke-width="1.6"/>'+
    '<path d="'+path(p.target)+'" fill="#139579" fill-opacity=".13" stroke="#097768" stroke-width="1.5"/>'+
    '<path d="M20 103H372" stroke="#4b5971" stroke-dasharray="4 3"/>'+
    (p.cross?'<path d="M'+c+' 103H'+m+'" stroke="'+ink+'" stroke-width="2.5"/>'+mark(c,32,'C 交点',ink):'')+
    mark(m,165,'M 槽口','#315fb8')+mark(44,165,'O 锁点','#334257')+
    '<g stroke="white" stroke-width="1.2"><circle cx="44" cy="103" r="3.6" fill="#334257"/><circle cx="'+m+'" cy="103" r="4.1" fill="#315fb8"/>'+
    (p.cross?'<circle cx="'+c+'" cy="103" r="3" fill="'+ink+'"/>':'')+
    '</g>'+dots+'</svg>'
}

const css=`<style>
.lockReview{display:block;clear:both;color:#25354a;font:13px/1.6 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;margin:14px 0;min-width:0}
.lockReview .lrHead,.lockReview .lrLegend{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 13px}
.lockReview .lrHead{font-weight:650;justify-content:space-between;font-size:14px;margin:10px 0 6px}
.lockReview .lrLegend{font-size:12px;color:#536579;margin:3px 0 7px}
.lockReview .lrLegend span:before{content:"";display:inline-block;width:16px;height:0;border-top:2px solid;vertical-align:middle;margin-right:5px}
.lockReview .lrBlue{color:#315fb8}.lockReview .lrGreen{color:#066952}.lockReview .lrAmber{color:#98470f}
.lockReview .lrPlot{border:1px solid #d8e1ea;border-radius:7px;background:#fafcfe;overflow:hidden}
.lockReview svg{display:block;width:100%;max-width:487px;height:auto;overflow:hidden;margin:0 auto}
.lockReview .lrText{margin:7px 0;font-size:12px;color:#47586b;overflow-wrap:anywhere}
.lockReview table{border-collapse:collapse;table-layout:auto;width:100%;margin:7px 0 10px;font-size:12px;line-height:1.5}
.lockReview th,.lockReview td{border:0;border-bottom:1px solid #e0e6ec;text-align:right;padding:4px 5px}
.lockReview th{background:#f0f4f9;color:#42546c;font-weight:600}
.lockReview th:first-child,.lockReview td:first-child{text-align:left}
.lockReview .lrNote{padding:7px 10px;margin-top:10px;border-left:3px solid #bc732e;background:#fff8ef;color:#71401c;font-size:12px}
@media(max-width:460px){.lockReview th,.lockReview td{font-size:11px;padding:4px 1px}.lockReview .lrHead{font-size:13px}.lockReview .lrLegend{gap:3px 7px}}
@media print{.lockReview{break-inside:avoid-page;margin-top:3mm}.lockReview .lrText,.lockReview th,.lockReview td,.lockReview .lrNote{font-size:9pt}.lockReview svg{width:104mm}.lockReview tr{break-inside:avoid}.lockReview .lrPlot{break-inside:avoid}.lockReview td{padding:2px 5px}.lockReview .lrNote{border:1px solid #b18b67}}
</style>`

export function lockReview(m){
  const q=m.parts[0]?.pet
  if(!q)return ''
  const e=m.lock??engagement(m)
  if(!e?.pairs?.length)return ''
  const s=m.s,p=e.pairs[0],tint=ok=>ok?'lrGreen':'lrAmber'
  const rows=e.pairs.map(v=>'<tr><td>'+v.slot+' → '+v.mate+'</td><td>'+(v.cross?fmt(v.depth,3):'—')+'</td><td>'+(v.cross?sign(v.margin):'—')+'</td><td>'+(v.rails.every(r=>r.hit)?sign(v.railMargin):'—')+'</td><td class="'+tint(v.passes)+'">'+(v.passes?'跨边':'待调')+'</td></tr>').join('')
  return css+'<div class="lockReview">'+
    '<div class="lrHead"><span>花瓣闭盖投影 · 单位 mm</span><span class="'+tint(e.count===e.n)+'">跨边 '+e.count+' / '+e.n+' 对</span></div>'+
    '<div class="lrLegend"><span class="lrBlue">本瓣 '+p.slot+'</span><span class="lrGreen">前邻瓣 '+p.mate+'</span>槽轴转至水平，等比局部放大</div>'+
    '<div class="lrPlot">'+detail(q,p,s.slot)+'</div>'+
    '<div class="lrText">从锁点 O 沿槽轴朝槽口 M 测量，槽长 OM 为 '+fmt(p.len,3)+'。C 是射线离开前邻瓣的最外侧交点。两枚绿点标示槽壁延长线与前邻瓣外缘的交点。</div>'+
    '<table aria-label="各瓣闭合投影测量"><thead><tr><th>槽 → 邻</th><th>OC</th><th>轴余量</th><th>壁余量</th><th>投影</th></tr></thead><tbody>'+rows+'</tbody></table>'+
    '<div class="lrText">轴余量 = OM − OC。壁余量取两条平行槽壁中较小的剩余长度。三条测线均越过前邻瓣外缘才计为跨边。负数表示尚差的长度，缺少交点记为 —。</div>'+
    '<div class="lrText">顶边端点至 O 的定位线与顶边夹角 '+fmt(q.alpha,1)+'°，相邻瓣的平面转角 '+fmt(q.beta,1)+'°。切口轴角 '+fmt(s.angle,1)+'° 以过 O、平行顶边向右为零，朝瓣尖为正。O 距折线 '+fmt(q.R,3)+'。</div>'+
    '<div class="lrText">纸厚 '+fmt(s.t,3)+'，槽宽 '+fmt(s.slot,3)+'，单层名义间隙 '+sign(e.clearance)+'。投影叠层峰值采样 '+e.stack+' 层，顶面未覆盖面积 '+fmt(e.openArea,3)+' mm²。</div>'+
    '<div class="lrText">等厚刚片局部直槽模型的最小穿入夹角约 '+fmt(e.minTilt,1)+'°，由 2 × atan(纸厚 / 槽宽) 估算。该角描述穿入时两片纸的相对倾角，与刀版槽轴角分开。未计弯曲、压溃和刀缝偏差。</div>'+
    '<div class="lrNote">只核对理想折轴下的平面投影。'+(e.clearance<0?'槽宽小于纸厚，请先复核槽宽。':'')+'锁点重合、投影跨边都不能证明已锁紧。请用同批纸板试折，确认末瓣能穿入、松手后不脱锁，逐一检查槽根、翘盖和反复开启。</div></div>'
}
