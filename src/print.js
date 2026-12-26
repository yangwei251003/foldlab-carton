import {bounds} from './geometry.js'
import {pi,rad} from './catalog.js'
export const papers=[
 ['silk','细纹特种纸','#12534a',57],['ivory','象牙白卡','#f1eadb',76],['kraft','原色牛卡','#bd9364',91],
 ['linen','亚麻纹纸','#812e26',82],['gloss','亮膜铜版','#173960',15],['pearl','珠光纸','#d2c0bd',32]]
export const palette=['#12534a','#184577','#862e28','#ee682d','#e8c68c','#d2c0bd','#f2efe5','#24252b']
function rnd(seed=109){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
export function canvas(w,h){
  const a=document.createElement('canvas');a.width=Math.ceil(w);a.height=Math.ceil(h);return a
}
function path(c,p){p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}
function disc(c,x,y,r){c.beginPath();c.arc(x,y,r,0,2*pi);c.fill()}
function mountains(c,s,f,w,h){
  const n=f.wall??f.idx,random=rnd(966+n),ink=s.ink
  const unit=Math.min(w,h)
  if(f.role==='side'||f.role==='back'){
    c.fillStyle=ink;disc(c,w*.68,h*.34,.081*unit)
    c.lineWidth=.003*unit
    c.beginPath();c.arc(w*.68,h*.34,.104*unit,0,pi*2);c.stroke()
    for(let j=0;j<4;j++){
      let x=(.21+random()*.27)*w,y=(.32+random()*.15)*h
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+.029*unit,y,x+.04*unit,y+.027*unit)
      c.quadraticCurveTo(x+.053*unit,y,x+.08*unit,y-.004*unit);c.stroke()
    }
  }
  const steps=104
  for(let layer=0;layer<4;layer++){
    const p=[],base=h-(.41-layer*.095)*unit
    for(let i=0;i<=steps;i++){
      const t=i/steps,theta=(n+t)*2*pi
      const y=base+unit*(.069*Math.sin(theta*.8+layer*2.46)+.036*Math.sin(theta*1.56-1.8)+.016*Math.cos(4.2*theta+layer)+.005*random())
      p.push([w*t,y])
    }
    c.fillStyle=s.color;c.globalAlpha=1;c.beginPath();path(c,[...p,[w,h],[0,h]]);c.fill()
    c.fillStyle=ink;c.globalAlpha=[.24,.05,.17,.05][layer];c.fill()
    c.strokeStyle=ink
    for(let q=0;q<14;q++){
      c.globalAlpha=q===0?.95:.57-q*.026;c.lineWidth=(q===0?.004:.00155)*unit
      c.beginPath()
      for(const [x,y] of p)c.lineTo(x,y+unit*q*.010+unit*.0018*q*Math.sin(x/w*8+layer))
      c.stroke()
    }
    if(layer===2){
      c.globalAlpha=.94;c.fillStyle=ink
      for(let k=0;k<19;k++){
        const i=Math.floor((.12+.74*random())*steps),[x,y]=p[i],d=unit*(.022+random()*.07)
        for(let j=0;j<3;j++){const r=d*(.1+j*.045),v=y-d*(.56-j*.29)
          c.beginPath();path(c,[[x-r,v],[x,v-d*.48],[x+r,v]]);c.fill()}
      }
    }
  }
  c.globalAlpha=1
}
function bloom(c,s,w,h,pet){
  const u=Math.min(w,h)
  c.save();c.translate(w*(pet?.43:.86),h*(pet?.6:.9))
  c.strokeStyle=s.ink
  for(let j=0;j<18;j++){
    c.rotate(2*pi/18)
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-u*.16,-u*.49,-u*.064,-u*.72,0,-u*.8)
    c.bezierCurveTo(.064*u,-.72*u,.16*u,-.49*u,0,0)
    c.globalAlpha=.12+(j%3)*.074;c.fill();c.globalAlpha=.68;c.lineWidth=.003*u;c.stroke()
    c.beginPath();c.moveTo(0,0);c.lineTo(0,-u*.72);c.stroke()
  }
  c.restore()
}
function drawFront(c,s,f,w,h,img){
  const u=Math.min(w,h), scale=s.printScale/100
  c.save()
  c.translate(w*(.5+s.logoX/100),h*((f.role==='front'&&s.art==='mountain'?.39:.5)+s.logoY/100))
  c.rotate(s.logoAngle*rad);c.scale(scale,scale)
  if(img&&s.art==='custom'){
    const d=.72*Math.min(w/img.width,h/img.height)
    c.drawImage(img,-img.width*d/2,-img.height*d/2,img.width*d,img.height*d)
  }else if(s.art!=='plain'&&s.art!=='custom'){
    c.fillStyle=c.strokeStyle=s.ink;c.textAlign='center';c.textBaseline='middle'
    const label=(str,y,size,family,spacing)=>{
      c.font=size*u+'px '+family
      if('letterSpacing'in c)c.letterSpacing=spacing*u+'px'
      c.fillText(str,spacing*u/2,y*u,w*.83)
    }
    disc(c,0,-.235*u,.031*u)
    c.lineWidth=u*.003
    for(let i=0;i<3;i++){c.beginPath();c.moveTo(-.071*u,(-.211+.012*i)*u);c.lineTo(.071*u,(-.211+.012*i)*u);c.stroke()}
    label(s.brand,-.014,.214,'"Songti SC",SimSun,serif',.045)
    label(s.caption,.139,.039,'Georgia,serif',.012)
    label(s.sub,.266,.044,'"Microsoft YaHei",sans-serif',.022)
  }
  c.restore()
}
// No baked light or simulated substrate noise in RGB alignment proofs.
// Reuse the same artwork transforms for the spot-effect coverage plate.
const localArtwork=new WeakMap()
export function paint(p,s,img,max=2550,mask=false){
  const b=p.b,sc=Math.min(max/Math.max(b.w,b.h),16),a=canvas(b.w*sc,b.h*sc),c=a.getContext('2d')
  if(img&&!mask)localArtwork.set(a,img)
  c.fillStyle=s.color;c.fillRect(0,0,a.width,a.height)
  c.scale(a.width/b.w,a.height/b.h);c.translate(-b.x,-b.y)
  for(const f of p.faces){
    const {x,y,w,h}=bounds([f.p]),u=Math.min(w,h)
    c.save();c.beginPath();path(c,f.p);for(const h of f.holes)path(c,h);c.clip('evenodd')
    c.translate(x,y)
    // The outer print of the near and far walls turns over with the tray.
    const pyramid=s.id.startsWith('PY'),wall=f.role==='side'||f.role==='front'
    let turn=0
    if(p.kind==='tray'&&!pyramid&&(f.role==='front'||f.role==='hero'))turn=2
    if(p.kind==='cover'&&wall&&y<0)turn=2
    if(p.kind==='wrap'&&f.role==='front')turn=1
    if((p.kind==='tray'&&!pyramid||p.kind==='cover')&&wall&&x<0)turn=p.kind==='tray'?-1:1
    if((p.kind==='tray'&&!pyramid||p.kind==='cover')&&wall&&x>=p.pose.L-.01)turn=p.kind==='tray'?1:-1
    if(turn){c.translate(w/2,h/2);c.rotate(turn*pi/2);c.translate(-(turn===2?w:h)/2,-(turn===2?h:w)/2)}
    const fw=Math.abs(turn)===1?h:w,fh=Math.abs(turn)===1?w:h
    c.fillStyle=c.strokeStyle=s.ink
    const face=['front','hero','side','back'].includes(f.role)
    if(f.role==='glue'&&!f.auto){c.fillStyle=mask?'#000':'#dbc7a6';c.fillRect(0,0,w,h)}
    if(s.art==='mountain'&&face&&p.kind!=='wrap')mountains(c,s,f,fw,fh)
    if(s.art==='bloom'&&face)bloom(c,s,fw,fh,false)
    if(f.role==='twist'&&['mountain','bloom'].includes(s.art)){
      c.lineWidth=u*.003;c.globalAlpha=.70
      for(let i=0;i<12;i++){c.beginPath();c.moveTo(0,h);c.quadraticCurveTo(.67*w,h*(.15+i*.067),w,0);c.stroke()}
      c.globalAlpha=1
    }
    if(f.role==='petal'&&['mountain','bloom'].includes(s.art)){
      c.fillStyle=c.strokeStyle=s.ink;c.lineWidth=u*.0038
      if(s.art==='bloom')bloom(c,s,w,h,true)
      else{
        for(let j=0;j<18;j++){
          c.beginPath();c.moveTo(.09*w,h);c.bezierCurveTo(w*(.12+.026*j),h*.37,w*(.07+.025*j),h*.26,w*(.39+.013*j),h*.04)
          c.globalAlpha=.68-j*.023;c.lineWidth=(j%5===0?.0034:.0017)*u;c.stroke()
        }
        c.globalAlpha=1
        disc(c,.68*w,.58*h,u*.028);c.beginPath();c.arc(.68*w,.58*h,u*.05,0,pi*2);c.stroke()
      }
      c.translate(-x,-y);c.beginPath();path(c,f.p);c.lineWidth=u*.016;c.strokeStyle=s.ink;c.stroke()
    }
    if(['front','hero'].includes(f.role)||s.logoMode==='all'&&face)
      if(f.holes.length&&!pyramid){
        const rim=fh*(1-s.window/100)/2
        drawFront(c,s,{role:'hero'},fw,rim,img)
      }else if(pyramid)drawFront(c,{...s,logoY:s.logoY+21,printScale:s.printScale*.54},f,fw,fh,img)
      else drawFront(c,s,f,fw,fh,img)
    c.restore()
  }
  if(p.crash)for(const pair of p.crash.pairs){
    c.fillStyle=mask?'#000':'#f2e7d2'
    c.beginPath();path(c,pair.mate);c.fill()
  }
  return a
}
export function spotCoverage(p,s,proof,max=2048){
  let mark=localArtwork.get(proof)
  if(mark&&s.art==='custom'){
    // Preserve alpha for black artwork on a dark substrate.
    const k=Math.min(1,max/Math.max(mark.width,mark.height))
    const plate=canvas(mark.width*k,mark.height*k),ctx=plate.getContext('2d')
    ctx.drawImage(mark,0,0,plate.width,plate.height)
    ctx.globalCompositeOperation='source-in'
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,plate.width,plate.height)
    mark=plate
  }
  return paint(p,{...s,color:'#000',ink:'#fff'},mark,max,true)
}
