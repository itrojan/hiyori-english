'use strict'
// The native player owns the clock. Decode only to prepare the next finite
// recording. Sentence gaps and repeats must survive suspended page timers.
const listenRate=24000
const canListen=items=>canStreamLessons()&&items.length&&items.every(o=>o.src)

function pcmWave(parts,samples){
 const header=new DataView(new ArrayBuffer(44))
 const label=(at,s)=>[...s].forEach((c,i)=>header.setUint8(at+i,c.charCodeAt(0)))
 label(0,'RIFF');header.setUint32(4,36+samples*2,true);label(8,'WAVE')
 label(12,'fmt ');header.setUint32(16,16,true);header.setUint16(20,1,true)
 header.setUint16(22,1,true);header.setUint32(24,listenRate,true)
 header.setUint32(28,listenRate*2,true);header.setUint16(32,2,true);header.setUint16(34,16,true)
 label(36,'data');header.setUint32(40,samples*2,true)
 return new Blob([header,...parts],{type:'audio/wav'})
}

// Large lesson MP3s may take a while on mobile data. Only time out a
// stalled transfer, and never keep fetching after the listener moves on.
async function listeningBytes(src,signal,retry=true){
 if(signal.aborted)throw Error('cancelled')
 const request=new AbortController(),cancel=()=>request.abort()
 let timer
 const progress=()=>{clearTimeout(timer);timer=setTimeout(cancel,30000)}
 signal.addEventListener('abort',cancel)
 progress()
 try{
  const res=await fetch(src,{cache:retry?'force-cache':'reload',signal:request.signal})
  if(!res.ok||res.status===206)throw Error('incomplete track')
  if(!res.body?.getReader){clearTimeout(timer);return await res.arrayBuffer()}
  const reader=res.body.getReader(),chunks=[]
  for(;;){
   const {value,done}=await reader.read()
   if(done)break
   chunks.push(value);progress()
  }
  return await new Blob(chunks).arrayBuffer()
 }catch(error){
  if(signal.aborted||!retry)throw error
  return listeningBytes(src,signal,false)
 }finally{
  clearTimeout(timer);signal.removeEventListener('abort',cancel)
 }
}

async function decodeLesson(entries,signal,fade){
 const Decoder=window.OfflineAudioContext||window.webkitOfflineAudioContext
 const context=new Decoder(1,1,listenRate)
 const clips=new Map(),files=[...new Set(entries.map(o=>o.src))]
 async function worker(){
  while(files.length){
   if(signal.aborted)throw Error('cancelled')
   const src=files.shift()
   const bytes=await listeningBytes(src,signal)
   if(signal.aborted)throw Error('cancelled')
   const buffer=await context.decodeAudioData(bytes)
   const data=buffer.getChannelData(0)
   for(const o of entries){
    if(o.src!==src)continue
    const start=Math.round(o.t*listenRate)
    const end=Math.min(data.length,o.end==null?data.length:Math.round(o.end*listenRate))
    if(end<=start)throw Error('invalid cue')
    const pcm=new Int16Array(end-start)
    const ramp=fade?Math.min(72,pcm.length>>1):0
    for(let i=0;i<pcm.length;i++){
     const gain=ramp?Math.min(i,pcm.length-1-i,ramp)/ramp:1
     pcm[i]=Math.max(-32768,Math.min(32767,Math.round(data[start+i]*32767*gain)))
    }
    clips.set(o,new Blob([pcm]))
   }
  }
 }
 await Promise.all(Array.from({length:Math.min(5,files.length)},worker))
 return clips
}

// A book's first volume shares one reading between each pair of lessons.
// Word lists always use the individual lesson number and current filters.
function listeningGroup(kind,l,selected){
 if(kind==='words'||kind==='word'){
  const indices=selected||wordList(filter,l).map(o=>o.i)
  return {l,items:indices.map(i=>({...wordEntry(i,l),indices})).filter(o=>o.src)}
 }
 const row=packed(volume,l)
 if(!row)return {l,items:[]}
 const m=recordingFor(row,l)
 const items=kind==='full'?[{s:'完整录音',src:m.audio,t:0,dual:m.dual,follow:m.lines}]:
  m.lines.map(([s,,t],i)=>({s,tag:'s'+i,src:m.audio,t,end:m.lines[i+1]?.[2]??m.end,dual:m.dual}))
 return {l,items}
}

