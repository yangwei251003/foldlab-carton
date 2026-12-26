export const pi=Math.PI,rad=pi/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),round=(x,d=3)=>+x.toFixed(d)
const defaults={loadG:0,holdMin:0,bottomTrial:'pending',bite:36,seamTrim:0,capTrim:0,hTrim:0,profile:'standard',L:105,D:67,H:135,t:.5,basis:'make',comp:1,glue:14,tongue:17,gap:.6,bleed:3,safe:4,angle:18,reach:21,slot:.85,depth:28,window:60,roof:36,flap:16,
 topAngle:15,slotDepth:0,glueAngle:15,wing:0,shoulder:8,finish:'foil',texture:55,effect:75,coating:'paper',lightDir:-43,lightHeight:50,shadow:55,stackLift:0,resolution:2,ratio:'view',transparent:false,cycles:0,measuredSlot:0,trial:'pending',testNote:'',
 stockW:1092,stockH:787,margin:10,spacing:6,grain:'free',qty:1000,productL:0,productD:0,productH:0,
 paper:'silk',color:'#12534a',ink:'#ffdf9c',art:'mountain',brand:'山岚',caption:'MISTY PEAKS',sub:'高山乌龙茶',printScale:100,logoX:0,logoY:0,logoAngle:0,logoMode:'front',logo:'',light:100,back:'#eef0f2',rough:57,showInside:false}
