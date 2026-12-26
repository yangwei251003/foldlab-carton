// Chapter markers point to the same parametric motion used by the live rig and export.
export function chapters(c){
 const common=[[0,'平铺'],[.46,'围合盒身'],[.56,'折底翼'],[.715,'封底']]
 let steps
 if(c.auto)return [[0,'平铺'],[.18,'预折底翼'],[.29,'反折胶片'],[.5,'合缝压平'],[.67,'撑开盒身'],[.81,'底齿搭接'],[.92,c.n?'旋合圆瓣':'送入插舌'],[1,'成盒']]
 if(c.type==='flower')steps=[...common.slice(0,3),[.70,'预弯花瓣'],[.805,'顺次搭接'],[.91,'保留搭接间隙'],[.955,'收末瓣']]
 else if(c.type==='twist')steps=[...common,[.8,'旋折盖面'],[.95,'反折三角']]
 else if(c.type==='pyramid')steps=[[0,'平铺'],[.5,'聚拢侧壁'],[.88,'对齐绳孔']]
 else if(c.type==='tray')steps=[[0,'平铺'],[.28,'竖起侧壁'],[.49,'收角耳'],[.65,c.roll?'卷边':c.hinge?'预折盖片':'围合'],...c.drawer?[[.83,'推入外套']]:c.lid?[[.86,'落盖']]:c.hinge?[[.92,'合盖']]:[]]
 else if(c.type==='sleeve')steps=[[0,'平铺'],[.25,'折主壁'],[.42,'围筒']]
 else if(c.open)steps=common
 else steps=[...common,[.81,c.type==='gable'?'起屋脊':'收上翼'],[.93,c.type==='tuck'?'送入插舌':'合上盖']]
 return steps.concat([[1,'成盒']])
}
export const duration=m=>m.c.auto?9600:(m.lock||m.c.type==='twist')?7600:5200
export function outputSize(s){
 const r=({view:1.2,square:1,wide:16/9,tall:9/16,land:4/3,portrait:3/4})[s.ratio]||1.2
 const size=Math.round(s.resolution)*1024
 return [Math.round(size*Math.min(1,r)),Math.round(size/Math.max(1,r))]
}
