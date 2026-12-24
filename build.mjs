
import {readFileSync,writeFileSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {runInNewContext} from 'node:vm'
import {chdir} from 'node:process'
import {fileURLToPath} from 'node:url'
chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=f=>readFileSync(f,'utf8')
const raw=read('course.js')
const {books,ipa,american}=runInNewContext(raw+';({books,ipa,american})')
const readings=read('reading.json')
const tracks=JSON.parse(readings).tracks
const british=read('british.json')
const ukTracks=JSON.parse(british)
if(Object.keys(ukTracks).length!==tracks.length)throw Error('British track count')
let idx=0
for(const [v,book] of books.entries()){
 for(let l=0;l<book.length;l+=v===0?2:1){
  const track=tracks[idx++]
  const audio='audio/'+(v+1)+'-'+String(l+1).padStart(3,'0')+'.mp3'
  if(track?.v!==v||track?.l!==l||!track.lines.length||statSync(audio).size<1024)throw Error('Missing track '+audio)
  const uk=ukTracks[audio.slice(6,-4)]
  const ukAudio=audio.replace('audio/','audio/uk/')
  if(!uk||statSync(ukAudio).size<1024||uk.times.length!==track.lines.length||
    !Number.isFinite(uk.duration)||!Number.isFinite(uk.end)||uk.end>uk.duration||
    uk.times.some((t,i)=>!Number.isFinite(t)||t<0||t>=uk.end||(i&&t<=uk.times[i-1])))throw Error('Invalid British audio or timestamps '+ukAudio)
  book[l].reading={audio,uk:{...uk,audio:ukAudio},lines:track.lines,duration:track.duration,end:track.end,packed:true,online:true}
 }
}
if(idx!==tracks.length)throw Error('Unexpected track count')
const clippings=read('wordclips.json'),lessons=JSON.parse(clippings)
if(Object.keys(lessons).length!==books.flat().length)throw Error('Word lesson count')
for(const [v,book] of books.entries())for(const [l,lesson] of book.entries()){
 const id=(v+1)+'-'+String(l+1).padStart(3,'0'),rows=lessons[id]
 if(!Array.isArray(rows)||rows.length!==lesson.w.length)throw Error('Word count '+id)
 const last=[0,0]
 lesson.wordAudio=rows.map(([word,uk,us,reference],i)=>{
  if(word!==lesson.w[i][0])throw Error('Word order '+id+' '+i)
  for(const [accent,clip] of [uk,us].entries()){
   if(!clip)continue
   const [start,stop,volume,num,sentence,from,to]=clip
   const source=books[volume-1]?.[num-1]?.reading
   const raw=accent===0?source?.uk:source
   if(!raw||sentence!==-1&&!source.lines[sentence]||clip.length!==7||clip.some((t,j)=>!Number.isInteger(t)||t<(j===4?-1:0))||
      stop<=start||start<last[accent]||from>=to||to>Math.ceil(raw.duration*1000)||
      from<1000*(sentence<0?0:accent===0?raw.times[sentence]:source.lines[sentence][2])-100||
      to>1000*((accent===0?raw.times[sentence+1]:source.lines[sentence+1]?.[2])??raw.end)+100)throw Error('Bad clip '+id+' '+word)
   last[accent]=stop
  }
  if(reference&&!books[reference[0]-1]?.[reference[1]-1]?.reading?.lines[reference[2]])throw Error('Bad word source '+id)
  return [uk,us,reference||null]
 })
 for(const [a,centis] of last.entries()){
  if(centis&&statSync('audio/words/'+['uk','us'][a]+'-'+id+'.mp3').size<centis*80)throw Error('Short word track '+id)
 }
}
const js=['app','study','library','media','controls'].map(f=>read(f+'.js')).join('\n;\n')
const version=createHash('sha256').update(raw+readings+british+clippings+js+read('account.js')+read('bootstrap.js')).digest('hex').slice(0,10)
const json=obj=>JSON.stringify(obj).replaceAll('<','\\u003c')
function dict(tbl,rows){
 const words=new Set(rows.flatMap(c=>[...c.w.map(w=>w[0].toLowerCase()),...[...c.text,...(c.reading?.lines||[])].flatMap(([s])=>s.toLowerCase().replaceAll('’',"'").match(/[a-z]+(?:'[a-z]+)?/g)||[])]))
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
 const attachWords='if(window.HIYORI_LOCAL_BOOKS){const audioMap='+json(books.map(b=>b.map(l=>l.wordAudio)))+';books.forEach((b,v)=>b.forEach((l,i)=>l.wordAudio=audioMap[v][i]))}'
 const page=html(read('style.css').replace('url(london.svg)','url('+uri('london.svg')+')')+'\n.accountBtn{display:none!important}',script(raw+';'+attachWords)+script(js))
 writeFileSync('../日和英语-四册离线版.html',page.replace('href="icon.svg"','href="'+uri('icon.svg')+'"'))
}
console.log(version)