export const numKeys=Object.keys(defaults).filter(k=>typeof defaults[k]==='number')
export const limits={loadG:[0,100000],holdMin:[0,100000],bite:[0,250],seamTrim:[0,8],capTrim:[0,15],hTrim:[-5,12],topAngle:[0,40],slotDepth:[0,200],glueAngle:[0,40],wing:[0,200],shoulder:[2,45],texture:[0,100],effect:[0,100],lightDir:[-180,180],lightHeight:[10,85],shadow:[0,100],stackLift:[0,100],resolution:[1,4],cycles:[0,10000],measuredSlot:[0,20],L:[30,800],D:[20,600],H:[15,850],t:[.15,6],comp:[0,3],glue:[5,65],tongue:[4,90],gap:[.1,10],bleed:[0,12],safe:[0,20],angle:[-15,42],reach:[4,85],slot:[.2,12],depth:[10,190],window:[25,85],roof:[10,220],flap:[4,65],stockW:[100,5000],stockH:[100,5000],margin:[0,100],spacing:[0,70],qty:[1,1000000],productL:[0,1500],productD:[0,1500],productH:[0,1500],rough:[2,100],light:[35,180],printScale:[10,230],logoX:[-70,70],logoY:[-70,70],logoAngle:[-180,180]}
const item=(id,name,type,dim,note,attrs={})=>({id,name,type,cat:({AB:'自锁底',TW:'花锁',FL:'花锁',TR:'盘盒',ML:'运输',SC:'运输',TU:'折叠'})[id.slice(0,2)]||'异形',note,...attrs,defaults:{...defaults,...dim}})
export const catalog=[
item('AB04','花型锁口自锁底盒','twist',{L:120,D:120,H:160,t:.5,glue:16,gap:.4,bite:0,basis:'inner'},'先反折预糊底翼，压平固化，撑开后再顺向旋合四片圆瓣。',{auto:true,n:4,cap:true}),
item('AB01','插锁盖自锁底盒','tuck',{L:120,D:70,H:155,t:.5,gap:.4,bite:20,glue:16,tongue:18,wing:31},'两组反折片预糊，撑底后折防尘翼并插入锁肩。',{straight:true,lockTuck:true,auto:true}),
item('AB02','开窗自锁底盒','tuck',{L:150,D:85,H:175,t:.5,gap:.4,bite:24,glue:16,tongue:18,wing:36},'贴窗留出底翼行程，试撑时检查膜边剥离与卡底。',{straight:true,lockTuck:true,auto:true,win:true}),
item('FL06','六瓣花锁盒','flower',{L:60,H:75},'沿同一方向依次搭瓣，抬起首瓣，把末瓣送入首瓣下方。',{n:6}),
item('TU08','后开正向插锁盒','tuck',{profile:'card',L:145.6,D:40.6,H:211.6,t:.5,glue:16,tongue:20,wing:31,glueAngle:15,shoulder:8},'两端同向，防尘翼先折，锁肩轻压入两侧。复核回弹、锁肩挂持及开裂。',{straight:true,lockTuck:true}),
item('TW06','六边旋折花盖盒','twist',{L:120*Math.tan(pi/6),H:200,flap:27,glue:16},'竖棱压至顶端，预折反向斜线。围合粘好侧缝，向内顺次收拢。',{n:6}),
item('TU01','反插舌盒','tuck',{},'上盖连后板，底盖连前板。先折防尘翼，再插主舌。'),
item('TR04','天地盖礼盒','tray',{L:160,D:110,H:55,depth:30},'托盘四角糊合，盖从顶部套入。试装四角叠厚和脱盖阻力。',{lid:true}),
item('TR06','抽屉套盒','tray',{L:165,D:95,H:45,gap:1},'内托糊角，外套糊口留在侧壁。沿长边抽拉复查松紧。',{drawer:true}),
item('TR08','翼插翻盖盒','tray',{L:180,D:120,H:52,t:.7,tongue:24},'四角糊合，将两侧盖翼和前舌插入盘内。',{hinge:true,wings:true}),
item('ML01','卷边飞机盒','tray',{L:205,D:135,H:48,t:1.4,gap:.7,tongue:30},'先竖前后墙，短耳收进两侧回折壁。将四个凸舌压进底板槽，再插入盖翼及前舌。',{roll:true,hinge:true,wings:true}),
item('FL04','四瓣花锁盒','flower',{L:92,H:80,reach:26},'对角定位锁点，按顺序窝入，观察切口根部是否撕裂。',{n:4}),
item('TU02','同向插舌盒','tuck',{L:95,D:50,H:155},'上下主盖同接后板，正面无主盖铰线。',{straight:true}),
item('TU03','开窗插盒','tuck',{L:105,D:50,H:160},'正面切空，若需贴窗膜请预留边框和内贴粘接区。',{win:true}),
item('TR01','四角糊盘','tray',{L:154,D:104,H:40},'长壁两端糊耳折入短壁内，压紧固定。'),
item('FL08','八瓣花锁盒','flower',{L:46,H:78,reach:16,t:.4,slot:.7,flap:14},'八片同时向内预弯，顺次窝进，复核中心叠厚。',{n:8}),
item('TU04','挂孔展示盒','tuck',{L:94,D:42,H:134,depth:34},'一体挂片留直，主盖由前向后插合。挂载能力需另做试验。',{hang:true}),
item('TU05','双端糊封盒','seal',{L:144,D:56,H:186},'先折短翼，再折内盖和外盖，在重叠带内施胶封合。'),
item('TU06','两端通套','sleeve',{L:110,D:42,H:148},'按内装物外廓加间隙后定尺寸，两端敞口，糊侧缝。'),
item('TU07','展示开窗套','sleeve',{L:106,D:40,H:145},'正面镂空，组装后确认窗口对图和框边强度。',{win:true}),
item('TR02','双折边托盘','tray',{L:165,D:100,H:42},'四角糊耳固定，长壁回折形成双层，回折边留厚度间隔。',{double:true}),
item('TR03','取物口托盘','tray',{L:156,D:104,H:48},'带半圆指口的陈列托盘，糊角后检查取物空间。',{notch:true}),
item('TR05','全罩天地盒','tray',{L:142,D:92,H:70,gap:1},'全深盖两侧设指口，试装时校核放气和开盖阻力。',{lid:true,deep:true}),
item('TR07','书式翻盖盒','tray',{L:185,D:126,H:42,tongue:24},'盘背连盖，前舌插入。需封签时另计贴签面积。',{hinge:true}),
item('TR09','开窗连盖盒','tray',{L:192,D:124,H:50,tongue:22},'盖板开窗，先贴内膜再组盘，确认折线与胶区避让。',{hinge:true,win:true}),
item('ML02','免胶锁边盘','tray',{L:163,D:115,H:36,t:1.1,gap:.65},'四角耳夹在双层侧壁内。沿桥宽预折后，将两侧各两个凸舌压进盘底开槽。',{roll:true}),
item('ML03','开窗飞机盒','tray',{L:210,D:140,H:56,t:1.2,gap:.75,tongue:32},'开窗盖配双侧插翼。卷边锁紧四角后再合盖，复核侧翼避让和开窗框强度。',{roll:true,hinge:true,wings:true,win:true}),
item('SC01','对口开槽箱','rsc',{L:310,D:220,H:190,t:3,glue:35,gap:1.5,paper:'kraft'},'短摇盖先折，长摇盖居中对口，需胶带封箱。尺寸补偿按楞型复核。'),
item('SC02','全叠开槽箱','rsc',{L:300,D:165,H:160,t:2.3,glue:32,gap:1.5,paper:'kraft'},'内摇盖先收，再逐一合上全叠外盖，复核盖层补偿。',{over:true}),
item('SC03','半开槽箱','rsc',{L:285,D:195,H:160,t:2.5,glue:32,gap:1.2,paper:'kraft'},'仅底部对口封合，顶部敞开，可另配罩盖。',{open:true}),
item('SC04','双提孔箱','rsc',{L:325,D:210,H:198,t:3,glue:32,gap:1.2,paper:'kraft'},'两端开圆角提孔，按承重需求另加补强片并做提拉试验。',{handle:true}),
item('TW04','四边圆瓣旋折盒','twist',{L:120,H:160,flap:28,glue:16},'半圆瓣向心旋合，底边短翼与整盖胶封。试折时检查首尾瓣回弹。',{n:4,cap:true}),
item('TW05','五边旋折花盖盒','twist',{L:120*Math.tan(pi/5),H:200,flap:27,glue:16},'奇数边底盖在顶点方向多出一段，注意纸张排版和底部糊合。',{n:5}),
item('TW08','八边旋折花盖盒','twist',{L:120*Math.tan(pi/8),H:200,flap:27,glue:16},'沿八道斜线反压，交替内收。叠层多，试纸时留意盖面回弹。',{n:8}),
item('SP03','三棱柱盒','poly',{L:98,H:175},'上下三角盖与短翼糊封。先预折各条棱线，再合围。',{n:3}),
item('SP06','六棱柱盒','poly',{L:56,H:125},'六边形整盖与短翼糊封，从对边向内压合。',{n:6}),
item('SP08','八棱柱盒','poly',{L:47,H:114,flap:14},'多棱筒围合后将短翼内折，双端胶封。',{n:8}),
item('PY04','方底束带盒','pyramid',{L:110,H:125,slot:4},'四片斜壁靠拢，顶孔穿绳收束。另备丝带。',{n:4}),
item('PY03','三角束口盒','pyramid',{L:125,H:108,slot:4},'三角底，三片斜壁向心合拢后穿绳。',{n:3}),
item('GB01','屋脊礼盒','gable',{L:132,D:78,H:95,roof:42,depth:30},'山墙直立，斜顶两面合拢，在屋脊对贴提片。提孔须试提。',{handleTop:true})
]
export const find=id=>catalog.find(d=>d.id===id)||catalog[0]
export const fresh=id=>{const c=find(id);return {id:c.id,...c.defaults,...c.type==='rsc'?{color:'#bf996d',ink:'#492e1e',rough:91,stockW:1450,stockH:1050}:{},title:c.name}}
export function dimensions(s,c=find(s.id)){
 const k=s.t*s.comp, off=s.basis==='inner'?k:s.basis==='outer'?-k:0,a=c.n?Math.tan(pi/c.n):1
 if(c.id==='AB04'){
   // Empirical inner-to-score calibration. Do not round the 2t stack.
   const samples=new Map([[.2,.2],[.25,.3],[.33,.4],[.42,.5],[.5,.6],[.55,.7],[.6,.7],[.7,.9],[.8,1]])
   const ref=samples.get(s.t)
   const side=(ref??Math.round(12.2*s.t)/10)*s.comp,high=side+2*s.t+s.hTrim
   const out=2*s.t-side
   const L=s.L+(s.basis==='inner'?side:s.basis==='outer'?-out:0)
   const H=s.H+(s.basis==='inner'?high:s.basis==='outer'?-out:0)
   const seam=s.seamTrim||(s.t>=.6?1:.5)
   return {L,D:L,H,k,seam,side,high,out,observed:ref!=null&&s.comp===1&&!s.hTrim&&!s.seamTrim,inner:[L-side,L-side,H-high],outer:[L+out,L+out,H+out],make:[L,L,H]}
 }
 const L=s.L+a*off,D=c.n?L/a:s.D+off,H=s.H+off
 // White-card preview measurements, ordered [lid setback, first inset, main-side relief].
 const card=c.id==='TU08'&&s.profile==='card'?new Map([[.35,[.5,.2,.73]],[.42,[.65,.25,.77]],[.5,[.75,.3,1.07]],[.55,[.55,.55,1]]]).get(s.t):null
 return {L,D,H,k,...(c.lockTuck?{card,seam:s.seamTrim||(card ? .5 : s.t),allowance:s.capTrim||(card?card[0]:1.5*s.t)}:{}),inner:[L-a*k,D-k,H-k],outer:[L+a*k,D+k,H+k],make:[L,D,H]}
}

// Fit two independent first-article residuals. One edge variable for the
// whole square ring. Recalculate the height term AFTER changing that edge.
export function refit(s,edge,height){
 if(s.id!=='AB04'||s.basis!=='inner'||![edge,height].every(v=>Number.isFinite(v)&&v>0))throw Error('按内尺寸建模后填入同一白样的净边长、净高。')
 const d=dimensions(s),base=dimensions({...s,comp:1}).side
 const comp=round((d.L-edge)/base)
 const hTrim=round(d.H-height-comp*base-2*s.t)
 if(comp<0||comp>3||comp*base>2*s.t+1e-6||hTrim<limits.hTrim[0]||hTrim>limits.hTrim[1]||d.H<height)
   throw Error('偏差超出当前模型范围，先检查打印比例、基准、压痕与测量位置。')
 return {...s,comp,hTrim}
}
