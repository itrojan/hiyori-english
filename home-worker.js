'use strict'
// A single verified public HTML file. The explicit download manager's sw.js
// supersedes this worker. No media, account requests or personal data here.
const name='tabsix-quick-home-v1'
const key='/'
let checking
async function digest(buf){
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',buf))
 return Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')
}
async function update(){
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),45000)
 const options={credentials:'omit',redirect:'error',signal:controller.signal}
 try{
  const version=await fetch('/release.json',{...options,cache:'no-store'})
  if(!version.ok)return
  const {build,htmlSha}=await version.json()
  if(!/^[a-f0-9]{10,12}$/.test(build)||!/^[a-f0-9]{64}$/.test(htmlSha))return
  const cache=await caches.open(name)
  const old=await cache.match(key)
  if(old?.headers.get('X-Page-Hash')===htmlSha)return
  // The first install can reuse the document in the HTTP cache. Do not
  // replace a known-good shell with a truncated or partially deployed file.
  const res=await fetch(old?'/?v='+build:key,{...options,cache:old?'no-store':'force-cache'})
  if(res.status!==200||!res.headers.get('Content-Type')?.includes('text/html'))return
  const body=await res.arrayBuffer()
  if(await digest(body)!==htmlSha)return
  const headers=new Headers(res.headers)
  for(const k of ['Content-Encoding','Content-Length','Vary','Transfer-Encoding','ETag','Last-Modified'])headers.delete(k)
  headers.set('X-Page-Hash',htmlSha)
  headers.set('Cache-Control','no-store')
  await cache.put(key,new Response(body,{headers}))
 }finally{clearTimeout(timeout)}
}
function refresh(){
 if(!checking)checking=update().catch(()=>{}).finally(()=>{checking=null})
 return checking
}
self.addEventListener('install',event=>event.waitUntil(refresh().then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url)
 if(req.method!=='GET'||req.mode!=='navigate'||url.origin!==location.origin||url.search||
    !['/','/index.html'].includes(url.pathname)||req.headers.has('Authorization'))return
 const reload=req.cache==='reload'||req.cache==='no-cache'
 const local=caches.match(key,{cacheName:name}).catch(()=>null)
 const online=self.navigator.onLine
 if(online)event.waitUntil(refresh())
 event.respondWith((async()=>{
  const saved=await local
  if(!saved)return fetch(req)
  if(!online||!reload)return saved
  // The user requested a refresh. Check the release, but keep the page
  // available when Wi-Fi is connected to an unreachable network.
  await Promise.race([refresh(),new Promise(resolve=>setTimeout(resolve,2200))])
  return (await caches.match(key,{cacheName:name}).catch(()=>null))||saved
 })())
})
