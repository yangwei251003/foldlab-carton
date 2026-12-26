import {limits,round,rad} from './catalog.js'
import {esc,petalFigure} from './drawing.js'
import {papers,palette} from './print.js'
import {lockReview} from './lock-review.js'
import {dimText,fitNotes,record,results,finishes,films} from './export.js'
import {lockError} from './kinematics.js'
const group=(title,html,unit='')=>'<div class="group"><h3>'+title+'<small>'+unit+'</small></h3>'+html+'</div>'
export const icon=name=>'<i data-i="'+name+'"></i>'
const pair=(...html)=>'<div class="pair">'+html.join('')+'</div>'
const hint=html=>'<div class="hint">'+html+'</div>'
const p=text=>'<p>'+text+'</p>'
const label=(text,html,cls='row')=>'<label class="'+cls+'">'+text+html+'</label>'
export function range(key,v,min,max,step=1,cls='data-k'){
 return '<input aria-label="'+key+'" '+cls+'="'+key+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" style="--val:'+100*(v-min)/(max-min)+'%">'
}
const select=(name,key,opts,v)=>label(name,'<select data-k="'+key+'">'+Object.entries(opts).map(([k,t])=>'<option value="'+k+'" '+(k===String(v)?'selected':'')+'>'+t+'</option>').join('')+'</select>')
const angleNames={make:'制造尺寸',inner:'内尺寸',outer:'外尺寸'}
export function fields(tab,m,index){
 const {s,c,d,parts}=m,q=parts[0].pet,part=parts[index]
 const num=(k,step=1,unit='mm')=>'<span class="field"><input aria-label="'+k+'" type="number" step="'+step+'" data-k="'+k+'" min="'+limits[k][0]+'" max="'+limits[k][1]+'" value="'+round(s[k],4)+'"><span>'+unit+'</span></span>'
 const short=(title,k,step,unit)=>label(title,num(k,step,unit),'')
 const one=(title,k,step,unit)=>label(title,num(k,step,unit))
 const slide=(title,k,step=1,unit='mm',min=limits[k][0],max=limits[k][1])=>'<div class="slide"><label>'+title+'</label>'+num(k,step,unit)+range(k,s[k],min,max,step)+'</div>'
 const color=(title,k)=>label(title,'<b style="font:12px Consolas">'+s[k].toUpperCase()+'</b><input aria-label="'+title+'" type="color" value="'+s[k]+'" data-k="'+k+'">')
 const text=(title,k)=>label(title,'<input type="text" maxlength="32" value="'+esc(s[k])+'" data-k="'+k+'">')
 let h=''
 if(tab==='size'){
   h+=group('基本尺寸',select('尺寸基准','basis',angleNames,s.basis)+pair(short(c.n?'边长 S':'长 L','L',.5),...c.n?[]:[short('宽 W','D',.5)],short('高 H','H',.5))+one('纸张厚度','t',.05)+
     (c.n?'<p>正'+c.n+'边形　内切圆直径 '+round(d.D,2)+' mm</p>':''),'mm')
   if(q){
     h+=group('花瓣啮合','<div id="pet" data-do="pet" title="放大查看构造">'+petalFigure(part,s)+icon('arrows-out-simple')+'</div>'+
       slide('切口轴角','angle',1,'°')+pair(short('啮合槽宽','slot',.05),short('瓣端伸出','reach',.5))+
       '<div class="lockread" id="lockread"><button data-do="pet" class="'+(m.lock.count<c.n?'fail':'')+'">跨边 '+m.lock.count+' / '+c.n+'　最小余量 '+round(m.lock.railMargin,2)+' mm　›</button></div>'+
       one('槽轴长 · 0 自动','slotDepth',.1)+p('当前 '+round(q.len,2)+' mm。'+(s.slotDepth?'<button data-do="autoSlot" class="link">恢复自动槽长</button>':'点击跨边数查看叠图。'))+
       slide('分层检视','stackLift',1,'%')+p('仅拉开演示层距，不改变刀版。')+'<button class="outline" data-do="trials">'+icon('scissors')+'导出三档试锁样</button><button class="outline" data-do="angleTrials">固定槽宽 · 导出三档角度样</button>')
   }
   let more=''
   if(c.n&&c.type!=='pyramid'||c.type==='seal')more+=one(c.type==='seal'?'搭接宽度':'短翼长度','flap',.5)
   if(c.type==='pyramid')more+=one('绳孔直径','slot',.5)
   if(['tuck','gable'].includes(c.type)||c.hinge)more+=one('插舌长度','tongue',.5)
   if(c.type==='twist'){
     const a=Math.tan(Math.PI/c.n),off=s.L/a/2
     h+=group('连续旋折',label('基准半径 R','<span class="field"><input aria-label="旋折基准半径" type="number" id="apothem" min="'+(15/a)+'" max="'+(400/a)+'" step=".1" value="'+round(off,4)+'"><span>mm</span></span>')+
      hint('制造折高 '+round(d.D/2,3)+' mm　斜线角 '+round(90-180/c.n,2)+'°<br>R 取所选基准的内切半径。边长 = 2R × tan(180° / '+c.n+')。')+p('斜压线向内反折，竖棱连续。无啮合槽，需检验旋合与回弹。'))
     more+=one('糊口斜角','glueAngle',1,'°')+one('上盖糊口倒角','topAngle',1,'°')
   }
   if(c.lockTuck)more+=one('锁肩宽度','shoulder',.5)+one('侧翼长 · 0 自动','wing',.5)+one('糊口斜角','glueAngle',1,'°')
   if(c.lid&&!c.deep||c.hang||c.handleTop)more+=one(c.lid?'上盖深度':'挂片高度','depth',.5)
   if(c.handleTop)more+=one('屋脊升高','roof',.5)
   if(c.win)more+=slide('开窗比例','window',1,'%')
   if(c.type!=='pyramid')more+=one(c.roll?'夹耳基数':c.type==='tray'&&!c.drawer?'糊耳基数':'糊口宽度','glue',.5)
   if(!['pyramid','sleeve'].includes(c.type)&&(c.type!=='tray'||c.drawer||c.lid||c.double||c.hinge||c.roll))more+=one(c.lid||c.drawer?'单边配合间隙':'折边避让量','gap',.1)
   if(c.type==='twist')more+=hint('斜线长 '+round(part.twist.diag,2)+' mm　底盖高 '+round(part.twist.baseHeight,2)+' mm<br>末片退 '+round(s.t,3)+' mm　顶角反折 180°')
   if(c.lockTuck)more+=hint('接收壁高 '+round(d.H-2*s.t,3)+' mm　末壁宽 '+round(d.D-s.t,3)+' mm<br>舌宽 '+round(d.L-2*s.t,3)+' mm　舌根压线 '+round(d.L-2*s.shoulder,3)+' mm')
   if(part.roll)more+=hint('卷边跨距 '+round(part.roll.span,2)+' mm<br>插舌宽 '+round(part.roll.tabWidth,2)+' mm<br>底槽 '+dimText([part.roll.slotLength,part.roll.slotWidth])+' mm，共四处')
   if(c.type==='tray')more+=p('角耳长取基数 × 1.7、盘宽 × 0.43、盘深 × 0.93 的最小值。')
   h+=group('结构细节',more+p(c.note))
   h+=group('印前与补偿',pair(short('出血','bleed',.5),short('安全边距','safe',.5))+one('纸厚换算系数','comp',.05,'×')+hint('制造尺寸按折轴中心距计算。内外尺寸为单层估算，实际净空须复测。'))
   if(q)h+=group('实纸试锁',select('试锁结果','trial',results,s.trial)+one('实测槽宽','measuredSlot',.01)+one('开合次数','cycles',1,'次')+'<textarea maxlength="210" data-k="testNote" placeholder="纸批、纹向、拉脱力和回弹现象">'+esc(s.testNote)+'</textarea>'+p('随工单保存。更改结构后记录清空，避免将旧样结果用于新刀版。'))
   if(!c.n)h+=group('试装检查',pair(short('产品长','productL'),short('产品宽','productD'),short('产品高','productH'))+
    hint('保守净空 '+dimText(d.clear)+' mm'+([s.productL,s.productD,s.productH].every(Boolean)?'<br>总余量 '+dimText(d.clear.map((v,i)=>v-[s.productL,s.productD,s.productH][i]))+' mm':'<br>输入含缓冲材料的产品外廓。')))
 }else if(tab==='material'){
   h+=group('纸张与表面','<div class="papergrid">'+papers.map(([id,name,color])=>'<button data-paper="'+id+'" class="'+(id===s.paper?'on':'')+'"><b style="--sw:'+color+'"></b>'+name+'</button>').join('')+'</div>'+p('材质控制表面效果。纸厚按实测值独立设置。'))
   h+=group('纸面配色',color('外侧纸色','color')+'<div class="swatches">'+palette.map(v=>'<button class="'+(v===s.color?'sel':'')+'" data-color="'+v+'" style="--sw:'+v+'" title="'+v+'"></button>').join('')+'</div>'+color('图案色','ink')+label('内侧同色','<input type="checkbox" data-k="showInside" '+(s.showInside?'checked':'')+'>'))
   h+=group('纸面工艺',select('表面覆膜','coating',films,s.coating)+select('图案工艺','finish',finishes,s.finish)+slide('工艺强度','effect',1,'%')+slide('纸纹深度','texture',1,'%')+slide('表面粗糙度','rough',1,'%')+p('局部工艺跟随图案覆盖区，素面无局部效果。'))
   h+=group('摄影棚',slide('光照强度','light',1,'%')+slide('灯光方位','lightDir',1,'°')+slide('灯光仰角','lightHeight',1,'°')+slide('阴影强度','shadow',1,'%')+color('背景','back')+p('效果图采用 RGB 模拟，烫金、专色与纸张底色请以实样为准。'))
   h+=group('效果图输出',select('画幅','ratio',{view:'6 ∶ 5',square:'1 ∶ 1',wide:'16 ∶ 9',tall:'9 ∶ 16',land:'4 ∶ 3',portrait:'3 ∶ 4'},s.ratio)+select('长边','resolution',{1:'1024 px',2:'2048 px',3:'3072 px',4:'4096 px'},s.resolution)+label('透明底 PNG','<input type="checkbox" data-k="transparent" '+(s.transparent?'checked':'')+'>')+'<button class="outline" data-do="png">导出当前视角 PNG</button>')
 }else if(tab==='art'){
   h+=group('版面设计',select('图案','art',{mountain:'山岚 · 金线',bloom:'花序 · 丝纹',plain:'素面',custom:'本地图案'},s.art)+'<button data-do="upload" class="outline">'+icon('upload-simple')+'导入标志或画稿</button>'+
    (s.logo?'<button data-do="removeLogo" class="outline">移除本地图案</button>':'')+p('支持 PNG、JPEG、WebP。只在本地文件中保存。'))
   if(['mountain','bloom'].includes(s.art))h+=group('正面题字',text('主标题','brand')+text('英文','caption')+text('副标题','sub')+color('图案色','ink'))
   if(s.art!=='plain')h+=group('画面位置',select('应用面','logoMode',{front:'正面与主盖',all:'全部主壁'},s.logoMode)+slide('缩放','printScale',1,'%')+slide('水平偏移','logoX',1,'%')+slide('垂直偏移','logoY',1,'%')+slide('旋转','logoAngle',1,'°')+'<button data-do="proof" class="outline">在刀版上查看图案</button>'+p('窗口裁掉的图文不会保留。导出效果稿供对位，正式印前需独立分色、补出血并避开糊口。'))
 }else{
   const n=part.nest
   let cells=''
   if(n.count>0&&n.count<1500)for(let x=0;x<n.nx;x++)for(let y=0;y<n.ny;y++)cells+='<rect x="'+(s.margin+s.bleed+x*(n.W+n.sep))+'" y="'+(s.margin+s.bleed+y*(n.H+n.sep))+'" width="'+n.W+'" height="'+n.H+'" fill="#d4e2ff" stroke="#4476d3" stroke-width="1"/>'
   h+=group('印张规格',pair(short('纸长','stockW'),short('纸宽','stockH'))+pair(short('四边留白','margin'),short('刀间距','spacing'))+select('允许转向','grain',{free:'择优单向',keep:'保持原向',rotate:'仅转 90°'},s.grain)+one('成品数','qty',1,'件'))
   h+=group('试排 · '+part.name,(cells?'<svg style="width:100%;max-height:180px" viewBox="0 0 '+s.stockW+' '+s.stockH+'"><rect x="1" y="1" width="'+(s.stockW-2)+'" height="'+(s.stockH-2)+'" fill="#fbfcfe" stroke="#9da9c2" stroke-width="3"/>'+cells+'</svg>':'')+
     hint(n.count?'每张 '+n.nx+' × '+n.ny+' = '+n.count+' 件，'+(n.rot?'旋转 90°':'原向')+'<br>净面积利用率 '+round(n.eff*100,1)+'%<br>至少 '+n.sheets+' 张，不含损耗':'当前纸张放不下，请增大纸幅。')+p('按刀版外接框单向排列，每个分件单独计数，实际间距不小于两倍出血。印厂需另核纸纹、咬口和套排。'))
   h+=group('单件工料',p('净面积 '+round(part.netArea/1e6,5)+' m²<br>刀线 '+round(part.knife,1)+' mm<br>压线 '+round(part.crease,1)+' mm'))
 }
 return h
}
const sources='<p><a href="https://help.baoxiaohe.com/archives/683/" target="_blank" rel="noopener">包小盒 · 尺寸基准</a>　<a href="https://help.baoxiaohe.com/archives/776/" target="_blank" rel="noopener">导出分层</a>　<a href="https://etcpe.tust.edu.cn/docs/20190118190903029765.pdf#page=10" target="_blank" rel="noopener">天津科技大学 · 实验二</a>　<a href="https://www.fefco.org/technical-information/fefco-code/" target="_blank" rel="noopener">FEFCO 箱型</a>　<a href="https://www.holmen.com/en/board-and-paper/insights/paper-academy/paperboard-creasing-and-folding/" target="_blank" rel="noopener">Holmen 压痕技术</a></p>'
export function notes(m,mode){
 const {d,c,s,parts,issues}=m,q=parts[0].pet
 if(mode==='help')return '<h3>从选盒到打样</h3>'+p('选择左侧盒型，输入实测纸厚和尺寸。默认按制造尺寸建模。鼠标滚轮缩放，拖动画布平移刀版或旋转模型。按空格播放成盒。')+p('在刀版上选择一个面可调单条折轴角度。该角度仅用于观察装配，拖动成盒进度即恢复。测距按当前分件两点间的直线距离计算。')+
 p('导出菜单提供结构包和 A4 白样。原尺寸打印时关闭适应纸张。将试样实际尺寸及印厂补偿值回填，再确认工艺。项目保存在本机 JSON，可用文件夹按钮重新打开。')+
 '<h3>模型边界</h3>'+p('结构按折轴中面建模，内尺寸转制造尺寸时增加纸厚 × 系数，外尺寸反向扣除。正多边形边长另乘 tan(180°/n)。系数是试算起点。异形、楞纸、多层叠合及盖底配合须实测。')+
 p('示意动画不求解纸张接触与摩擦，不验证承重。图案为 RGB 效果参考。进行模切前须经制版厂复核。')+'<h3>设计依据</h3>'+sources
 if(mode==='pet'&&q)return lockReview(m)+petalFigure(parts[0],s)+p('边长 S = '+round(q.w)+' mm。取顶边中垂线与定位斜线的交点 O。定位角为 90° − 180°/n，锁点高度为 S ÷ [2 tan(180°/n)]。相邻盖片在盖面内的旋转角为 '+q.beta+'°。')+
  p('切口从 O 朝右侧开口，以平行顶边向右为 0°、向瓣尖偏转为正。当前槽轴角 '+s.angle+'°，口心至 O 为 '+round(q.len)+' mm，槽宽 '+s.slot+' mm，槽根半径 '+round(s.slot/2)+' mm。')+
  hint('各瓣转到理论闭合位的最大锁点偏差 '+round(lockError(m),5)+' mm。切口方向、宽度、瓣端伸出量均为本工具的试样设计值。请裁样比较滑脱、翘起和撕裂。')+sources
 return '<h3>本次试算</h3>'+hint(issues.length?issues.map(x=>(x.bad?'需修改　':'请留意　')+esc(x.text)).join('<br>'):'各分件外轮廓已合并，未检出显著面片重叠。')+
  '<p>'+(c.n?'边长 × 两倍内切半径 × 高':'长 × 宽 × 高')+'，单位 mm</p><table>'+['make','inner','outer'].map(k=>'<tr><td>'+angleNames[k]+(k!=='make'?'（估）':'')+'</td><td>'+dimText(d[k])+'</td></tr>').join('')+'</table>'+
  fitNotes(m)+(q?lockReview(m)+record(m):'')+
  '<h3>分件明细</h3><table><tr><th>分件</th><th>展开外框 mm</th><th>刀长 mm</th><th>压痕 mm</th></tr>'+parts.map(o=>'<tr><td>'+o.name+'</td><td>'+dimText([o.b.w,o.b.h])+'</td><td>'+round(o.knife,1)+'</td><td>'+round(o.crease,1)+'</td></tr>').join('')+'</table>'+
  '<h3>实样复核</h3>'+p(c.note)+p('确认纸纹、纸厚、压痕宽深、叠层补偿和糊口留白。先按实际大小打印 A4 拼版，测量 100 mm 校准线后试折。未完成试样与印厂签认前请勿直接量产。')+
  '<button data-do="spec" class="primary">下载打样工单</button>'
}
