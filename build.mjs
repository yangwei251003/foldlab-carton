import {build} from 'esbuild'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8')
const shell=read('src/shell.html'),css=read('src/style.css')
const names=[...new Set([...shell.matchAll(/data-i="([^"]+)"/g)].map(m=>m[1]).concat('scissors film-strip pause play check user check-circle warning warning-circle caret-right arrows-in-simple arrows-out-simple upload-simple package file-pdf printer bezier-curve vector-two blueprint image clipboard-text floppy-disk folder-open question x'.split(' ')))]
let icons={}
for(let name of names){
 let file='node_modules/@phosphor-icons/core/assets/regular/'+name+'.svg'
 if(!existsSync(file)){console.warn('Icon missing',name);continue}
 icons[name]=read(file).trim()
}
writeFileSync('src/icons.json',JSON.stringify(icons))
const result=await build({entryPoints:['src/main.js'],format:'iife',minify:true,bundle:true,write:false,target:'es2021',legalComments:'eof'})
const notices=read('LICENSE')+'\n'+read('THIRD_PARTY.txt')
const js='/* '+notices.replaceAll('*/','* /')+' */\n'+result.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')
writeFileSync('index.html',shell.replace('/*STYLES*/',()=>css).replace('/*APP*/',()=>js))