function changeListeningLesson(l,kind){
 if(state.id===l)return
 if(panel.open&&panel.className==='wordDetail'){closePanel();panel.replaceChildren()}
 state.id=l
 if(kind!=='words'&&individual())individual().on=false
 expanded.add(uid());resetPractice();save();render();showCurrent()
 if(!document.hidden)window.scrollTo(0,0)
}
function listeningNeighbor(plan,l,direction){
 if(!plan.cross)return null
 const paired=volume===0&&plan.kind!=='words'
 const stride=paired?2:1
 for(let j=(paired?l-l%2:l)+stride*direction;j>=0&&j<course.length;j+=stride*direction){
  if(course[j].loading)return null
  const next=listeningGroup(plan.kind,j)
  if(next.items.length&&!(downloads&&next.items.some(downloads.missing)))return next
 }
 return null
}

async function listeningBatch(plan,first,selected,signal,prepared){
 const {mode,kind,cross}=plan
 const single=mode===2
 const parts=[],cues=[]
 const gap=new Blob([new Int16Array(Math.round(plan.gap*plan.speed*listenRate))])
 let size=0,group=first,next=null,warm
 // Use the untouched MP3 for uninterrupted whole-lesson playback.
 if(kind==='full'&&!cross&&mode===0)
  return {src:seekableFiles.get(first.items[0].src)||first.items[0].src,cues:[{group:first,index:0,start:0,length:Infinity}],loop:false}
 for(let n=0;;n++){
  let order=group.items.map((_,i)=>i)
  if(single)order.splice(0,order.length,selected)
  if(mode===3){
   order=shuffle(order)
   if(!n){const j=order.indexOf(selected);[order[0],order[j]]=[order[j],order[0]]}
  }
  let clips=n?null:await prepared
  if(!clips){
   const decoded=decodeLesson(order.map(i=>group.items[i]),signal,gap.size>0||single)
   if(!n)clips=await decoded
   else{
    // Join a warm neighbor for gapless playback, but give a cold one only
    // a short window. Pass the same in-flight decode to the next batch.
    warm=decoded.catch(()=>null)
    let deadline
    clips=await Promise.race([warm,new Promise(resolve=>{deadline=setTimeout(resolve,100)})])
    clearTimeout(deadline)
    if(!clips)break
    warm=null
   }
  }
  if(signal.aborted)throw Error('cancelled')
  for(const index of order){
   const part=clips.get(group.items[index])
   for(let pass=1;pass<=plan.repeats;pass++){
    cues.push({group,index,pass,start:size/listenRate,length:part.size/2/listenRate})
    parts.push(part,gap)
    size+=(part.size+gap.size)/2
   }
  }
  next=single?null:listeningNeighbor(plan,group.l,1)
  // Group adjacent lessons while limiting memory and startup traffic.
  if(!next||n>=1||size/listenRate>=210)break
  group=next
 }
 const awaitingBook=plan.cross&&!single&&!next&&course.some(c=>c.loading)
 const repeat=!awaitingBook&&(mode===1||mode===3)
 const loop=single||repeat&&!next&&first.l===plan.origin
 if(!next&&repeat&&!loop)next=listeningGroup(kind,plan.origin)
 if(!next&&!loop&&!awaitingBook)size-=parts.pop().size/2
 // Very short looping files can be treated as notification sounds by phones.
 if(loop&&size>0&&size<listenRate*8){
  const n=Math.ceil(8*listenRate/size),cycle=parts.slice(),initial=cues.slice()
  for(let i=1;i<n;i++){
   parts.push(...cycle)
   for(const cue of initial)cues.push({...cue,start:cue.start+i*size/listenRate})
  }
  size*=n
 }
 return {blob:pcmWave(parts,size),cues,loop,next,warm,awaitingBook}
}

