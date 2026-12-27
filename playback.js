'use strict'
// Sleep settings belong to this listening session, never to an account sync.
const sleepChoices=[0,15,30,60,-1],sleepLabels=['关闭','15 分钟','30 分钟','60 分钟','播完本课']
let sleepFor=0,sleepUntil=0,sleepTick
const clockText=seconds=>Math.floor(seconds/60)+':'+pad(seconds%60)
function sleepLabel(){
 if(sleepFor<0)return '本课末'
 if(sleepUntil)return clockText(Math.max(0,Math.ceil((sleepUntil-Date.now())/1000)))
 return sleepFor?sleepFor+' 分钟':'定时'
}
function updateClock(){
 for(const el of $$('[data-countdown]'))el.textContent=sleepLabel()
}
function cancelSleep(){
 clearTimeout(sleepTick)
 sleepFor=sleepUntil=0
 $('#panel [data-countdown]')?.remove()
 updateClock()
 const label=$('#panel .choice.sleep')
 if(panel.open&&label)label.outerHTML=sleepSelector()
}
function sleepExpired(){
 if(!sleepUntil||Date.now()<sleepUntil)return false
 stop()
 toast('定时已到，播放已停止')
 return true
}
function tickSleep(){
 if(!sleepUntil||sleepExpired())return
 updateClock()
 sleepTick=setTimeout(tickSleep,Math.min(1000,Math.max(1,sleepUntil-Date.now())))
}
function armSleep(){
 if(sleepFor>0&&!sleepUntil){
  sleepUntil=Date.now()+sleepFor*60000
  tickSleep()
 }
}
function setSleep(value){
 const rebuild=(sleepFor===-1)!==(value===-1)
 cancelSleep()
 sleepFor=value
 if(queue.length){
  armSleep()
  if(listening&&rebuild)listening.rebuild('sleep')
  else playerBar()
 }
 if(panel.open)settings(panel.className==='playbackSettings')
}
function sleepSelector(){
 return choices('sleep',sleepLabels,sleepChoices.indexOf(sleepFor),'定时停止')
}
function listeningSettings(){
 return `<div class="setting">重复次数 ${choices('repeats',repeatCounts.map(n=>n+' 遍'),state.repeats-1,'每句或每词重复次数')}</div>
 <div class="setting">跟读间隔 ${choices('gap',gaps.map(x=>x+' 秒'),gaps.indexOf(state.gap),'跟读间隔')}</div>
 <div class="setting"><span>定时停止 ${sleepUntil?'<small data-countdown>'+sleepLabel()+'</small>':''}</span>${sleepSelector()}</div>
 ${canStreamLessons()?'<div class="setting">连续听读 '+continuousToggle()+'</div>':''}
 <p class="fine">逐句、单词按所选遍数播放。完整录音保持连贯，单句循环会一直重复。</p>
 <p class="fine">开始播放后倒计时，暂停也计时。「播完本课」会暂时关闭循环和跨课，按顺序听完本课。</p>`
}
document.addEventListener('visibilitychange',()=>{
 if(!sleepExpired()&&!document.hidden)updateClock()
})

