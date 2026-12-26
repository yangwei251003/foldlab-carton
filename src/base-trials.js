import {build,round} from './model.js'
import {packet} from './export.js'
import {strToU8,zipSync,unzipSync} from 'fflate'

// Vary only the tooth depth. Each trial keeps its own geometry and record.
export function baseTrials(s){
  const m=build(s),c=m.parts[0].crash
  if(m.blocked||!c)throw Error('请先处理自动底结构冲突')
  const g=c.geo,step=Math.min(Math.max(1,3*s.t),g.bite-g.minBite,g.maxBite-g.bite,m.d.H-g.depth-s.t-.1)
  if(step<.2)throw Error('当前搭接深接近边界，无法在两侧各取一档。请先调整至范围中间。')
  const files={},rows=['编号,搭接深_mm,纸厚_mm,锁齿最窄_mm,双胶区_mm2,空载撑开,开合次数,内长,内宽,内高,装载_g,静置_min,脱扣,胶区剥离,回弹,备注']
  for(const [i,k] of [-1,0,1].entries()){
    const sample=build({...s,bite:round(g.bite+k*step,4),loadG:0,holdMin:0,cycles:0,testNote:'',trial:'pending',bottomTrial:'pending'})
    if(sample.blocked)throw Error('有一档无法通过结构检查，请缩小搭接深或增大盒高')
    const a=sample.parts[0].crash,name=['A-short','B-current','C-long'][i]
    for(const [file,bytes] of Object.entries(unzipSync(packet(sample))))files[name+'/'+file]=bytes
    rows.push([name,sample.s.bite,s.t,round(a.minWidth),round(a.glueArea,1),...Array(12).fill('')].join(','))
  }
  files['trial-record.csv']=strToU8('\ufeff'+rows.join('\r\n'))
  files['readme.txt']=strToU8('按 A、B、C 分别裁整盒，统一纸批、纹向、底模和施胶。背胶图沿竖轴翻面，胶位图仅用于对位。按胶黏剂工艺压平固化。先空载撑开，再按实际装载试用。记录净空、卡底、回弹及脱扣。三档均为试样，不能据此认定额定承重。')
  return zipSync(files,{level:5})
}
