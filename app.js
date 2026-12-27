'use strict'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], pad=x=>String(x).padStart(2,'0')
const paths={
 download:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
 person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-1a8 6 0 0 1 16 0v1',
 menu:'M3 6h18M3 12h18M3 18h18', list:'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0a7.5 7.5 0 1 1 15 0ZM16 16l5 5',
 star:'M12 2l3.15 6.45 7.1 1-5.12 5 .99 7.05L12 18.12 5.8 21.5l1.1-7.05-5.15-5 7.1-1Z',
 gear:'M10 2h4l.6 2.5 2 .9 2.3-1.2 2.6 3.1-1.6 2 .5 2.1 2.1 1.4-1 3.8-2.6.1-1.4 1.7.2 2.4L14 22l-1.7-2H10l-1.6 1.7-3.5-2 .6-2.5-1.2-1.8-2.5-.5-.3-4 2.4-1 .8-2.1-1.2-2.1L6.6 3l2.1 1.4ZM15.3 12a3.3 3.3 0 1 1-6.6 0a3.3 3.3 0 0 1 6.6 0Z',
 book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5Q17 3 12 6v15',
 words:'M6 3h14v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM4 19a2 2 0 0 1 2-2h14M9 13l3-7 3 7M10 11h4',
 chat:'M5 18l-2 4 6-2h6a7 7 0 0 0 7-7v-3a7 7 0 0 0-7-7H9a7 7 0 0 0-7 7v3q0 3 3 5ZM7 9h10M7 14h6',
 grammar:'M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM14 2v6h6M8 12h8M8 16h6',
 cards:'M3 8l-1 1 5 12 3-1M8 5l11-2 3 15-11 2Z M12 9l5-1M13 13l3-.5',
 quiz:'M8 5H5Q3 5 3 7v13q0 2 2 2h14q2 0 2-2V7q0-2-2-2h-3M8 2h8v5H8ZM8 14l3 3 5-6',
 play:'M6 4Q6 2 8 3l13 8q1 1 0 2L8 21q-2 1-2-1Z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',
 next:'M5 5v14l10-7ZM18 5v14',prev:'M19 5v14L9 12ZM6 5v14',
 down:'M6 9l6 6 6-6',up:'M6 15l6-6 6 6',right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',
 check:'M4 12l5 5L20 6',done:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M7.5 12l3 3 6-6',
 mute:'M11 4L6 9H2v6h4l5 5ZM16 9l6 6m0-6-6 6',
 audio:'M11 4L6 9H2v6h4l5 5ZM15 8q4 4 0 8M18 4.5q7 7.5 0 15',
 eye:'M1.5 12Q12-4 22.5 12Q12 28 1.5 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 blind:'M2 2l20 20M3 9L1 12q7 10 15 6M8 5q8-3 15 7l-3 4',
 loop:'M3 11V9a4 4 0 0 1 4-4h13l-3-3M20 5l-3 3M21 13v2a4 4 0 0 1-4 4H4l3 3M4 19l3-3',
 order:'M3 5h18M3 12h18M3 19h10M17 16l4 3-4 3',
 filter:'M3 6h12M19 6h2M3 17h3M10 17h11M15 4h4v4h-4ZM6 15h4v4H6Z',
 close:'M5 5l14 14M5 19L19 5',chart:'M4 20V10h3v10ZM11 20V4h3v16ZM18 20v-7h3v7Z',
 folder:'M2 6q0-2 2-2h5l2 3h9q2 0 2 2v9q0 2-2 2H4q-2 0-2-2Z',
 zoom:'M4 12h16M12 4v16',minus:'M4 12h16',
 time:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 6v6l4 2'}
function icon(n,size=18,solid=false){return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${solid||['play','pause'].includes(n)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]}"/></svg>`}
const btn=(act,html,cls='',label='')=>`<button type="button" data-do="${act}" class="${cls}" ${label?'title="'+label+'" aria-label="'+label+'"':''}>${html}</button>`
const ib=(act,n,label,cls='',sz=18)=>btn(act,icon(n,sz),'ib '+cls,label)

Object.assign(paths,{mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6',repeat:'M3 9a4 4 0 0 1 4-4h12l-3-3M19 5l-3 3M21 15a4 4 0 0 1-4 4H5l3 3M5 19l3-3M11 11l1-1v5',shuffle:'M3 5h3c6 0 6 14 12 14h3l-3-3M21 19l-3 3M3 19h3q2 0 4-4M14 9q2-4 4-4h3l-3-3M21 5l-3 3'})
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const titles=['第一册','第二册','第三册','第四册'], names=['英语初阶','实践与进步','培养技能','流利英语']
const tabs=['单词','课文','语法','练习','闪卡','测验'],symbols=['words','book','grammar','list','cards','quiz']
const modes=['顺序播放','列表循环','单句循环','随机播放'],rates=[.6,.75,.85,1,1.15,1.25,1.5],gaps=[0,.65,1.5,3,5], accents=['英式','美式']
const keys=books.map((_,v)=>'english.v1.'+v)
const repeatCounts=[1,2,3,4,5]
const prefKeys=['speed','gap','mode','hide','large','showIPA','accent','continuous','repeats']
const indexBook=(b,v)=>b.flatMap((c,l)=>c.w.map((w,i)=>({v,l,w,i,key:l+'-'+i})))
const bookWords=books.map(indexBook)
const loadingBooks=[]
const publicReadings=!!books[0][0].reading,initialTab=publicReadings?1:0
function newState(){return {id:0,tab:initialTab,favs:[],known:[],wrong:[],done:[],work:{},speed:1,gap:.65,mode:0,continuous:false,repeats:1,hide:false,large:false,showIPA:false,accent:0}}
function loadJSON(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
function cleanWork(obj){return Object.fromEntries(Object.entries(obj||{}).filter(([k,v])=>/^\d{1,3}-(?:[a-z]+)-\d{1,3}$/.test(k)&&typeof v==='string'&&v.length<600))}
function validVolume(v){return Number.isInteger(v)&&books[v]?v:0}
const states=keys.map(k=>Object.assign(newState(),loadJSON(k)))
for(const s of states)if(!repeatCounts.includes(s.repeats))s.repeats=1
let volume=validVolume(loadJSON('english.current')),course=books[volume],state=states[volume],all=bookWords[volume],account=null
let scope=0,filter=0,blind=false,timer,expanded=new Set(),panel=$('#panel')
const unitSize=()=>[12,12,10,8][volume],uid=()=>Math.floor(state.id/unitSize()),C=()=>course[state.id],has=(k,x)=>state[k].includes(x)
const sections=()=>Array.from({length:course.length/unitSize()},(_,i)=>i)
expanded.add(uid())
function save(){
 for(const b of states)for(const k of prefKeys)b[k]=state[k]
 if(account?.save())return
 try{states.forEach((s,v)=>localStorage.setItem(keys[v],JSON.stringify(s)));localStorage.setItem('english.current',JSON.stringify(volume))}
 catch{toast('本机存储不可用，请导出进度备份')}
}
function toast(msg){const t=$('#toast');(panel.open?panel:document.body).append(t);$('#toast').textContent=msg;$('#toast').className='on';clearTimeout(timer);timer=setTimeout(()=>$('#toast').className='',2500)}
function toggle(k,x){if(has(k,x))state[k]=state[k].filter(y=>y!==x);else state[k].push(x);save()}
function modal(title,body,cls=''){
 document.body.append($('#toast'));panel.className=cls
 panel.innerHTML=`<div class="modalhead"><h3>${esc(title)}</h3>${ib('close','close','关闭')}</div><div class="modalbody">${body}</div>`
 if(!panel.open)panel.showModal()
}
function closePanel(){if(panel.open){document.body.append($('#toast'));panel.close()}}
function choices(key,arr,i,caption,ic=''){
 return `<label class="choice ${key}">${ic?icon(ic,16):''}${arr[i]}${icon('down',14)}<select data-select="${key}" aria-label="${caption}">${arr.map((a,n)=>`<option value="${n}" ${i===n?'selected':''}>${a}</option>`).join('')}</select></label>`
}
const speed=()=>choices('speed',rates.map(r=>r===1?'1.0×':r+'×'),rates.indexOf(state.speed),'播放速度')
const mode=()=>choices('mode',modes,state.mode,'播放方式',['order','loop','repeat','shuffle'][state.mode])
const accent=()=>choices('accent',accents,state.accent,'发音口音')
const speak=(a,txt)=>ib(a,'audio',esc('朗读 '+txt),'speak',17)
const canStreamLessons=()=>window.location?.protocol!=='file:'&&!!(window.OfflineAudioContext||window.webkitOfflineAudioContext)
const continuousToggle=()=>!canStreamLessons()?'':`<button class="continuous" data-do="continuous" role="switch" aria-checked="${!!state.continuous}" title="从本课连播到本册末课">跨课连播<span></span></button>`
const startButton=()=>btn('play',icon('play',14)+'全部播放','primary')
const hiddenBtn=txt=>btn('hide',icon(state.hide?'blind':'eye',17)+(state.hide?'显示':'隐藏')+txt,'outline')
const reveal=(str,hidden)=>hidden?btn('reveal',esc(str),'masked','点按查看'):esc(str)
function header(){
 document.title=C().en+' · 新概念英语'+titles[volume]+' · 英语学习'
 document.body.classList.toggle('large',state.large)
 $('#menu').innerHTML=icon('menu',23)
 $('#shelf').innerHTML=titles.map((a,v)=>`<button data-do="vol:${v}" aria-pressed="${v===volume}">${a}</button>`).join('')+choices('vol',titles,volume,'切换教材')
 $('#headtools').innerHTML=btn('search',icon('search')+'<span>搜索四册内容…</span><kbd>⌘ K</kbd>','search','搜索四册')+btn('favorites',icon('star',19)+'<span>我的收藏</span>','favorites','我的收藏')+ib('settings','gear','学习设置','',21)+btn('account',icon('person',18)+'<span>登录</span>','accountBtn','登录与学习账号')
 account?.paint()
}
function stats(){
 $('#stats').innerHTML=btn('stats',icon('chart',17)+'学习进度<span>'+state.done.length+' / '+course.length+' 课</span>','progress')+`<div class="bar"><div style="width:${100*state.done.length/course.length}%"></div></div>`
}
function catalog(){
 $('#sideTitle').innerHTML='<b>课程目录</b><small>'+names[volume]+'</small>'+ib('expand',expanded.size?'up':'down',expanded.size?'全部收起':'全部展开')
 $('#catalog').innerHTML=sections().map(u=>{
  const start=u*unitSize(),open=expanded.has(u)
  return btn('unit:'+u,icon('folder',17)+'第'+('一二三四五六七八九十'[u]||['十一','十二'][u-10])+'单元<small>'+pad(start+1)+' – '+pad(start+unitSize())+'</small>'+icon(open?'up':'down',15),'unit '+(uid()===u?'now':''))+(open?course.slice(start,start+unitSize()).map((l,j)=>btn('lesson:'+(start+j),`<span class="num">${pad(start+j+1)}</span><span>${esc(l.zh)}</span>${has('done',start+j)?icon('done',15):''}`,'lesson '+(state.id===start+j?'selected':'')+(downloads?.has(volume,start+j)?' cached':''),esc(l.en))).join(''):'')
 }).join('')
 stats()
}
function courseHead(){
 const c=C()
 $('#banner').innerHTML=`<div class="title"><div class="tag"><b>第 ${pad(state.id+1)} 课</b> <span>${titles[volume]} · ${names[volume]}</span></div><h1 lang="en" class="${c.en.length>22?'long':''}">${esc(c.en)}</h1><div class="translation">${esc(c.zh)}${speak('title',c.en)}</div></div>`+btn('materials',icon('book',16)+(library.size?'四册教材':publicReadings?'教材设置':'我的教材'),'material')+(downloads?.button()||'')
 downloads?.indicators()
 $('#tabs').innerHTML=tabs.map((t,i)=>btn('tab:'+i,icon(symbols[i],18)+t+(i<3?'<small>'+[c.w,lines(),c.g][i].length+'</small>':''),'tab '+(state.tab===i?'active':''))).join('')+btn('done',icon('done',17)+(has('done',state.id)?'已学完':'标记学完'),'finish '+(has('done',state.id)?'green':''))
}
function render(){
 header();catalog();showResume()
 if(C().loading){
  window.prioritizeLesson?.(volume,state.id)
  $('#banner').innerHTML='<div class="title"><h1>'+esc(C().en)+'</h1><div class="translation">'+esc(C().zh)+'</div></div>'
  $('#tabs').innerHTML=$('#turn').innerHTML=''
  $('#content').innerHTML='<div class="empty">正在载入本课… '+btn('first','先学本册第一课','green')+'</div>'
  return
 }
 courseHead();paintContent()
 $('#turn').innerHTML=(state.id>0?btn('lesson:'+(state.id-1),icon('left',15)+'上一课'):'')+'<span>'+titles[volume]+' · 第 '+(state.id+1)+' 课</span>'+(state.id<course.length-1?btn('lesson:'+(state.id+1),'下一课'+icon('right',15)):'')
}
function paintContent(){$('#content').innerHTML=[wordPage,textPage,grammarPage,exercisePage,cardPage,quizPage][state.tab]();highlight()}
function showCurrent(){const el=$('#catalog .selected');if(el)$('#catalog').scrollTop=Math.max(0,el.offsetTop-115)}
function switchBook(v){
 const keepReading=(publicReadings||library.size)&&state.tab===1
 go(v,states[v].id,keepReading?1:state.tab===0?0:states[v].tab)
}
function go(v,l,t,target){
 closePanel();stop();cancelMic();document.body.classList.remove('navopen')
 const change=v!==volume||l!==state.id
 volume=v;course=books[v];all=bookWords[v];state=states[v];state.id=l;state.tab=t
 if(!C().loading)window.prioritizeLesson?.(v,l)
 if(change){scope=filter=0;expanded.clear()}
 blind=false;expanded.add(uid());resetPractice()
 save();render();showCurrent();window.scrollTo(0,0)
 if(target){const el=document.getElementById(target);el?.scrollIntoView({block:'center'});el?.classList.add('found')}
}
const filters=['全部单词','未掌握','已掌握','已收藏','错题','待复习']
const currentWords=(l=state.id)=>all.filter(o=>o.l===l)
function wordList(f=filter,l=state.id){return currentWords(l).filter(o=>[true,!has('known',o.key),has('known',o.key),has('favs',o.key),has('wrong',o.key),due(o)][f]&&(!scope||(scope===1)===(o.i<course[l].core)))}
function due(o){const val=states[o.v].work[o.l+'-review-'+o.i];return val&&Number(val.split('/')[1])<=Date.now()}
function wordFilter(){return choices('filter',filters,filter,'筛选单词','filter')+(C().core<C().w.length?choices('scope',['全部范围','重点单词','扩展单词'],scope,'词汇范围'):'')}
const wordClip=(i,a=state.accent)=>C().wordAudio?.[i]?.[a]
const sourceOf=clip=>clip?.slice(2,5)
function sourceCaption(ref,lid=state.id){
 if(!ref)return '待补录'
 const [v,l]=ref
 if(v===volume+1&&(l===lid+1||v===1&&l===lid))return '本课原声'
 return titles[v-1]+' · 第 '+l+' 课'
}
const dictionaryVoice=(i,a=state.accent)=>C().voices?.[i]?.[a]
const hasSound=(i,a=state.accent)=>!!(wordClip(i,a)||dictionaryVoice(i,a))
const voiceName=d=>d.provider==='VOA'?'美国之音':d.collection||(d.source!=='commons'?'维基词典':d.file.startsWith('LL-')?'Lingua Libre':'维基共享资源')
function wordCaption(i){
 const d=dictionaryVoice(i)
 if(d)return voiceName(d)
 return C().wordAudio?sourceCaption(sourceOf(wordClip(i))):'需听读包'
}
function wordLabel(i){
 const kind=wordClip(i)?'':dictionaryVoice(i)?'dictionary':'missing'
 return btn('detail:'+i,wordCaption(i),'wordByline '+kind,'查看发音来源')
}
function wordButton(i,action='word:'+i){
 const w=C().w[i][0]
 if(hasSound(i))return speak(action,w)
 const label=esc(w+' · '+['英音','美音'][state.accent]+' · '+wordCaption(i))
 return `<button type="button" class="ib speak missing" disabled title="${label}" aria-label="${label}">${icon('mute',17)}</button>`
}
const sourceLink=(url,title)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`
function wordNote(i){
 if(wordClip(i))return '截自教材课文，保留原句中的连读和重音。'
 if(!C().wordAudio)return '请打开随听读包解压的网页或访问 '+sourceLink('https://en.tabsix.com/?words=1','在线单词页')+' 听单词发音。'
 const d=dictionaryVoice(i)
 if(!d)return '暂未找到可公开复用的'+['英音','美音'][state.accent]+'真人录音。'+(hasSound(i,1-state.accent)?'可切换到'+['美音','英音'][state.accent]+'试听。':'')+'全部播放时会跳过这个词。'
 if(d.source==='sound'){
  const excerpt=d.prefix?' · '+sourceLink(d.prefix.url,'教材原声'):''
  return `${esc(d.collection)} · ${esc(d.region)}<br>${esc(d.credit)}<br>${esc(d.note)}<br>${esc(d.file)} · ${sourceLink(d.terms,'来源说明')}${excerpt}`
 }
 if(d.collection){
  const region=d.evidence?sourceLink(d.evidence,d.region):esc(d.region)
  const sentence=d.sentence?`<details><summary>查看录音原句与自报口音</summary><span lang="en">${esc(d.sentence)}<br>${esc(d.dialect)}</span></details>`:d.context?`<details><summary>查看原句片段</summary><span lang="en">${esc(d.context)}</span></details>`:''
  return `${d.source==='lingua'?'真人词组切片':'真人原句切片'} · ${region}<br>录音署名　${esc(d.credit)}<br>${sourceLink(d.url,d.collection)} · ${sourceLink(d.terms,d.license)}<br>${d.work?esc(d.work)+' · ':''}${esc(d.file)} · ${esc(d.note)}<br>截取并调整音量，转为 MP3，保留原许可。${sentence}`
 }
 const entry=d.source==='commons'?'':sourceLink('https://'+d.source+'.wiktionary.org/wiki/'+encodeURIComponent(d.entry)+(d.source==='fr'?'#Anglais':'#English'),d.source==='fr'?'维基词典法语版':'维基词典英语版')+' · '
 return `${d.note?esc(d.note)+'。<br>':''}录音署名　${esc(d.credit)}<br>${entry}${sourceLink(d.url,d.provider==='VOA'?d.file:'原文件')} · ${sourceLink(d.terms,d.license)}<br>维基共享资源 · 转码为 MP3，保留原许可`
}
// Some homographs have different stress or vowels for each part of speech.
const phonetic=(w,i)=>dictionaryVoice(i)?.ipa||(state.accent&&american[w[0].toLowerCase()])||w[1]
function wordPage(){
 const list=wordList()
 const count=list.filter(o=>hasSound(o.i)).length
 const synthetic=list.filter(o=>dictionaryVoice(o.i)?.source==='sound').length
 const sources=C().wordAudio?`<div class="wordSounds"><div class="voiceOverview"><b>可听 ${count} / ${list.length} · 真人 ${count-synthetic}${synthetic?' · 含合成 '+synthetic:''}</b><a href="voices.html" target="_blank" rel="noopener">发音来源 ↗</a></div>${recordingSelector('单词发音口音')}</div>`:''
 return `<div class="tools"><div>${startButton()}${mode()}${speed()}${C().wordAudio?continuousToggle():accent()}</div><div>${hiddenBtn('释义')}${wordFilter()}</div></div>
 ${learn.wordTools()}<div class="sheet words">${sources}<div class="row labels"><span>单词 <small>${list.length}</small></span><span>国际音标</span><span>词性</span><span>中文释义</span><span>收藏　掌握</span></div>
 ${list.map(({w,key,i})=>`<div class="row" id="word-${i}" data-track="w${i}">
 <div class="vocab">${wordButton(i)}<div class="wordName">${btn('detail:'+i,esc(w[0]),'english',esc('查看 '+w[0]+' 的用法'))}${C().wordAudio?wordLabel(i):''}</div></div>
 <div class="ipa">/${esc(phonetic(w,i))}/</div><div><span class="pill ${/动词/.test(w[2])?'verb':/形容|副词/.test(w[2])?'adj':/名词/.test(w[2])?'noun':''}">${esc(w[2])}</span></div>
 <div class="meaning">${reveal(w[3],state.hide)}</div><div class="marks">${btn('fav:'+i,icon('star',19,has('favs',key)),'ib '+(has('favs',key)?'gold':''),has('favs',key)?'取消收藏':'收藏')}${ib('known:'+i,'done',has('known',key)?'取消掌握':'标记掌握',has('known',key)?'green':'',20)}</div></div>`).join('')||empty()}</div>`
}
function empty(){return '<div class="empty">当前范围没有单词。'+btn('resetFilter','查看全部单词','green')+'</div>'}
function detail(i){
 const w=C().w[i],clip=wordClip(i),ref=sourceOf(clip)||C().wordAudio?.[i]?.[2]||sourceOf(wordClip(i,1-state.accent))
 const [v,num,index]=ref||[]
 const example=index===-1?[books[v-1][num-1].en,books[v-1][num-1].zh]:ref?wordReading(ref)?.lines[index]:lines().find(s=>(' '+s[0].toLowerCase().replace(/[.,?!]/g,' ')+' ').includes(' '+w[0].toLowerCase()+' '))
 const controls=C().wordAudio?`<div class="wordSounds"><b>${clip?'课文原声':wordCaption(i)}</b>${recordingSelector('单词发音口音')}</div>`:''
 const note=wordNote(i)
 const source=ref?`<div class="sourceLine"><b>${titles[v-1]} · 第 ${num} 课 · ${index===-1?'课文标题':index?'正文第 '+index+' 句':'听前问题'}</b>${example?btn('context:'+i,icon('play',14)+(index===-1?'听开场':'听原句'),'outline'):''}</div>`:''
 modal('单词详解',`<h2 data-lexeme="${i}">${esc(w[0])} ${wordButton(i)}</h2><div class="ipa">/${esc(phonetic(w,i))}/</div><p><span class="pill">${esc(w[2])}</span>　${esc(w[3])}</p><p>${esc(w[4])}</p>${controls}<div class="fine soundCredit">${note}</div>${learn.wordCard(learn.here(i))}${source}${example&&example[0]!==C().examples[i][1]?'<p lang="en">'+esc(example[0])+'</p><p>'+esc(example[1])+'</p>':''}<a target="_blank" rel="noopener noreferrer" href="https://dictionary.cambridge.org/search/english-chinese-simplified/direct/?q=${encodeURIComponent(w[0])}">查阅剑桥词典 ↗</a>`,'wordDetail')
}

