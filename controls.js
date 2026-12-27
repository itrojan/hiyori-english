
'use strict'
function partialNotice(){return books.some(b=>b.some(c=>c.loading))?'<p class="fine">仅显示已加载的内容，其他课程载入后会自动补全。</p>':''}
function search(){
 modal('搜索四册','<input class="query" type="search" aria-label="搜索四册" placeholder="搜索课号、单词、课文、语法或短语…"><div class="lx-filters"><select aria-label="搜索册次" id="findBook"><option value="">全部四册</option><option value="0">第一册</option><option value="1">第二册</option><option value="2">第三册</option><option value="3">第四册</option></select><select id="findType" aria-label="搜索内容"><option value="">全部类型</option><option value="lesson">课名</option><option value="word">单词</option><option value="book">课文</option><option value="grammar">语法</option><option value="phrase">短语</option><option value="example">例句</option></select></div><div id="results"></div>')
 const input=$('.query');input.focus()
 input.oninput=()=>{
  const q=input.value.toLowerCase().trim()
  const result=[],fv=$('#findBook').value,ft=$('#findType').value
  const add=(v,l,t,type,i,en,zh)=>(!ft||ft===type||ft==='book'&&type==='sent')&&result.push({v,l,t,type,i,en,zh,e:en.toLowerCase()===q||zh===q||type==='lesson'&&Number(q)===l+1})
  books.forEach((book,v)=>book.forEach((c,l)=>{
   if(fv!==''?+fv!==v:!q&&v!==volume)return
   const match=(...parts)=>parts.join(' ').toLowerCase().includes(q)
   if(!q||match(c.zh,c.en)||Number(q)===l+1)add(v,l,(publicReadings||library.size)?1:0,'lesson',0,c.en,c.zh)
   if(!q)return
   c.w.forEach(([w,,,m],i)=>{if(match(w,m))add(v,l,0,'word',i,w,m)})
   if(v!==0||l%2===0)packed(v,l)?.lines.forEach(([s,z],i)=>{if(match(s,z))add(v,l,1,'book',i,s,z)})
   c.text.forEach(([s,z],i)=>{if(match(s,z))add(v,l,1,'sent',i,s,z)})
   c.g.forEach(([name,def,pattern,usage],i)=>{
    if(match(name,def,pattern,usage))add(v,l,2,'grammar',i,name,[pattern,def,usage].find(s=>match(s))||pattern)
   })
   if(ft==='example')c.examples?.forEach((r,i)=>{if(match(r[1],r[2]))add(v,l,0,'example',i,r[1],r[2])})
   c.p.forEach(([p,u],i)=>{if(match(p,u))add(v,l,2,'phrase',i,p,u)})
  }))
  $('#results').innerHTML=(q?partialNotice()+'<p>共 '+result.length+' 项'+(result.length>100?'，显示前 100 项':'')+'</p>':'<p>当前册目录</p>')+
   result.sort((a,b)=>Number(b.e)-Number(a.e)).slice(0,100).map(o=>btn(['hit',o.v,o.l,o.t,o.type,o.i].join(':'),`<span><b>${esc(o.en)}</b><br>${esc(o.zh)}</span><small>${titles[o.v]} · ${o.l+1} 课${{book:' · 教材',grammar:' · 语法',phrase:' · 短语'}[o.type]||''}</small>`,'hit')).join('')
 }
 $('#findBook').onchange=$('#findType').onchange=input.oninput
 input.oninput()
}
function collection(type='favs'){return learn.collection(type)}
function progress(){
 modal('学习进度',states.map((s,v)=>`<div class="statline">${btn('vol:'+v,titles[v]+' · '+names[v],'green')}<b>${s.done.length} / ${books[v].length} 课</b></div><div class="bar"><div style="width:${s.done.length/books[v].length*100}%"></div></div><p>掌握 ${s.known.length} / ${books[v].reduce((n,c)=>n+(c.count??c.w.length),0)} 词　收藏 ${s.favs.length}　错题 ${s.wrong.length}</p>`).join('')+btn('collection:due','查看到期复习','primary'))
}
function settings(compact=false){
 if(compact)return modal('播放设置',listeningSettings(),'playbackSettings')
 modal('学习设置',`<div class="setting">朗读口音 ${accent()}</div><div class="setting">语速 ${speed()}</div><div class="setting">播放方式 ${mode()}</div>
 ${listeningSettings()}
 ${downloads?'<div class="setting">离线学习 '+btn('downloads',icon('download',16)+'下载与管理','outline')+'</div>':''}
 ${downloads?.settings?.()||""}
 <div class="setting">字体大小 ${choices('large',['标准','大号'],Number(state.large),'字体大小')}</div>
 ${canStreamLessons()?'<p>在手机和电脑登录同一账号，在一端暂停，另一端点「继续听」即可接着播放。游客续播记录仅保存在当前浏览器。</p>':'<p>请在支持网页音频的浏览器中打开 <a href="https://en.tabsix.com/?materials=1">在线听读</a>，使用锁屏播放和跨课连播。</p>'}
 <p>在课文页点「逐句播放」或「完整录音」，在单词页点「全部播放」。听到声音后可锁屏。支持的手机会显示暂停、继续和切换条目的按钮。</p>
 <p>跨课连播会按课序听到本册末课。第一册课文跳过共用录音的相邻课，单词按课播放并沿用筛选。列表循环会回到起始课，单句循环会重复当前句、单词或完整录音。</p>
 <p>单词标为「本课原声」或注明课号时，播放从教材朗读中截取的词音。点单词可以查看出处、试听原句。补充录音来自维基词典、Lingua Libre 和开放语料库，标为原句切片的录音保留了语境中的发音，点词可查署名和许可。缺少合适真人录音时，使用 OpenAI Sound 预先生成的词音，标为「AI 合成」或「教材＋合成」。空格键可暂停或继续。按 ⌘ ⇧ P 切换播放，⌘ ⇧ ← 或 → 切换条目。音标为词典读音，部分词仅有一种音标。</p>
 <div class="inline">${btn('backup','导出进度','outline')}${btn('restore','导入进度','outline')}${btn('stats','学习统计','outline')}</div>
 <p>${publicReadings?'四册课文支持英音和美音。播放中切换口音会从当前句重听，暂停时切换会保持暂停。':'可在「我的教材」中打开课文和录音。'}<a href="https://github.com/itrojan/hiyori-english#readme" target="_blank" rel="noopener">来源与使用说明 ↗</a></p><a href="https://ja.tabsix.com" target="_blank" rel="noopener">日语学习 ↗</a>`,'settings')
}
function backup(){
 const link=document.createElement('a')
 link.download='英语学习-'+new Date().toISOString().slice(0,10)+'.json'
 link.href=URL.createObjectURL(new Blob([JSON.stringify({site:'hiyori-english',volume,states})],{type:'application/json'}))
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
$('#restore').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;if(books.some(b=>b.some(c=>c.loading)))return toast('四册加载完成后即可导入');e.target.value=''
 try{
  const obj=JSON.parse(await f.text())
  if(obj.site!=='hiyori-english'||obj.states.length!==4)throw Error()
  const merged=states.map((s,v)=>{
   const from=obj.states[v],next={...s,work:{...cleanWork(from.work),...s.work}}
   for(const k of ['favs','known','wrong','done']){
    const valid=k==='done'?books[v].map((_,i)=>i):bookWords[v].map(o=>o.key)
    next[k]=valid.filter(x=>s[k].includes(x)||from[k].includes(x))
   }
   return next
  })
  states.splice(0,4,...merged);state=states[volume];save();go(volume,state.id,state.tab);toast('已合并四册进度')
 }catch{toast('请使用「英语学习」导出的 JSON 备份')}
}
document.addEventListener('change',e=>{
 const key=e.target.dataset.select,i=Number(e.target.value)
 if(e.target.id==='packFile')return importPack(e.target.files[0])
 if(!key)return
 if(key==='vol')return switchBook(i)
 if(key==='accent')return setAccent(i)
 if(key==='sleep')return setSleep(sleepChoices[i])
 if(key==='scope'||key==='filter'){
  stop();if(key==='scope')scope=i;else filter=i;resetPractice()
 }else{
  state[key]=key==='repeats'?repeatCounts[i]:key==='gap'?gaps[i]:key==='speed'?rates[i]:key==='large'?!!i:i
  save()
  if(queue.length){
   if(listening&&['mode','gap','speed','repeats'].includes(key))listening.rebuild(key)
   else if(clipAudio&&key==='speed')clipAudio.playbackRate=state.speed
   if(!listening){if(!clipAudio&&key==='speed'&&!paused)playItem();else playerBar()}
  }
 }
 render()
 if(panel.open&&['settings','playbackSettings'].includes(panel.className))settings(panel.className==='playbackSettings')
})
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-do]')
 if(!el)return
 const [a,x,y,z,type,idx]=el.dataset.do.split(':'),i=Number(x)
 switch(a){
 case 'menu':document.body.classList.toggle('navopen');return
 case 'first':return go(volume,0,0)
 case 'home':return go(volume,state.id,0)
 case 'unit':if(expanded.has(i))expanded.delete(i);else expanded.add(i);return catalog()
 case 'expand':expanded=expanded.size?new Set():new Set(sections());return catalog()
 case 'vol':return switchBook(i)
 case 'lesson':return go(volume,i,state.tab)
 case 'tab':return go(volume,state.id,i)
 case 'done':toggle('done',state.id);catalog();courseHead();return
 case 'fav':case 'known':toggle(a==='fav'?'favs':'known',state.id+'-'+i);paintContent();return
 case 'detail':return detail(i)
 case 'resetFilter':filter=scope=0;resetPractice();return paintContent()
 case 'hide':state.hide=!state.hide;save();return paintContent()
 case 'reveal':el.classList.toggle('masked');return
 case 'search':return search()
 case 'hit':scope=filter=0;if(type==='lesson'&&z==='1')return useLibrary(i,Number(y))
  if(type==='example'){go(i,+y,0,'word-'+idx);return detail(+idx)}
  if(type==='book')return useLibrary(i,Number(y),'sent-'+idx)
  if(type==='sent'){packOn=false;const m=resources.get(i+'-'+y);if(m)m.on=false}
  return go(i,Number(y),Number(z),type+'-'+idx)
 case 'favorites':return collection()
 case 'collection':return collection(x)
 case 'stats':return progress()
 case 'settings':return settings()
 case 'playback':return settings(true)
 case 'resume':return resumeLast()
 case 'forget':return clearResume()
 case 'continuous':
  state.continuous=!state.continuous;save()
  $$('[data-do="continuous"]').forEach(b=>b.setAttribute('aria-checked',String(state.continuous)))
  if(listening)listening.rebuild('continuous')
  if(sleepFor<0)return toast('已保存设置，本次仍会播完本课停止')
  return toast(state.continuous?(state.mode===2?'已开启跨课连播，退出单句循环后生效':'已开启连播，播放到本册末课'):'仅播放当前课')
 case 'backup':return backup()
 case 'restore':return $('#restore').click()
 case 'account':return account?account.open():toast('账号服务还在加载，请稍后重试')
 case 'materials':return materials()
 case 'load':return importFiles().catch(()=>toast('读取文件失败'))
 case 'clear':return clearMaterials()
 case 'pickPack':return $('#packFile').click()
 case 'removePack':return removeLibrary()
 case 'readPack':return useLibrary()
 case 'imitate':packOn=false;if(individual())individual().on=false;return go(volume,state.id,1)
 case 'source':individual().on=!individual().on;return go(volume,state.id,1)
 case 'voice':return setAccent(i)
 case 'localTrack':return fullTrack()
 case 'record':return record(i)
 case 'close':return closePanel()
 case 'context':return playContext(i)
 case 'word':case 'sent':case 'play':return playAll(a==='play'?null:a,i)
 case 'title':return start([{s:C().en}])
 case 'sample':{
  if(state.tab===4||state.tab===5){
   const deck=state.tab===4?card:quiz
   return playAll('word',deck.list[deck.num].i)
  }
  return start([{s:sample()}])
 }
 case 'phrase':return start([{s:C().p[i][0]}])
 case 'pause':return pause()
 case 'prev':case 'next':return advance(a==='next'?1:-1)
 case 'stop':return stop()
 default:studyAction(a,i)
 }
})
panel.addEventListener('close',()=>{if($('#toast'))document.body.append($('#toast'))})
panel.addEventListener('click',e=>{if(e.target===panel&&!(e.clientX>=panel.getBoundingClientRect().left&&e.clientX<=panel.getBoundingClientRect().right&&e.clientY>=panel.getBoundingClientRect().top&&e.clientY<=panel.getBoundingClientRect().bottom))closePanel()})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')document.body.classList.remove('navopen')
 if(e.target.matches('input,textarea,select')||panel.open)return
 if(e.metaKey||e.ctrlKey||e.altKey){
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}
  return
 }
 if(e.repeat||e.isComposing||e.keyCode===229)return
 if(e.code==='Space'&&queue.length){e.preventDefault();pause()}
 if(/^[1-4]$/.test(e.key))$('[data-do="quiz:'+(+e.key-1)+'"],[data-do="pick:'+(+e.key-1)+'"]')?.click()
})
render();showCurrent();initLibrary()

