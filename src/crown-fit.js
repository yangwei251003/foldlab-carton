import {area,union} from './geometry.js'
import {round} from './catalog.js'
import {line} from './drawing.js'

// Project each round extension against its neighbour on the lid plane.
export function crownFit(p){
 const {S,R}=p.twist
 const leaves=p.faces.filter(f=>f.role==='twist').map(f=>{
   const map=([x,y])=>{
     let u=x-S*f.ring,v=-y
     for(let j=0;j<f.ring;j++)[u,v]=[S-v,u]
     return [u,v]
   }
   return {sheet:f.p.map(map),arc:f.p.slice(2).map(map),radius:f.capRadius}
 })
 const pairs=leaves.map((a,i)=>{
   const b=leaves[(i+1)%4].sheet
   const footprint=Math.abs(area(a.arc))
   const shared=footprint+Math.abs(area(b))-union([a.arc,b]).reduce((v,l)=>v+area(l),0)
   return {i,footprint,shared:Math.min(footprint,Math.max(0,shared))}
 })
 return {leaves,pairs,S,R,throat:S-2*R,count:pairs.filter(a=>a.shared>.001).length,min:Math.min(...pairs.map(a=>a.shared))}
}
export function crownFigure(m){
 const {leaves,pairs,S,throat}=m.crown
 const inks=['#1e59ce','#167f77','#8756bc','#b3691e']
 const lid='<svg viewBox="-3 -3 '+(S+6)+' '+(S+6)+'" style="width:100%;max-height:190px">'+leaves.map(({sheet,arc},i)=>
   '<path d="'+line(sheet)+'" fill="'+inks[i]+'" fill-opacity=".12" stroke="'+inks[i]+'" stroke-width="'+.004*S+'"/><path d="'+line(arc)+'" fill="'+inks[i]+'" fill-opacity=".72"/><text x="'+(S*[.76,.91,.24,.09][i])+'" y="'+(S*[.105,.78,.94,.26][i])+'" text-anchor="middle" font-size="'+S*.065+'" fill="'+inks[i]+'">'+(i+1)+'</text>').join('')+'</svg>'
 return '<h3>圆瓣与相邻主片的平面投影</h3>'+lid+
   '<table style="width:100%"><tr><th>瓣 → 主片</th><th>相叠 mm²</th><th>占圆瓣</th></tr>'+pairs.map(({i,shared,footprint})=>'<tr><td>'+(i+1)+' → '+((i+1)%4+1)+'</td><td>'+round(shared,2)+'</td><td>'+round(shared/footprint*100,2)+'%</td></tr>').join('')+'</table>'+
   '<p>深色为圆瓣延伸区。两对边的定位高之和比边长少 '+round(throat)+' mm，此值不等于成盒后实际孔径。仅计算主片与圆瓣在理想盖平面的覆盖，忽略反折片、纸厚变形与摩擦。通过旋合、轻提和循环开合试验确认是否松脱。</p>'
}
