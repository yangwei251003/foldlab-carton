import {build} from './model.js'
import {round,clamp} from './catalog.js'
import {petalFigure,diagram,svg} from './drawing.js'
import {pdf,dxf,json} from './export.js'
import {zipSync,strToU8} from 'fflate'
export function crown(s){
  // Isolate the whole top and part of the wall. No alteration to the lock or the circumference.
  const H=clamp(Math.round(.55*s.L),22,48)
  const test={...s,basis:'make',H,L:build(s).d.L,coupon:true}
  const m=build(test)
  if(m.blocked)throw Error('该槽宽超出试算范围')
  return m.parts[0]
}
export function trialPack(s,angles=false){
 const step=Math.max(.1,round(s.t*.3,2))
 const values=[round(Math.max(s.t,s.slot-step)),s.slot,round(s.slot+step)]
 if(new Set(values).size<3){values[0]=s.slot;values[1]=round(s.slot+step);values[2]=round(s.slot+2*step)}
 if(angles){
   const base=clamp(s.angle,-9,36)
   values.splice(0,3,...[base-6,base,base+6].map(v=>round(v)))
 }
 const out={}
 let body='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>花瓣试锁记录</title><style>body{max-width:720px;margin:36px auto;font:15px/1.7 sans-serif;color:#172639}svg{width:320px}th,td{border:1px solid #bcc4cf;padding:12px}table{border-collapse:collapse;width:100%}</style><h1>花瓣试锁记录 · '+s.id+'</h1><p>保持纸张、纸纹、压痕与槽长一致，仅改变'+(angles?'切口轴角，固定槽宽 '+s.slot+' mm':'槽宽，固定轴角 '+s.angle+'°')+'。截取完整上环做试锁，无底板。蓝线裁切，红线压痕，打印选实际大小。每档用相同顺序糊侧缝，待胶干再窝入花瓣。选定后在完整盒上用同批纸复验。</p><p>纸厚 '+s.t+' mm，瓣端伸出 '+s.reach+' mm，轴长 '+round(crown(s).pet.len,2)+' mm。</p>'+petalFigure(crown(s),s)+'<table><tr><th>试条</th><th>'+(angles?'轴角 °':'槽宽 mm')+'</th><th>插入阻力</th><th>回弹与脱锁</th><th>槽根撕裂与开合次数</th></tr>'
 for(let [i,value] of values.entries()){
  const variant={...s,[angles?'angle':'slot']:value,trial:'pending',testNote:'',cycles:0,measuredSlot:0},key='ABC'[i],root=key+'-'+value+(angles?'deg':'mm')
  const m=build(variant)
  if(m.blocked||variant.slot>12)throw Error('试样 '+key+' 超出范围，'+(m.issues.find(e=>e.bad)?.text||'请缩小槽宽'))
  const p=crown(variant)
  out[root+'/crown-A4.pdf']=strToU8(pdf([p],true))
  out[root+'/crown-full.pdf']=strToU8(pdf([p]))
  out[root+'/crown.dxf']=strToU8(dxf(p));out[root+'/crown.svg']=strToU8(svg(p))
  out[root+'/dimensions.svg']=strToU8(diagram(p,variant))
  out[root+'/full-box.fold.json']=strToU8(json(variant))
  body+='<tr><td>'+key+'</td><td>'+value+'</td><td></td><td></td><td></td></tr>'
 }
 out['read-first.html']=strToU8(body+'</table><p>纸张批号 __________　纹向 __________　模切方式 __________</p><p>选定档位 ________　实测槽宽 ________　操作人 __________</p><p>每个目录中的 JSON 是对应档位的完整盒型，在工作台打开可继续调整。槽宽与刀缝均要考虑实测偏差。</p></html>')
 return zipSync(out,{level:5})
}
