import {build,fresh} from '../src/model.js'
import {pathToFileURL} from 'node:url'
import {crownScan,types} from '../src/crown-scan.js'
export {crownScan}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2)
  const number=(key,d)=>Number(args.find(v=>v.startsWith('--'+key+'='))?.split('=')[1]??d)
  const count=Math.max(2,number('frames',39)),times=args.filter(v=>!v.startsWith('--')).map(Number)
  if(!times.length)for(let i=0;i<count;i++)times.push(.81+.19*i/(count-1))
  const scan=crownScan(build({...fresh('AB04'),t:number('thickness',.5)}))
  const result=times.map(t=>scan(t))
  scan.dispose()
  if(args.includes('--json'))console.log(JSON.stringify(result))
  else{
    console.log('t      M-M         M-G         G-G         M-glue      G-glue    mid / skin intersection lengths (mm)')
    for(const {t,totals,pairs} of result){
      const cols=types.map(k=>[totals[k].mid,totals[k].skin].map(v=>v.toFixed(2)).join('/').padEnd(13))
      console.log(t.toFixed(4),cols.join(' '))
      if(args.includes('--pairs'))for(const {pair,mid,skin} of pairs)
        console.log(' ',pair,mid.length.toFixed(4),skin.length.toFixed(4),'xyz',(mid.xyz||skin.xyz).map(v=>v.toFixed(2)).join(','))
    }
  }
}
