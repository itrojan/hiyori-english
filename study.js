
'use strict'
let practice,card,quiz,exType=0,exNo=0,parts=[],recording=false
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function annotated(s){
 if(!state.showIPA)return esc(s)
 return s.split(/([A-Za-z]+(?:['’][A-Za-z]+)?)/g).map(w=>{
  const k=w.toLowerCase().replaceAll('’',"'"),pron=state.accent&&american[k]||ipa[k]
  return typeof pron==='string'?`<span class="inlineRuby"><ruby>${esc(w)}<rt>${esc(pron)}</rt></ruby></span>`:esc(w)
 }).join('')
}
function textPage(){
 const local=usingLocal(),track=packed(),original=track&&local&&!individual()?.on
 const n=state.id-state.id%2+1
 const active=original?recordingFor(track):null
 const time=active?Math.round(active.duration):0
 const segment=track?`<div class="seg">${btn('readPack','教材课文',original?'on':'')}${btn('imitate','配套仿写',!local?'on':'')}</div>`:''
 return `<div class="tools"><div>${original?btn('play',icon('play',14)+'逐句播放','primary'):startButton()}${mode()}${speed()}${original?continuousToggle():accent()}</div><div>${learn.lookupToggle()}${btn('blind',icon(blind?'eye':'blind',16)+(blind?'显示原句':'盲听'),'outline')}${btn('ipa','音标注音','outline '+(state.showIPA?'green':''))}${hiddenBtn('译文')}</div></div>
 <div class="sheet">${track?`<div class="sectionHead packHead">${segment}${original?btn('localTrack',icon('play',14)+'完整录音  '+Math.floor(time/60)+':'+pad(time%60),'outline'):btn('materials',local?'单课材料':'我的教材','green')}</div>`:`<div class="sectionHead"><b>${local?'本机课文':C().r?'配套听读 · 原创情景与仿写':'配套听读 · 句型仿写'}</b>${btn('materials',icon('folder',16)+(local?'切换材料':'导入课文或录音'),'green')}</div>`}
 ${original?`<div class="readingNote recordingHead"><b>听前问题</b><span>${volume===0?'第 '+n+'、'+(n+1)+' 课共用录音':'第 '+(state.id+1)+' 课'}${active.dual?'':' · 本机音频'}</span>${active.dual?recordingSelector():''}</div>`:localAudioTag()}
 ${lines().map(([en,zh],i)=>`${original&&i===1?'<div class="readingNote"><b>课文</b></div>':''}${!local&&i===C().r&&i>0?'<div class="sectionHead"><b>句型仿写</b></div>':''}<div class="sentence" id="sent-${i}" data-track="s${i}"><small>${pad(i+1)}</small>
 ${speak('sent:'+i,en)}<div><div class="line" lang="en">${blind?reveal(en,true):learn.annotate(en)}</div><div class="sub">${reveal(zh,state.hide||blind)}</div><div class="clip"></div></div>
 ${ib('record:'+i,'mic','录音跟读，仅在本机回放','record')}</div>`).join('')}</div>
 <p class="fine">麦克风用于跟读对比，录音只留在当前页面。${original?'字幕和译文供听读参考，如有出入请以纸质教材为准。':local||track?'':'本页使用配套例句，可在「我的教材」中导入教材原文。'}</p>`
}
function grammarPage(){
 return `<div class="tools"><div><strong>语法与常用表达</strong> ${learn.grammarTools()}</div><div>${btn('phrases',icon('down',16)+'短语搭配 '+C().p.length,'outline')}</div></div>
 <div class="sheet">${C().g.map(([name,def,pattern,usage],i)=>`<article id="grammar-${i}"><h3><small>${pad(i+1)}</small>${esc(name)}</h3><p>${esc(def)}</p><div class="pattern">${esc(pattern)}</div><p>${esc(usage)}</p>${learn.grammar(i)}</article>`).join('')}</div>
 <h3 id="phrases">短语搭配</h3><div class="sheet">${C().p.map(([p,u],i)=>`<div class="phrase" id="phrase-${i}">${speak('phrase:'+i,p)}<div><strong lang="en">${esc(p)}</strong><div class="sub">${esc(u)}</div></div></div>`).join('')}</div>`
}
function resetPractice(){practice=card=quiz=null;parts=[];exNo=0}
const exTypes=['选词填空','听写','连词成句','中译英']
const norm=s=>s.trim().toLowerCase().replaceAll('’',"'").replace(/[,.!?;:“”"]/g,'').replace(/\s+/g,' ')
function makeExercise(){
 const list=C().text
 practice=list.map(([en,zh],i)=>{
  const tokens=en.split(' '),matches=[...en.matchAll(/[a-z]+(?:['’][a-z]+)?/ig)].filter(m=>m[0].length>1)
  const hit=matches.sort((a,b)=>b[0].length-a[0].length)[0]||en.match(/[a-z]+/i)
  const key=state.id+'-'+['fill','listen','order','translate'][exType]+'-'+(i<C().offset?100+i:i-C().offset)
  const choices=[...new Set([hit[0],...C().w.map(w=>w[0]).filter(w=>norm(w)!==norm(hit[0]))])].slice(0,4)
  choices.push(...choices.splice(0,(i+state.id+1)%4))
  return {en,zh,key,answer:exType===0?hit[0]:en,cloze:en.slice(0,hit.index)+' ______ '+en.slice(hit.index+hit[0].length),choices,tokens:shuffle(tokens)}
 })
}
function exercisePage(){
 if(!practice)makeExercise()
 const {key,answer,en,zh,cloze,choices,tokens}=practice[exNo]
 const result=state.work[key],right=result?.startsWith('+')
 const prompt=[esc(cloze),btn('sample',icon('audio',22)+' 听句子','outline'),esc(zh),esc(zh)][exType]
 return `${learn.exerciseTools()}<div class="tools"><div class="seg">${exTypes.map((s,i)=>btn('exType:'+i,s,i===exType?'on':'')).join('')}</div><div>已答 ${practice.filter(q=>state.work[q.key]).length} / ${practice.length}</div></div>
 <div class="sheet stage worksheet"><div class="hint">${['选择合适的单词','听写完整英文句子','依次点选词块，拼出原句','用英文表达，再对照参考句自评'][exType]}</div><h2>${prompt}</h2>
 ${!exType?'<p>'+esc(zh)+'</p>':''}
 ${result?`<h3 class="${right?'pass':'fail'}">${right?'回答正确':'再练一次'}</h3><p>你的答案　${esc(result.slice(1))}</p><div class="answer">${speak('sample',en)}${esc(en)}<p>${esc(zh)}</p></div>${exType===3?btn('grade:'+(!right?1:0),right?'标为需要复习':'自评正确','outline'):''}${btn('retry','重做此题','outline')}`:
 exType===0?`<div class="options">${choices.map((a,i)=>btn('pick:'+i,esc(a),'outline')).join('')}</div>`:
 exType===2?`<div class="arranged">${parts.map((p,i)=>btn('remove:'+i,esc(tokens[p]),'outline')).join('')||'点选下方单词'}</div><div class="bank">${tokens.map((p,i)=>parts.includes(i)?'':btn('part:'+i,esc(p),'outline')).join('')}</div>${btn('submit','检查答案','primary')}`:
 `<form id="answerForm"><textarea id="response" maxlength="500" required placeholder="输入英文…" aria-label="英文答案" lang="en" spellcheck="false">${esc(state.work[learn.draftKey()]||"")}</textarea><button class="primary">${exType===3?'对照参考句':'提交答案'}</button></form>`}
 <div class="pages">${practice.map((q,i)=>btn('exNo:'+i,i+1,(state.work[q.key]?.startsWith('+')?'correct':state.work[q.key]?'incorrect':'')+(exNo===i?' here':''))).join('')}</div></div>`
}
function submitAnswer(s){
 const q=practice[exNo];if(!s.trim())return toast('请先作答')
 delete state.work[learn.draftKey()];state.work[q.key]=(norm(q.answer)===norm(s)?'+':'-')+s.slice(0,500);parts=[];save();paintContent()
}
function review(o,ok,preserve=false){
 const s=states[o.v],k=o.l+'-review-'+o.i
 const stage=ok?Math.min(5,(Number(s.work[k]?.split('/')[0])||0)+1):0
 s.work[k]=stage+'/'+(Date.now()+[600000,86400000,259200000,604800000,1209600000,2592000000][stage])
 const mark=(a,yes)=>{s[a]=s[a].filter(i=>i!==o.key);if(yes)s[a].push(o.key)}
 mark('wrong',!ok);if(!preserve)mark('known',ok);save()
}
function deckTop(d){return `<div class="tools"><div>${wordFilter()}</div><div>${d.num<d.list.length?d.num+1:d.num} / ${d.list.length} ${btn('restart',icon('loop',16)+'重新开始','outline')}</div></div>`}
function endDeck(d){
 return `<div class="sheet stage">${d.list.length?`<h2>本轮完成</h2><p>已掌握 ${d.ok} 个，还需复习 ${d.list.length-d.ok} 个</p>${btn('again','复习错题','outline')}${btn('restart','再来一轮','primary')}`:empty()}</div>`
}
function cardPage(){
 if(!card)card={list:shuffle(wordList()),num:0,ok:0}
 const o=card.list[card.num]
 return deckTop(card)+(!o?endDeck(card):`<div class="sheet stage"><button class="flip" data-do="flip"><span class="hint">${card.back?'词义与用法':'回想词义，点击翻面'}</span><strong>${esc(card.back?o.w[3]:o.w[0])}</strong><span class="ipa">${esc(card.back?o.w[4]||o.w[0]:'/'+phonetic(o.w,o.i)+'/')}</span></button><div class="actions">${wordButton(o.i,'sample')}<small class="deckSource">${wordCaption(o.i)}</small>${recordingSelector('单词发音口音')}</div><div class="actions">${btn('mark:0','还不熟','outline')}${btn('mark:1','记住了','primary')}</div></div>`)
}
function quizPage(){
 if(!quiz)quiz={list:shuffle(wordList()),num:0,ok:0}
 const o=quiz.list[quiz.num]
 if(!o)return deckTop(quiz)+endDeck(quiz)
 if(!quiz.options)quiz.options=shuffle([...new Set([o.w[3],...shuffle([...C().w,...bookWords[volume].slice(0,120).map(x=>x.w)]).filter(w=>w[0].toLowerCase()!==o.w[0].toLowerCase()&&w[1]!==o.w[1]).map(w=>w[3])])].slice(0,4))
 const answered=quiz.choice!=null
 return deckTop(quiz)+learn.quizSwitch()+`<div class="sheet stage"><div class="hint">${learn.audioQuiz&&!answered?'听发音，选择中文释义':'选择正确的中文释义'}</div><h2>${learn.audioQuiz&&!answered?learn.hear(o):esc(o.w[0])+' '+wordButton(o.i,'sample')}</h2><div class="actions"><small class="deckSource">${learn.audioQuiz&&!answered?'':wordCaption(o.i)}</small>${recordingSelector('单词发音口音')}</div><div class="options">${quiz.options.map((s,i)=>btn('quiz:'+i,esc(s),'outline '+(answered?s===o.w[3]?'correct':i===quiz.choice?'incorrect':'':''))).join('')}</div>${answered?`<p>${quiz.options[quiz.choice]===o.w[3]?'回答正确，已记录掌握':'已加入错题，绿色为正确答案'}</p>${btn('nextQuiz',quiz.num+1===quiz.list.length?'查看结果':'下一题','primary')}`:''}</div>`
}
function studyAction(a,i){
 switch(a){
 case 'blind':blind=!blind;if(queue.length)playerBar();listening?.refresh();break
 case 'ipa':state.showIPA=!state.showIPA;save();break
 case 'phrases':return $('#phrases').scrollIntoView({behavior:'smooth',block:'center'})
 case 'exType':exType=i;resetPractice();break
 case 'exNo':exNo=i;parts=[];break
 case 'part':parts.push(i);break
 case 'remove':parts.splice(i,1);break
 case 'pick':return submitAnswer(practice[exNo].choices[i])
 case 'submit':return submitAnswer(parts.map(p=>practice[exNo].tokens[p]).join(' '))
 case 'retry':delete state.work[practice[exNo].key];save();break
 case 'grade':{const k=practice[exNo].key;state.work[k]=(i?'+':'-')+state.work[k].slice(1);save();break}
 case 'flip':card.back=!card.back;break
 case 'mark':review(card.list[card.num++],!!i);card.ok+=i;card.back=false;break
 case 'quiz':if(quiz.choice!=null)return;quiz.choice=i;{const o=quiz.list[quiz.num];const ok=quiz.options[i]===o.w[3];if(ok)quiz.ok++;review(o,ok)}break
 case 'nextQuiz':quiz.num++;quiz.choice=quiz.options=null;break
 case 'restart':resetPractice();break
 case 'again':filter=4;scope=0;resetPractice();break
 default:return
 }
 paintContent()
 if(a==='nextQuiz'&&learn.audioQuiz){stop();if(quiz?.list[quiz.num])play([quiz.list[quiz.num]],'word',false,true)}
}
document.addEventListener('submit',e=>{if(e.target.id==='answerForm'){e.preventDefault();submitAnswer($('#response').value)}})