function useSystemPlayer(actions){
 const session=navigator.mediaSession,route=navigator.audioSession
 const previous=route?.type
 try{if(route)route.type='playback'}catch{}
 const register=(key,fn)=>{try{session?.setActionHandler(key,fn)}catch{/* Some browsers expose only play/pause. */}}
 for(const [key,fn] of Object.entries(actions))register(key,fn)
 return {
  state(value){if(session)try{session.playbackState=value}catch{}},
  track(entry){
   if(!session||!window.MediaMetadata)return
   const label=state.accent?'美音':'英音'
   const lesson=titles[volume]+' · 第 '+(state.id+1)+' 课'
   const title=blind?'盲听练习':entry.follow?C().en:entry.s
   const type=entry.word!=null?entry.caption:entry.follow?'完整录音':'逐句播放'
   try{session.metadata=new MediaMetadata({title,artist:lesson+' · '+label+' · '+type,album:'英语学习 · 新概念英语',
    artwork:[{src:new URL('icon.svg',document.baseURI).href,type:'image/svg+xml',sizes:'any'}]})}catch{}
  },
  position(audio){
   if(!session?.setPositionState||!Number.isFinite(audio.duration)||audio.duration<=0)return
   try{session.setPositionState({duration:audio.duration,playbackRate:audio.playbackRate,
    position:Math.min(audio.duration,Math.max(0,audio.currentTime))})}catch{}
  },
  dispose(){
   for(const key of Object.keys(actions))register(key,null)
   this.state('none')
   if(session)try{session.metadata=null;session.setPositionState?.()}catch{}
   try{if(route&&route.type==='playback')route.type=previous||'auto'}catch{}
  }
 }
}


