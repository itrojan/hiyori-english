
'use strict'
const resources=new Map()
const lessonKey=()=>volume+'-'+state.id
const individual=()=>resources.get(lessonKey())
// Both recordings share the displayed text. Only their actual cue times differ.
const britishLines=new WeakMap()
function britishFor(row,l=state.id){
 if(row.uk)return row.uk
 // A previously imported US-only pack can still use the online UK track
 // if its text is identical. Never attach unrelated audio to a custom text.
 const original=books[volume][volume===0?l-l%2:l]?.reading
 if(original?.uk&&original.lines.length===row.lines.length&&row.lines.every((line,i)=>line[0]===original.lines[i][0]))return original.uk
}
function recordingFor(row,l=state.id){
 const uk=britishFor(row,l)
 if(uk&&state.accent===0){
  if(!uk.audio)uk.audio=URL.createObjectURL(uk.blob)
  if(!britishLines.has(row))britishLines.set(row,row.lines.map(([en,zh],i)=>[en,zh,uk.times[i]]))
  return {packed:true,on:true,dual:true,edition:0,audio:uk.audio,lines:britishLines.get(row),duration:uk.duration,end:uk.end,online:!uk.blob&&publicReadings}
 }
 if(!row.audio)row.audio=URL.createObjectURL(row.blob)
 return {...row,on:true,dual:!!uk,edition:1}
}
function local(){
 const m=individual()
 if(m?.on)return m
 const row=packOn&&packed()
 if(!row)return m
 return recordingFor(row)
}
const usingLocal=()=>!!(local()?.on&&local().lines?.length)
const lines=()=>usingLocal()?local().lines:C().text
const localAudioTag=()=>local()?.packed?'':local()?.on&&local().audio?'<div class="sectionHead">'+btn('localTrack',icon('play',14)+'播放本机录音','outline')+'<small>'+(usingLocal()&&lines().some(a=>a[2]!=null)?'字幕已关联原声':'无时间戳，单句使用合成发音')+'</small></div>':''
let listening=null
let ordinaryPass=1
let queue=[],at=0,paused=false,run=0,nextTimer,clipAudio,rec,stream,voiceURL,recToken=0,speech
const player=$('#player')
// A server without byte ranges cannot seek some MP3 streams. Keep at
// most the two editions of a lesson as local playback URLs in that case.
const seekableFiles=new Map()
async function cacheSpeech(src){
 if(seekableFiles.has(src))return seekableFiles.get(src)
 const res=await fetch(src,{cache:'force-cache'})
 if(!res.ok||res.status===206)throw Error('Incomplete audio')
 const file=await res.blob()
 if(!seekableFiles.has(src)){
  if(seekableFiles.size>=2){
   const first=seekableFiles.keys().next().value
   URL.revokeObjectURL(seekableFiles.get(first))
   seekableFiles.delete(first)
  }
  seekableFiles.set(src,URL.createObjectURL(file))
 }
 return seekableFiles.get(src)
}
function stop({replacing=false,finished=false}={}){
 run++;clearTimeout(nextTimer);clearInterval(clipAudio?.poll)
 if(listening){listening.dispose(finished);listening=null}
 if(clipAudio){clipAudio.pause();clipAudio=null}
 if(speech){window.speechSynthesis?.cancel();speech=null}
 if(!replacing&&queue.length)cancelSleep()
 paused=false;queue=[];player.hidden=true;player.innerHTML='';highlight();showResume()
}
function highlight(scroll=false){
 $$('.playing').forEach(x=>x.classList.remove('playing'))
 const tag=queue[at]?.tag;if(!tag)return
 const el=$('[data-track="'+tag+'"]')
 if(el){
  el.classList.add('playing')
  const r=el.getBoundingClientRect()
  if(scroll&&(r.top<80||r.bottom>innerHeight-100))el.scrollIntoView({block:'center',behavior:'smooth'})
 }
}
function start(items,i=0,options){
 if(downloads&&items.some(downloads.missing))return toast('当前离线，这段录音尚未下载')
 stop({replacing:true})
 if(!items.length)return toast('当前没有可以播放的内容')
 if(recording)cancelMic()
 $$('audio').forEach(el=>el.pause())
 queue=items;at=i;ordinaryPass=1;showResume();armSleep()
 if(options?.kind&&canListen(items))return beginListening(options)
 playItem(options)
}
function wordReading([v,l]){
 return books[v-1][l-1]?.reading||library.get(packKey(v-1,l-1))
}
function wordEntry(i,l=state.id,v=volume){
 const lesson=books[v][l]
 const item={s:lesson.w[i][0],tag:'w'+i,word:i,dual:true}
 const clip=lesson.wordAudio?.[i]?.[state.accent]
 if(!clip){
  const d=lesson.voices?.[i]?.[state.accent]
  return d?{...item,src:'audio/dict/'+d.id+'.mp3',t:0,caption:voiceName(d)}:item
 }
 const code=v+1+'-'+String(l+1).padStart(3,'0')
 const src='audio/words/'+(state.accent?'us-':'uk-')+code+'.mp3'
 return {...item,src,t:clip[0]/100,end:clip[1]/100,caption:sourceCaption(sourceOf(clip),l)}
}
function sentenceForWord(ref,i){
 const track=wordReading(ref),n=ref[2],audio=state.accent?track:track?.uk
 if(!audio?.audio||n>=0&&!track.lines[n])return null
 const stamp=j=>state.accent?track.lines[j]?.[2]:track.uk.times[j]
 const intro=n===-1
 return {s:intro?books[ref[0]-1][ref[1]-1].en:track.lines[n][0],tag:'w'+i,ref,lexeme:i,
  src:audio.audio,t:intro?0:stamp(n),end:stamp(n+1)??audio.end,dual:true,caption:intro?'教材开场':'教材原句'}
}
function playContext(i){
 const ref=sourceOf(wordClip(i))||C().wordAudio?.[i]?.[2]||sourceOf(wordClip(i,1-state.accent))
 const entry=ref&&sentenceForWord(ref,i)
 if(!entry)return toast('原句尚未载入，请稍后重试')
 closePanel()
 start([entry])
}
async function startFilteredWords(options){
 const token=run
 if(loadingBooks[volume])await loadingBooks[volume]
 if(token!==run)return
 if(course.some(c=>c.loading))return toast('本册目录未加载完整，请稍后重试')
 const next=listeningNeighbor({kind:'words',cross:true},state.id,1)
 if(!next)return toast('从本课到册末没有符合筛选条件的单词')
 changeListeningLesson(next.l,'words')
 start(next.items,0,{...options,kind:'words'})
}
function playWords(indices,current,options){
 // Retain the full list so switching accents can restore words previously skipped.
 const items=indices.map(i=>({...wordEntry(i),indices})).filter(o=>o.src)
 const pos=current==null?0:items.findIndex(o=>o.word===current)
 if(!items.length||pos<0){
  stop()
  if(!indices.length&&current==null){
   if(state.continuous&&canStreamLessons()&&state.mode!==2&&sleepFor!==-1)return startFilteredWords(options)
   return toast('本课没有符合筛选条件的单词')
  }
  if(!C().wordAudio)return toast('请打开听读包内的网页或在线单词页')
  return toast((current==null?'当前列表的':C().w[current][0]+' · ')+['英音','美音'][state.accent]+'待补录')
 }
 if(current==null&&items.length<indices.length)toast('已跳过 '+(indices.length-items.length)+' 个待补录的词')
 return start(items,pos,{...options,kind:current==null||options?.kind==='words'?'words':state.mode===2||state.repeats>1?'word':null})
}
function playAll(tag,index,options){
 if(tag==='word'){
  if(state.tab===0&&state.mode===2&&!panel.open){
   const indices=wordList().map(o=>o.i)
   if(indices.includes(index))return playWords(indices,index,{...options,kind:'words'})
  }
  return playWords([index],index,options)
 }
 if(state.tab===0)return playWords(wordList().map(o=>o.i),null,options)
 const m=local()
 if(m?.on&&m.audio&&!usingLocal()&&!tag)return start([{s:'本机录音',src:m.audio,t:0}])
 const list=lines().map(([s,zh,t],i)=>({s,tag:'s'+i,...(m?.on&&m.audio&&t!=null?{src:m.audio,t,end:m.lines[i+1]?.[2]??m.end,dual:m.dual}:{})}))
 start(list,index||0,{...options,kind:m?.packed?'lines':null})
}
function fullTrack(options){
 const m=local()
 start([{s:'完整录音',src:m.audio,dual:m.dual,t:0,follow:usingLocal()&&m.lines.every(a=>a[2]!=null)?m.lines:null}],0,{...options,kind:m?.packed?'full':null})
}
function recordingSelector(label='课文录音口音'){
 return `<div role="group" aria-label="${label}" class="voiceToggle">${['英音','美音'].map((s,i)=>`<button type="button" data-do="voice:${i}" aria-pressed="${state.accent===i}">${s}</button>`).join('')}</div>`
}
function resumeRecording(){
 if(listening)return listening.rebuild('accent')
 const item=queue[at]
 if(!item?.dual)return
 if(item.expand)return learn.changeAccent({hold:paused})
 const options={hold:paused}
 if(item.word!=null)return playWords(item.indices||[item.word],item.word,options)
 if(item.ref){
  const entry=sentenceForWord(item.ref,item.lexeme)
  return entry?start([entry],0,options):stop()
 }
 if(item.follow){
  const index=item.index??-1
  options.seek=index<0?0:local().lines[index][2]
  fullTrack(options)
 }else playAll('sent',at,options)
}
function setAccent(i){
 if(i===state.accent)return
 if(recording)return toast('请先结束本次跟读录音')
 state.accent=i;save()
 const switching=queue[at]?.dual
 if(switching)resumeRecording()
 else if(queue.length&&!clipAudio&&!paused)playItem()
 // Keep the catalog scroll position when comparing the same sentence.
 paintContent()
 if(panel.open&&panel.className==='settings')settings()
 if(panel.open&&panel.className==='wordDetail')detail(Number(panel.querySelector('[data-lexeme]').dataset.lexeme))
}
function followLine(entry,time){
 if(!entry.follow)return
 const i=entry.follow.findLastIndex(row=>row[2]<=time+.005)
 if(i===entry.index)return
 entry.index=i;entry.tag=i<0?null:'s'+i
 entry.s=i<0?'完整录音 · 开场':entry.follow[i][0]
 const title=$('.playingTitle b')
 if(title)title.textContent=blind?'盲听中':entry.s
 highlight(!document.hidden)
}
function playerCaption(){
 if(listening?.blocked)return '音频已就绪，点继续播放'
 if(listening?.loading)return '正在准备音频…'
 const item=queue[at]
 if(item.word!=null||item.ref)return (queue.length>1?(at+1)+' / '+queue.length+' · ':'')+item.caption
 return item.follow?'完整录音':(at+1)+' / '+queue.length+' · '+(item.src?'配套录音':accents[state.accent]+'合成朗读')
}
function playerBar(){
 if(!queue.length)return
 player.hidden=false
 const slider=player.querySelector('input[type=range]')
 const pass=listening?.pass||ordinaryPass
 const count=itemRepeats(queue[at])
 const progress=count>1?'<span class="pass">'+pass+'/'+count+' 遍</span>':''
 const options=btn('playback',icon('time',15)+'<span data-countdown>'+sleepLabel()+'</span>'+progress,'clockButton','播放设置与定时停止')
 player.innerHTML=`<div class="playingTitle"><div class="playerInfo"><small>${playerCaption()}</small>${options}${queue[at].dual?recordingSelector(queue[at].word!=null?'单词发音口音':'课文录音口音'):''}</div><b>${esc(blind||queue[at]?.mask||state.tab===3&&exType===1?'听力练习':queue[at].s)}</b></div>
 <div class="transport">${ib('prev','prev','上一条')+ib('pause',paused?'play':'pause',paused?'继续':'暂停','playPause',17)+ib('next','next','下一条')}</div>
 <div class="playTools">${mode()}${speed()}${ib('stop','close','停止播放')}</div>`
 if(slider&&clipAudio)$('.playingTitle').append(slider)
}
function itemRepeats(entry){
 return (entry.word!=null||entry.tag?.startsWith('s')&&!entry.follow)&&(state.mode!==2||sleepFor===-1)?state.repeats:1
}
function playItem({hold=false,seek:jumpTo}={}){
 const entry=queue[at];if(!entry)return stop()
 const token=++run;paused=hold;clearTimeout(nextTimer)
 if(speech){window.speechSynthesis.cancel();speech=null}
 const source=seekableFiles.get(entry.src)||entry.src
 const reuse=clipAudio&&source&&clipAudio.getAttribute('src')===source?clipAudio:null
 if(clipAudio){clearInterval(clipAudio.poll);clipAudio.pause();clipAudio=null}
 playerBar();highlight(true)
 let ended=false
 const fail=()=>{
  if(token!==run||ended)return
  if(entry.word!=null){
   if(!paused&&state.mode===0&&at<queue.length-1){
    toast('录音加载失败，已跳过 '+entry.s)
    return complete()
   }
   stop()
   return toast('录音加载失败，请稍后重试')
  }
  stop();toast(entry.src?(entry.src.startsWith('audio/')&&publicReadings?'录音暂时无法加载，请检查网络后重试':'无法播放，请检查本机录音或重新导入教材包'):'未能朗读，请检查设备的英语语音或切换口音重试')}
 const complete=()=>{
  if(token!==run||ended||paused||sleepExpired())return
  ended=true
  const mode=sleepFor===-1?0:queue[at]?.repeatOne?2:state.mode
  const again=ordinaryPass<itemRepeats(entry)
  if(!again&&(queue.length===1&&mode!==2||mode===0&&at===queue.length-1))return stop()
  if(clipAudio)clipAudio.inGap=true
  nextTimer=setTimeout(()=>{if(token!==run||paused||sleepExpired())return;advance(1,true)},state.gap*1000)
 }
 if(entry.src){
  const audio=clipAudio=reuse||new Audio(source)
  audio.inGap=false
  const buffering=loading=>{
   if(token===run&&!ended&&!paused)$('.playingTitle small').textContent=loading?'录音加载中…':playerCaption()
  }
  audio.onwaiting=()=>buffering(true)
  audio.onplaying=()=>buffering(false)
  if(audio.readyState<3)buffering(true)
  audio.playbackRate=state.speed
  audio.onended=complete;audio.onerror=fail
  const seek=document.createElement('input');seek.type='range';seek.min=0;seek.max=1000;seek.value=0;seek.setAttribute('aria-label','录音进度')
  $('.playingTitle').append(seek)
  // A second tap can come in before the new recording's metadata. Apply
  // the latest requested cue as soon as this audio element is seekable.
  let pending,fetching=false
  const play=()=>audio.play().catch(e=>{if(!paused&&!fetching&&e.name!=='AbortError')fail()})
  const progress=time=>{
   if(audio.duration)seek.value=(time-entry.t)*1000/((entry.end||audio.duration)-entry.t)
  }
  const applySeek=()=>{
   if(token!==run||pending==null||!audio.readyState||fetching)return
   audio.currentTime=pending
   progress(pending)
   if(Math.abs(audio.currentTime-pending)<.1){pending=null;return}
   const canFetch=publicReadings||libraryMode==='folder'&&/^https?:$/.test(window.location.protocol)
   if(!canFetch||!entry.src.startsWith('audio/')||audio.src.startsWith('blob:'))return fail()
   fetching=true;audio.pause();buffering(true)
   cacheSpeech(entry.src).then(url=>{
    if(token!==run)return
    fetching=false;audio.src=url;audio.preload='auto'
    if(!paused)play()
   }).catch(fail)
  }
  audio.onloadedmetadata=applySeek
  audio.jump=time=>{
   pending=time
   followLine(entry,time)
   applySeek()
  }
  entry.index=null;audio.jump(jumpTo??entry.t)
  seek.oninput=()=>{if(audio.duration)audio.jump(entry.t+seek.value/1000*((entry.end||audio.duration)-entry.t))}
  const tick=()=>{if(token!==run||paused||ended||pending!=null||sleepExpired())return
   followLine(entry,audio.currentTime)
   if(audio.currentTime>=entry.end){audio.pause();clearInterval(audio.poll);complete()}
   progress(audio.currentTime)
  }
  audio.ontimeupdate=tick
  audio.poll=setInterval(tick,entry.word==null?40:15)
  if(hold)audio.preload='auto'
  else if(!fetching)play()
  return
 }
 if(entry.word!=null)return fail()
 if(hold)return
 if(!window.speechSynthesis)return fail()
 const synth=window.speechSynthesis,lang=state.accent?'en-US':'en-GB'
 const str=entry.s.replace(/…/g,'').replace(/\bsth\b/gi,'something').replace(/\bsb\b/gi,'somebody')
 const u=speech=new SpeechSynthesisUtterance(str)
 const voices=synth.getVoices().filter(v=>v.lang.replace('_','-').toLowerCase()===lang.toLowerCase())
 const voice=voices.find(v=>/Daniel|Samantha|Google UK English Female|Google US English|Natural/.test(v.name))||voices[0]
 if(voice)u.voice=voice
 u.lang=lang;u.rate=state.speed;u.onend=complete;u.onerror=fail
 synth.resume();synth.speak(u)
}
function advance(n,auto=false){
 if(listening)return listening.step(n)
 if(!queue.length)return
 if(!auto&&queue[at].follow&&clipAudio){
  const entry=queue[at],i=Math.min(entry.follow.length-1,Math.max(-1,entry.index+n))
  clipAudio.jump(i<0?0:entry.follow[i][2]);return
 }
 if(auto&&ordinaryPass<itemRepeats(queue[at])){ordinaryPass++;return playItem()}
 ordinaryPass=1
 const mode=sleepFor===-1?0:queue[at]?.repeatOne?2:state.mode
 if(auto&&mode===3)at=(at+1+Math.floor(Math.random()*(queue.length-1)))%queue.length
 else if(!auto||mode!==2)at=(at+n+queue.length)%queue.length
 playItem()
}
function pause(){
 if(listening)return listening.hold(!paused)
 if(!queue.length)return
 paused=!paused
 if(clipAudio?.inGap){clearTimeout(nextTimer);if(!paused)return advance(1,true)}
 else if(clipAudio&&!clipAudio.ended){if(paused)clipAudio.pause();else clipAudio.play().catch(()=>{if(!paused)stop()})}
 else if(window.speechSynthesis?.speaking){if(paused)window.speechSynthesis.pause();else window.speechSynthesis.resume()}
 else if(!paused)return playItem()
 const b=$('[data-do=pause]');b.innerHTML=icon(paused?'play':'pause',17);b.title=paused?'继续':'暂停';b.setAttribute('aria-label',b.title)
}
function sample(){
 if(state.tab===3)return practice[exNo].en
 const d=state.tab===4?card:quiz
 return d.list[d.num].w[0]
}
function cancelMic(){
 recToken++;recording=false
 if(rec?.state==='recording')rec.stop()
 stream?.getTracks().forEach(t=>t.stop());stream=null;rec=null
 if(voiceURL)URL.revokeObjectURL(voiceURL)
 $$('.record').forEach(el=>el.classList.remove('recording'))
 $$('.clip').forEach(el=>el.replaceChildren())
}
async function record(i){
 if(recording&&rec){rec.stop();return}
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return toast('录音需要支持麦克风的 HTTPS 浏览器')
 stop();cancelMic();const token=recToken,el=$('#sent-'+i)
 try{
  const mic=await navigator.mediaDevices.getUserMedia({audio:true})
  if(token!==recToken||!el.isConnected){mic.getTracks().forEach(t=>t.stop());return}
  stream=mic;rec=new MediaRecorder(stream);const chunks=[],r=rec
  r.ondataavailable=e=>chunks.push(e.data)
  r.onstop=()=>{
   mic.getTracks().forEach(t=>t.stop());if(token!==recToken)return
   recording=false;rec=null;el.querySelector('.record').classList.remove('recording')
   voiceURL=URL.createObjectURL(new Blob(chunks,{type:r.mimeType}))
   el.querySelector('.clip').innerHTML=`<audio controls src="${voiceURL}"></audio>`
   el.querySelector('audio').onplay=stop
  }
  r.start();recording=true;el.querySelector('.record').classList.add('recording')
  el.querySelector('.clip').innerHTML=btn('record:'+i,'正在录音，点此结束','fail')
  setTimeout(()=>{if(r.state==='recording')r.stop()},60000)
 }catch{cancelMic();toast('无法录音，请允许此站点使用麦克风')}
}
function parseText(raw){
 const rows=[]
 for(const line of raw.split(/\r?\n/)){
  const match=line.match(/^\s*\[(\d+):(\d+(?:\.\d+)?)\]/)
  const s=line.replace(/^\s*(?:\[[^\]]*\])+\s*/,'').trim()
  if(!s)continue
  const time=match?Number(match[1])*60+Number(match[2]):null
  if(!/[a-z]/i.test(s)){if(rows.length)rows.at(-1)[1]+=s;continue}
  const split=s.search(/[\t|一-龥]/)
  const en=split<0?s:s.slice(0,split).trim(),zh=split<0?'':s.slice(split).replace(/^[|\t]/,'').trim()
  if(en)rows.push([en,zh,time])
 }
 return rows
}
function materials(){
 const m=individual(),links=[514394,514397,514400,514403]
 modal(publicReadings?'教材设置':'我的教材',`${libraryPanel()}<details class="personal"><summary>单课材料 · ${titles[volume]}第 ${state.id+1} 课</summary>
 <p>添加本课的双语文本或带时间戳的 LRC 字幕，可搭配 MP3、M4A 录音逐句播放。也可以选择 PDF 对照阅读。</p>
 <input type="file" id="materialFile" multiple accept=".lrc,.txt,.pdf,.mp3,.m4a,.wav,.ogg">
 <textarea id="pasted" placeholder="也可在此粘贴文本，每行一句。中英文用 | 分隔。" aria-label="双语文本"></textarea>
 <div class="inline">${btn('load','打开本课材料','primary')+ (m?btn('source',m.on?'切回配套例句':'使用本机材料','outline')+btn('clear','移除本机材料','outline'):'')}</div>
 ${m?.pdf?`<p><a href="${m.pdf}" target="_blank" rel="noopener">打开本机 PDF ↗</a></p>`:''}
 <p class="fine">文件仅在本页内存中使用，不上传或同步。刷新后需重新选择。无时间戳时，句子使用设备合成发音。</p></details>
 <a target="_blank" rel="noopener" href="https://www.fltrp.com/c/2022-10-20/${links[volume]}.shtml">外研社 · ${names[volume]}教材介绍 ↗</a>`)
}
async function importFiles(){
 const key=lessonKey(),m=individual()||{},files=Array.from($('#materialFile').files)
 let raw=$('#pasted').value.trim()
 if(!raw&&!files.length)return toast('请选择文件或粘贴文本')
 for(const file of files){
  if(/\.(lrc|txt)$/i.test(file.name))raw=await file.text()
  else if(/\.(mp3|m4a|wav|ogg|pdf)$/i.test(file.name)){
   const type=/\.pdf$/i.test(file.name)?'pdf':'audio'
   if(m[type])URL.revokeObjectURL(m[type])
   m[type]=URL.createObjectURL(file)
  }
 }
 if(raw)m.lines=parseText(raw)
 if(!m.lines?.length&&!m.audio&&!m.pdf)return toast('没有找到英文句子')
 resources.set(key,m);m.on=true
 if(key!==lessonKey())return
 go(volume,state.id,1)
 if(m.pdf)materials()
}
function clearMaterials(){for(const k of ['pdf','audio'])if(individual()?.[k])URL.revokeObjectURL(individual()[k]);resources.delete(lessonKey());go(volume,state.id,1)}
window.speechSynthesis?.getVoices()
window.addEventListener('pagehide',()=>{stop();cancelMic()})

