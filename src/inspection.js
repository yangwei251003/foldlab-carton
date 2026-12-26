import {petalScan} from './petal-scan.js'
import {crownScan} from './crown-scan.js'
import {round} from './catalog.js'
import {crownFigure} from './crown-fit.js'

const total=v=>v?v.length+(v.root||0):0
const paint=()=>new Promise(r=>requestAnimationFrame(r))
export async function inspect(m,modal,seek,download){
 const start=m.crown?81:54,frameCount=(100-start)*2+1
 modal.innerHTML='<div class="row"><h2>花盖干涉检查 · '+m.c.id+'</h2><button class="link" data-do="closeModal">关闭</button></div>'+
    '<div id="report" class="hint">正在准备纸面网格…</div>'+(m.crown?crownFigure(m):'')
 const report=modal.querySelector('#report')
 modal.showModal()
 await paint()
 const scan=m.crown?crownScan(m):petalScan(m),rows=[]
 try{
   for(let i=0;i<frameCount;i++){
     if(!modal.open||!report.isConnected)return
     const t=(start+i*.5)/100,res=scan(t)
     let mid=0,skin=0,labels=[]
     for(const a of res.pairs){
       mid+=total(a.mid);skin+=total(a.skin||a.shell)
       if(total(a.mid)>.0001)labels.push(Array.isArray(a.pair)?a.pair.join('–'):a.pair)
     }
     rows.push({t,mid,skin,labels,pairs:res.pairs})
     if(i%4===0){report.textContent='正在检查相邻纸面　'+(i+1)+' / '+frameCount;await paint()}
   }
 }finally{scan.dispose()}
 if(!report.isConnected||!modal.open)return
 const n=rows.filter(f=>f.mid>.0001).length,end=rows.at(-1)
 const peak=rows.reduce((a,b)=>a.mid>b.mid?a:b)
 const fmt=x=>round(x*100,1)+'%'
 const length=x=>x>0&&x<.01?'＜0.01':round(x,2)
 const info=r=>fmt(r.t)+'　中面 '+length(r.mid)+' mm　表皮 '+length(r.skin)+' mm'+(r.labels.length?'<br>中面相交　'+r.labels.join('、'):'')
 report.innerHTML='<b>'+start+'% 至 100% · '+frameCount+' 帧</b>　中面穿越 '+n+' 帧　表皮相交 '+rows.filter(f=>f.skin>.0001).length+' 帧'+
 '<div class="heat">'+rows.map((r,i)=>'<button data-row="'+i+'" title="'+fmt(r.t)+'" aria-label="查看 '+fmt(r.t)+'" style="background:'+(r.mid>.0001?'#c14439':r.skin>.0001?'#d4973b':'#289c86')+'"></button>').join('')+'</div>'+
 '红色有中面穿越　橙色仅表皮相交　绿色未检出<br>闭合帧　'+info(end)+'<hr><div id="hitrow"></div>'+
 '<div class="scanButtons"><button class="outline" id="jumpHit">定位这一帧</button><button class="outline" id="saveHits">导出逐帧 CSV</button></div>'+
 '<p>点击色条查看各帧。数字为交线总长，不能当作穿深。仅检查标准联动下的'+(m.crown?'旋折主片 M、反折三角 G 与上糊耳 L':'开槽花瓣')+'，含折角邻域。共面、相切和采样间的碰撞可能漏检。需用实纸确认开合及保持力。</p>'
 let current
 function select(r){
   current=r
   report.querySelector('#hitrow').innerHTML=(r===peak&&n?'中面交线最长　':'选中帧　')+info(r)
   report.querySelectorAll('[data-row]').forEach((a,i)=>a.classList.toggle('mark',rows[i]===r))
 }
 select(n?peak:end)
 report.querySelectorAll('[data-row]').forEach((a,i)=>a.onclick=()=>select(rows[i]))
 report.querySelector('#jumpHit').onclick=()=>{modal.close();seek(current.t)}
 report.querySelector('#saveHits').onclick=()=>{
   const csv=['型号,制造长_mm,制造宽_mm,制造高_mm,纸厚_mm,进度_pct,配对,中面交线_mm,表皮交线_mm']
   for(const r of rows)for(const a of r.pairs.length?r.pairs:[null]){
     csv.push([m.c.id,...m.d.make.map(x=>round(x)),m.s.t,round(r.t*100,1),Array.isArray(a?.pair)?'P'+a.pair.join('-P'):a?.pair||'none',round(total(a?.mid),5),round(total(a?.skin||a?.shell),5)].join(','))
   }
   download(m.c.id+'-花盖相交检查.csv','\ufeff'+csv.join('\r\n'),'text/csv;charset=utf-8')
 }
}
