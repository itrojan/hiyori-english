
'use strict'
const resources=new Map()
const lessonKey=()=>volume+'-'+state.id
const individual=()=>resources.get(lessonKey())
function local(){
 const m=individual()
 if(m?.on)return m
 const row=packOn&&packed()
 if(!row)return m
 if(!row.audio)row.audio=URL.createObjectURL(row.blob)
 row.on=true
 return row
}
const usingLocal=()=>!!(local()?.on&&local().lines?.length)
const lines=()=>usingLocal()?local().lines:C().text
const localAudioTag=()=>local()?.packed?'':local()?.on&&local().audio?'<div class="sectionHead">'+btn('localTrack',icon('play',14)+'播放本机录音','outline')+'<small>'+(usingLocal()&&lines().some(a=>a[2]!=null)?'字幕已关联原声':'无时间戳，单句使用合成发音')+'</small></div>':''
let queue=[],at=0,paused=false,run=0,nextTimer,clipAudio,rec,stream,voiceURL,recToken=0,speech
const player=$('#player')
function stop(){
 run++;clearTimeout(nextTimer);clearInterval(clipAudio?.poll)
 if(clipAudio){clipAudio.pause();clipAudio=null}
 if(speech){window.speechSynthesis?.cancel();speech=null}
 paused=false;queue=[];player.hidden=true;highlight()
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
function start(items,i=0){
 stop()
 if(!items.length)return toast('当前没有可以播放的内容')
 if(recording)cancelMic()
 $$('audio').forEach(el=>el.pause())
 queue=items;at=i;playItem()
}
function playAll(tag,index){
 if(state.tab===0||tag==='word'){
  const items=wordList().map(({w,i})=>({s:w[0],tag:'w'+i}))
  start(items,Math.max(0,items.findIndex(o=>o.tag==='w'+index)));return
 }
 const m=local()
 if(m?.on&&m.audio&&!usingLocal()&&!tag)return start([{s:'本机录音',src:m.audio,t:0}])
 const list=lines().map(([s,zh,t],i)=>({s,tag:'s'+i,...(usingLocal()&&m.audio&&t!=null?{src:m.audio,t,end:m.lines[i+1]?.[2]??m.end}:{})}))
 start(list,index||0)
}
function fullTrack(){
 const m=local()
 start([{s:'完整录音',src:m.audio,t:0,follow:usingLocal()&&m.lines.every(a=>a[2]!=null)?m.lines:null}])
}
function followLine(entry,time){
 if(!entry.follow)return
 const i=entry.follow.findLastIndex(row=>row[2]<=time)
 if(i===entry.index)return
 entry.index=i;entry.tag=i<0?null:'s'+i
 entry.s=i<0?'完整录音 · 开场':entry.follow[i][0]
 const title=$('.playingTitle b')
 if(title)title.textContent=blind?'盲听中':entry.s
 highlight(true)
}
function playerCaption(){
 const item=queue[at]
 return item.follow?'完整录音':(at+1)+' / '+queue.length+' · '+(item.src?'配套录音':accents[state.accent]+'合成朗读')
}
function playerBar(){
 if(!queue.length)return
 player.hidden=false
 const slider=player.querySelector('input[type=range]')
 player.innerHTML=`<div class="playingTitle"><small>${playerCaption()}</small><b>${esc(blind||state.tab===3&&exType===1?'听力练习':queue[at].s)}</b></div>
 <div class="transport">${ib('prev','prev','上一条')+ib('pause',paused?'play':'pause',paused?'继续':'暂停','playPause',17)+ib('next','next','下一条')}</div>
 <div class="playTools">${mode()}${speed()}${ib('stop','close','停止播放')}</div>`
 if(slider&&clipAudio)$('.playingTitle').append(slider)
}
function playItem(){
 const entry=queue[at];if(!entry)return stop()
 const token=++run;paused=false;clearTimeout(nextTimer)
 if(speech)window.speechSynthesis.cancel()
 const reuse=clipAudio&&entry.src&&clipAudio.getAttribute('src')===entry.src?clipAudio:null
 if(clipAudio){clearInterval(clipAudio.poll);clipAudio.pause();clipAudio=null}
 playerBar();highlight(true)
 let ended=false
 const fail=()=>{if(token!==run)return;stop();toast(entry.src?(entry.src.startsWith('audio/')&&publicReadings?'录音暂时无法加载，请检查网络后重试':'无法播放，请检查本机录音或重新导入教材包'):'未能朗读，请检查设备的英语语音或切换口音重试')}
 const complete=()=>{
  if(token!==run||ended||paused)return
  ended=true
  if(queue.length===1&&state.mode!==2||state.mode===0&&at===queue.length-1)return stop()
  if(clipAudio)clipAudio.inGap=true
  nextTimer=setTimeout(()=>{if(token!==run||paused)return;advance(1,true)},state.gap*1000)
 }
 if(entry.src){
  const audio=clipAudio=reuse||new Audio(entry.src)
  audio.inGap=false
  const buffering=loading=>{
   if(token===run&&!ended&&!paused)$('.playingTitle small').textContent=loading?'录音加载中…':playerCaption()
  }
  audio.onwaiting=()=>buffering(true)
  audio.onplaying=()=>buffering(false)
  if(audio.readyState<3)buffering(true)
  audio.playbackRate=state.speed
  audio.currentTime=entry.t
  entry.index=null;followLine(entry,entry.t)
  audio.onended=complete;audio.onerror=fail
  const seek=document.createElement('input');seek.type='range';seek.min=0;seek.max=1000;seek.value=0;seek.setAttribute('aria-label','录音进度')
  $('.playingTitle').append(seek)
  seek.oninput=()=>{if(!audio.duration)return;audio.currentTime=entry.t+seek.value/1000*((entry.end||audio.duration)-entry.t);followLine(entry,audio.currentTime)}
  audio.poll=setInterval(()=>{if(token!==run||paused)return
   followLine(entry,audio.currentTime)
   if(audio.currentTime>=entry.end){audio.pause();clearInterval(audio.poll);complete()}
   if(audio.duration)seek.value=(audio.currentTime-entry.t)*1000/((entry.end||audio.duration)-entry.t)
  },40)
  audio.play().catch(fail);return
 }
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
 if(!queue.length)return
 if(!auto&&queue[at].follow&&clipAudio){
  const entry=queue[at],i=Math.min(entry.follow.length-1,Math.max(-1,entry.index+n))
  clipAudio.currentTime=i<0?0:entry.follow[i][2]
  followLine(entry,clipAudio.currentTime);return
 }
 if(auto&&state.mode===3)at=(at+1+Math.floor(Math.random()*(queue.length-1)))%queue.length
 else if(!auto||state.mode!==2)at=(at+n+queue.length)%queue.length
 playItem()
}
function pause(){
 if(!queue.length)return
 paused=!paused
 if(clipAudio?.inGap){clearTimeout(nextTimer);if(!paused)return advance(1,true)}
 else if(clipAudio&&!clipAudio.ended){if(paused)clipAudio.pause();else clipAudio.play().catch(stop)}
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

