'use strict';
(()=>{
const cfg=window.HIYORI_BACKEND
const types=['favs','known','wrong','done']
const labels=['收藏','已掌握','错题','学完']
const guest=()=>({books:keys.map(k=>Object.assign(newState(),loadJSON(k))),v:validVolume(loadJSON('english.current'))})
const totals=bs=>types.map(k=>bs.reduce((n,s)=>n+s[k].length,0))
const uidKey=id=>'english.account.1.'+id
const loginKey='english.login.v1'
let user=null, shadow={}, outstanding=null, writing=false, syncTimer, auth, status='', busy=false, needsRefresh=false
let lastBeacon=0,lastSent=null
let resumeTimer,lastPost=0,lastPull=0,urgent=false,access=null
const hasKeys=x=>Object.keys(x).length>0
const pack=(bs=states,v=volume)=>{
 const out={volume:v}
 for(const k of prefKeys)out[k]=bs[v][k]
 bs.forEach((s,i)=>{
  out[i+'.place']=s.id*6+s.tab
  for(const [key,val] of Object.entries(s.work))out[i+'.work.'+key]=val
  for(const k of types)for(const n of s[k])out[i+'.'+k+'.'+n]=true
 })
 return out
}
function unpack(d){
 const v=validVolume(d.volume)
 const bs=books.map((book,i)=>{
  const s=newState(), place=d[i+'.place']
  if(Number.isInteger(place)&&place>=0&&place<book.length*6){s.id=Math.floor(place/6);s.tab=place%6}
  const prefix=i+'.work.'
  s.work=cleanWork(Object.fromEntries(Object.entries(d).filter(([k])=>k.startsWith(prefix)).map(([k,v])=>[k.slice(prefix.length),v])))
  for(const k of types){
   // Preserve flags for books still streaming in the background.
   const choices=k==='done'?book.map((_,j)=>j):book.flatMap((c,l)=>Array.from({length:c.count??c.w.length},(_,n)=>l+'-'+n))
   s[k]=choices.filter(key=>d[i+'.'+k+'.'+key]===true)
  }
  for(const [k,allowed] of Object.entries({speed:rates,gap:gaps,mode:[0,1,2,3],continuous:[true,false],repeats:repeatCounts,hide:[true,false],large:[true,false],accent:[0,1],showIPA:[true,false]}))
   if(allowed.includes(d[k]))s[k]=d[k]
  return s
 })
 return {books:bs,v}
}
function delta(old,next){
 const patch={}
 for(const k of new Set([...Object.keys(old),...Object.keys(next)])){
  if(old[k]!==next[k])patch[k]=next[k]??null
 }
 return patch
}
function display(data,reset=false){
 const {books:bs,v}=data
 const before=pack(), next=pack(bs,v)
 if(!reset&&!hasKeys(delta(before,next)))return
 const changedAccent=state.accent!==bs[v].accent
 const changedPlayback=['gap','speed','mode','continuous','repeats'].some(k=>state[k]!==bs[v][k])
 const jump=reset||volume!==v||states[v].id!==bs[v].id||states[v].tab!==bs[v].tab
 if(jump){if(panel.className==='wordDetail')closePanel();stop();cancelMic();filter=0;scope=0;blind=false;document.body.classList.remove('navopen')}
 states.splice(0,states.length,...bs)
 volume=v;course=books[v];all=bookWords[v];state=states[v]
 shadow=next
 if(!jump&&changedAccent)resumeRecording()
 else if(!jump&&changedPlayback&&listening)listening.rebuild()
 if(jump){
  expanded.add(uid());resetPractice();window.scrollTo(0,0)
 }
 render()
 if(jump)$('#catalog').scrollTop=Math.max(0,($('.selected')?.offsetTop||0)-120)
}
function paint(){
 const el=$('.accountBtn')
 if(!el)return
 el.querySelector('span').textContent=user?'我的':'登录'
 el.dataset.state=user?(writing?'busy':status==='已同步'?'ok':'wait'):'guest'
 el.setAttribute('aria-label',user?'我的账号 · '+status:'登录与注册')
 el.title=el.getAttribute('aria-label')
 if($('#syncStatus'))$('#syncStatus').textContent=status
 if($('#myTotals'))$('#myTotals').innerHTML=totals(states).map((n,i)=>'<div><b>'+n+'</b>'+labels[i]+'</div>').join('')
 if($('#syncNow'))$('#syncNow').disabled=writing
}
function read(id){
 const r=loadJSON(uidKey(id))
 return r?.data&&r?.pending?r:{data:{},pending:{}}
}
function cache(id,r){
 try{localStorage.setItem(uidKey(id),JSON.stringify(r));outstanding=null}
 catch{outstanding=r;toast('浏览器存储空间不足，请保持页面打开并立即同步')}
}
function schedule(wait){
 clearTimeout(syncTimer)
 syncTimer=setTimeout(()=>sync(),wait)
}
// Resume updates are independent of the lesson/quiz diff. Reading a cloud
// position never marks it as a new edit on this device.
function resume(r=user&&(outstanding||read(user.id))){
 return r&&(r.pending.resume||r.data.resume)
}
// A backgrounded tab can still receive native media events with its timers frozen.
// Send only the compact position. Normal account sync acknowledges it on return.
function sendPosition(force){
 if(!user||!access||!navigator.onLine)return
 const now=Date.now()
 if(!force&&now-lastBeacon<6000)return
 const pending=(outstanding||read(user.id)).pending.resume
 if(!pending||pending.id===lastSent&&now-lastBeacon<2000)return
 lastBeacon=now;lastSent=pending.id
 fetch(syncURL,{...requestOptions(user.id,access,{resume:pending}),keepalive:true}).catch(()=>{})
}
function queueResume(){
 if(document.hidden)return sendPosition(false)
 if(resumeTimer||!navigator.onLine)return
 resumeTimer=setTimeout(()=>{
  resumeTimer=null
  if(user&&(outstanding||read(user.id)).pending.resume)sync()
 },Math.max(0,lastPost+10000-Date.now()))
}
function flushResume(){
 if(!user||!(outstanding||read(user.id)).pending.resume)return
 urgent=true
 if(document.hidden)return sendPosition(true)
 if(navigator.onLine)sync()
}
function saveResume(position,immediate=false,legacy=false){
 if(!user)return
 const r=outstanding||read(user.id)
 const id=crypto.randomUUID()
 // Timestamp the actual listening event, not a subsequent offline retry.
 const at=legacy?1:Math.max((resume(r)?.at||0)+1,Date.now()+(r.skew||0))
 r.pending.resume=position?{at,id,position}:{at,id,cleared:true}
 cache(user.id,r)
 if(!writing){status=navigator.onLine?'待同步':'离线，进度暂存本机';paint()}
 if(immediate)flushResume()
 else queueResume()
 return id
}
async function refreshResume(){
 if(!user||!navigator.onLine)return
 if(active)await active
 if(user&&(needsRefresh||Date.now()-lastPull>2000))await sync()
}
function capture(){
 if(!user)return false
 const next=pack(), patch=delta(shadow,next)
 if(!hasKeys(patch))return true
 // Write only actual edits. An idle or stale tab must never overwrite another device.
 const r=outstanding||read(user.id)
 Object.assign(r.pending,patch)
 shadow=next
 cache(user.id,r)
 status=navigator.onLine?'待同步':'离线，进度暂存本机';paint()
 if(navigator.onLine)schedule(450)
 return true
}
const timed=(url,options={})=>{
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),18000)
 return fetch(url,{...options,signal:ctrl.signal}).finally(()=>clearTimeout(timer))
}
function requestOptions(id,token,changes){
 const body=JSON.stringify({owner_id:id,changes})
 return {method:'POST',headers:{'Content-Type':'application/json',apikey:cfg.key,Authorization:'Bearer '+token},
  body,keepalive:document.hidden&&body.length<15000}
}
const syncURL=cfg?.url+'/rest/v1/rpc/english_sync'
async function exchange(me){
 if(user!==me)return
 const {data:{session},error}=await auth.getSession()
 if(user!==me)return
 if(error||session?.user.id!==me.id)throw Error('session')
 const sent={...(outstanding||read(me.id)).pending}
 const started=Date.now()
 if(sent.resume){
  lastPost=started;urgent=false;clearTimeout(resumeTimer);resumeTimer=null
 }
 const res=await timed(syncURL,requestOptions(me.id,session.access_token,sent))
 if(!res.ok)throw Error(res.status===401?'session':'offline')
 const data=await res.json()
 if(user!==me)return
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('sync')
 const latest=outstanding||read(me.id)
 lastPull=Date.now()
 if(lastPull-started<10000&&Number.isSafeInteger(data._clock))latest.skew=Math.round(data._clock-(started+lastPull)/2)
 for(const k of Object.keys(sent)){
  const unchanged=k==='resume'?latest.pending.resume?.id===sent.resume.id:latest.pending[k]===sent[k]
  if(unchanged)delete latest.pending[k]
 }
 const cloud=unpack(data)
 latest.data=pack(cloud.books,cloud.v)
 const record=data.resume
 if(record&&Number.isSafeInteger(record.at)&&record.at>0&&typeof record.id==='string'&&record.id.length<=64){
  const position=validPosition(record.position)
  if(position||record.cleared===true){
   latest.data.resume=record.cleared?{at:record.at,id:record.id,cleared:true}:{at:record.at,id:record.id,position}
   if(latest.pending.resume?.at<=record.at)delete latest.pending.resume
  }
 }
 cache(me.id,latest)
 const result=unpack({...latest.data,...latest.pending})
 const different=hasKeys(delta(shadow,pack(result.books,result.v)))
 // Do not interrupt an active exercise or audio playback with a remote lesson jump.
 const doingWork=state.tab===3
 const practicing=state.tab===5||state.tab===4||doingWork||recording
 const accountOpen=panel.open&&panel.className==='accountPanel'
 if(different&&(queue.length||!accountOpen&&(panel.open||practicing))){
  needsRefresh=true
 }else{display(result);needsRefresh=false}
 showResume()
 status=hasKeys(latest.pending)?'待同步':needsRefresh?'有新进度，点立即同步查看':'已同步'
 if(hasKeys(latest.pending)){
  if(urgent||Object.keys(latest.pending).some(k=>k!=='resume'))schedule(100)
  else queueResume()
 }
}
let active=null
function sync(){
 const me=user
 if(!me)return Promise.resolve()
 if(!navigator.onLine){status='离线，进度暂存本机';paint();return Promise.resolve()}
 if(active)return active
 writing=true;status='正在同步…';paint()
 const job=()=>exchange(me)
 active=Promise.resolve().then(()=>navigator.locks?navigator.locks.request('english-sync-'+me.id,job):job())
 .catch(err=>{
  if(user===me){status=err.message==='session'?'登录已过期，请重新登录':'网络异常，进度暂存本机';schedule(20000)}
 }).finally(()=>{
  if(user===me){writing=false;active=null;paint()}
 })
 return active
}
function changeUser(session){
 const next=session?.user
 access=session?.access_token
 if((next?.id||null)===(user?.id||null))return
 stop();cancelSleep()
 if(user)try{localStorage.removeItem(resumeKey())}catch{}
 clearTimeout(resumeTimer);resumeTimer=null;lastPost=lastPull=lastBeacon=0;lastSent=null;urgent=false
 closePanel();panel.replaceChildren();clearTimeout(syncTimer);active=null;outstanding=null;writing=false;needsRefresh=false
 user=next?{id:next.id,name:next.email||'学习者'}:null
 if(!user){status='';display(guest(),true);return}
 const local=read(user.id)
 // Migrate the previous signed-in, device-only record once. It has no time
 // information, so any cloud record (including a clear) takes precedence.
 const legacy=validPosition(loadJSON(resumeKey()))
 if(legacy&&!resume(local))saveResume(legacy,false,true)
 if(legacy)try{localStorage.removeItem(resumeKey())}catch{}
 status='正在同步…'
 display(unpack({...local.data,...local.pending}),true)
 schedule(0)
}
function note(s){
 const el=$('#accountNote')
 if(el)el.textContent=s
 else toast(s)
}
function loginForm(create=false){
 modal('学习账号',`<div class="authSwitch"><button data-account="login" aria-pressed="${!create}">登录</button><button data-account="register" aria-pressed="${create}">注册</button></div>
 <form id="loginForm" data-create="${create}">
 <label>邮箱<input type="email" name="email" inputmode="email" autocomplete="username" required maxlength="254" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="请输入邮箱地址"></label>
 <label>密码<input required type="password" name="password" autocomplete="${create?'new':'current'}-password" minlength="8" maxlength="64" placeholder="至少 8 位"></label>
 ${create?'<label>确认密码<input type="password" name="again" autocomplete="new-password" required placeholder="再输入一次密码"></label>':''}
 <div id="accountNote" role="alert"></div><button type="submit" class="primary">${create?'注册并登录':'登录并同步'}</button></form>
 <p>${create?'与日和日语共用账号，请使用独立密码，暂不支持邮件找回。':'与日和日语共用账号。英语进度单独保存，可在手机和电脑之间同步。'}</p>
 <p class="fine">游客记录仅留在本机，登录后可自行合并。</p>
 ${btn('close','继续以游客身份学习','guestLink')}`,'accountPanel')
}
function myPage(){
 const g=guest(), stats=totals(g.books)
 const hasGuest=stats.some(Boolean)||g.v||g.books.some(b=>b.id||b.tab!==initialTab||hasKeys(b.work))
 modal('我的账号',`<div class="who"><span>${icon('person',24)}</span><div><b id="whoName"></b><div role="status" id="syncStatus"></div></div>
 <button class="outline" data-account="sync" id="syncNow">立即同步</button></div>
 <div id="myTotals"></div><p>四册进度、练习作答、学习设置和续播位置自动同步。在这台设备暂停，等显示「已同步」后，在另一台设备点「继续听」。共用设备请在学完后退出账号。</p>
 ${hasGuest?`<div class="mergeBox"><b>本机游客记录</b><p>收藏 ${stats[0]} 词 · 掌握 ${stats[1]} 词 · 学完 ${stats[3]} 课</p>
 <button data-account="merge" class="outline">合并游客进度</button></div>`:''}
 <div id="accountNote" role="alert"></div>
 <div class="accountFoot">${btn('backup','导出进度')}<button data-account="password">修改密码</button><button data-account="logout">退出登录</button></div>`,'accountPanel')
 $('#whoName').textContent=user.name
 paint()
}
function open(){
 if(!auth)return toast('账号服务尚未连接，请先以游客身份学习')
 if(user){myPage();sync()}else loginForm()
}
function authError(e){
 const msg=String(e?.message||e)
 if(/already|exists|registered/i.test(msg))return '该邮箱已注册，请直接登录。'
 if(/invalid login|credentials|not confirmed/i.test(msg))return '邮箱或密码不正确，请检查后重试。'
 if(/rate limit|too many/i.test(msg))return '操作过于频繁，请稍后再试。'
 if(msg==='email')return '请输入有效的邮箱地址。'
 if(/password/i.test(msg))return '密码不符合要求，请使用不同的、更长的密码。'
 return '暂时无法连接账号服务，请检查网络后重试。'
}
document.addEventListener('submit',async e=>{
 const form=e.target
 if(!['loginForm','passwordForm'].includes(form.id))return
 e.preventDefault()
 if(busy)return
 const values=new FormData(form),pw=values.get('password'),create=form.dataset.create==='true'
 if(values.has('again')&&values.get('again')!==pw)return note('两次密码不一致')
 if(new TextEncoder().encode(pw).length>72)return note('密码太长，请使用不超过 72 字节的密码')
 busy=true
 const button=form.querySelector('button[type=submit]')
 button.disabled=true;note('正在连接…')
 try{
  if(form.id==='passwordForm'){
   const {error}=await auth.updateUser({password:pw})
   if(error)throw error
   myPage();note('密码已更新');return
  }
  const email=values.get('email').trim().toLowerCase()
  if(!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email))throw Error('email')
  const credentials={email,password:pw}
  if(create){
   const created=await timed(cfg.url+'/functions/v1/english-register',{
    method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json'},
    body:JSON.stringify(credentials)
   })
   if(!created.ok)throw Error(({409:'exists',429:'rate limit',400:'password',422:'email'})[created.status]||'registration')
   note('账号已创建，正在登录…')
  }
  const response=await auth.signInWithPassword(credentials)
  if(response.error)throw response.error
  if(!response.data.session)throw Error('not confirmed')
  changeUser(response.data.session)
  myPage();await sync()
 }catch(err){note(authError(err))}
 finally{busy=false;button.disabled=false}
})
document.addEventListener('click',async e=>{
 const action=e.target.closest('[data-account]')?.dataset.account
 if(!action||busy)return
 if(!user){
  if(action==='login'||action==='register')loginForm(action==='register')
  return
 }
 const me=user
 switch(action){
 case 'sync':stop();await sync();break
 case 'password':
  modal('修改密码',`<form id="passwordForm"><label>新密码<input type="password" name="password" required minlength="8" maxlength="64" autocomplete="new-password"></label><label>确认新密码<input type="password" name="again" required autocomplete="new-password"></label><div id="accountNote" role="alert"></div><button class="primary" type="submit">保存新密码</button></form>`,'accountPanel');break
 case 'merge':
  modal('合并游客进度',`<p>确认这些记录是你的吗？四册的收藏、已掌握、错题、已学完课程和练习作答将合并到当前账号。同题保留账号已有的答案。本机游客记录将保留。</p>
  <div class="inline"><button class="primary" data-account="mergeYes">确认合并</button><button class="outline" data-account="back">取消</button></div>`,'accountPanel');break
 case 'back':myPage();break
 case 'mergeYes':{
  const g=guest()
  const blank=totals(states).every(n=>!n)&&!volume&&states.every(b=>!b.id&&b.tab===initialTab&&!hasKeys(b.work))
  if(blank){const prev=shadow;display(g,true);shadow=prev}
  else for(const [i,s] of states.entries()){
   for(const k of types)s[k]=[...new Set([...s[k],...g.books[i][k]])]
   s.work={...cleanWork(g.books[i].work),...s.work}
  }
  save();render();myPage();await sync();break
 }
 case 'leaveLocal':{
  // The user explicitly chose to discard any unsent changes on a shared device.
  const session=loadJSON(loginKey)
  if(session&&session.user?.id!==me.id)return location.reload()
  stop()
  localStorage.removeItem(uidKey(me.id))
  localStorage.removeItem(loginKey)
  changeUser(null)
  location.reload()
  return
 }
 case 'logout':{
  stop()
  if(active)await active
  if(me!==user)return
  if(hasKeys((outstanding||read(me.id)).pending)){
   await sync()
   if(me!==user)return
   if(hasKeys((outstanding||read(me.id)).pending))return offlineLogout()
  }
  busy=true
  try{
   const {error}=await auth.signOut({scope:'local'})
   if(error)throw error
   if(user===me)changeUser(null)
   localStorage.removeItem(uidKey(me.id))
   toast('已退出，当前为游客模式')
  }catch{if(me===user)offlineLogout()}
  finally{busy=false}
 }
 }
})
function offlineLogout(){
 modal('无法连接云端',`<p>建议联网后再退出。如需立即离开共用设备，可先导出进度，再清除本机登录信息。未同步的更改将丢失，云端记录会保留，服务器上的会话不会立即撤销。</p>
 <div class="inline">${btn('backup','导出进度','outline')}<button class="outline" data-account="back">返回</button></div>
 <button class="guestLink" data-account="leaveLocal">清除本机登录信息并退出</button>`,'accountPanel')
}
window.addEventListener('storage',e=>{
 if(user&&e.key===loginKey&&!e.newValue)changeUser(null)
 if(user&&e.key===uidKey(user.id))showResume()
})
account={id:()=>user?.id,signedIn:()=>!!user,save:capture,paint,open,resume,saveResume,flushResume,refreshResume}
paint()
if(!cfg||!window.HiyoriAuth)return
// A session may need a token refresh while the device is offline. Keep the
// last signed-in profile's edits in its own queue until Auth can reconnect.
if(!navigator.onLine){
 const saved=loadJSON(loginKey)
 if(saved?.user?.id&&saved.refresh_token)changeUser(saved)
}
auth=new HiyoriAuth.AuthClient({
 url:cfg.url+'/auth/v1',headers:{apikey:cfg.key},storageKey:loginKey,
 persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,fetch:timed
})
auth.onAuthStateChange((event,session)=>{
 if(event==='INITIAL_SESSION'&&!session&&!navigator.onLine&&loadJSON(loginKey)?.user?.id===user?.id)return
 if(['INITIAL_SESSION','SIGNED_IN','SIGNED_OUT','TOKEN_REFRESHED'].includes(event))changeUser(session)
 if(event==='INITIAL_SESSION'&&/^https?:$/.test(location.protocol)&&location.hash==='#register'&&!panel.open){
  history.replaceState(null,'',location.pathname+location.search)
  if(session)myPage()
  else loginForm(true)
 }
})
window.addEventListener('online',()=>sync())
window.addEventListener('offline',()=>{if(user){status='离线，进度暂存本机';paint()}})
window.addEventListener('focus',()=>{if(user&&!document.hidden&&!writing)sync()})
// pagehide may leave no time for a token refresh or a queued lock. Send
// only the last small marker and leave it in the retry queue until acked.
window.addEventListener('pagehide',()=>sendPosition(true))
document.addEventListener('visibilitychange',()=>{
 if(!user)return
 if(!document.hidden)return sync()
 sendPosition(true)
 if(Object.keys((outstanding||read(user.id)).pending).some(k=>k!=='resume'))sync()
})
window.addEventListener('pageshow',e=>{if(e.persisted)sync()})
setInterval(()=>{if(user&&!document.hidden&&navigator.onLine)sync()},45000)
})()
