import {round,rad} from './catalog.js'
import {faceNames} from './kinematics.js'
export const esc=v=>String(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const a=x=>round(x,4)
export const xy=p=>p.map(a).join(' ')
export const line=(p,closed=true)=>'M'+p.map(xy).join('L')+(closed?'Z':'')
const layer=(name,data,color,thick,dash='',closed=true,scale=false)=>'<g id="'+name+'" fill="none" stroke="'+color+'" stroke-width="'+thick+'" '+(dash?'stroke-dasharray="'+dash+'"':'')+'>'+data.map(p=>'<path '+(scale?'vector-effect="non-scaling-stroke" ':'')+'d="'+line(p,closed&&p.length>2)+'"/>').join('')+'</g>'
export function xml(w,h,view,body,other=''){
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+a(w)+'mm" height="'+a(h)+'mm" viewBox="'+view.map(a).join(' ')+'" '+other+'>'+body+'</svg>'
}
export function lines(p){
  return layer('CUT',p.cut.concat(p.slits||[]),'#0000ff',.1)+layer('CREASE',p.folds,'#ff0000',.1,'',false)
}
export const svg=p=>{
  const b=p.b,pad=1;return xml(b.w+2,b.h+2,[b.x-pad,b.y-pad,b.w+2,b.h+2],lines(p))
}
export function artwork(p,s,url){
  const b=p.b,g=s.bleed
  return xml(b.w+2*g,b.h+2*g,[b.x-g,b.y-g,b.w+2*g,b.h+2*g],
    '<g id="BASE" fill="'+s.color+'"><path d="'+(p.bleed.length?p.bleed:p.outer).map(p=>line(p)).join('')+'"/></g>'+
    '<defs><clipPath id="shape"><path clip-rule="evenodd" d="'+p.cut.map(p=>line(p)).join('')+'"/></clipPath></defs>'+
    '<image id="PROOF_RGB" clip-path="url(#shape)" href="'+url+'" x="'+b.x+'" y="'+b.y+'" width="'+b.w+'" height="'+b.h+'" preserveAspectRatio="none"/>'+
    '<g id="TECH" style="display:none">'+lines(p)+'</g>')
}
export function diagram(p,s,opts={}){
  const b=p.b,unit=Math.max(b.w/420,b.h/340),u=unit*(opts.size||1),pad=u*(opts.dim===false?16:46)+s.bleed
  const w=b.w+2*pad,h=b.h+2*pad
  const sw=opts.screen?1.32:.72*u,ct=opts.screen?1.05:.62*u
  let content='<defs><pattern id="hatch" width="'+4*u+'" height="'+4*u+'" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line stroke="#a0aabd" stroke-width="'+u+'" y2="'+4*u+'"/></pattern></defs>'
  content+='<path fill="#fff" fill-rule="evenodd" d="'+p.cut.map(p=>line(p)).join('')+'"/>'
  if(opts.photo)content+='<defs><clipPath id="netclip"><path clip-rule="evenodd" d="'+p.cut.map(p=>line(p)).join('')+'"/></clipPath></defs><image href="'+opts.photo+'" x="'+b.x+'" y="'+b.y+'" width="'+b.w+'" height="'+b.h+'" preserveAspectRatio="none" clip-path="url(#netclip)"/>'
  if(!opts.photo)content+=p.faces.filter(f=>f.role==='glue'&&!f.auto).map(f=>'<path d="'+line(f.p)+'" fill="url(#hatch)"/>').join('')
  if(!opts.photo&&p.crash)for(const {zone,mate} of p.crash.pairs){
    content+='<path d="'+line(zone)+'" fill="#ffc46377" stroke="#c27a14" stroke-width="'+u*.55+'"/><path d="'+line(mate)+'" fill="#6accc064" stroke="#118b82" stroke-width="'+u*.55+'"/>'
  }
  if(opts.bleed!==false)content+=layer('BLEED',p.bleed,'#32a477',opts.screen?.95:.49*u,'',true,opts.screen)
  if(opts.safe)content+=layer('SAFE',p.safe,'#a26dca',opts.screen?1:.52*u,[2*u,2*u].join(' '),true,opts.screen)
  if(opts.cut!==false)content+=layer('CUT',p.cut.concat(p.slits||[]),'#255bd2',sw,'',true,opts.screen)
  if(opts.fold!==false)content+=layer('CREASE',p.folds,'#ed5e53',ct,[5*u,3*u].join(' '),false,opts.screen)
  if(opts.active!=null&&p.faces[opts.active])content+='<path d="'+line(p.faces[opts.active].p)+'" fill="#3374ff30" stroke="#2656ee" stroke-width="'+u+'"/>'
  if(opts.screen)content+=p.faces.map((f,i)=>'<path data-face="'+i+'" d="'+line(f.p)+'" fill="transparent"><title>'+faceNames[f.role]+' · '+(i+1)+'</title></path>').join('')
  if(opts.dim!==false){
    const dim=(x1,x2,y,rot,major=false)=>{
      const width=x2-x1,txt=round(width,2).toString()
      if(width<.001)return ''
      if(!major&&width<txt.length*4.8*u)return ''
      const y0=major?y-3.5*u:y-2.9*u,y1=2.9*u
      return '<g transform="'+(rot?'translate('+b.x+' 0) rotate(90)':'translate(0 '+b.y+')')+'">'+
        '<path stroke="'+(major?'#586375':'#8793a5')+'" fill="none" stroke-width="'+.58*u+'" d="M'+x1+' '+y0+'V'+y1+'M'+x2+' '+y0+'V'+y1+'M'+x1+' '+y+'H'+x2+'"/>'+
        '<path fill="#626f85" d="M'+x1+' '+y+'l'+4*u+' '+(-1.3*u)+'v'+2.6*u+'Z M'+x2+' '+y+'l'+(-4*u)+' '+(-1.3*u)+'v'+2.6*u+'Z"/>'+
        '<text x="'+(x1+x2)/2+'" y="'+(y-3.2*u)+'" text-anchor="middle" stroke="white" stroke-width="'+2.5*u+'" paint-order="stroke" font-size="'+(major?11:10.4)*u+'" font-weight="'+(major?600:400)+'" fill="#414e61">'+txt+'</text></g>'
    }
    let labels=''
    for(const [name,rot] of [['x',false],['y',true]]){
      const arr=p.dims[name]
      if(rot){
        const yy=b.x
        // With the local dimension axis rotated, positive offsets point to the left.
        let seg=''
        for(let i=1;i<arr.length;i++)seg+=dim(arr[i-1],arr[i],-11*u,true)
        seg+=dim(b.y,b.b,-31*u,true,true)
        labels+=seg.replaceAll('translate('+yy+' 0) rotate(90)','translate('+b.r+' 0) rotate(90)')
      }else{
        for(let i=1;i<arr.length;i++)labels+=dim(arr[i-1],arr[i],-11*u,false)
        labels+=dim(b.x,b.r,-31*u,false,true)
      }
    }
    content+='<g id="DIMENSIONS" font-family="Arial,sans-serif" pointer-events="none">'+labels+'</g>'
  }
  const box=opts.screen?[b.x-pad*.48,b.y-pad,b.w+pad*1.57,b.h+pad*1.45]:[b.x-pad,b.y-pad,w,h]
  return xml(w,h,box,content,'class="drawing"')
}
export function petalFigure(p,s){
 const q=p.pet
 if(!q)return ''
 const u=Math.min(104/(q.R+s.reach),104/q.w),x=80-q.w*u/2,y=127
 const pt=([a,b])=>[x+a*u,y-b*u]
 const [ox,oy]=pt(q.O),[mx,my]=pt(q.mouth),r=21
 const gamma=q.alpha*rad
 return '<svg viewBox="0 0 240 152" class="petdraw" xmlns="http://www.w3.org/2000/svg">'+
 '<path d="'+line(q.outline.map(pt))+'" fill="#e8efff" stroke="#376dea" stroke-width="1.4"/>'+
 '<path d="M'+x+' '+y+'L'+ox+' '+oy+'H144 M'+ox+' '+oy+'V'+y+'" stroke="#5575b8" stroke-dasharray="3 2" fill="none"/>'+
 '<path d="M'+(x+r)+' '+y+'A'+r+' '+r+' 0 0 0 '+(x+r*Math.cos(gamma))+' '+(y-r*Math.sin(gamma))+'" stroke="#255bd7" fill="none"/>'+
 '<path stroke="#eb6a25" stroke-width="1.4" d="M'+ox+' '+oy+'L'+mx+' '+my+'L150 25H165" fill="none"/>'+
 '<circle cx="'+ox+'" cy="'+oy+'" r="2.6" fill="#eb6a25"/>'+
 '<g font-size="10" fill="#47556e"><text x="'+(ox-12)+'" y="'+(oy-4)+'">O</text><text x="165" y="20" fill="#c05119">切口轴角</text><text x="165" y="36" fill="#c05119" font-size="13">'+s.angle+'°</text><text x="165" y="61">定位角</text><text x="165" y="77" fill="#2156be" font-size="13">'+q.alpha+'°</text><text x="165" y="104">锁点高度</text><text x="165" y="120" font-size="12">'+round(q.R,2)+' mm</text><text x="80" text-anchor="middle" y="142">'+round(q.w,2)+' mm</text></g></svg>'
}
