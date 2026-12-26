import {crownFigure} from './crown-fit.js'
import {lockReview} from './lock-review.js'
import {zipSync,strToU8} from 'fflate'
import {round} from './catalog.js'
import {esc,xml,line,svg,artwork,diagram,petalFigure} from './drawing.js'
import {faceNames,lockError} from './kinematics.js'
export function dxf(p){
  let output='',handle=256
  function g(...seq){output+=seq.join('\r\n')+'\r\n'}
  g(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,9,'$MEASUREMENT',70,1,0,'ENDSEC')
  g(0,'SECTION',2,'TABLES',0,'TABLE',2,'LTYPE',5,'5',330,'0',100,'AcDbSymbolTable',70,1,0,'LTYPE',5,'14',330,'5',100,'AcDbSymbolTableRecord',100,'AcDbLinetypeTableRecord',2,'CONTINUOUS',70,0,3,'Solid line',72,65,73,0,40,0,0,'ENDTAB')
  g(0,'TABLE',2,'LAYER',5,'2',330,'0',100,'AcDbSymbolTable',70,3)
  for(const [name,color] of [['0',7],['CUT',5],['CREASE',1]])g(0,'LAYER',5,(32+color).toString(16).toUpperCase(),330,'2',100,'AcDbSymbolTableRecord',100,'AcDbLayerTableRecord',2,name,70,0,62,color,6,'CONTINUOUS')
  g(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES')
  for(let layer of ['CUT','CREASE'])for(let poly of layer==='CUT'?p.cut.concat(p.slits||[]):p.folds){
    g(0,'LWPOLYLINE',5,(handle++).toString(16).toUpperCase(),100,'AcDbEntity',8,layer,100,'AcDbPolyline',90,poly.length,70,layer==='CUT'&&poly.length>2?1:0)
    for(let [x,y] of poly)g(10,round(x-p.b.x,5),20,round(p.b.b-y,5))
  }
  g(0,'ENDSEC',0,'EOF')
  return output
}
// PDF uses points. Stream paths stay in mm until the page CTM is set.
export function pdf(parts,tile=false){
  const unit=72/25.4,N=x=>round(x,5)
  const objects=['<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs [3 0 R 4 0 R] /D << /Name (FoldLab) /Order [3 0 R 4 0 R] /ON [3 0 R 4 0 R] >> >> >>','',
    '<< /Type /OCG /Name (CUT) >>','<< /Type /OCG /Name (CREASE) >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  const pages=[]
  for(const [no,p] of parts.entries()){
    const b=p.b
    const cols=tile?Math.max(1,Math.ceil((b.w-6)/180)):1,rows=tile?Math.max(1,Math.ceil((b.h-6)/260)):1
    const sheetW=tile?210:b.w+20,sheetH=tile?297:b.h+20
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const x0=tile?12:10,y0=tile?15:10
      const X=x=>N(x-b.x+x0-i*180),Y=y=>N(sheetH-y0-(y-b.y)+j*260)
      let data='q '+unit+' 0 0 '+unit+' 0 0 cm\n0.13 w 1 J 1 j\n'
      if(tile){
        const label='FoldLab   |   Part '+(no+1)+'    Row '+(j+1)+'/'+rows+'    Col '+(i+1)+'/'+cols+'   |   Print at 100%    |    6 mm overlap    |    test 100 mm'
        data+='BT /F1 3.1 Tf 12 288 Td ('+label+') Tj ET\n0 G 12 10 m 112 10 l 12 9 m 12 11 l 112 9 m 112 11 l S\n'
        for(const x of [15,195])for(const y of [19,279])data+=(x-2)+' '+y+' m '+(x+2)+' '+y+' l '+x+' '+(y-2)+' m '+x+' '+(y+2)+' l S\n'
        data+='12 16 186 266 re W n\n'
      }
      for(let k=0;k<2;k++){
        data+=k?'/OC /CR BDC\n1 0 0 RG '+(tile?'[2 1] 0 d':'')+'\n':'/OC /CT BDC\n0 0 1 RG\n'
        for(const poly of k?p.folds:p.cut.concat(p.slits||[])){
          data+=poly.map(([x,y],i)=>X(x)+' '+Y(y)+(i?' l':' m')).join('\n')+(k||poly.length===2?' S\n':' h S\n')
        }
        data+='EMC\n'
      }
      data+='Q\n'
      const id=objects.length+1
      objects.push('<< /Length '+data.length+' >>\nstream\n'+data+'endstream')
      pages.push((id+1)+' 0 R')
      objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+N(sheetW*unit)+' '+N(sheetH*unit)+'] /Resources << /Properties << /CT 3 0 R /CR 4 0 R >> /Font << /F1 5 0 R >> >> /Contents '+id+' 0 R >>')
    }
  }
  objects[1]='<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.join(' ')+'] >>'
  let out='%PDF-1.6\n',xref='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n'
  objects.forEach((obj,i)=>{xref+=String(out.length).padStart(10,'0')+' 00000 n \n';out+=(i+1)+' 0 obj\n'+obj+'\nendobj\n'})
  const pos=out.length
  return out+xref+'trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+pos+'\n%%EOF\n'
}
export const json=s=>JSON.stringify({app:'FoldLab',version:3,settings:s},null,2)
const basis={make:'制造尺寸',inner:'内尺寸估算',outer:'外尺寸估算'}
export const dimText=arr=>arr.map(x=>round(x,2)).join(' × ')
export const results={pending:'未试样',pop:'撑开脱扣',peel:'剥胶',jam:'卡底',hold:'暂时挂住',pass:'手工试锁通过',loose:'松脱',tear:'槽根开裂',tight:'插入困难'}
export const finishes={ink:'普通印色',foil:'局部烫金',uv:'局部光油',emboss:'压凸'}
export const films={paper:'原纸',matte:'哑膜',gloss:'亮膜'}
export function fitNotes(m){
 const rows=m.parts.flatMap(p=>(p.fit||[]).map(r=>'<li>'+esc(p.name)+'　'+esc(r)+'</li>'))
 return (m.d.clear?'<p>扣除局部叠层后的保守净空约 <b>'+dimText(m.d.clear)+'</b> mm，异形产品请复测。</p>':'')+(rows.length?'<h3>结构补偿与避让</h3><ul>'+rows.join('')+'</ul>':'')
}
export function record(m){
 const s=m.s
 if(m.c.auto)return '<h3>白样试验记录</h3><p>上盖　'+(results[s.trial]||results.pending)+'　开合 '+(s.cycles||'____')+' 次　底部　'+(results[s.bottomTrial]||results.pending)+'　静载 '+(s.loadG||'____')+' g × '+(s.holdMin||'____')+' min</p><p>纸批、纹向、实测净空与变形　'+(esc(s.testNote)||'___________________________')+'</p><p>分别检查空载撑开、装入、搬运和静载。记录为人工输入，未验证材料强度或跌落性能。</p>'
 return '<h3>实纸试锁记录</h3><p>手工记录　'+(results[s.trial]||results.pending)+'　实测槽宽 '+(s.measuredSlot||'____')+' mm　开合 '+(s.cycles||'____')+' 次</p><p>纸批、纹向、拉脱力及现象　'+(esc(s.testNote)||'______________________________________')+'</p>'
}
export function spec(m){
  const {s,d,c,parts}=m,q=parts[0].pet
  return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>FoldLab · '+esc(s.title)+'</title><style>body{margin:34px auto;max-width:850px;font:14px/1.68 "Microsoft YaHei",sans-serif;color:#243041;padding:0 24px}h1{font-size:25px;margin:8px 0}h2{font-size:18px}small,b{color:#2357bf}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccd5e0;padding:7px;text-align:left}svg.drawing{width:100%;height:auto;max-height:158mm}svg.petdraw{width:72mm;float:right}section{clear:both;break-before:page}li{margin:5px 0}footer{border-top:1px solid #bbb;margin-top:18px;padding-top:15px}</style><body><small>FOLDLAB　/　结构打样工单　·　单位 mm</small><h1>'+esc(s.title)+'</h1>'+
   '<b>'+c.id+'　'+c.name+'　/　'+basis[s.basis]+'　/　'+(m.blocked?'待修改':'待白样确认')+'</b><p>'+c.note+'</p>'+
   '<table><tr><th>'+(c.n?'边长 × 2 倍内切半径 × 高':'长 × 宽 × 高')+'</th><th>压痕中心距</th><th>估计内尺寸</th><th>估计外尺寸</th></tr><tr><td>主坯基准</td><td>'+dimText(d.make)+'</td><td>'+dimText(d.inner)+'</td><td>'+dimText(d.outer)+'</td></tr></table>'+
   '<p>实测纸厚输入 '+s.t+'　换算系数 '+s.comp+'　出血 '+s.bleed+'　安全边距 '+s.safe+'　纸张 '+s.stockW+' × '+s.stockH+'　数量 '+s.qty+'</p>'+
   fitNotes(m)+'<p>效果预览　'+esc(films[s.coating]||'原纸')+' · '+esc(finishes[s.finish]||'印色')+'。包内如有 spot-reference，白色区域为拟加工部位，供对位参考。另行制作矢量专版、核对套准与最细线宽。</p>'+
   (q?petalFigure(parts[0],s)+'<h2>锁点与切口</h2><p>定位角 '+q.alpha+'°，相邻盖片的平面旋转角 '+q.beta+'°。锁点至折线 '+round(q.R)+'，锁点到槽口中心 '+round(q.len)+'，槽宽 '+s.slot+'，根部半径 '+round(s.slot/2)+'，槽轴与顶边平行线夹角 '+s.angle+'°。理论对心误差 '+round(lockError(m),5)+'。切口为本项目试样参数，请用实际纸张做松、中、紧三档验证。</p>':'')+
   (parts[0].roll?'<p>卷边桥宽 '+round(parts[0].roll.span,2)+'，舌宽 '+round(parts[0].roll.tabWidth,2)+'，底槽 '+dimText([parts[0].roll.slotLength,parts[0].roll.slotWidth])+'，共四处。请核对窄槽清废和锁舌凸出量。</p>':'')+
   '<h2>试样与复核</h2><ul>'+m.issues.map(x=>'<li>'+esc(x.text)+'</li>').join('')+
   '<li>结构 SVG、DXF、原尺寸 PDF 皆为 1∶1，蓝 CUT、红 CREASE，先按图层分配刀具。坐标 CSV 与 DXF 原点同在坯料外接框左下角，CSV 折入角为动画终点参考值，PDF 每边留 10 mm，SVG 留 1 mm。</li>'+
   '<li>A4 白样按实际大小打印，先量 100 mm 线段。按行列对齐十字，重叠 6 mm。先压痕再切蓝线，分件试折，实装检查开合、叠厚和回弹。</li>'+
   '<li>通用尺寸估算按单层中面简化，异形盒和多层处另量净空。对齐纸纹、楞向，复核压痕线厚和底模槽宽。结构线不印刷，RGB 效果稿不作印刷分色文件。</li>'+
   '<li>量产前由制版厂确认刀缝补偿、糊口留白、出血、排废和搭桥，先签实物白样再开刀模。</li></ul>'+
   '<footer>纸张批次 __________　纹向 ______　样件内尺 ______________　复核 __________　日期 __________</footer>'+
   (c.auto?'<section><h2>自动底工序</h2><p>从印面看，橙色为反折片背面上胶位置，青色为短翼印面留白位置。查看背面胶位图时沿竖轴翻纸。上胶图不作刀线。两条底部斜压线在压平时反折，撑底后回到 0°。</p>'+record(m)+(m.crown?crownFigure(m):'')+'</section>':'')+
   (m.lock?'<section>'+lockReview(m)+record(m)+'</section>':'')+
   parts.map((p,i)=>'<section><small>PART 0'+(i+1)+'　/　标注稿仅供核对</small><h2>'+p.name+'　'+dimText([p.b.w,p.b.h])+' mm</h2>'+diagram(p,s,{safe:true})+
   '<p>蓝色实线裁切，红色虚线压痕，绿色出血，紫色安全线，斜纹标出糊耳。</p><p>净用纸 '+round(p.netArea/1e6,5)+' m²　刀线 '+round(p.knife,2)+' mm　压线 '+round(p.crease,2)+' mm</p>'+
   '<p>矩形单向试排 '+p.nest.nx+' × '+p.nest.ny+'，'+(p.nest.rot?'转 90°':'原方向')+'，'+(p.nest.count?'每张 '+p.nest.count+' 件，最少 '+p.nest.sheets+' 张（未计损耗）':'当前纸张放不下')+'。</p></section>').join('')+'</body></html>'
}
export function coordinates(p){
  const rows=[['图层','轮廓编号','线段序号','起点X_mm','起点Y_mm','终点X_mm','终点Y_mm','长度_mm','折入角_deg','连接面']]
  function segment(layer,k,i,[x,y],[u,v],f){
    rows.push([layer,k+1,i+1,round(x-p.b.x,5),round(p.b.b-y,5),round(u-p.b.x,5),round(p.b.b-v,5),round(Math.hypot(u-x,v-y),5),f?round(f.deg,3):'',f?(p.faces[f.idx]?.auto==='tab'?'底反折片 预糊阶段反折180°':faceNames[f.role])+' '+(f.idx+1):''])
  }
  p.cut.forEach((path,k)=>path.forEach((a,i)=>segment('CUT',k,i,a,path[(i+1)%path.length])))
  ;(p.slits||[]).forEach((path,i)=>segment('CUT',p.cut.length+i,0,...path))
  p.faces.filter(f=>f.axis&&f.deg).concat(p.auxFolds||[]).forEach((f,i)=>segment('CREASE',i,0,...f.axis,f))
  return '\uFEFF'+rows.map(row=>row.join(',')).join('\r\n')
}
export function packet(m,proofs=[],png=null,masks=[]){
  if(m.blocked)throw Error('请先处理结构冲突')
  const out={'project.fold.json':strToU8(json(m.s)),'read-first.html':strToU8(spec(m)),'die-1to1.pdf':strToU8(pdf(m.parts)),'sample-A4.pdf':strToU8(pdf(m.parts,true))}
  m.parts.forEach((p,i)=>{
    const root=m.c.id+'-0'+(i+1)
    out[root+'-die.svg']=strToU8(svg(p));out[root+'-die.dxf']=strToU8(dxf(p))
    out[root+'-coordinates.csv']=strToU8(coordinates(p))
    out[root+'-dimensions.svg']=strToU8(diagram(p,m.s,{safe:true}))
    if(p.crash){
      for(const back of [false,true]){
        const b=p.b,xf=back?'translate('+round(b.x+b.r,5)+' 0) scale(-1 1)':'translate(0 0)'
        const zones=p.crash.pairs.map(q=>back?q.zone:q.mate)
        const body='<g transform="'+xf+'"><path fill="none" stroke="#a7acba" stroke-width=".18" d="'+p.cut.map(v=>line(v)).join('')+'"/><path fill="'+(back?'#e8a745':'#40bdaa')+'" id="'+(back?'BACK_APPLY':'FRONT_KNOCKOUT')+'" d="'+zones.map(v=>line(v)).join('')+'"/></g>'
        out[root+(back?'-glue-back.svg':'-knockout-front.svg')]=strToU8(xml(b.w+2,b.h+2,[b.x-1,b.y-1,b.w+2,b.h+2],body))
      }
    }
    if(masks[i])out[root+'-spot-reference.png']=masks[i]
    if(proofs[i])out[root+'-proof-RGB.svg']=strToU8(artwork(p,m.s,proofs[i]))
  })
  if(png)out['preview.png']=png
  return zipSync(out,{level:5})
}
