
import {readFileSync,writeFileSync,statSync,readdirSync} from 'node:fs'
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
const supplement=read('dictionary.json')
const {files,lessons:additions,format}=JSON.parse(supplement)
const used=new Set(),coverage=[]
if(format!==1||Object.keys(additions).some(id=>!Object.hasOwn(lessons,id)))throw Error('Bad dictionary index')
// Excerpts use local IDs. Preserve the original recording ID and cut times separately.
const collections={
 cv:['Common Voice','https://huggingface.co/datasets/','CC0'],
 slr83:['OpenSLR 83','https://www.openslr.org/83/','CC BY-SA 4.0'],
 vctk:['VCTK','https://doi.org/10.7488/ds/2645','CC BY 4.0'],
 librispeech:['LibriSpeech','https://www.openslr.org/12/','CC BY 4.0'],
 lj:['LJ Speech','https://keithito.com/LJ-Speech-Dataset/','Public domain'],
 tatoeba:['Tatoeba','https://tatoeba.org/en/sentences/show/','CC BY 4.0','CC BY-SA 4.0']
}
const attribution='https://github.com/itrojan/hiyori-english/blob/main/audio/README.md'
const validCut=cut=>Array.isArray(cut)&&cut.length===2&&cut.every(Number.isInteger)&&cut[0]>=0&&cut[1]-cut[0]>=150&&cut[1]-cut[0]<=2200
function textbookPart(d,accent){
 const m=/^audio\/(uk\/)?([1-4])-(\d{3})\.mp3$/.exec(d.original)
 if(!m||Boolean(m[1])!==(accent==='uk')||!validCut(d.cut))return false
 const lesson=books[m[2]-1]?.[m[3]-1]?.reading
 const track=accent==='uk'?lesson?.uk:lesson
 if(!track||track.audio!==d.original||d.url!=='https://en.tabsix.com/'+track.audio||d.cut[1]>track.duration*1000)return false
 if(createHash('sha1').update(readFileSync(track.audio)).digest('hex')!==d.sha1)return false
 if(d.sentenceIndex===undefined)return true
 const i=d.sentenceIndex
 const time=j=>accent==='uk'?track.times[j]:lesson.lines[j]?.[2]
 return Number.isInteger(i)&&!!lesson.lines[i]&&d.cut[0]>=time(i)*1000-100&&d.cut[1]<=(time(i+1)??track.end)*1000+100
}
function validSource(d){
 if(d.source==='sound'){
  if(d.url!==attribution||d.terms!==attribution||d.speaker!=='OpenAI Sound'||!d.credit?.includes(d.speaker)||
     !validCut(d.cut)||d.cut[1]>30000||!d.note||!d.file.startsWith(d.accent+'-'))return false
  if(d.trim&&(!d.trim.every(Number.isInteger)||d.trim.length!==2||d.trim[0]<=d.cut[0]||d.trim[1]<=d.trim[0]||d.trim[1]>=d.cut[1]))return false
  return d.prefix?d.collection==='教材＋合成'&&d.license==='教材授权＋AI 生成'&&textbookPart(d.prefix,d.accent)
   :d.collection==='AI 合成'&&d.license==='AI 生成'
 }
 if(d.source==='nce')return d.collection==='教材原声'&&d.license==='教材授权'&&d.terms===attribution&&
  d.sentenceIndex!==undefined&&d.context&&d.note&&d.speaker&&textbookPart(d,d.accent)
 if(d.source==='lingua')return d.collection==='Lingua Libre'&&d.speaker&&d.context&&d.note&&validCut(d.cut)&&
  d.url==='https://commons.wikimedia.org/wiki/File:'+d.file.replaceAll(' ','_')&&d.file.startsWith('LL-Q1860 (eng)-')&&
  d.license==='CC BY-SA 4.0'&&d.terms==='https://creativecommons.org/licenses/by-sa/4.0/'
 if(d.source==='commons'&&d.provider==='VOA')return !d.collection&&!d.cut&&d.license==='Public domain'&&d.terms===d.url&&
  d.accent==='us'&&d.url==='https://commons.wikimedia.org/wiki/File:En-us-Peugeot_from_France_pronunciation_(Voice_of_America).ogg'&&
  d.sha1==='78296e8efc6136190fe3649eaa525813612844d9'&&d.credit.includes('Jim Tedder')
 if(['en','fr','commons'].includes(d.source))return !d.collection&&!d.cut&&d.url.startsWith('https://commons.wikimedia.org/wiki/File:')
 const corpus=collections[d.source]
 if(!Array.isArray(corpus)||!d.url.startsWith(corpus[1])||!corpus.slice(2).includes(d.license))return false
 if(d.collection!==corpus[0]||!validCut(d.cut)||!d.note||!d.speaker)return false
 if(d.source==='cv'){
  if(typeof d.dialect!=='string')return false
  const labels=d.dialect.split(',')
  const us=labels[0]==='United States English'&&labels.slice(1).every(label=>['Midwestern','Low','Demure','Minnesotan','Southern','New York'].includes(label))
  const uk=labels.every(label=>['England English','Welsh English','Scottish English','British English','Northern Irish','Northern Irish English'].includes(label))
  if(!(d.accent==='uk'?uk:us)||!/^common_voice_en_\d+\.mp3$/.test(d.file))return false
  if(!/^https:\/\/huggingface\.co\/datasets\/(?:fixie-ai\/common_voice_17_0|fsicoli\/common_voice_(?:17|22)_0)\//.test(d.url))return false
  const version=d.url.includes('/common_voice_22_0/')?'22':'17'
  if(version==='22'){
   const part=d.url.match(/\/blob\/main\/audio\/en\/train\/(en_train_\d+)\.tar$/)?.[1]
   if(!part||d.original!=='audio/en/train/'+part+'.tar / '+part+'/'+d.file)return false
  }
  return d.terms==='https://creativecommons.org/publicdomain/zero/1.0/'&&d.evidence==='https://huggingface.co/datasets/fsicoli/common_voice_'+version+'_0'&&d.sentence&&d.original
 }
 if(d.accentMethod==='inferred'){
  if(d.source!=='librispeech'||d.evidence!=='https://huggingface.co/datasets/parler-tts/libritts-r-filtered-speaker-descriptions')return false
  const labels=d.accent==='uk'?['English','Welsh','Scottish']:['American']
  if(!labels.includes(d.accentTag)||!d.region?.includes('口音推定'))return false
 }else if(d.evidence&&!/^https:\/\/(?:wiki\.librivox\.org|tatoeba\.org|www\.isca-archive\.org)\//.test(d.evidence))return false
 if(d.license==='Public domain')return d.terms===d.url
 return d.terms==='https://creativecommons.org/licenses/'+(d.license.includes('SA')?'by-sa':'by')+'/4.0/'
}
function validTerms(d){
 // These sources have their own terms and are checked in validSource.
 if(['sound','nce'].includes(d.source)||d.source==='commons'&&d.provider==='VOA')return true
 return /^(?:CC (?:BY(?:-SA)? [234]\.\d(?: us)?|0)|CC0|Public domain)$/.test(d.license)&&
  (d.source==='lj'||/^https:\/\/(?:creativecommons\.org\/(?:licenses|publicdomain)\/|commons\.wikimedia\.org\/wiki\/Commons:Public_domain)/.test(d.terms))
}
for(const [key,d] of Object.entries(files)){
 if(!/^\d+$/.test(key)||!validSource(d)||!d.credit||!d.file||!d.entry||
    !d.region||
    !validTerms(d)||
    !/^[a-f0-9]{40}$/.test(d.sha1)||statSync('audio/dict/'+key+'.mp3').size<1000)throw Error('Bad dictionary recording '+key)
}
if(Object.keys(lessons).length!==books.flat().length)throw Error('Word lesson count')
for(const [v,book] of books.entries())for(const [l,lesson] of book.entries()){
 const id=(v+1)+'-'+String(l+1).padStart(3,'0'),rows=lessons[id]
 if(!Array.isArray(rows)||rows.length!==lesson.w.length)throw Error('Word count '+id)
 const added=additions[id]||{}
 if(Object.keys(added).some(i=>!rows[i]||rows[i][0]!==added[i][0]||added[i].length!==3||!added[i].slice(1).some(Boolean)))throw Error('Dictionary word order '+id)
 lesson.voices={}
 for(const [i,[word,uk,us]] of rows.entries()){
  const pair=[uk,us].map((clip,a)=>{
   const file=added[i]?.[a+1]??null
   if(!clip)coverage.push([v+1,l+1,word,a,file])
   if(file===null)return null
   if(clip||files[file]?.accent!==['uk','us'][a])throw Error('Dictionary conflict '+id+' '+word)
   used.add(file)
   const {sha1,...details}=files[file]
   return {id:file,...details}
  })
  if(pair.some(Boolean))lesson.voices[i]=pair
 }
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
if(used.size!==Object.keys(files).length||readdirSync('audio/dict').some(f=>f.endsWith('.mp3')&&!used.has(f.slice(0,-4))))throw Error('Unreferenced dictionary recording')
// A single download includes both accents. Keep shared lesson tracks and
// dictionary entries addressable by their original, deduplicated URLs.
const details=read('lesson-extra.json')
const extra=JSON.parse(details)
const assets={}
const packs=books.map((book,v)=>book.map((c,l)=>{
 const row=book[v===0?l-l%2:l].reading
 const id=(v+1)+'-'+String(l+1).padStart(3,'0')
 const paths=new Set(['audio/words/uk-'+id+'.mp3','audio/words/us-'+id+'.mp3',row.uk.audio,row.audio])
 for(const d of Object.values(c.voices).flat())if(d)paths.add('audio/dict/'+d.id+'.mp3')
 const add=extra[(v+1)+'-'+(l+1)]
 if(!add||add.examples.length!==c.w.length||add.gramEx.length!==c.g.length)throw Error('例句数量异常 '+id)
 Object.assign(c,add)
 for(const [i,r] of c.examples.entries()){
  if(!r[1]||!r[2]||!r[1].slice(r[3],r[4])||![3,5].includes(r[5].length))throw Error('例句缺失 '+id+' '+i)
 }
 for(const src of [...c.examples.map(r=>r[5]),...c.gramEx.map(r=>r[2])]){
  if(src.length===3){if(src[0]!==v||src[1]!==l-(v===0?l%2:0)||!row.lines[src[2]])throw Error('录音索引不符')
  }else for(const accent of ['uk','us'])paths.add('audio/words/'+accent+'-more'+src[0]+'.mp3')
 }
 for(const path of paths)if(!assets[path]){
  const bytes=readFileSync(path)
  assets[path]=[bytes.length,createHash('sha256').update(bytes).digest('hex')]
 }
 return [...paths]
}))
const js=['app','study','library','media','listening','playback','offline','learning','controls'].map(f=>read(f+'.js')).join('\n;\n')
const hash=createHash('sha256').update(details+raw+readings+british+clippings+supplement+js+JSON.stringify({assets,packs}))
for(const name of ['account.js','bootstrap.js','sw.js','style.css','page.template','cloud.js','auth-sdk.js','icon.svg','london.svg','voices.template'])hash.update(read(name))
// Include changes to the browser-only preview in cache invalidation.
hash.update(preview.toString())
const version=hash.digest('hex').slice(0,10)
const json=obj=>JSON.stringify(obj).replaceAll('<','\\u003c')
writeFileSync('offline-index.json',json({build:version,assets,packs}))

writeFileSync('voices.html',read('voices.template').replace('/*VOICE_INDEX*/',()=>json({files,coverage,total:books.flat().reduce((n,lesson)=>n+lesson.w.length,0)})))
const gaps=coverage.filter(row=>!row[4]).map(([book,lesson,word,a])=>[book,lesson,word,['英音','美音'][a]].join('\t'))
writeFileSync('voice-gaps.tsv',['\uFEFF册号\t课号\t单词\t待补口音',...gaps].join('\n')+'\n')
const generated=coverage.filter(row=>files[row[4]]?.source==='sound').map(([book,lesson,word,a,id])=>
 [book,lesson,word,['英音','美音'][a],files[id].collection,files[id].credit,files[id].note].join('\t'))
writeFileSync('voice-synthetic.tsv',['\uFEFF册号\t课号\t单词\t待补真人口音\t类型\t来源\t说明',...generated].join('\n')+'\n')
function dict(tbl,rows){
 const words=new Set(rows.flatMap(c=>[...c.w.map(w=>w[0].toLowerCase()),...[...c.text,...(c.reading?.lines||[])].flatMap(([s])=>s.toLowerCase().replaceAll('’',"'").match(/[a-z]+(?:'[a-z]+)?/g)||[])]))
 return Object.fromEntries([...words].filter(w=>typeof tbl[w]==='string').map(w=>[w,tbl[w]]))
}
const first=books.map(b=>b[0])
const boot=books.map((b,v)=>{
 const lessons=b.slice(1)
 const raw=json({build:version,lessons,uk:dict(ipa,lessons),us:dict(american,lessons)})
 writeFileSync('volume'+(v+1)+'.json',raw)
 // The small directory lets a slow connection read one authenticated lesson
 // with an HTTP byte range before the rest of the book arrives.
 let pos=Buffer.byteLength(raw.slice(0,raw.indexOf('"lessons":[')+11))
 return [b[0],...lessons.map(c=>{
  const text=json(c),start=pos
  pos+=Buffer.byteLength(text)+1
  return {en:c.en,zh:c.zh,w:[],text:[],p:[],g:[],loading:true,count:c.w.length,
   span:[start,pos-2,createHash('sha256').update(text).digest('hex')]}
 })]
})
const script=s=>'<script>\n'+s.replace(/<\/script/gi,'<\\/script')+'\n</script>\n'
const mark=read('icon.svg').trim().replace('width="1024" height="1024"','width="40" height="40" aria-hidden="true"')
const template=read('page.template').split('<script')[0].replace('<!-- inline-brand -->',()=>mark).replace('href="icon.svg"','href="icon.svg?v='+version+'"').replace('<div id="banner">','<div id="loadState" role="status"></div><div id="banner">')
function html(css,code){
 return template.replace(/<link rel="stylesheet".+>/,()=>'<style>'+css+'</style>')+code+'</body></html>'
}
const prelude='const release='+json(version)+',books='+json(boot)+',ipa='+json(dict(ipa,first))+',american='+json(dict(american,first))
// Put the preview before the large stylesheet, even on a slowly delivered
// document. It is read-only, uses the existing first lesson, and makes no
// additional request. The desktop client has the full course locally.
function preview(){
 const logo='data:image/svg+xml;base64,'+Buffer.from(read('icon.svg')).toString('base64')
 const words=first[0].w.slice(0,9).map(w=>[w[0]+'  '+w[1],w[3]])
 const lines=first[0].reading.lines.slice(0,8).map(r=>r.slice(0,2))
 return `<style>
 #quickStart{position:fixed;inset:0;z-index:100;overflow:auto;background:#f8f9f6;color:#193d36;padding:5vh 5vw;font:16px/1.6 -apple-system,BlinkMacSystemFont,sans-serif}
 #quickStart[hidden],#quickStart [hidden]{display:none}
 #quickStart section{margin:auto;max-width:660px;border-radius:18px;background:white;padding:22px;border:1px solid #dae8e1}
 #quickStart b{display:flex;align-items:center;gap:10px;font-size:20px}
 #quickStart p,#quickStart small{color:#4a665d;font-size:14px}
 #quickStart small{display:block;margin-top:3px}
 #quickStart div{border-top:1px solid #e7efe9;padding:10px 0}
 #quickStart button{font:inherit;border:0;border-radius:10px;background:#eaf3ed;color:#14604c;padding:6px 16px;margin:0 10px 12px 0}
 #quickStart button[aria-pressed=true]{background:#196652;color:white}
 html.waitingArt body #banner{background-image:none!important}
 </style><div id="quickStart" hidden><section><b><img width="44" height="44" src="${logo}" alt="">英语学习</b>
 <p role="status">第 1 课 · Excuse me!　正在打开完整课堂…</p>
 <article><button>课文</button><button>单词</button><main></main></article>
 <footer hidden><p>网络较慢，正在继续加载。</p><button>重新载入</button></footer></section></div>`+
 script(`;(()=>{
 const box=document.getElementById('quickStart')
 if(location.protocol==='tauri:'){box.remove();return}
 document.documentElement.classList.add('waitingArt')
 const article=box.querySelector('article'),list=box.querySelector('main')
 const pairs=${json([lines,words])}
 const label=box.querySelector('p')
 let book=0,lesson=0
 try{
  book=JSON.parse(localStorage.getItem('english.current'))||0
  lesson=JSON.parse(localStorage.getItem('english.v1.'+book))?.id||0
  if(!Number.isInteger(book)||book<0||book>3||!Number.isInteger(lesson)||lesson<0){book=0;lesson=0}
 }catch{}
 if(book||lesson||location.hash==='#register'){
  label.textContent=location.hash==='#register'?'正在打开注册页面…':'正在打开第 '+(book+1)+' 册 · 第 '+(lesson+1)+' 课…'
  article.hidden=true
 }else{
  const tabs=article.querySelectorAll('button')
  const show=i=>{
   tabs.forEach((b,k)=>b.setAttribute('aria-pressed',i===k))
   list.replaceChildren()
   for(const [en,zh] of pairs[i]){
    const row=document.createElement('div'),sub=document.createElement('small')
    row.textContent=en;sub.textContent=zh;row.appendChild(sub);list.appendChild(row)
   }
  }
  tabs.forEach((b,i)=>b.onclick=()=>{show(i);box.dataset.tab=i?'0':'1'})
  show(new URLSearchParams(location.search).get('words')==='1'?1:0)
 }
 box.querySelector('footer button').onclick=()=>location.reload()
 const t1=setTimeout(()=>{box.hidden=false},200)
 const t2=setTimeout(()=>{box.querySelector('footer').hidden=false},9000)
 window.finishPreview=()=>{
  clearTimeout(t1);clearTimeout(t2)
  const choice=box.dataset.tab;box.remove()
  if(choice&&volume===0&&state.id===0&&state.tab!==+choice)go(0,0,+choice)
  setTimeout(()=>document.documentElement.classList.remove('waitingArt'),2000)
 }
})()`)
}

const early=preview()
const home=html(read('style.css'),script(prelude)+script(js)+script(read('cloud.js'))+script(read('bootstrap.js')))
 .replace(/<style>([\s\S]*?)<\/style>([\s\S]*?)<body>/,(_,css,tail)=>tail+'<body>'+early+'<style>'+css+'</style>')
writeFileSync('index.html',home)
writeFileSync('release.json',json({build:version,htmlSha:createHash('sha256').update(home).digest('hex')}))
if(process.argv.includes('--offline')){
 const uri=f=>'data:image/svg+xml;base64,'+Buffer.from(read(f)).toString('base64')
 const attachWords='if(window.HIYORI_LOCAL_BOOKS){const audioMap='+json(books.map(b=>b.map(({wordAudio,voices})=>({wordAudio,voices}))))+';books.forEach((b,v)=>b.forEach((l,i)=>Object.assign(l,audioMap[v][i])))}'
 const page=html(read('style.css').replace('url(london.svg)','url('+uri('london.svg')+')')+'\n.accountBtn{display:none!important}',script(raw+';'+attachWords)+script(js))
 writeFileSync('../英语学习-四册离线版.html',page.replace('href="icon.svg?v='+version+'"','href="'+uri('icon.svg')+'"'))
}
console.log(version)

