'use strict'
// Addresses stay relative to their original book and lesson, including cross-book queues.
const learn=(()=>{
 const id=o=>[o.v,o.l,o.i].join('.')
 const here=i=>({v:volume,l:state.id,i})
 const unpack=k=>{const [v,l,i]=k.split('.').map(Number);return {v,l,i}}
 const courseFor=o=>books[o.v][o.l],word=o=>courseFor(o).w[o.i],ex=o=>courseFor(o).examples[o.i]
 const key=(o,t)=>o.l+'-'+t+'-'+o.i
 const get=(o,t)=>states[o.v].work[key(o,t)]
 function put(o,t,value){const work=states[o.v].work,k=key(o,t);if(value)work[k]=value;else delete work[k];save()}
 const ref=o=>titles[o.v]+' · 第 '+(o.l+1)+' 课'
 const action=(op,label,on=false)=>`<button type="button" data-learn="${op}" class="lx-btn${on?' selected':''}">${label}</button>`
 const tools=body=>'<div class="lx-tools">'+body+'</div>'
 const small=t=>'<small class="lx-sub">'+esc(t)+'</small>'
 const flags=(v,k)=>states[v][k]
 const same=(a,b)=>a.v===b.v&&a.l===b.l&&a.i===b.i
 const localValue=k=>{try{return localStorage.getItem('en.learn.'+k)}catch{}}
 const store=(k,v)=>{try{localStorage.setItem('en.learn.'+k,v)}catch{}}
 let lookup=localValue('lookup')!=='off',audioQuiz=false,run=null,collectionType='favs',address=null
 const wordTools=()=>tools(action('collection:due','到期复习')+action('collection:examples','例句收藏')+action('batch','例句挖空')+action('allEx','播放例句'))
 const lookupToggle=()=>action('lookup','点词查义',lookup)
 const normalize=t=>t.toLowerCase().replaceAll('’',"'")
 let vocab,stamp
 function dictionary(){
  const next=bookWords.map(b=>b.length).join()
  if(stamp===next)return vocab
  stamp=next;vocab=new Map()
  for(const o of bookWords.flat()){
   const record=courseFor(o).examples?.[o.i];if(!record)continue
   for(const text of new Set([word(o)[0],...Object.values(record[0])])){
    const k=normalize(text)
    if(!vocab.has(k))vocab.set(k,[])
    vocab.get(k).push(o)
   }
  }
  return vocab
 }
 function annotate(text){
  if(!lookup||individual()?.on)return annotated(text)
  const dict=dictionary(),tokens=Array.from(text.matchAll(/[a-zA-ZÀ-ž]+(?:['’\-][a-zA-ZÀ-ž]+)*/g))
  let html='',cursor=0
  for(let n=0;n<tokens.length;n++){
   let from=tokens[n].index
   for(let j=Math.min(tokens.length-1,n+4);j>=n;j--){
    const to=tokens[j].index+tokens[j][0].length,slice=text.slice(from,to)
    const list=dict.get(normalize(slice));if(!list)continue
    const o=list.find(t=>t.v===volume&&t.l===state.id)||list.find(t=>t.v===volume)||list[0]
    html+=annotated(text.slice(cursor,from))+'<button class="lx-inline" type="button" data-learn="lex:'+id(o)+'">'+annotated(slice)+'</button>'
    cursor=to;n=j;break
   }
  }
  return html+annotated(text.slice(cursor))
 }
 const similar=['borrow/lend','rise/raise','lie/lay','affect/effect','accept/except','quiet/quite','lose/loose','bring/take','look/see/watch','hear/listen','house/home','since/for','say/tell/speak/talk','advice/advise','job/work','price/cost','remember/remind','fun/funny','hard/hardly','late/lately','another/other','wear/put on','personal/personnel','beside/besides','fewer/less','through/though/thought','stationary/stationery','library/bookshop','travel/trip/journey','historic/historical','economic/economical','arrive/reach','weather/whether','some/any','much/many','each/every','few/a few','little/a little','steal/rob','suit/fit','farther/further','alone/lonely','discover/invent','besides/except','dessert/desert','ensure/assure/insure','adapt/adopt','principal/principle','practice/practise','sensible/sensitive','valuable/invaluable','customer/customs','succeed/success'].map(s=>s.split('/'))
 function comparisons(o){
  const term=normalize(word(o)[0]),dict=dictionary(),others=new Map()
  for(const w of [term,...similar.filter(a=>a.includes(term)).flat()]){
   for(const t of dict.get(w)||[]){
    if(same(o,t)||normalize(word(t)[0])!==w)continue
    others.set(id(t),t)
   }
  }
  const list=[...others.values()].sort((a,b)=>Number(normalize(word(a)[0])===term)-Number(normalize(word(b)[0])===term)).slice(0,9)
  return list.length?'<details class="lx-compare"><summary>易混词与跨课用法 · '+list.length+'</summary>'+list.map(t=>action('lex:'+id(t),esc(word(t)[0]+'　'+word(t)[3])+' '+small(ref(t)))).join('')+'</details>':''
 }
 const formLabels={p:'过去式',d:'过去分词',i:'现在分词',3:'第三人称单数',r:'比较级',t:'最高级',s:'复数',0:'原形'}
 const exampleText=(r,gap=false)=>esc(r[1].slice(0,r[3]))+'<mark>'+(gap?'　　　　':esc(r[1].slice(r[3],r[4])))+'</mark>'+esc(r[1].slice(r[4]))
 function playbackControls(o,gram=false){
  let k=(gram?'g':'w')+id(o)
  return tools(action('listen:'+k,'▶ 听例句')+action('repeat:'+k,'循环播放')+action('silence','停止')+(gram?action('rule:'+id(o),'练这一题'):action('star:'+id(o),get(o,'example')?'已收藏例句':'收藏例句',!!get(o,'example'))+action('gap:'+id(o),'挖空练习')))
 }
 function wordCard(o){
  const r=ex(o);if(!r)return ''
  const forms=Object.entries(r[0]).map(([a,s])=>small(formLabels[a]+' · '+s)).join('')
  return `<section class="lx-card">${small((r[5].length===3?'课文原声':'合成示范')+' · '+ref(o))}<p lang="en">${exampleText(r)}</p>${state.hide?reveal(r[2],true):esc(r[2])}${playbackControls(o)}${forms?tools(forms):''}${comparisons(o)}</section>`
 }
 function lex(o){
  if(o.v===volume&&o.l===state.id&&state.tab===0)return detail(o.i)
  const w=word(o)
  modal('课文查词',`<h2>${esc(w[0])} ${action('hear:'+id(o),'听单词')}</h2>${small('/'+w[1]+'/ · '+w[2])}<p>${esc(w[3])}</p><p>${esc(w[4])}</p>${wordCard(o)}${action('word:'+id(o),'进入本课单词表')+action('fav:'+id(o),flags(o.v,'favs').includes(o.l+'-'+o.i)?'已收藏单词':'收藏单词')}`,'lx-panel')
 }
 function entry(o,type,repeatOne=false,mask=false){
  let record,src
  if(type==='word'){
   record=wordEntry(o.i,o.l,o.v);delete record.word;delete record.tag
  }else{
   let s,z
   if(type==='g')[s,z,src]=courseFor(o).gramEx[o.i]
   else [,s,z,,,src]=ex(o)
   if(src.length===3){
    const [v,l,j]=src,t=books[v][l].reading,a=state.accent?t:t.uk
    const time=k=>state.accent?t.lines[k]?.[2]:a.times[k]
    record={s,src:a.audio,t:time(j),end:time(j+1)??a.end,caption:'教材原句'}
   }else{
    let a=state.accent?3:1
    record={s,src:'audio/words/'+(state.accent?'us':'uk')+'-more'+src[0]+'.mp3',t:src[a],end:src[a+1],caption:'合成示范'}
   }
  }
  return {...record,repeatOne,mask,expand:{o,type},dual:true}
 }
 function play(list,type,repeat=false,mask=false){
  const items=list.map(o=>entry(o,type,repeat,mask)).filter(t=>t.src&&!downloads?.missing(t))
  if(!items.length)return toast('暂无可播放的录音，请检查离线下载')
  if(items.length!==list.length)toast('已跳过未下载的录音')
  start(items)
 }
 function changeAccent(options){
  const items=queue.map(x=>entry(x.expand.o,x.expand.type,x.repeatOne,x.mask))
  start(items,at,options)
 }
 const hear=o=>action('question:'+id(o),icon('audio',20)+' 听单词')
 const quizSwitch=()=>tools(action('quizMode','看词选义',!audioQuiz)+action('audioQuiz','听音选义',audioQuiz))
 const grammarTools=()=>tools(action('rules','语法小测')+action('mistakes','重练错题 · '+C().g.filter((_,i)=>get(here(i),'rule')==='0').length))
 function grammar(i){
  const o=here(i),[s,z]=C().gramEx[i]
  return `<div class="lx-card"><div lang="en">${esc(s)}</div><div>${reveal(z,state.hide)}</div>${playbackControls(o,true)}<details><summary>句型辨析</summary>${C().g.map(([n,def,pattern],j)=>j===i?'':`<p><b>${esc(n)}</b><br>${esc(pattern)}<br>${esc(def)}</p>`).join('')}</details></div>`
 }
 function group(list,grammar=false){
  if(!list.length)return toast('这个范围暂时没有待练习的内容')
  run={list:shuffle(list).slice(0,20),grammar,idx:0,bad:[]};ask()
 }
 function ask(){
  const {list,idx,grammar,bad}=run,o=list[idx]
  if(!o)return modal('本轮完成',`<h2>答对 ${list.length-bad.length} / ${list.length}</h2>${bad.length?action('retry','重练错题 · '+bad.length):'本组全部答对'} ${action('collection:due','查看复习本')}`,'lx-panel')
  let question,options,answer
  const c=courseFor(o)
  if(grammar){
   const [s,z]=c.gramEx[o.i]
   question=esc(s)+'<p>'+esc(z)+'</p>'+small(c.g[o.i][1])
   answer=c.g[o.i][0];options=[...new Set([answer,...c.g.map(g=>g[0]),...books[o.v].filter(l=>l.g?.length).slice(0,3).flatMap(l=>l.g.map(g=>g[0]))])].slice(0,4)
  }else{
   const r=ex(o)
   question=exampleText(r,true)+'<p>'+esc(r[2])+'</p>'
   answer=r[1].slice(r[3],r[4])
   const pool=shuffle(c.w.concat(bookWords[o.v].slice(0,80).map(t=>t.w))).map(w=>w[0]).filter(w=>normalize(w)!==normalize(answer)&&normalize(w)!==normalize(word(o)[0]))
   options=[...new Set([answer,...pool])].slice(0,4)
  }
  Object.assign(run,{answer,options:shuffle(options),answered:false})
  modal((grammar?'语法小测':'例句挖空')+' · '+(idx+1)+' / '+list.length,small(ref(o))+'<div class="lx-card">'+question+'</div><div class="lx-opts">'+run.options.map((s,j)=>action('pick:'+j,(j+1)+'　'+esc(s))).join('')+'</div><div id="lxFeedback"></div>','lx-panel')
 }
 function pick(i){
  if(!run||run.answered)return
  const {list,idx,grammar,answer,options}=run,o=list[idx],ok=options[i]===answer
  run.answered=true
  if(!ok)run.bad.push(o)
  if(grammar)put(o,'rule',ok?'1':'0')
  else review({...o,key:o.l+'-'+o.i},ok,true)
  for(const b of $$('.lx-opts button'))b.disabled=true
  $('#lxFeedback').innerHTML='<b>'+(ok?'答对了':'正确答案　'+esc(answer))+'</b><p>'+esc(grammar?courseFor(o).g[o.i][3]:word(o)[3])+'</p>'+tools(action('listen:'+(grammar?'g':'w')+id(o),'听原句')+action('forward',idx+1===list.length?'查看结果':'下一题',true))
 }
 const types=['favs','wrong','due','examples','sentences']
 function collection(t='favs'){
  collectionType=t
  const nav=tools(types.map((k,i)=>action('collection:'+k,['收藏词','错题词','到期复习','例句收藏','错句'][i],k===t)).join(''))
  if(t==='sentences'){
   const list=[]
   for(const [v,book] of books.entries())for(const [l,c] of book.entries())if(!c.loading){
    c.g.forEach((g,i)=>{if(get({v,l,i},'rule')==='0')list.push(action('rule:'+id({v,l,i}),small(ref({v,l}))+' '+esc(g[0])))})
    for(const q of exercises(v,l))if(q.miss)list.push(jump(q))
   }
   return modal('复习本',nav+partialNotice()+'<div class="lx-opts">'+(list.join('')||'暂时没有待重练的错句。')+'</div>','lx-panel')
  }
  const arr=bookWords.flat().filter(o=>t==='due'?due(o):t==='examples'?get(o,'example'):flags(o.v,t).includes(o.key))
  address=arr
  modal('复习本',nav+'<span data-collection="'+t+'"></span>'+partialNotice()+small('四册共 '+arr.length+' 个词条')+(arr.length?tools(action('playlist','全部播放')+action('review','开始练习 · 最多 20 题')+action('silence','停止')):'' )+arr.map(o=>`<button class="hit" data-learn="${t==='examples'?'lex':'word'}:${id(o)}"><span><b>${esc(word(o)[0])}</b>　${esc(t==='examples'?ex(o)[1]:word(o)[3])}</span>${small(ref(o))}</button>`).join(''),'lx-panel')
 }
 const draftKey=()=>state.id+'-draft-'+(exType*200+exNo)
 const fields=['fill','listen','order','translate']
 function exercises(v,l){
  const c=books[v][l],work=states[v].work
  return fields.flatMap((field,t)=>c.text.map((pair,i)=>{
   const ans=work[l+'-'+field+'-'+(i<c.offset?100+i:i-c.offset)]
   return {v,l,t,i,pair,miss:ans?.startsWith('-'),draft:!ans&&work[l+'-draft-'+(t*200+i)]}
  }))
 }
 const jump=q=>action('questionAt:'+id(q)+'.'+q.t,small(ref(q)+' · '+exTypes[q.t]+' · '+(q.i+1))+' '+esc(q.pair[1])+(q.draft?' · 草稿':' · 再练'))
 function exerciseTools(){
  const qs=exercises(volume,state.id)
  return tools(action('errors','本课错题 · '+qs.filter(q=>q.miss).length)+action('drafts','草稿 · '+qs.filter(q=>q.draft).length)+action('collection:sentences','四册错句'))
 }
 document.addEventListener('input',e=>{
  if(e.target.id==='response'&&practice){put(here(exType*200+exNo),'draft',e.target.value.slice(0,500))}
 })
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-learn]');if(!b)return
  const [op,k]=b.dataset.learn.split(':'),o=k?unpack(k):null
  switch(op){
   case 'lookup':lookup=!lookup;store('lookup',lookup?'on':'off');return paintContent()
   case 'lex':return lex(o)
   case 'word':filter=scope=0;return go(o.v,o.l,0,'word-'+o.i)
   case 'fav':{const arr=flags(o.v,'favs'),k=o.l+'-'+o.i;states[o.v].favs=arr.includes(k)?arr.filter(x=>x!==k):arr.concat(k);save();return lex(o)}
   case 'star':put(o,'example',get(o,'example')?'':'1');b.textContent=get(o,'example')?'已收藏例句':'收藏例句';b.classList.toggle('selected',!!get(o,'example'));return
   case 'allEx':return play(wordList(),'w')
   case 'hear':case 'question':return play([o],'word',false,op==='question')
   case 'repeat':case 'listen':return play([unpack(k.slice(1))],k[0],op==='repeat')
   case 'silence':return stop()
   case 'batch':return group(wordList())
   case 'gap':return group([o])
   case 'rule':return group([o],true)
   case 'rules':case 'mistakes':return group(C().g.map((_,i)=>here(i)).filter(o=>op==='rules'||get(o,'rule')==='0'),true)
   case 'pick':return pick(+k)
   case 'forward':run.idx++;return ask()
   case 'retry':return group(run.bad,run.grammar)
   case 'collection':return collection(k)
   case 'playlist':closePanel();return play(address,collectionType==='examples'?'w':'word')
   case 'review':return group(address)
   case 'quizMode':case 'audioQuiz':stop();audioQuiz=op==='audioQuiz';paintContent();if(audioQuiz&&quiz?.list[quiz.num])play([quiz.list[quiz.num]],'word',false,true);return
   case 'errors':case 'drafts':{
    const qs=exercises(volume,state.id).filter(q=>op==='errors'?q.miss:q.draft)
    return modal(op==='errors'?'本课错题':'练习草稿','<div class="lx-opts">'+(qs.map(jump).join('')||'当前没有记录')+'</div>','lx-panel')
   }
   case 'questionAt':go(o.v,o.l,3);exType=+k.split('.')[3];practice=null;exNo=o.i;parts=[];return paintContent()
  }
 })
 panel.addEventListener('close',()=>{if(queue[at]?.repeatOne)stop();run=null;address=null})
 document.addEventListener('keydown',e=>{if(panel.open&&run&&!e.repeat&&!e.metaKey&&!e.altKey&&!e.ctrlKey&&!e.isComposing&&/^[1-4]$/.test(e.key))panel.querySelectorAll('.lx-opts button')[+e.key-1]?.click()})
 return {get audioQuiz(){return audioQuiz},wordTools,annotate,wordCard,here,lookupToggle,hear,quizSwitch,grammar,grammarTools,collection,exerciseTools,draftKey,changeAccent}
})()
