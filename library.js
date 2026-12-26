'use strict'
// The local library is independent of account state and progress backups.
// Only data records and audio bytes from the pack are read, never HTML or JS.
const library=new Map()
let libraryMode='',libraryBusy=false,packOn=true
const packKey=(v,l)=>v+'-'+(v===0?l-l%2:l)
const packPath=(v,l)=>'audio/'+(v+1)+'-'+String(l+1).padStart(3,'0')+'.mp3'
const ukPackPath=(v,l)=>packPath(v,l).replace('audio/','audio/uk/')
const packed=(v=volume,l=state.id)=>library.get(packKey(v,l))||books[v][v===0?l-l%2:l]?.reading
const packFormat='hiyori.nce.2',legacyFormat='hiyori.nce.1'
function verifyPack(data){
 if(![packFormat,legacyFormat].includes(data?.format)||!Array.isArray(data.tracks)||data.tracks.length!==276)throw Error('format')
 let i=0
 books.forEach((book,v)=>{
  for(let l=0;l<book.length;l+=v===0?2:1){
   const track=data.tracks[i++]
   if(track.v!==v||track.l!==l||!Number.isFinite(track.duration)||track.duration<=0||track.duration>3600||
     !Number.isFinite(track.end)||track.end>track.duration||!Array.isArray(track.lines)||!track.lines.length||track.lines.length>500)throw Error('track')
   if(data.format===packFormat){
    const uk=track.uk
    if(!Number.isFinite(uk?.duration)||uk.duration>3600||!Number.isFinite(uk.end)||uk.end>uk.duration||
       !Array.isArray(uk.times)||uk.times.length!==track.lines.length||
       uk.times.some((t,i)=>!Number.isFinite(t)||t<0||t>=uk.end||(i&&t<=uk.times[i-1])))throw Error('uk track')
   }
   let last=-1
   for(const row of track.lines){
    if(!Array.isArray(row)||row.length!==3||row.slice(0,2).some(s=>typeof s!=='string'||s.length>2000)||
      !row[0]||!Number.isFinite(row[2])||row[2]<0||row[2]<=last||row[2]>=track.end)throw Error('line')
    last=row[2]
   }
  }
 })
}
const crcTable=Array.from({length:256},(_,b)=>{
 for(let k=0;k<8;k++)b=(b>>>1)^(b&1?0xedb88320:0)
 return b>>>0
})
function crc32(bytes){
 let crc=-1
 for(let i=0;i<bytes.length;i++)crc=crcTable[(crc^bytes[i])&255]^(crc>>>8)
 return (~crc)>>>0
}
async function readPack(file,progress){
 let offset=0
 const decode=new TextDecoder('utf-8',{fatal:true})
 // Standard ZIP stored entries in manifest order. Restrict sizes and names
 // before allocating memory. No extraction to disk, paths or external URLs.
 async function read(name,limit){
  const header=new DataView(await file.slice(offset,offset+30+name.length).arrayBuffer())
  const u16=i=>header.getUint16(i,true),u32=i=>header.getUint32(i,true)
  const size=u32(18)
  if(u32(0)!==0x04034b50||u16(6)&9||u16(8)!==0||size!==u32(22)||!size||size>limit||
    u16(26)!==name.length||decode.decode(new Uint8Array(header.buffer,30))!==name)throw Error('entry')
  offset+=30+name.length+u16(28)
  if(offset+size>file.size||offset+size>900*1024*1024)throw Error('size')
  const bytes=new Uint8Array(await file.slice(offset,offset+size).arrayBuffer())
  if(crc32(bytes)!==u32(14))throw Error('checksum')
  offset+=size
  return bytes
 }
 const data=JSON.parse(decode.decode(await read('manifest.json',6*1024*1024)))
 verifyPack(data)
 let n=0
 const dual=data.format===packFormat
 async function audioBlob(path){
  const bytes=await read(path,16*1024*1024)
  if(!(bytes[0]===73&&bytes[1]===68&&bytes[2]===51)&&!(bytes[0]===255&&(bytes[1]&224)===224))throw Error('audio')
  progress(++n,dual?552:276)
  return new Blob([bytes],{type:'audio/mpeg'})
 }
 for(const row of data.tracks)row.blob=await audioBlob(packPath(row.v,row.l))
 if(dual)for(const row of data.tracks)row.uk.blob=await audioBlob(ukPackPath(row.v,row.l))
 return data
}
function storeLibrary(action,data){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('hiyori.english.materials',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('library')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result
   try{
    const tx=db.transaction('library',action==='get'?'readonly':'readwrite'),s=tx.objectStore('library')
    const request=action==='put'?s.put(data,'current'):s[action]('current')
    tx.oncomplete=()=>resolve(request.result)
    tx.onabort=()=>reject(tx.error)
   }catch(error){reject(error)}finally{db.close()}
  }
 })
}
function mountLibrary(data,mode){
 const next=new Map()
 if(data){
  verifyPack(data)
  for(const {v,l,lines,blob,end,duration,uk} of data.tracks){
   if(mode!=='folder'&&!(blob instanceof Blob))throw Error('missing audio')
   const record={packed:true,lines,end,duration,blob,audio:mode==='folder'?packPath(v,l):null}
   if(data.format===packFormat){
    if(mode!=='folder'&&!(uk.blob instanceof Blob))throw Error('missing British audio')
    record.uk={times:uk.times,duration:uk.duration,end:uk.end,blob:uk.blob,audio:mode==='folder'?ukPackPath(v,l):null}
   }
   next.set(packKey(v,l),record)
  }
 }
 for(const row of library.values()){
  for(const url of [row.audio,row.uk?.audio])if(url?.startsWith('blob:'))URL.revokeObjectURL(url)
 }
 library.clear()
 for(const [k,row] of next)library.set(k,row)
 libraryMode=mode;packOn=true
}
function useLibrary(v=volume,l=state.id,target){
 packOn=true
 const custom=resources.get(v+'-'+l)
 if(custom)custom.on=false
 go(v,l,1,target)
}
function libraryPanel(){
 if(libraryBusy)return '<p id="packStatus" role="status">正在检查教材…</p>'
 const folder=libraryMode==='folder',ready=library.size>0
 if(publicReadings&&!ready)return `<div class="packBox"><b>新概念英语 · 全四册</b>
 <p>英音、美音各 276 段。第一册相邻两课共用一段。播放中切换口音会从当前句开始，便于对比跟读。</p>
 <div class="inline">${btn('readPack',icon('play',14)+'听读本课','primary')}${btn('pickPack','导入本机 ZIP','outline')}</div>
 <input type="file" id="packFile" hidden accept=".zip,application/zip">
 <p class="fine">在线听读无需导入。也可导入「英语学习」四册 ZIP 包，使用本机录音。材料仅保存在当前浏览器中。</p></div>`
 const note=folder?'已从本机文件夹载入，请将网页和 audio 文件夹保存在一起。':
  libraryMode==='session'?'浏览器无法保存材料。本次可用，关闭后需重新导入。':
  '保存在当前浏览器，不上传，也不随账号同步。同一浏览器中的其他账号也能使用。清除网站数据或更换设备后需重新导入。'
 return `<div class="packBox">
 <b>${ready?(library.get('0-0').uk?'四册已就绪 · 英美双音':'四册已就绪 · 本机美音'):'四册课文与录音'}</b>
 <p>${ready?'348 课可听读，第一册相邻两课共用一段录音。':'选择「英语学习」四册 ZIP 包，无需解压。导入后按课显示双语课文，可逐句点读、跟读和搜索。'}</p>
 <div class="inline">${ready?btn('readPack',icon('play',14)+'听读本课','primary'):''}
 ${folder?'':btn('pickPack',ready?'重新导入':'导入四册 ZIP',ready?'outline':'primary')+ (ready?btn('removePack','移除四册','outline'):'')}</div>
 <input type="file" id="packFile" hidden accept=".zip,application/zip">
 <p class="fine">${note}</p></div>`
}
async function importPack(file){
 if(!file||libraryBusy)return
 libraryBusy=true;stop();cancelMic();materials()
 let info
 try{
  const status=$('#packStatus')
  const data=await readPack(file,(n,total)=>{if(n%5===0||n===total)status.textContent='正在核对课文与录音 · '+n+' / '+total})
  status.textContent='正在将四册保存到当前浏览器…'
  let mode='device'
  try{await storeLibrary('put',data)}catch{
   if(libraryMode==='device'){
    materialsAfterFailure()
    return
   }
   mode='session'
  }
  mountLibrary(data,mode)
  useLibrary()
  info=mode==='session'?'存储空间不足或不可用，四册仅本次有效':'四册已保存 · '+(data.format===packFormat?552:276)+' 段录音可点读'
 }catch{info='无法读取四册包，请选择完整、未经重新压缩的「英语学习」四册 ZIP 包'}
 finally{libraryBusy=false}
 if(panel.open&&$('#packStatus'))materials()
 toast(info)
}
function materialsAfterFailure(){
 libraryBusy=false
 materials()
 toast('浏览器无法保存新教材，已保留原来的四册')
}
async function removeLibrary(){
 if(libraryBusy||libraryMode==='folder'||!window.confirm('移除这个浏览器中的四册课文与录音？原始 ZIP 和学习进度会保留。'))return
 libraryBusy=true
 try{
  if(libraryMode!=='session')await storeLibrary('delete')
  stop();mountLibrary(null,'');go(volume,state.id,1);toast('已移除四册教材')
 }catch{toast('移除失败，请检查浏览器存储权限')}
 finally{libraryBusy=false}
}
async function initLibrary(){
 const shortcut=window.location?.search?.includes('materials=1')
 if(window.HIYORI_LOCAL_BOOKS){
  mountLibrary(window.HIYORI_LOCAL_BOOKS,'folder')
  state.tab=1;render();showCurrent()
  return
 }
 if(typeof indexedDB!=='undefined'){
  libraryBusy=true
  try{
   const data=await storeLibrary('get')
   if(data){
    mountLibrary(data,'device')
    if(!C().loading){courseHead();if(state.tab===1&&!recording&&!queue.length)paintContent()}
   }
  }catch{/* Private browsing may disable storage. A session import still works. */}
  finally{libraryBusy=false}
  if($('#packStatus')&&panel.open)materials()
 }
 if(/(?:[?&])words=1(?:&|$)/.test(window.location?.search))go(volume,state.id,0)
 else if(shortcut){if(library.size||publicReadings)useLibrary();else materials()}
}
