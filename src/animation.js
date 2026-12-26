// Animated WebP. Each frame is rendered directly from the 3D folding rig.
import {duration as playTime} from './sequence.js'
const asc=s=>new TextEncoder().encode(s)
const number=(n,len)=>Uint8Array.from({length:len},(_,i)=>(n>>>(i*8))&255)
const join=parts=>{
 const a=new Uint8Array(parts.reduce((n,p)=>n+p.byteLength,0))
 let i=0;for(const p of parts){a.set(p,i);i+=p.byteLength}return a
}
const le3=n=>number(n,3),le4=n=>number(n,4)
const chunk=(type,data)=>join([asc(type),le4(data.length),data,new Uint8Array(data.length%2)])
async function webpPixels(a){
 const blob=await new Promise(res=>a.toBlob(res,'image/webp',.9))
 if(!blob||blob.type!=='image/webp')throw Error('当前浏览器不支持 WebP 编码，请用 Chrome 或 Edge')
 const buf=await blob.arrayBuffer(),bytes=new Uint8Array(buf),view=new DataView(buf)
 let i=12
 while(i+8<=bytes.length){
   const tag=String.fromCharCode(...bytes.subarray(i,i+4)),len=view.getUint32(i+4,true)
   const end=i+8+len+(len&1)
   if(tag==='VP8 '||tag==='VP8L')return bytes.slice(i,end)
   i=end
 }
 throw Error('WebP 编码失败')
}
export async function animateWebP(stage,speed,progress,isStopped){
 const w=840,h=740,N=stage.m.c.auto?160:playTime(stage.m)>6000?126:84,duration=Math.round(playTime(stage.m)/N/speed)
 const parts=[asc('WEBP'),chunk('VP8X',join([le4(2),le3(w-1),le3(h-1)])),chunk('ANIM',new Uint8Array(6))]
 for(let i=0;i<=N;i++){
  if(isStopped())return null
  const pixels=await webpPixels(stage.still(i/N,w,h,true))
  parts.push(chunk('ANMF',join([le3(0),le3(0),le3(w-1),le3(h-1),le3(i===N?1700:i===0?360:duration),new Uint8Array([2]),pixels])))
  progress(Math.round((i+1)*100/(N+1)))
 }
 const body=join(parts)
 return new Blob([asc('RIFF'),le4(body.length),body],{type:'image/webp'})
}