// Only coordinates travel between devices. Guest positions stay local.
const resumeKey=()=>'english.resume.1.'+(account?.id()||'guest')
function validPosition(p){
 if(!p||!['lines','words','full'].includes(p.kind)||!Number.isInteger(p.v)||!Number.isInteger(p.l)||
    !books[p.v]?.[p.l]||!Number.isInteger(p.index)||p.index<0||p.index>=500||
    !Number.isFinite(p.offset)||p.offset<0||p.offset>3600||
    !Number.isInteger(p.origin)||p.origin<0||p.origin>p.l||
    !repeatCounts.includes(p.pass)||!Number.isInteger(p.filter)||!filters[p.filter]||
    ![0,1,2].includes(p.scope)||![0,1].includes(p.accent)||
    !Number.isInteger(p.line)||p.line< -1||p.line>=500)return null
 const {v,l,kind,index,line,offset,pass,filter,scope,origin,accent}=p
 return {v,l,kind,index,line,offset,pass,filter,scope,origin,accent}
}
function bookmark(){
 return validPosition(account?.signedIn()?account.resume()?.position:loadJSON(resumeKey()))
}
function clearResume(){
 if(account?.signedIn())account.saveResume(null,true)
 else try{localStorage.removeItem(resumeKey())}catch{}
 showResume()
}
function showResume(){
 const bar=$('#resumeBar')
 const handoff=paused&&listening?.remotePosition?.()
 const p=(!queue.length||handoff)&&canStreamLessons()&&bookmark()
 bar.hidden=!p
 if(!p){bar.innerHTML='';return}
 const where=p.kind==='full'?'完整录音 '+clockText(Math.floor(p.offset)):
  '第 '+(p.index+1)+(p.kind==='words'?' 个单词':' 句')+(p.pass>1?' · 第 '+p.pass+' 遍':'')
 const caption=handoff?'接着听云端进度':'继续听'
 bar.innerHTML=btn('resume',icon('play',13)+caption+' <span>'+titles[p.v]+'第 '+(p.l+1)+' 课 · '+where+'</span>','resumeLink')+ib('forget','close',account?.signedIn()?'清除账号续播记录':'清除续播记录','',16)
}
async function resumeLast(){
 if(account?.signedIn()){
  const user=account.id()
  if(paused&&listening?.remotePosition?.())stop()
  const button=$('[data-do=resume]')
  if(button){button.disabled=true;button.textContent='正在同步…'}
  await account.refreshResume()
  if(account.id()!==user||queue.length)return
  showResume()
 }
 const p=bookmark()
 if(!p)return showResume()
 if(books[p.v][p.l].loading){
  const token=run
  if(window.prioritizeLesson)await window.prioritizeLesson(p.v,p.l)
  else await loadingBooks[p.v]
  if(token!==run)return
  if(books[p.v][p.l].loading)return toast('教材尚未加载，请检查网络后重试')
 }
 const words=p.kind==='words'
 packOn=true
 const custom=resources.get(p.v+'-'+p.l)
 if(!words&&custom)custom.on=false
 go(p.v,p.l,words?0:1)
 filter=words?p.filter:0;scope=words?p.scope:0
 let group=listeningGroup(p.kind,p.l)
 if(words&&!group.items.some(item=>item.word===p.index)){
  filter=scope=0
  group=listeningGroup(p.kind,p.l)
  toast('筛选结果已变化，已在全部单词中定位')
 }
 const index=words?group.items.findIndex(item=>item.word===p.index):p.index
 if(!group.items[index])return toast('找不到上次的录音，请重新选择')
 paintContent()
 let seek=p.offset
 if(p.accent!==state.accent)seek=group.items[index].follow?.[p.line]?.[2]||0
 start(group.items,index,{kind:p.kind,seek,pass:p.pass,origin:state.continuous?p.origin:p.l})
}
function createHistory(kind){
 const key=resumeKey(),v=volume
 const signed=account?.signedIn()
 let lastCue,lastTime,lastSaved
 return {
  remotePosition:()=>signed&&!!lastSaved&&lastSaved!==account.resume()?.id,
  write(cue,time,origin,force){
   if(key!==resumeKey())return
   // Closing or hiding a paused player must not republish its stale position.
   if(cue===lastCue&&Math.abs(time-lastTime)<(force ? .005 : 2)){
    if(force&&signed)account.flushResume()
    return
   }
   lastCue=cue;lastTime=time
   const item=cue.group.items[cue.index]
   const offset=Math.max(0,time-cue.start)
   if(!Number.isFinite(offset))return
   const position={v,l:cue.group.l,kind,index:item.word??cue.index,
    line:item.index??-1,offset,pass:cue.pass||1,filter,scope,origin,accent:state.accent}
   if(signed){lastSaved=account.saveResume(position,force);return}
   const data=JSON.stringify(position)
   try{localStorage.setItem(key,data);lastSaved=data}catch{}
  },
  finish(){
   if(key!==resumeKey())return
   if(signed){
    if(lastSaved&&account.resume()?.id===lastSaved)account.saveResume(null,true)
    return
   }
   try{if(lastSaved&&localStorage.getItem(key)===lastSaved)localStorage.removeItem(key)}catch{}
  }
 }
}

// The menu bar, mini window and keyboard all control the same lesson queue.
function transportCommand(action){
 if(action==='stop')return stop()
 if(recording)return toast('请先结束跟读录音')
 if(action==='prev'||action==='next')return queue.length?advance(action==='prev'?-1:1):toast('请先播放课文或单词')
 if(queue.length){
  if(action==='toggle'||action==='play'&&paused||action==='pause'&&!paused)return pause()
  return
 }
 if(!['play','toggle'].includes(action)||C().loading)return
 if(bookmark())return resumeLast()
 if(state.tab>1)go(volume,state.id,1)
 playAll()
}
function playerSummary(){
 const entry=queue[at],conceal=blind||entry?.mask||state.tab===3&&exType===1
 return {title:conceal?'听力练习':entry?.s||C().en,
  lesson:titles[volume]+' · 第 '+(state.id+1)+' 课 · '+(state.accent?'美音':'英音'),
  counter:entry?(at+1)+' / '+queue.length:bookmark()?'继续听':'准备播放',
  active:!!entry,playing:!!entry&&!paused}
}
document.addEventListener('keydown',event=>{
 if((!event.metaKey&&!event.ctrlKey)||!event.shiftKey||event.altKey||panel.open||
    event.target.closest('input,select,textarea,[contenteditable]'))return
 const key={KeyP:'toggle',ArrowLeft:'prev',ArrowRight:'next'}[event.code]
 if(key){event.preventDefault();if(!event.repeat)transportCommand(key)}
})
