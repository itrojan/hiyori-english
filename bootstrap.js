
'use strict'
// The first lesson of every volume lives in the document. Fetch each remaining
// volume independently so a slow request does not block reading or playback.
const pending=new Set([0,1,2,3])
const loader=$('#loadState')
let running=false
async function retryResource(fetchOne){
 for(let round=0;round<3;round++){
  try{return await fetchOne(round)}catch{if(round===2)return false}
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
async function loadVolume(v){
 const data=await retryResource(async attempt=>{
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),(12+attempt*9)*1000)
  try{
   const res=await fetch('volume'+(v+1)+'.json?v='+release+(attempt?'&try='+attempt:''),{signal:ctl.signal})
   if(!res.ok)throw Error()
   const data=await res.json()
   if(data.build!==release||data.lessons.length!==books[v].length-1)throw Error()
   return data
  }finally{clearTimeout(timer)}
 })
 if(!data)return
 books[v].splice(1,data.lessons.length,...data.lessons)
 Object.assign(ipa,data.uk);Object.assign(american,data.us)
 bookWords[v]=indexBook(books[v],v)
 pending.delete(v)
 if(v===volume){
  all=bookWords[v]
  if(state.id!==0){resetPractice();render();showCurrent()}
 }
 if(panel.open&&$('.query'))$('.query').oninput()
}
async function loadCourse(){
 if(running||account)return
 running=true
 loader.textContent=''
 if(C().loading)loader.textContent='正在加载教材，首课可直接学习。'
 const sdk=window.HiyoriAuth||script('auth-sdk')
 await Promise.all([...pending].map(v=>loadingBooks[v]=loadVolume(v)))
 if(pending.size)loader.innerHTML='部分课程暂未加载，已打开的课程可继续学习。<button id="retryCourse">重新加载</button>'
 else {
  loader.textContent=''
  if(await sdk&&window.HiyoriAuth&&await script('account')&&account){running=false;return}
  loader.innerHTML='账号服务暂未连接，当前为游客模式。<button id="retryCourse">重新连接</button>'
 }
 running=false
 $('#retryCourse').onclick=loadCourse
}
window.addEventListener('online',loadCourse)
loadCourse()

