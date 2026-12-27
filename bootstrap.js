'use strict'
window.finishPreview?.()
// One background book at a time. A user-selected book can bypass this queue.
// On macOS all files are local. Loading those in parallel does not use the network.
const pending=new Set([0,1,2,3])
const loader=$('#loadState')
const builtIn=location.protocol==='tauri:'
const flights=new Map(),slices=new Map()
let running=false,draining=false,failed=new Set(),accountError=false
const bookUrl=v=>'volume'+(v+1)+'.json?v='+release
const waitBriefly=ms=>new Promise(ok=>setTimeout(ok,ms))
async function retryResource(fetchOne){
 for(let round=0;round<3;round++){
  try{return await fetchOne(round)}catch{
   if(round===2||(!navigator.onLine&&!builtIn))return false
   await waitBriefly(350*(round+1))
  }
 }
}
function script(name){
 return retryResource(attempt=>new Promise((resolve,reject)=>{
  const el=document.createElement('script')
  el.src=name+'.js?v='+release+(attempt?'&try='+attempt:'')
  el.onload=()=>resolve(true);el.onerror=()=>{el.remove();reject()}
  document.head.append(el)
 }))
}
function statusLine(){
 const waiting=C().loading
 const retry=failed.size||accountError
 const text=failed.has(volume)&&waiting?'本册暂时无法加载。':waiting?'优先加载本课，首课可直接学习。':
  failed.size?'部分教材待重试，已打开的课程仍可学习。':accountError?'账号连接暂不可用。':''
 loader.innerHTML=text+(retry?' <button id="retryCourse">重试</button>':'')
 const btn=$('#retryCourse')
 if(btn)btn.onclick=loadCourse
}
function refreshBook(v,redraw){
 bookWords[v]=indexBook(books[v],v)
 if(v===volume){
  all=bookWords[v]
  if(redraw&&!C().loading){resetPractice();render();showCurrent()}
 }
 if(panel.open&&$('.query'))$('.query').oninput()
 const list=panel.open&&panel.querySelector('[data-collection]')
 if(list){
  const top=panel.querySelector('.modalbody').scrollTop
  collection(list.dataset.collection)
  panel.querySelector('.modalbody').scrollTop=top
 }
 statusLine()
}
// A large file can take minutes on a train. Reset the deadline on progress.
async function readBook(v,attempt){
 const ctl=new AbortController()
 let timer
 const tick=()=>{clearTimeout(timer);timer=setTimeout(()=>ctl.abort(),20000+attempt*8000)}
 tick()
 try{
  const res=await fetch(bookUrl(v)+(attempt?'&try='+attempt:''),{signal:ctl.signal,priority:'low',cache:attempt?'reload':'force-cache'})
  if(!res.ok||res.status===206)throw Error()
  let data
  if(res.body?.getReader){
   const stream=res.body.getReader(),decode=new TextDecoder()
   let text=''
   for(;;){
    const {done,value}=await stream.read()
    if(done)break
    tick();text+=decode.decode(value,{stream:true})
   }
   data=JSON.parse(text+decode.decode())
  }else data=await res.json()
  if(data.build!==release||data.lessons.length!==books[v].length-1)throw Error()
  return data
 }finally{clearTimeout(timer)}
}
function requestBook(v,priority){
 if(!pending.has(v))return Promise.resolve(true)
 if(flights.has(v))return flights.get(v)
 // Start the selected lesson before the 1 MB+ volume on a slow
 // connection. The book still starts if the byte range stalls.
 const first=priority?Promise.race([priority,waitBriefly(5500)]):Promise.resolve()
 const waiting=first.then(()=>retryResource(n=>readBook(v,n))).then(data=>{
  if(!data){failed.add(v);statusLine();return false}
  const redraw=v===volume&&C().loading
  books[v].splice(1,data.lessons.length,...data.lessons)
  Object.assign(ipa,data.uk);Object.assign(american,data.us)
  pending.delete(v);failed.delete(v)
  refreshBook(v,redraw)
  return true
 }).finally(()=>flights.delete(v))
 flights.set(v,waiting)
 loadingBooks[v]=waiting
 return waiting
}
async function loadSlice(v,l){
 const entry=books[v][l],span=entry?.span
 if(!span||!entry.loading||builtIn||!window.crypto?.subtle||navigator.serviceWorker?.controller?.scriptURL?.includes('/sw.js'))return false
 const key=v+'-'+l
 if(slices.has(key))return slices.get(key)
 const item=(async()=>{
  const [start,end,sha]=span,ctl=new AbortController()
  const timer=setTimeout(()=>ctl.abort(),16000)
  try{
   const response=await fetch(bookUrl(v)+'&lesson='+l,{signal:ctl.signal,priority:'high',headers:{Range:'bytes='+start+'-'+end}})
   if(response.status!==206){ctl.abort();return false}
   const raw=await response.arrayBuffer()
   if(raw.byteLength!==end-start+1)return false
   const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',raw))
   if(Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')!==sha)return false
   const lesson=JSON.parse(new TextDecoder().decode(raw))
   if(entry!==books[v][l])return false
   books[v][l]=lesson
   return true
  }catch{return false}finally{clearTimeout(timer)}
 })().finally(()=>slices.delete(key))
 slices.set(key,item)
 return item
}
window.prioritizeLesson=async(v,l)=>{
 statusLine()
 if(!pending.has(v))return
 if(failed.has(v)){
  if(!navigator.onLine||!books[v][l].loading)return
  failed.delete(v)
 }
 if(!books[v][l].loading||builtIn)return requestBook(v)
 const focus=async()=>{
  // The first volume uses the preceding lesson's reading for each even lesson.
  if(!v&&l%2&&books[v][l-1].loading)await loadSlice(v,l-1)
  if(!v&&l%2&&books[v][l-1].loading)return false
  if(!await loadSlice(v,l))return false
  if(pending.has(v))refreshBook(v,v===volume&&state.id===l)
  return true
 }
 const first=focus(),ready=requestBook(v,first)
 return Promise.race([ready,first.then(ok=>ok||ready)])
}
async function drainBooks(){
 if(draining)return
 draining=true
 try{
  if(builtIn){await Promise.all([...pending].map(requestBook));return}
  while(pending.size){
   const v=[volume,...pending].find(n=>pending.has(n)&&!failed.has(n))
   if(v===undefined)break
   await requestBook(v)
   if(pending.size)await waitBriefly(navigator.connection?.saveData?1000:70)
  }
 }finally{draining=false;statusLine()}
}
async function loadCourse(){
 failed.clear();accountError=false
 const begin=()=>{window.prioritizeLesson(volume,state.id);drainBooks()}
 if(!builtIn&&location.hash==='#register'&&!account)setTimeout(begin,3000)
 else begin()
 if(running||account)return
 running=true
 // Login and offline session recovery must not wait on unrelated books.
 try{
  if(!(window.HiyoriAuth||await script('auth-sdk'))||!window.HiyoriAuth||!await script('account')||!account)accountError=true
 }finally{running=false;statusLine()}
}
window.addEventListener('online',loadCourse)
loadCourse()

// Speed up later visits without installing the full offline library.
// A manual offline installation always owns the scope once requested.
;(()=>{
 if(!/^https?:$/.test(location.protocol)||!window.isSecureContext||!navigator.serviceWorker)return
 const sw=navigator.serviceWorker
 const start=async()=>{
  if(!navigator.onLine)return
  const reg=await sw.getRegistration('/')
  if(!reg)await sw.register('/home-worker.js',{scope:'/',updateViaCache:'none'})
 }
 window.addEventListener('load',()=>setTimeout(()=>start().catch(()=>{}),3500),{once:true})
})()