function beginListening({kind,seek=0,hold:initialPause=false,pass=1,origin=state.id}){
 const audio=clipAudio=new Audio()
 const slider=document.createElement('input')
 slider.type='range';slider.min=0;slider.max=1000;slider.value=0;slider.disabled=true
 slider.setAttribute('aria-label','录音进度')
 let revision=0,request,plan,batch,upcoming,cue,objectURL,requestedOffset=seek
 const history=kind!=='word'&&createHistory(kind)
 const session=listening={loading:true,blocked:false,dispose,step,hold,rebuild,remotePosition:history?.remotePosition,refresh:()=>system.track(queue[at])}
 const active=()=>listening===session
 const system=useSystemPlayer({
  play:()=>hold(false),pause:()=>hold(true),stop:()=>{if(active())stop()},
  previoustrack:()=>step(-1),nexttrack:()=>step(1),
  seekto:({seekTime})=>{if(active()&&Number.isFinite(seekTime)&&!session.loading)jump(seekTime)}
 })
 paused=initialPause
 const current=()=>({l:state.id,items:queue})
 function display(){
  playerBar()
  if(!slider.isConnected)$('.playingTitle').append(slider)
 }
 function select(group,i){
  queue=group.items;at=i
  changeListeningLesson(group.l,kind)
  display();highlight(!document.hidden)
  system.track(queue[at])
 }
 function remember(force=false,now){
  if(!history||!cue||!batch||session.loading)return
  now=now||batch.cues.findLast(c=>c.start<=audio.currentTime+.0001)||cue
  history.write(now,audio.currentTime,origin,force)
 }
 function sync(){
  if(!batch||!active()||session.loading||sleepExpired())return
  const time=audio.currentTime
  const now=batch.cues.findLast(c=>c.start<=time+.0001)||batch.cues[0]
  if(now!==cue){
   cue=now;session.pass=cue.pass||1;select(cue.group,cue.index)
   system.position(audio)
  }
  const offset=time-cue.start
  const length=Math.min(cue.length,audio.duration)
  if(length>0)slider.value=Math.min(1000,1000*offset/length)
  followLine(queue[at],offset)
  // A seek while paused may be the last interaction before switching devices.
  remember(paused,now)
 }
 function jump(time){
  if(!batch||session.loading)return
  const target=Math.max(0,Math.min(time,audio.duration))
  audio.currentTime=target
  // A web host without Range support may silently reset an MP3 seek to zero.
  if(batch.src?.startsWith('audio/')&&Math.abs(audio.currentTime-target)>.1){
   const rev=revision,group=current(),index=at
   requestedOffset=target;session.loading=true;audio.pause();display()
   cacheSpeech(batch.src).then(()=>{
    if(active()&&revision===rev)load(group,index,target)
   }).catch(()=>{if(active()&&revision===rev)fail()})
   return
  }
  sync();system.position(audio)
 }
 audio.jump=jump
 slider.oninput=()=>{if(cue)jump(cue.start+slider.value/1000*Math.min(cue.length,audio.duration))}
 function visible(){
  if(document.hidden)remember(true)
  else{sync();remember(true);highlight(true);system.position(audio)}
 }
 document.addEventListener('visibilitychange',visible)
 function dispose(finished=false){
  if(finished){if(history)history.finish()}
  else remember(true)
  revision++;request?.abort()
  document.removeEventListener('visibilitychange',visible)
  audio.onloadedmetadata=audio.ontimeupdate=audio.onended=audio.onerror=audio.onplay=audio.onpause=audio.onplaying=audio.onseeked=null
  audio.pause();audio.removeAttribute('src');audio.load()
  if(objectURL)URL.revokeObjectURL(objectURL)
  system.dispose()
 }
 function fail(){
  if(!active())return
  stop()
  toast('音频加载失败，请检查网络后重新播放')
 }
 function play(){
  if(sleepExpired())return
  const rev=revision
  audio.play().catch(error=>{
   if(!active()||rev!==revision||paused||error.name==='AbortError')return
   if(error.name!=='NotAllowedError')return fail()
   paused=true;session.blocked=true;display();system.state('paused')
   toast('音频已准备好，请点继续播放')
  })
 }
 function hold(value){
  if(!active())return
  const retry=session.blocked
  paused=value;session.blocked=false
  if(value){audio.pause();remember(true)}
  else if(!session.loading||retry)play()
  system.state(value?'paused':session.loading?'none':'playing')
  display();showResume()
 }
 function step(n){
  if(!active()||session.loading||sleepExpired())return
  sync()
  const entry=queue[at]
  if(entry.follow&&!plan.cross){
   const i=Math.min(entry.follow.length-1,Math.max(-1,(entry.index??-1)+n))
   jump(cue.start+(i<0?0:entry.follow[i][2]));return
  }
  if(plan.mode!==2){
   // Skip duplicate passes, including when stepping back from pass 2–5.
   const first=batch.cues.indexOf(cue)-session.pass+1
   const next=first+(n>0?plan.repeats:-plan.repeats)
   if(batch.cues[next])return jump(batch.cues[next].start)
   if(batch.loop)return jump(n>0?0:batch.cues.at(-plan.repeats).start)
  }
  const index=at+n
  if(plan.mode===2&&index>=0&&index<queue.length)return load(current(),index)
  const neighbor=listeningNeighbor(plan,state.id,n)
  if(neighbor){
   if(n<0&&neighbor.l<origin)origin=neighbor.l
   return load(neighbor,n>0?0:neighbor.items.length-1)
  }
  if(plan.cross&&n>0&&(plan.mode===1||plan.mode===3))return load(listeningGroup(kind,origin),0)
  if(plan.cross&&plan.mode!==2)return jump(n<0?0:cue.start)
  const wrap=n<0?queue.length-1:0
  const target=batch.cues.find(c=>c.group.items===queue&&c.index===wrap)
  if(target)return jump(target.start)
  load(current(),wrap)
 }
 function rebuild(key){
  if(!active())return
  const entry=queue[at]
  let offset=cue?Math.max(0,audio.currentTime-cue.start):requestedOffset
  const group=listeningGroup(kind,state.id,entry.indices)
  if(key==='accent'){
   offset=entry.follow&&entry.index>=0?group.items[0].follow[entry.index][2]:0
  }
  if(!state.continuous||key==='continuous')origin=state.id
  load(group,at,offset,null,session.pass)
 }
 function prefetch(next,signal,warm){
  // A speculative error is retried only if the next recording is needed.
  return listeningBatch(plan,next,0,signal,warm).catch(()=>null)
 }
 async function load(group,index,offset=0,prepared=null,requestedPass=1){
  if(!active()||sleepExpired())return
  const rev=++revision
  const valid=()=>active()&&rev===revision
  if(!prepared){
   request?.abort();request=new AbortController()
   const endHere=sleepFor===-1
   const mode=(endHere||kind==='word'&&state.mode!==2)?0:state.mode
   plan={mode,kind,origin,gap:state.gap,speed:state.speed,cross:state.continuous&&kind!=='word'&&!endHere,
    repeats:kind==='full'||mode===2?1:state.repeats}
  }
  requestedOffset=offset
  session.pass=Math.min(requestedPass,plan.repeats)
  const signal=request.signal
  session.loading=true;session.blocked=false;slider.disabled=true
  cue=batch=upcoming=null
  audio.onpause=audio.onplay=audio.onplaying=audio.onended=audio.onerror=audio.onloadedmetadata=null
  audio.pause()
  if(audio.getAttribute('src')?.startsWith('audio/')){
   audio.removeAttribute('src');audio.load()
  }
  if(!group.items[index])return stop()
  select(group,index)
  try{
   const ready=prepared&&await prepared
   if(!valid())return
   const block=ready||await listeningBatch(plan,group,index,signal)
   if(!valid())return
   batch=block
   const start=block.cues.find(c=>c.group.l===group.l&&c.index===index&&(c.pass||1)===session.pass)
   const old=objectURL
   objectURL=block.blob?URL.createObjectURL(block.blob):null
   audio.loop=block.loop
   audio.defaultPlaybackRate=audio.playbackRate=plan.speed
   audio.onloadedmetadata=()=>{
    if(!valid())return
    audio.playbackRate=plan.speed
    // A saved position can lie in the silent gap after the spoken clip.
    // Include the gap, even if the listener has since shortened it.
    const boundary=block.cues[block.cues.indexOf(start)+1]?.start??audio.duration
    const position=start.start+Math.max(0,Math.min(offset,boundary-start.start-.005))
    slider.disabled=false;session.loading=false
    if(position>0)jump(position)
    else{sync();system.position(audio)}
    // A pause can cancel the pending play promise before metadata arrives.
    // Honor the most recent intent, including a resume during that wait.
    if(valid()&&!session.loading&&!paused&&audio.paused)play()
   }
   audio.onplay=audio.onplaying=()=>{
    if(!valid()||audio.paused)return
    if(paused||session.blocked){paused=false;session.blocked=false;display()}
    system.state('playing');system.position(audio)
   }
   audio.onpause=()=>{
    if(!valid()||!audio.paused||audio.ended||session.loading)return
    paused=true;remember(true);display();system.state('paused')
   }
   audio.ontimeupdate=sync
   audio.onseeked=()=>{sync();system.position(audio)}
   audio.onerror=()=>{if(valid()&&audio.error)fail()}
   audio.onended=async()=>{
    if(!valid()||!audio.ended||sleepExpired())return
    if(catalogReady){
     await catalogReady
     if(!valid()||!audio.ended||sleepExpired())return
    }
    if(!block.next)return stop({finished:true})
    if(downloads&&block.next.items.some(downloads.missing)){
     const next=listeningNeighbor(plan,state.id,1)
     if(!next)return stop({finished:true})
     return load(next,0)
    }
    load(block.next,0,0,upcoming)
   }
   // The embedded first lesson can play before the rest of a book arrives.
   const catalogReady=block.awaitingBook&&Promise.resolve(loadingBooks[volume]).then(()=>{
    if(!valid())return
    block.next=listeningNeighbor(plan,group.l,1)
    if(!block.next&&course.some(c=>c.loading))toast('本册目录未加载完整，本次仅播放当前课')
    if(!block.next&&(plan.mode===1||plan.mode===3))block.next=listeningGroup(kind,origin)
    if(block.next)upcoming=prefetch(block.next,signal)
   })
   audio.preload='auto'
   audio.src=objectURL||block.src
   if(old)URL.revokeObjectURL(old)
   if(!paused)play()
   else system.state('paused')
   if(valid()&&block.next)upcoming=prefetch(block.next,signal,block.warm)
  }catch{
   if(!valid())return
   // Preserve ordinary point reading if a device cannot decode a whole batch.
   dispose();listening=null;clipAudio=null;slider.remove()
   toast('连续音频准备失败，已切换为普通播放，锁屏或跨课可能中断')
   playItem({hold:paused,seek:offset?queue[at].t+offset:undefined})
  }
 }
 // Ask for media loading on the original tap. Reuse this element for every
 // batch and expose a visible play button if the device requires a second tap.
 audio.preload='none';audio.load()
 load(current(),at,seek,null,pass)
}
