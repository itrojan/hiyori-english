'use strict'
const downloads=(()=>{
 if(!publicReadings||typeof release==='undefined'||typeof navigator==='undefined')return null
 const cacheName='hiyori-english-audio-1'
 const supported=window.isSecureContext&&'serviceWorker' in navigator&&'caches' in window
 const src=path=>new URL(path,document.baseURI).href
 const versioned=file=>src(file+'?v='+release)
 const mb=n=>n<1000000?Math.ceil(n/1000)+' KB':(n/1000000).toFixed(1)+' MB'
 const opened=()=>panel.open&&panel.className==='downloadPanel'
 let data,indexing,stored=new Set(),book=0,job,feedback='',free
 let fromCache=document.documentElement.hasAttribute('data-offline')
 const files=(v,l)=>l<0?[...new Set(data.packs[v].flat())]:data.packs[v][l]
 const key=file=>src(file+'?rev='+data.assets[file][1])
 const size=list=>list.reduce((n,f)=>n+data.assets[f][0],0)
 const has=(v,l)=>!!data&&files(v,l).every(f=>stored.has(f))
 const offline=()=>fromCache||navigator.onLine===false
 const missing=entry=>offline()&&data&&entry.src?.startsWith('audio/')&&!stored.has(entry.src)
 const pct=()=>job?.total?Math.floor(100*job.done/job.total):0
 const buttonText=()=>job?pct()+'%':has(volume,state.id)?'已下载':'离线下载'
 function button(){
  return btn('downloads',icon(job?'time':has(volume,state.id)?'check':'download',16)+'<span>'+buttonText()+'</span>','material downloadOpen','离线下载与管理')
 }
 function indicators(){
  const b=$('.downloadOpen')
  if(b)b.outerHTML=button()
  const note=$('#offlineNote')
  if(note){
   note.hidden=!offline()
   note.innerHTML=note.hidden?'':'离线中 · '+(has(volume,state.id)?'本课英美音已下载':'可阅读教材，录音需提前下载')+btn('downloads','查看下载','green')
  }
  for(const row of $$('#catalog .lesson'))row.classList.toggle('cached',has(volume,Number(row.dataset.do.split(':')[1])))
 }
 async function loadIndex(){
  if(data)return
  if(!indexing)indexing=(async()=>{
   const response=await fetch(versioned('offline-index.json'))
   if(!response.ok)throw Error('无法读取下载清单，请联网重试')
   const info=await response.json()
   if(info.build!==release)throw Error('网站正在更新，请刷新后重试')
   data=info
  })().finally(()=>{indexing=null})
  await indexing
 }
 async function scan(){
  await loadIndex()
  const cache=await caches.open(cacheName)
  const saved=new Set((await cache.keys()).map(r=>r.url))
  stored=new Set(Object.keys(data.assets).filter(file=>saved.has(key(file))))
  try{
   const estimate=await navigator.storage?.estimate()
   if(estimate?.quota)free=Math.max(0,estimate.quota-estimate.usage)
  }catch{}
  indicators()
 }
 async function ensureShell(){
  const sw=navigator.serviceWorker,expected=versioned('sw.js')
  if(sw.controller?.scriptURL!==expected){
   const registration=await sw.register(expected,{updateViaCache:'none'})
   const worker=registration.installing||registration.waiting||registration.active
   if(!worker)throw Error('浏览器未能启动离线服务')
   await new Promise((resolve,reject)=>{
    const check=()=>{
     if(sw.controller?.scriptURL===expected&&sw.controller.state==='activated')finish()
     else if(worker.state==='redundant')finish('保存离线网页失败，请检查网络或可用空间后重试')
    }
    const timer=setTimeout(()=>finish('离线网页准备超时，请稍后重试'),90000)
    function finish(error){
     clearTimeout(timer)
     worker.removeEventListener('statechange',check);sw.removeEventListener('controllerchange',check)
     if(error)reject(Error(error));else resolve()
    }
    worker.addEventListener('statechange',check);sw.addEventListener('controllerchange',check);check()
   })
  }
  await new Promise((resolve,reject)=>{
   const channel=new MessageChannel()
   const timer=setTimeout(()=>reject(Error('离线服务未响应，请刷新后重试')),45000)
   channel.port1.onmessage=event=>{
    clearTimeout(timer);channel.port1.close()
    if(event.data===release)resolve()
    else reject(Error('离线网页未保存完整，请联网重试'))
   }
   sw.controller.postMessage('check-shell',[channel.port2])
  })
 }
 function redraw(reset=false){
  if(!opened()||!data)return
  const body=$('#panel .modalbody'),top=reset?0:body.scrollTop
  const all=files(book,-1),n=data.packs[book].filter((_,l)=>has(book,l)).length
  const bytes=size([...stored]),rest=arr=>arr.filter(f=>!stored.has(f))
  const action=(l,list)=>{
   const remain=rest(list)
   const type=l<0?'本册':'本课'
   const remove=btn('erase:'+book+':'+l,'移除'+(l<0?'本册':''),l<0?'outline':'removeOne','移除'+type+'离线录音')
   if(!remain.length)return remove
   const title=l<0?(remain.length<list.length?'下载剩余':'下载整册'):'下载'
   return btn('download:'+book+':'+l,(l<0?title+' · ':icon('download',15))+mb(size(remain)),l<0?'primary':'outline',title+type+'录音')
  }
  const rows=data.packs[book].map((list,l)=>{
   const current=book===volume&&l===state.id
   const label='<small>'+pad(l+1)+'</small><span>'+esc(books[book][l].zh)+'</span>'
   const status=has(book,l)?'<em>已下载</em>':current?'<em>本课</em>':''
   return '<div class="dlRow'+(current?' current':'')+'">'+btn('downloadGo:'+book+':'+l,label+status,'dlTitle','打开第 '+(l+1)+' 课')+action(l,list)+'</div>'
  })
  if(book===volume&&state.id>0)rows.unshift(...rows.splice(state.id,1))
  body.innerHTML=`<div class="dlIntro">课文和单词 · 每课含英音和美音</div>
   <div class="seg dlBooks">${titles.map((s,i)=>btn('downloadBook:'+i,s,i===book?'on':'')).join('')}</div>
   <div class="dlSummary"><div><b>${names[book]}</b><small>已下载 ${n} / ${rows.length} 课</small></div>
   ${action(-1,all)}</div>
   <div id="dlProgress" role="status"></div>
   <div class="dlSpace"><span>录音已用 ${mb(bytes)}${free!=null?' · 可用约 '+mb(free):''}</span>${bytes?btn('eraseAll','清空录音','removeOne'):''}</div>
   <p class="dlHint">建议使用 Wi-Fi，下载时请保持页面打开。暂停后可续传。下载仅保存在当前浏览器。提前登录，联网后自动同步进度。</p>
   ${n<rows.length&&data.packs[book].some(row=>stored.has(row[0])||stored.has(row[1]))?btn('erase:'+book+':-1','移除本册已下载录音','removeOne'):''}
   <div class="dlRows">${rows.join('')}</div>`
  for(const el of body.querySelectorAll('[data-do^="download:"],[data-do^="erase"]'))el.disabled=!!job||offline()&&el.dataset.do.startsWith('download:')
  progress()
  body.scrollTop=top
 }
 function progress(){
  const badge=$('.downloadOpen span')
  if(badge)badge.textContent=buttonText()
  if(!opened())return
  const el=$('#dlProgress')
  if(!el)return
  if(!job){
   el.textContent=feedback||(offline()?'当前离线，点已下载的课程可直接学习。':'')
   return
  }
  if(!el.querySelector('progress'))el.innerHTML='<div><span></span>'+btn('pauseDownload','暂停','green')+'</div><progress max="100"></progress>'
  el.querySelector('span').textContent=job.total?job.name+' · '+pct()+'% · '+mb(job.done)+' / '+mb(job.total):job.name+' · 准备离线网页…'
  el.querySelector('progress').value=pct()
 }
 async function open(){
  if(!supported)return modal('离线下载','<p>当前浏览器不支持离线保存。请用手机系统浏览器打开 https://en.tabsix.com/ 后重试。</p>')
  book=job?.v??volume
  feedback=''
  modal('离线下载','<p>正在检查已下载的录音…</p>','downloadPanel')
  try{
   if(!job)await scan()
   redraw(true)
  }catch(e){
   if(opened())$('#panel .modalbody').innerHTML='<p>无法读取下载清单，请检查网络及浏览器存储权限。</p>'+btn('downloads','重试','primary')
  }
 }
 async function saveFile(cache,file,signal){
  const [bytes,digest]=data.assets[file]
  for(let round=0;round<2;round++){
   signal.throwIfAborted()
   const ctl=new AbortController(),cancel=()=>ctl.abort()
   signal.addEventListener('abort',cancel)
   const timer=setTimeout(cancel,90000)
   try{
    const res=await fetch(file+'?download='+digest,{cache:'no-store',signal:ctl.signal})
    if(res.status!==200)throw Error('录音暂时不可用')
    const buffer=await res.arrayBuffer()
    if(buffer.byteLength!==bytes)throw Error('录音未下载完整')
    const actual=await crypto.subtle.digest('SHA-256',buffer)
    if(Array.from(new Uint8Array(actual),b=>b.toString(16).padStart(2,'0')).join('')!==digest)throw Error('录音校验未通过')
    signal.throwIfAborted()
    await cache.put(key(file),new Response(buffer,{headers:{'Content-Type':'audio/mpeg','Content-Length':String(bytes),'Accept-Ranges':'bytes'}}))
    stored.add(file)
    return
   }catch(e){
    if(signal.aborted||offline()||round||e.name==='QuotaExceededError')throw e
   }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel)}
  }
 }
 async function download(v,l){
  if(job||offline())return
  const ctl=new AbortController()
  job={v,ctl,name:titles[v]+(l<0?'':'第 '+(l+1)+' 课'),done:0,total:0}
  feedback=''
  redraw(true)
  try{
   await ensureShell()
   await scan()
   const list=files(v,l),todo=list.filter(f=>!stored.has(f))
   const need=size(todo)
   if(free!=null&&need>free)throw Error('可用空间不足，请先移除部分录音')
   job.total=size(list);job.done=job.total-need;progress()
   const cache=await caches.open(cacheName)
   let failure
   async function worker(){
    while(todo.length&&!ctl.signal.aborted){
     const file=todo.shift()
     try{await saveFile(cache,file,ctl.signal)}
     catch(e){if(!ctl.signal.aborted){failure=e;ctl.abort()}return}
     job.done+=data.assets[file][0]
     progress()
    }
   }
   await Promise.all(Array.from({length:4},worker))
   if(failure)throw failure
   ctl.signal.throwIfAborted()
   await scan()
   if(!list.every(f=>stored.has(f)))throw Error('浏览器未能保留全部录音，请检查空间后重试')
   feedback=job.name+'已下载，可断网学习'
  }catch(e){
   feedback=e.name==='QuotaExceededError'?'保存空间不足，请先移除部分录音':
    offline()?'网络已断开，联网后可继续下载':e.name==='AbortError'?'下载已暂停，已保存的录音会保留':
    e.name==='TypeError'?'下载中断，请检查网络和存储权限后续传':e.message
  }finally{
   job=null
   indicators();redraw()
   if(!opened())toast(feedback)
  }
 }
 async function erase(v,l){
  if(job)return
  const label=v<0?'全部':titles[v]+(l<0?'整册':'第 '+(l+1)+' 课')
  if(!window.confirm('移除'+label+'的离线录音？学习进度和其他已下载课程需要的录音会保留。'))return
  await scan()
  if(v<0)await caches.delete(cacheName)
  else{
   const remove=new Set(files(v,l))
   // Each lesson has two unique word tracks. Keep the shared files of
   // every other downloaded (or partially downloaded) lesson.
   data.packs.forEach((rows,b)=>rows.forEach((list,i)=>{
    if(b===v&&(l<0||l===i))return
    if(stored.has(list[0])||stored.has(list[1]))for(const file of list)remove.delete(file)
   }))
   const cache=await caches.open(cacheName)
   for(const f of remove)if(stored.has(f))await cache.delete(key(f))
  }
  await scan();feedback=label+'离线录音已移除';redraw()
 }
 let busy=false
 async function edit(action){
  if(busy)return
  busy=true
  try{
   if(navigator.locks)await navigator.locks.request('hiyori-english-cache',{ifAvailable:true},lock=>lock?action():toast('另一页面正在管理下载'))
   else await action()
  }catch{toast('操作未完成，请检查浏览器可用空间')}
  finally{busy=false}
 }
 document.addEventListener('click',e=>{
  const value=e.target.closest('[data-do]')?.dataset.do
  if(!value)return
  const [what,v,l]=value.split(':')
  switch(what){
   case 'downloads':return open()
   case 'downloadBook':book=+v;feedback='';return redraw(true)
   case 'downloadGo':return useLibrary(+v,+l)
   case 'download':return edit(()=>download(+v,+l))
   case 'pauseDownload':return job?.ctl.abort()
   case 'erase':return edit(()=>erase(+v,+l))
   case 'eraseAll':return edit(()=>erase(-1,-1))
  }
 })
 function connection(){
  fromCache=false
  if(offline())job?.ctl.abort()
  else feedback=''
  indicators();redraw()
 }
 window.addEventListener('offline',connection)
 window.addEventListener('online',connection)
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&data&&!job)scan().then(()=>redraw()).catch(()=>{})
 })
 if(supported&&navigator.serviceWorker.controller&&new URL(navigator.serviceWorker.controller.scriptURL).pathname==='/sw.js'){
  scan().catch(()=>{})
  if(!offline())ensureShell().catch(()=>{})
  // Some devices report Wi-Fi as online even if the site is unreachable.
  if(fromCache&&navigator.onLine){
   const probe=async()=>{
    if(!fromCache||!navigator.onLine)return
    try{if((await fetch('icon.svg',{method:'HEAD',cache:'no-store'})).ok)return connection()}catch{}
    setTimeout(probe,30000)
   }
   setTimeout(probe,10000)
  }
 }
 return {button,has,indicators,missing}
})()

