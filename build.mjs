
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {runInNewContext} from 'node:vm'
import {chdir} from 'node:process'
import {fileURLToPath} from 'node:url'
chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=f=>readFileSync(f,'utf8')
const raw=read('course.js')
const {books,ipa,american}=runInNewContext(raw+';({books,ipa,american})')
const js=['app','study','library','media','controls'].map(f=>read(f+'.js')).join('\n;\n')
const version=createHash('sha256').update(raw+js+read('account.js')+read('bootstrap.js')).digest('hex').slice(0,10)
const json=obj=>JSON.stringify(obj).replaceAll('<','\\u003c')
function dict(tbl,rows){
 const words=new Set(rows.flatMap(c=>[...c.w.map(w=>w[0].toLowerCase()),...c.text.flatMap(([s])=>s.toLowerCase().replaceAll('’',"'").match(/[a-z]+(?:'[a-z]+)?/g)||[])]))
 return Object.fromEntries([...words].filter(w=>typeof tbl[w]==='string').map(w=>[w,tbl[w]]))
}
const first=books.map(b=>b[0])
const boot=books.map((b,v)=>{
 const lessons=b.slice(1)
 writeFileSync('volume'+(v+1)+'.json',json({build:version,lessons,uk:dict(ipa,lessons),us:dict(american,lessons)}))
 return [b[0],...lessons.map(({en,zh})=>({en,zh,w:[],text:[],p:[],g:[],loading:true}))]
})
const script=s=>'<script>\n'+s.replace(/<\/script/gi,'<\\/script')+'\n</script>\n'
const template=read('page.template').split('<script')[0].replace('<div id="banner">','<div id="loadState" role="status"></div><div id="banner">')
function html(css,code){
 return template.replace(/<link rel="stylesheet".+>/,()=>'<style>'+css+'</style>')+code+'</body></html>'
}
const prelude='const release='+json(version)+',books='+json(boot)+',ipa='+json(dict(ipa,first))+',american='+json(dict(american,first))
writeFileSync('index.html',html(read('style.css'),script(prelude)+script(js)+script(read('cloud.js'))+script(read('bootstrap.js'))))
if(process.argv.includes('--offline')){
 const uri=f=>'data:image/svg+xml;base64,'+Buffer.from(read(f)).toString('base64')
 const page=html(read('style.css').replace('url(london.svg)','url('+uri('london.svg')+')')+'\n.accountBtn{display:none!important}',script(raw)+script(js))
 writeFileSync('../日和英语-四册离线版.html',page.replace('href="icon.svg"','href="'+uri('icon.svg')+'"'))
}
console.log(version)

