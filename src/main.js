import {catalog,refit,fresh,build,clamp,round,limits,numKeys,distance} from './model.js'
import {fields,notes,range,icon} from './panels.js'
import {Stage,thumb} from './stage.js'
import {chapters,duration,outputSize} from './sequence.js'
import {papers,spotCoverage} from './print.js'
import {faceNames,pose,project,V} from './kinematics.js'
import {esc,diagram,svg} from './drawing.js'
import {json,spec,pdf,dxf,packet,dimText} from './export.js'
import icons from './icons.json'
import {animateWebP} from './animation.js'
import {inspect} from './inspection.js'
import {baseTrials} from './base-trials.js'
import {trialPack} from './coupons.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
function decorate(root=document){root.querySelectorAll('[data-i]').forEach(i=>{if(!i.firstChild)i.innerHTML=icons[i.dataset.i]||''})}
let s=fresh('AB04'),model=build(s),part=0,tab='size',cat='全部',img=null,scale=1,pan=[0,0],t=1,speed=1,play=0,clock=0,selected=null,measure=false,marks=[],pop='',timer,loadStamp=0
let steps=chapters(model.c)
const stage=new Stage($('#scene')),prev=[],next=[],thumbs={},images=new Map()
const layers={cut:true,fold:true,bleed:true,dim:true,safe:false,photo:false}
const pane=$('#pop'),modal=$('#modal'),net=$('#net'),paper=$('#paper'),scene=$('#scene')
const set=(id,val)=>$(id).innerHTML=val
const status=msg=>{clearTimeout(timer);$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').textContent='',3000)}
const msg=()=>{const n=model.issues.length;return icon(model.blocked?'warning':n?'warning-circle':'check-circle')+(model.blocked?'预检 · 需修改':n?'预检 · '+n+' 项提醒':'几何预检 · 待打样')+icon('caret-right')}
function catalogUI(){
 const q=$('#query').value.trim().toLowerCase()
 let list=catalog.filter(c=>(cat==='全部'||cat===c.cat)&&(c.name+c.cat+c.id+c.note+(c.type==='flower'?'花型锁花形锁花瓣锁':c.type==='twist'?'连续窝进花型盖多边形花型盖盒旋转':'' )+(c.drawer?'抽拉盒':'' )+(c.type==='rsc'?'瓦楞纸箱快递箱':'' )).toLowerCase().includes(q))
 set('#amount',list.length)
 set('.cats',['全部','自锁底','折叠','盘盒','花锁','运输','异形'].map(k=>'<button data-cat="'+k+'" class="'+(cat===k?'on':'')+'">'+k+'</button>').join(''))
 set('#items',list.map(c=>'<button class="'+(c.id===s.id?'on':'')+'" data-id="'+c.id+'" title="'+c.id+' · '+c.name+'"><b><img alt="" src="'+(thumbs[c.id]??=thumb(c))+'">'+icon('check')+'</b>'+c.name+'</button>').join('')||'<p class="sub" style="grid-column:span 2">没有找到盒型。试试“花锁”或“插舌”。</p>')
 decorate($('#items'))
}
function drawNet(){
 const p=model.parts[part]
 set('#net',diagram(p,s,{...layers,screen:true,active:selected,photo:layers.photo&&stage.maps[part]?.toDataURL('image/jpeg',.92)}))
 paintMeasure()
}
function transform(){
 net.style.transform='translate('+pan[0]+'px,'+pan[1]+'px) scale('+scale+')'
 set('#zoom',Math.round(scale*100)+'%')
}
function fit(){scale=1;pan=[0,0];transform()}
function paintMeasure(){
 const svg=net.querySelector('svg');if(!svg)return
 svg.querySelector('#picks')?.remove()
 set('#distance',measure?marks.length===2?round(distance(...marks),2)+' mm · 点击重新测量':marks.length?'请选择终点':'点击起点 · 自动吸附端点':'')
 if(!marks.length||!measure)return
 const r=Math.max(svg.viewBox.baseVal.width,svg.viewBox.baseVal.height)/110/scale
 svg.insertAdjacentHTML('beforeend','<g id="picks" fill="#df541b">'+marks.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>').join('')+(marks.length>1?'<path stroke="#df541b" stroke-width="'+r*.55+'" d="M'+marks[0].join(' ')+' L'+marks[1].join(' ')+'"/>':'')+'</g>')
}
function measureMode(value){
 measure=value;marks=[];paper.classList.toggle('measuring',value);$('[data-do="measure"]').classList.toggle('on',value);paintMeasure()
}
function setRate(input){
 input.style.setProperty('--val',100*(input.value-input.min)/(input.max-input.min)+'%')
}
function frame(){
 stage.draw(t)
 const current=steps.findLastIndex(([u])=>t>=u-1e-7)
 $('#step').selectedIndex=current
 $('[data-do="priorStep"]').disabled=t<=0
 $('[data-do="nextStep"]').disabled=t>=1
 const slider=$('#progress');slider.value=t*1000;setRate(slider);set('#percent',Math.round(t*100)+'%')
 const az=-(stage.view?.az??stage.az)*Math.PI/180,el=(stage.view?.el??stage.el)*Math.PI/180
 const axes=[[Math.cos(az),Math.sin(az)*Math.sin(el),'#d35e54','X'],[0,Math.cos(el),'#279368','Y'],[Math.sin(az),-Math.cos(az)*Math.sin(el),'#487de7','Z']]
 set('#axis','<svg viewBox="-28 -28 56 56">'+axes.map(([x,y,color,l])=>'<path d="M0 0L'+x*17+' '+(-y*17)+'" stroke="'+color+'" stroke-width="1.6"/><text x="'+x*23+'" y="'+(-y*23+3)+'" text-anchor="middle" fill="'+color+'" font-size="10">'+l+'</text>').join('')+'<circle r="2.4" fill="#8592a3"/></svg>')
}
function form(){
 const el=$('#fields'),scroll=el.scrollTop
 el.innerHTML=fields(tab,model,part);decorate(el);el.scrollTop=scroll
 all('[data-tab]').forEach(b=>b.classList.toggle('on',tab===b.dataset.tab))
}
function ui(){
 const p=model.parts[part],c=model.c
 set('#metrics','<span>'+p.name+'　<b>'+dimText([p.b.w,p.b.h])+' mm</b></span><em></em><span>刀长　<b>'+round(p.knife,1)+' mm</b></span><em></em><span>压线　<b>'+round(p.crease,1)+' mm</b></span>')
 steps=chapters(c);set('#step',steps.map(([u,label])=>'<option value="'+u+'">'+label+'</option>').join(''))
 set('#qc',msg());$('#qc').className=model.blocked?'bad':model.issues.length?'warn':''
 set('#current',c.name+'<span>'+c.id+'</span>')
 $('#title').value=s.title;$('#title').style.width=clamp(s.title.length*14+8,58,150)+'px'
 set('#piece',model.parts.length>1?'<select id="pselect" aria-label="分件">'+model.parts.map((p,i)=>'<option value="'+i+'" '+(part===i?'selected':'')+'>'+p.name+'</option>').join('')+'</select>':'')
 $('[data-do="undo"]').disabled=!prev.length;$('[data-do="redo"]').disabled=!next.length
 all('[data-id]').forEach(b=>b.classList.toggle('on',s.id===b.dataset.id))
 $('.box').style.setProperty('--bg',s.back)
 drawLegend();decorate()
}
function drawLegend(){
 set('#legend',[['cut','裁切','#255bd2'],['fold','压痕','#ed5e53'],['bleed','出血','#32a477'],['dim','尺寸','#7a8495']].map(([k,v,color])=>'<button data-layer="'+k+'" class="'+(layers[k]?'':'off')+'"><b style="--c:'+color+'" class="'+(k==='fold'?'dash':'')+'"></b>'+v+'</button>').join(''))
}
function commit(newS,{record=true,reset=false,keepForm=false}={}){
 if(record&&!reset&&s.id===newS.id&&(model.lock||model.c.auto)&&
   't L D H basis comp angle slot slotDepth reach glue paper coating flap bite gap seamTrim capTrim hTrim topAngle glueAngle tongue shoulder wing window profile'.split(' ').some(k=>s[k]!==newS[k]))
   newS={...newS,trial:'pending',bottomTrial:'pending',cycles:0,measuredSlot:0,loadG:0,holdMin:0,testNote:''}
 let updated
 try{updated=build(newS)}catch(e){status(e.message);form();return false}
 if(record&&JSON.stringify(s)!==JSON.stringify(newS)){prev.push(s);if(prev.length>40)prev.shift();next.length=0}
 const switched=s.id!==newS.id||reset
 const cheap=!switched&&Object.keys(newS).every(k=>s[k]===newS[k]||['trial','cycles','measuredSlot','testNote','title','ratio','resolution','transparent','stackLift','stockW','stockH','margin','spacing','grain','productL','productD','productH','qty','lightDir','shadow','lightHeight'].includes(k))
 s=newS;model=updated;img=images.get(s.logo)||null;marks=[];selected=null
 if(switched){part=0;t=1;fit();stage.changes={};stop();$('#fields').scrollTop=0;measureMode(false)}
 if(cheap){stage.m=model;if(stage.group)for(const mesh of stage.group.children){const mat=mesh.material[0];if(mat.envMapRotation)mat.envMapRotation.y=(s.lightDir+43)*Math.PI/180}}
 else stage.set(model,img)
 if(switched){stage.reset();$('#camera').value='iso'}
 if(!keepForm)form()
 else if(tab==='size'&&model.parts[0].pet&&$('#pet')){
   const d=document.createElement('div');d.innerHTML=fields(tab,model,part);$('#pet').innerHTML=d.querySelector('#pet').innerHTML;$('#lockread').innerHTML=d.querySelector('#lockread').innerHTML
 }
 ui();drawNet();frame()
 return true
}
function change(k,v,transient=false){
 if(numKeys.includes(k)){
   let [min,max]=limits[k];if(!Number.isFinite(v))return
   v=round(clamp(v,min,max),3);if(k==='qty'||k==='cycles')v=Math.round(v)
 }
 const nextS={...s,[k]:v}

 if(k==='L'&&model.c.type==='flower'){
   nextS.reach=round(clamp(s.reach/s.L*v,4,85),2)
   nextS.flap=round(clamp(s.flap/s.L*v,4,65),2)
 }
 commit(nextS,{keepForm:transient,record:!transient})
}
function stop(){
 cancelAnimationFrame(play);play=0;$('#play').innerHTML=icons.play
}
function animate(){
 if(play){stop();return}
 if(t>=.999)t=0
 stage.changes={};closePop();selected=null;drawNet()
 $('#play').innerHTML=icons.pause
 clock=performance.now()
 const tick=now=>{
  t=Math.min(1,t+Math.min(75,now-clock)*speed/duration(model));clock=now;frame()
  if(t<1)play=requestAnimationFrame(tick);else stop()
 }
 play=requestAnimationFrame(tick)
}
function progress(v){stop();stage.changes={};t=v;frame()}
const views=name=>{
 const div=$('#views');div.dataset.view=name
 all('button[data-view]').forEach(b=>b.classList.toggle('on',b.dataset.view===name))
 for(let mode of ['box','die']){
   const b=$('[data-do="'+mode+'"]')
   b.innerHTML=icons[mode===name?'arrows-in-simple':'arrows-out-simple'];b.title=mode===name?'双视图':'单独查看'
 }
 frame()
}
function closePop(){pane.hidden=true;pop=''}
function close(){closePop();all('aside').forEach(a=>a.classList.remove('show'));modal.close()}
function showPop(btn,key,html){
 if(pop===key){closePop();return}
 pop=key;pane.innerHTML=html;decorate(pane);pane.hidden=false
 const r=btn.getBoundingClientRect()
 pane.style.left=clamp(r.right-pane.offsetWidth,8,innerWidth-pane.offsetWidth-8)+'px'
 pane.style.top=clamp(r.bottom+8,6,innerHeight-pane.offsetHeight-9)+'px'
}
function dialog(key){
 closePop()
 const name={pet:'花瓣锁点构造',help:'使用说明与设计依据',qc:'结构预检与试样'}[key]
 modal.innerHTML='<div class="row"><h2>'+name+'</h2><button data-do="closeModal">'+icon('x')+'</button></div>'+notes(model,key)
 decorate(modal);modal.showModal()
}
function camMenu(btn){
 stop()
 let html='<div class="group"><h3>视角</h3>'
 for(let [k,v,a,b] of [['az','水平旋转',-180,180],['el','仰俯角',-90,90],['zoom','放大倍数',.25,4]])
   html+='<label>'+v+'<output id="v-'+k+'">'+round(stage[k],2)+'</output></label>'+range(k,stage[k],a,b,k==='zoom'?.05:1,'data-camera')
 const fs=model.parts[part].faces.filter(f=>f.axis&&(f.deg||f.auto==='tab'))
 const current=fs.find(f=>f.idx===selected)||fs[0]
 selected=current.idx
 const angle=round(pose(model,t,stage.changes)[part].angles[selected],1)
 html+='<h3>单条折轴 · 仅预览</h3><select id="joint" aria-label="选择折轴">'+fs.map(f=>'<option value="'+f.idx+'" '+(f===current?'selected':'')+'>'+(f.auto?({main:'底主翼',tab:'底反折片',short:'底短翼'})[f.auto]:faceNames[f.role])+' '+(f.idx+1)+'</option>').join('')+'</select><label>当前转角 <output id="v-joint">'+angle+'</output>°</label>'+range('joint',angle,-180,180,.5,'data-camera')+'<button data-do="restore" class="outline">恢复联动折叠</button></div>'
 showPop(btn,'camera',html);drawNet()
}
const actions=[['packet','package','打样交付包','ZIP'],['pdf','file-pdf','原尺寸分层刀版','PDF'],['tile','printer','A4 拼接白样','PDF'],['svg','bezier-curve','当前分件刀版','SVG'],['dxf','vector-two','当前分件刀版','DXF'],['dim','blueprint','当前分件标注图','SVG'],['png','image','成盒效果图','PNG'],['anim','film-strip','成盒动画','WebP'],['trials','scissors','三档试锁样','ZIP'],['spec','clipboard-text','工艺复核单','HTML'],['save','floppy-disk','保存项目','JSON'],['open','folder-open','打开项目','JSON'],['help','question','说明与依据','']]
function download(file,content,mime){
 const url=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type:mime}))
 const a=document.createElement('a');a.href=url;a.download=file
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
const getBlob=a=>new Promise(ok=>a.toBlob(ok,'image/png'))
async function io(k){
 closePop()
 if(k==='open'){$('#open').click();return}
 stop()
 if(['packet','dxf','pdf','svg','tile','trials'].includes(k)&&model.blocked){dialog('qc');return}
 const prefix=s.title.replace(/[\\/:*?"<>|]/g,'-').slice(0,42)+'-'+s.id+'-',p=model.parts[part]
 const out=(name,d,mime)=>download(prefix+name,d,mime)
 switch(k){
  case 'trials':out('三档花瓣试锁样.zip',trialPack(s),'application/zip');break
  case 'anim':{
    stop();const stored=stage.changes;stage.changes={}
    modal.innerHTML='<h2>正在渲染成盒动画</h2><p id="renderInfo">正在准备纸面…</p><button data-do="closeModal">取消</button>'
    modal.showModal()
    try{
      const data=await animateWebP(stage,speed,v=>{if($('#renderInfo'))set('#renderInfo',v+'% · 840 × 740 px')},()=>!modal.open)
      if(data)out('成盒动画.webp',data)
    }finally{stage.changes=stored;modal.close();frame()}
    break
  }
  case 'save':out('项目.fold.json',json(s),'application/json');break
  case 'spec':out('工单.html',spec(model),'text/html;charset=utf-8');break
  case 'pdf':out('刀版-1比1.pdf',pdf(model.parts),'application/pdf');break
  case 'tile':out('白样-A4.pdf',pdf(model.parts,true),'application/pdf');break
  case 'svg':out(p.name+'-刀版.svg',svg(p),'image/svg+xml');break
  case 'dxf':out(p.name+'-刀版.dxf',dxf(p),'application/dxf');break
  case 'dim':out(p.name+'-标注.svg',diagram(p,s,{safe:true}),'image/svg+xml');break
  case 'png':out('成盒.png',await getBlob(stage.still(t,...outputSize(s))));break
  case 'packet':{
    const snapshot=model,proofs=stage.maps.map(a=>a.toDataURL('image/png'))
    const cover=stage.still(t,1800,1500)
    const plates=s.finish!=='ink'&&s.art!=='plain'?snapshot.parts.map((p,i)=>spotCoverage(p,s,stage.maps[i])):[]
    const masks=await Promise.all(plates.map(async a=>new Uint8Array(await (await getBlob(a)).arrayBuffer())))
    const png=await getBlob(cover)
    out('打样包.zip',packet(snapshot,proofs,new Uint8Array(await png.arrayBuffer()),masks),'application/zip');break
  }
 }
}
function act(k,btn){
 if(k==='help'||k==='pet'||k==='qc'){dialog(k);return}
 if(actions.some(a=>a[0]===k)){io(k).catch(e=>status('导出失败，'+e.message));return}
 switch(k){
 case 'close':close();break
 case 'closeModal':modal.close();break
 case 'rename':$('#title').focus();$('#title').select();break
 case 'export':showPop(btn,k,actions.filter(a=>a[0]!=='trials'||model.c.type==='flower').map(([key,name,title,type])=>'<button data-do="'+key+'">'+icon(name)+title+'<small>'+type+'</small></button>').join(''));break
 case 'undo':if(prev.length){next.push(s);commit(prev.pop(),{record:false})}break
 case 'redo':if(next.length){prev.push(s);commit(next.pop(),{record:false})}break
 case 'restart':commit(fresh(s.id),{reset:true});break
 case 'box':case 'die':views($('#views').dataset.view===k?'both':k);break
 case 'calibrate':{
   try{
     const next=refit(s,+$('#actual0').value,+$('#actual1').value),d=build(next)
     if(d.blocked)throw Error(d.issues.find(x=>x.bad).text)
     if(commit(next))status('新制造尺寸 '+dimText(d.d.make)+' mm，请再裁样复测。')
   }catch(e){status(e.message)}
   break
 }
 case 'scan':stop();close();inspect(model,modal,v=>{views('both');stage.reset();$('#camera').value='iso';progress(v)},download).catch(e=>{modal.close();status('检查未完成，'+e.message)});break
 case 'baseTrials':if(model.blocked)dialog('qc');else try{download(s.id+'-三档锁底试样.zip',baseTrials(s),'application/zip')}catch(e){status(e.message)}break
 case 'angleTrials':if(model.blocked)dialog('qc');else try{download(s.id+'-三档角度样.zip',trialPack(s,true),'application/zip')}catch(e){status(e.message)}break
 case 'floorView':case 'roofView':{
   const floor=k==='floorView'
   stage.reset();stage.auto=false;stage.az=0;stage.el=floor?-90:90
   $('#camera').value='custom';progress(floor?.81:1);break
 }
 case 'autoSlot':change('slotDepth',0);break
 case 'priorStep':progress(steps.filter(([u])=>u<t-.0001).at(-1)?.[0]??0);break
 case 'nextStep':progress(steps.find(([u])=>u>t+.0001)?.[0]??1);break
 case 'play':animate();break
 case 'speed':speed=speed===1?1.5:speed===1.5?2:speed===2?.5:1;btn.textContent=speed+'×';break
 case 'fold':case 'flat':progress(k==='fold'?1:0);break
 case 'fit':fit();break
 case 'minus':case 'plus':scale=clamp(scale*(k==='plus'?1.3:1/1.3),.4,24);transform();break
 case 'reset':stage.reset();stage.changes={};selected=null;drawNet();frame();$('#camera').value='iso';break
 case 'restore':stage.changes={};selected=null;drawNet();frame();closePop();break
 case 'measure':measureMode(!measure);break
 case 'camera':camMenu(btn);break
 case 'layers':showPop(btn,k,'<h3>显示图层</h3>'+Object.entries({cut:'裁切线',fold:'压痕线',dim:'尺寸标注',bleed:'出血参考',safe:'安全边距',photo:'版面图案'}).map(([key,title])=>'<label><input type="checkbox" data-show="'+key+'" '+(layers[key]?'checked':'')+'>'+title+'</label>').join(''));break
 case 'library':case 'edit':$(k==='library'?'#library':'#editor').classList.add('show');break
 case 'upload':$('#upload').click();break
 case 'removeLogo':commit({...s,logo:'',art:'plain'});break
 case 'proof':layers.photo=!layers.photo;drawNet();if($('#views').dataset.view==='box')views('both');close();break
 }
}
document.addEventListener('click',e=>{
 const target=e.target.closest('button,[data-do]')
 if(!pane.contains(e.target)&&target?.dataset.do!==pop&&!(pop==='camera'&&paper.contains(e.target)))closePop()
 if(!target)return
 const b=target.dataset
 if(b.id){
  if(s.id!==b.id){stage.changes={};const base=fresh(b.id);if(s.logo)Object.assign(base,{logo:s.logo,art:'custom'});commit(base,{reset:true});tab='size';form()}
  close()
 }else if(b.cat){cat=b.cat;catalogUI();$('#items').scrollTop=0}
 else if(b.tab){tab=b.tab;form();$('#fields').scrollTop=0}
 else if(b.view)views(b.view)
 else if(b.layer){layers[b.layer]=!layers[b.layer];drawLegend();drawNet()}
 else if(b.paper){let [id,name,color,rough]=papers.find(p=>p[0]===b.paper);commit({...s,paper:id,color,rough,ink:['ivory','kraft','pearl'].includes(id)?'#463222':'#ffdf9c'})}
 else if(b.color)change('color',b.color)
 else if(b.do)act(b.do,target)
})
$('#query').oninput=catalogUI
$('#title').onchange=e=>commit({...s,title:e.target.value.trim()||model.c.name})
$('#step').onchange=e=>progress(+e.target.value)
$('#progress').oninput=e=>progress(+e.target.value/1000)
$('#camera').onchange=e=>{
 const a={front:[0,0],side:[90,0],left:[-90,0],rear:[180,0],top:[0,90],under:[0,-90]}[e.target.value]
 if(a){stage.auto=false;[stage.az,stage.el]=a;stage.zoom=1;stage.pan=[0,0]}else if(e.target.value==='iso')stage.reset()
 frame()
}
let before=null,raf
document.addEventListener('input',e=>{
 const el=e.target,k=el.dataset.k
 if(el.type==='range')setRate(el)
 if(el.dataset.camera){
   const a=el.dataset.camera;set('#v-'+a,el.value)
   if(a==='joint')stage.changes[part+'-'+selected]=+el.value
   else {stage.auto=false;stage[a]=+el.value;$('#camera').value='custom'}
   frame()
 }
 if(k&&el.type==='range'){
   before??=s;cancelAnimationFrame(raf)
   const other=$('[type=number][data-k="'+k+'"]');if(other)other.value=el.value
   raf=requestAnimationFrame(()=>change(k,+el.value,true))
 }
})
document.addEventListener('change',e=>{
 const el=e.target,k=el.dataset.k
 if(el.id==='apothem'){if(+el.value>0)commit({...s,L:clamp(+el.value*2*Math.tan(Math.PI/model.c.n),...limits.L)});else form()}
 if(el.id==='pselect'){part=+el.value;selected=null;marks=[];fit();drawNet();ui();form()}
 if(el.id==='joint'){selected=+el.value;closePop();camMenu($('[data-do="camera"]'))}
 if(el.dataset.show){layers[el.dataset.show]=el.checked;drawNet();drawLegend()}
 if(k){
  if(el.type==='range'&&before){cancelAnimationFrame(raf);s=before;before=null}
  if(el.type==='number'&&!el.value){form();return}
  change(k,el.type==='checkbox'?el.checked:numKeys.includes(k)?+el.value:el.value)
 }
})
function drag(el,move,click){
 let start
 el.onpointerdown=e=>{
   start={x:e.clientX,y:e.clientY,az:stage.az,el:stage.el,p:pan,v:stage.pan,target:e.target,shift:e.shiftKey}
   el.setPointerCapture(e.pointerId)
 }
 el.onpointermove=e=>{if(start)move(e.clientX-start.x,e.clientY-start.y,start)}
 el.onpointerup=e=>{
   if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<4)click?.(e,start)
   start=null
 }
 el.onpointercancel=()=>{start=null}
}
drag(paper,(dx,dy,h)=>{pan=[h.p[0]+dx,h.p[1]+dy];transform()},(e,h)=>{
 if(measure){
   const svg=net.querySelector('svg'),mat=svg.getScreenCTM().inverse(),q=new DOMPoint(e.clientX,e.clientY).matrixTransform(mat)
   let picked=[q.x,q.y],r=9*mat.a
   for(let v of [...model.parts[part].cut,...(model.parts[part].slits||[]),...model.parts[part].folds].flat()){
     const d=distance([q.x,q.y],v)
     if(d<r){r=d;picked=v}
   }
   if(marks.length===2)marks=[]
   marks.push(picked);paintMeasure()
 }else if(h.target.dataset.face!=null){
   const f=model.parts[part].faces[+h.target.dataset.face]
   if(!f.axis||(!f.deg&&f.auto!=='tab')){status('基准面与盒身保持固定');return}
   selected=f.idx;closePop();camMenu($('[data-do="camera"]'))
 }
})
drag(scene,(dx,dy,h)=>{
 if(h.shift)stage.pan=[h.v[0]+dx/scene.clientWidth,h.v[1]+dy/scene.clientHeight]
 else{stage.auto=false;stage.az=((h.az-dx*.45+540)%360)-180;stage.el=clamp(h.el+dy*.39,-90,90);$('#camera').value='custom'}
 frame()
})
paper.onwheel=e=>{
 e.preventDefault()
 const b=paper.getBoundingClientRect(),d=[e.clientX-b.x-b.width/2,e.clientY-b.y-b.height/2]
 const f=clamp(scale*Math.exp(-.0017*e.deltaY),.4,24)/scale
 pan=pan.map((v,i)=>d[i]-(d[i]-v)*f);scale*=f;transform()
}
scene.onwheel=e=>{e.preventDefault();stage.zoom=clamp(stage.zoom*Math.exp(-.0017*e.deltaY),.25,4);frame()}
document.onkeydown=e=>{
 if(e.key==='Escape'){close();measureMode(false);selected=null;drawNet();return}
 if(e.target.matches('input,select,textarea')){if(e.key==='Enter')e.target.blur();return}
 if(modal.open)return
 if(e.code==='Space'&&!e.target.matches('button')){e.preventDefault();animate()}
 if(e.ctrlKey||e.metaKey){const k={s:'save',z:e.shiftKey?'redo':'undo',y:'redo',o:'open'}[e.key.toLowerCase()];if(k){e.preventDefault();act(k)}}
}
async function loadImage(url){
 if(!url)return
 if(!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(url))throw Error('只支持本地 PNG、JPEG 或 WebP')
 const pic=new Image();pic.src=url;await pic.decode()
 if(pic.width*pic.height>26000000)throw Error('图片过大，请选择小于 2600 万像素的图片')
 images.set(url,pic)
}
function clean(raw){
 if(raw.app!=='FoldLab'||![1,2,3].includes(raw.version)||!catalog.some(o=>o.id===raw.settings?.id))throw Error('请选择折序项目文件')
 const a=raw.settings,q=fresh(a.id)
 for(const k of Object.keys(q)){
   if(typeof a[k]!==typeof q[k])continue
   if(numKeys.includes(k)){if(Number.isFinite(a[k]))q[k]=clamp(a[k],...limits[k])}
   else if(['color','ink','back'].includes(k)){if(/^#[0-9a-f]{6}$/i.test(a[k]))q[k]=a[k]}
   else if(k==='testNote')q[k]=a[k].slice(0,210)
   else if(['title','brand','sub','caption','logo'].includes(k))q[k]=k==='logo'?a[k]:a[k].slice(0,42)
   else if(typeof a[k]==='boolean'||/^[a-z]+$/i.test(a[k]))q[k]=a[k]
 }
 if(raw.version<3&&q.id==='TU08')q.profile='standard'
 if(raw.version===1){
  if(q.id.startsWith('FL')&&a.slotDepth===undefined){
    q.slotDepth=Math.min(.31*build(q).d.L,.79*q.reach)
    status('保留旧版槽长。请核对邻瓣跨边，必要时点「恢复自动槽长」。')
  }else status('旧项目已应用新版结构补偿，请复核展开尺寸。')
  q.finish='ink'
 }
 return q
}
for(const sel of ['#open','#upload'])$(sel).onchange=async e=>{
 const f=e.target.files[0];e.target.value=''
 if(!f)return
 try{
  if(f.size>(sel==='#open'?26:16)*1e6)throw Error('项目上限 26 MB，单张图上限 16 MB')
  if(sel==='#open'){
    const data=clean(JSON.parse(await f.text()));await loadImage(data.logo);commit(data,{reset:true})
  }else{
    const url=await new Promise((res,rej)=>{let r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)})
    await loadImage(url);commit({...s,logo:url,art:'custom'})
  }
 }catch(err){status(err.message||'未能打开文件')}
}
new ResizeObserver(()=>frame()).observe(scene)
decorate();commit(s,{reset:true});catalogUI()