// Keep old tabs usable while an update propagates. No forced reload mid-lesson.
;(()=>{
 if(!downloads||typeof release==='undefined')return
 let next='',last=0,busy=false
 const describe=()=>'当前版本 '+release+(next?' · 新版教材已就绪':busy?' · 正在检查…':'')
 function paint(){
  const note=$('#versionNote'),button=$('[data-do="webUpdate"]')
  if(note)note.textContent=describe()
  if(button)button.textContent=next?'刷新更新':'检查更新'
 }
 async function check(manual=false){
  if(busy||!manual&&(document.hidden||!navigator.onLine||Date.now()-last<900000))return
  if(next){
   if(!manual)return
   if(queue.length||recording)return toast('请先停止播放或跟读，再刷新更新')
   const url=new URL(location.href);url.searchParams.set('v',next);location.replace(url);return
  }
  if(!navigator.onLine)return manual&&toast('当前离线，联网后可检查更新')
  last=Date.now();busy=true;paint()
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000)
  try{
   const res=await fetch('release.json?t='+Math.floor(last/60000),{cache:'no-store',signal:abort.signal})
   const data=await res.json()
   if(!res.ok||!/^[a-f0-9]{10}$/.test(data.build))throw Error()
   if(data.build!==release){
    next=data.build
    toast('有新版教材，可在学习设置中刷新')
   }else if(manual)toast('已是最新版')
  }catch{if(manual)toast('暂时无法检查，请稍后重试')}
  finally{clearTimeout(timer);busy=false;paint()}
 }
 downloads.settings=()=>'<div class="setting"><span id="versionNote">'+describe()+'</span>'+btn('webUpdate',next?'刷新更新':'检查更新','outline')+'</div>'
 document.addEventListener('click',e=>{if(e.target.closest('[data-do="webUpdate"]'))check(true)})
 document.addEventListener('visibilitychange',()=>check())
 window.addEventListener('online',()=>{last=0;check()})
 last=Date.now()
 setInterval(()=>check(),900000)
})()
