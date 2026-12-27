'use strict'
// This worker only handles a short allowlist of public course files.
// Session, sync and registration requests never enter Cache Storage.
const release=new URL(self.location.href).searchParams.get('v')
const root=self.registration.scope
const shellPrefix='hiyori-english-shell-',shellName=shellPrefix+release
const soundName='hiyori-english-audio-1'
const versioned=name=>name+'?v='+release
const core=['index.html','account.js','auth-sdk.js','offline-index.json',...[1,2,3,4].map(v=>'volume'+v+'.json')]
const images=['icon.svg','london.svg','voices.html','voice-synthetic.tsv']
const required=[...core.map(versioned),...images]

async function installShell(){
 const cache=await caches.open(shellName)
 // Do not retire a working release during a partially propagated Pages deploy.
 const requests=required.map(path=>new Request(new URL(path,root),{cache:'reload'}))
 await Promise.all(requests.map(async request=>{
  const res=await fetch(request)
  if(res.status!==200)throw Error('Missing course file')
  const path=new URL(request.url).pathname
  if(path.endsWith('.json')&&(await res.clone().json()).build!==release)throw Error('Course update in progress')
  if(path.endsWith('index.html')&&!(await res.clone().text()).includes('const release="'+release+'"'))throw Error('Inconsistent release')
  // Drain each stream now. Waiting for every response header first can
  // exhaust the install event's connection pool on streaming HTTP servers.
  await cache.put(request,res)
 }))
}
self.addEventListener('install',event=>event.waitUntil(installShell().then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim()
 for(const name of await caches.keys())if(name.startsWith(shellPrefix)&&name!==shellName)await caches.delete(name)
})()))
self.addEventListener('message',event=>{
 if(event.data!=='check-shell'||!event.ports[0])return
 event.waitUntil((async()=>{
  try{
   const cache=await caches.open(shellName)
   const keys=new Set((await cache.keys()).map(r=>r.url.slice(root.length)))
   if(!required.every(p=>keys.has(p)))await installShell()
   event.ports[0].postMessage(release)
  }catch{event.ports[0].postMessage(null)}
 })())
})

async function home(request){
 if(!self.navigator.onLine){
  const saved=await caches.match(versioned('index.html'),{cacheName:shellName})
  if(saved)return saved
 }
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),6000)
 try{
  const res=await fetch(request,{signal:controller.signal})
  if(res.ok)return res
 }catch{}finally{clearTimeout(timer)}
 const saved=await caches.match(versioned('index.html'),{cacheName:shellName})
 if(!saved)return fetch(request)
 const html=(await saved.text()).replace('<html lang="zh-CN">','<html lang="zh-CN" data-offline>')
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8'}})
}
let index
async function manifest(){
 const res=await caches.match(versioned('offline-index.json'),{cacheName:shellName})
 return res?(await res.json()).assets:{}
}
// Native mobile audio can request bytes 0-1 before seeking into an MP3.
// Serve only ranges derived from a verified complete file.
async function sound(request,path){
 const data=await (index??=manifest())
 const asset=data[path]
 const saved=asset&&await caches.match(path+'?rev='+asset[1],{cacheName:soundName})
 if(!saved)return fetch(request)
 const range=request.headers.get('range')
 if(!range)return saved
 const size=asset[0],match=/^bytes=(\d*)-(\d*)$/i.exec(range)
 if(!match||!match[1]&&!match[2])return saved
 const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]))
 const end=match[1]&&match[2]?Math.min(Number(match[2]),size-1):size-1
 if(start>end||start>=size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
 const blob=await saved.blob()
 return new Response(blob.slice(start,end+1,'audio/mpeg'),{status:206,headers:{
  'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':String(end-start+1),
  'Content-Range':'bytes '+start+'-'+end+'/'+size
 }})
}
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET'||!request.url.startsWith(root)||request.headers.has('authorization'))return
 const url=new URL(request.url),path=request.url.slice(root.length).split('?')[0]
 if(request.mode==='navigate'&&(path===''||path==='index.html')){
  event.respondWith(home(request))
 }else if(path.startsWith('audio/')&&path.endsWith('.mp3')&&!url.search){
  event.respondWith(sound(request,path))
 }else if(images.includes(path)||core.includes(path)&&url.searchParams.get('v')===release){
  const key=images.includes(path)?path:versioned(path)
  event.respondWith(caches.match(key,{cacheName:shellName}).then(res=>res||fetch(request)))
 }
})
