'use strict';
const L=window.Lensline;
const $=id=>document.getElementById(id);
const $$=s=>[...document.querySelectorAll(s)];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- Storage ---------- */
const KEY={scripts:'ll.scripts',prefs:'ll.prefs'};
const store={
  get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},
  raw(k){try{return localStorage.getItem(k)}catch(e){return null}}
};
const DEFAULTS={wpm:140,size:30,width:'narrow',mode:'scroll',look:'light',mirror:false,countdown:3,format:'reel',autostop:false,waitQuiet:true,grid:false,safe:false,ring:false};
const P=Object.assign({},DEFAULTS,store.get(KEY.prefs,{}));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

let scripts=store.get(KEY.scripts,null);
if(!Array.isArray(scripts)){
  // Bring over the single script and settings from the earlier version of the app.
  scripts=[];
  const old=store.raw('script');
  if(old&&old.trim())scripts.push({id:uid(),title:'',body:old,updated:Date.now()});
  const sp=+store.raw('speed');if(sp)P.wpm=clamp(Math.round(sp*3/5)*5,80,240);
  const sz=+store.raw('size');if(sz)P.size=clamp(sz,20,56);
  if(store.raw('mode')==='chunk')P.mode='phrases';
  store.set(KEY.scripts,scripts);store.set(KEY.prefs,P);
}
const saveScripts=()=>store.set(KEY.scripts,scripts);
const savePrefs=()=>store.set(KEY.prefs,P);
let doc=null;

/* ---------- Navigation ---------- */
let screen='library';
const DEPTH={library:0,editor:1,camera:2,review:3};
const THEME={library:['#F6F6F4','#0E0E0E'],editor:['#FFFFFF','#171717'],camera:['#000000','#000000'],review:['#F6F6F4','#0E0E0E']};
function go(name){
  const from=screen;screen=name;
  ['library','editor','camera','review'].forEach(s=>$(s).classList.toggle('hide',s!==name));
  const el=$(name),anim=name==='camera'?'in-fade':name==='review'&&from==='camera'?'in-up':DEPTH[name]>DEPTH[from]?'in-push':'in-pop';
  el.classList.remove('in-push','in-pop','in-up','in-fade');
  if(from!==name){void el.offsetWidth;el.classList.add(anim)}
  $$('meta[name=theme-color]').forEach((m,i)=>{m.content=THEME[name][i]});
  if(name!=='library'&&!history.state?.trap)history.pushState({trap:1},'');
}
// The system back gesture steps back one screen instead of leaving the app.
addEventListener('popstate',()=>{
  if(screen==='library')return;
  if(!$('dialog').classList.contains('hide')){answer(false);history.pushState({trap:1},'');return}
  if(!$('sheet').classList.contains('hide')){closeSheet();history.pushState({trap:1},'');return}
  goBack();
  if(screen!=='library')history.pushState({trap:1},'');
});
function goBack(){
  if(!$('menu').classList.contains('hide'))return closeMenu();
  if(screen==='editor')closeEditor();
  else if(screen==='camera')closeCamera();
  else if(screen==='review')backToCamera();
}

/* ---------- Toast + confirm ---------- */
let toastT=0;
function toast(msg,low){
  if(low===undefined)low=screen!=='camera';
  const t=$('toast');t.textContent=msg;t.classList.toggle('low',!!low);t.classList.toggle('cam',screen==='camera'&&!low);t.classList.remove('hide');
  t.style.animation='none';void t.offsetWidth;t.style.animation='';
  clearTimeout(toastT);toastT=setTimeout(()=>t.classList.add('hide'),2800);
}
let answer=()=>{};
function ask(msg,yes='Delete'){
  $('dialogMsg').textContent=msg;$('dialogYes').textContent=yes;$('dialog').classList.remove('hide');$('dialogNo').focus();
  return new Promise(r=>{answer=v=>{$('dialog').classList.add('hide');answer=()=>{};r(v)}});
}
$('dialogYes').onclick=()=>answer(true);
$('dialogNo').onclick=()=>answer(false);
$('dialog').onclick=e=>{if(e.target===$('dialog'))answer(false)};

/* ---------- Library ---------- */
const day=new Intl.DateTimeFormat(undefined,{day:'numeric',month:'short'});
function when(t){
  const d=new Date(t),now=new Date(),y=new Date(now);y.setDate(now.getDate()-1);
  if(d.toDateString()===now.toDateString())return'Today';
  if(d.toDateString()===y.toDateString())return'Yesterday';
  return day.format(d);
}
function preview(s){
  const t=String(s.body||'').trim(),first=s.title?.trim()?t:t.split('\n').slice(1).join(' ');
  return first.replace(/\s+/g,' ').slice(0,220);
}
function renderLibrary(){
  const list=$('list'),q=$('search').value.trim().toLowerCase();list.textContent='';
  scripts.sort((a,b)=>b.updated-a.updated);
  const shown=q?scripts.filter(s=>(s.title+' '+s.body).toLowerCase().includes(q)):scripts;
  for(const s of shown){
    const n=L.words(s.body).length,name=L.title(s);
    const li=document.createElement('li');li.className='card';
    li.innerHTML='<button class="item" type="button"><b></b><span class="pre"></span><span class="meta"><span class="pill"></span><span class="wc"></span><span>\u00b7</span><span class="dt"></span></span></button>'+
      '<div class="card-acts"><button class="mini more" type="button"><svg class="ic"><use href="#i-more"/></svg></button><button class="mini rec" type="button"><i></i></button></div>';
    li.querySelector('b').textContent=name;
    li.querySelector('.pre').textContent=preview(s);
    li.querySelector('.pill').textContent=L.clock(L.seconds(n,P.wpm));
    li.querySelector('.wc').textContent=`${n} ${n===1?'word':'words'}`;
    li.querySelector('.dt').textContent=when(s.updated);
    li.querySelector('.item').onclick=()=>openEditor(s);
    const more=li.querySelector('.more'),rec=li.querySelector('.rec');
    more.setAttribute('aria-label','More for '+name);more.onclick=()=>openMenu(s);
    rec.setAttribute('aria-label','Record '+name);rec.disabled=!n;rec.onclick=()=>recordFrom(s);
    list.append(li);
  }
  const has=scripts.length;
  list.classList.toggle('hide',!shown.length);
  $('noMatch').classList.toggle('hide',!has||!!shown.length);
  $('empty').classList.toggle('hide',!!has);
  $('libHead').classList.toggle('hide',!has);
  $('newScript').classList.toggle('hide',!has);
  $('searchWrap').classList.toggle('hide',scripts.length<4);
  const secs=scripts.reduce((a,s)=>a+L.seconds(L.words(s.body).length,P.wpm),0),mins=Math.max(1,Math.round(secs/60));
  $('libSum').textContent=has?`${has} ${has===1?'script':'scripts'} \u00b7 about ${mins} ${mins===1?'minute':'minutes'} of talking`:'';
}
$('search').addEventListener('input',renderLibrary);
function newScript(){const s={id:uid(),title:'',body:'',updated:Date.now()};scripts.unshift(s);openEditor(s);$('script').focus()}
$('newScript').onclick=newScript;
$('firstScript').onclick=newScript;
const SAMPLE={title:'Try Lensline',body:`Hi. This is a sample script, so you can see how Lensline works.

Look at the camera, not at the screen. The line you need is always the bright one, right under the lens.

Tap the text to pause. Drag it if you lose your place.

If you talk faster or slower than this, use the plus and minus buttons, or switch to Voice and it will follow you.

When you are done, tap the red button, watch your take, and save the one you like.`};
$('sampleScript').onclick=()=>{const s={id:uid(),...SAMPLE,updated:Date.now()};scripts.unshift(s);saveScripts();openEditor(s)};

/* Card menu */
let menuFor=null;
function openMenu(s){menuFor=s;$('menuTitle').textContent=L.title(s);$('mRecord').disabled=!L.words(s.body).length;$('menu').classList.remove('hide');$('mCancel').focus()}
function closeMenu(){$('menu').classList.add('hide');menuFor=null}
$('mCancel').onclick=closeMenu;$('menuScrim').onclick=closeMenu;
$('mRecord').onclick=()=>{const s=menuFor;closeMenu();if(s)recordFrom(s)};
$('mDup').onclick=()=>{
  const s=menuFor;closeMenu();if(!s)return;
  scripts.unshift({id:uid(),title:(L.title(s)+' copy').slice(0,80),body:s.body,updated:Date.now()});saveScripts();renderLibrary();toast('Duplicated');
};
$('mDel').onclick=async()=>{
  const s=menuFor;closeMenu();if(!s)return;
  if(s.body.trim()&&!await ask(`Delete \u201c${L.title(s)}\u201d? This can\u2019t be undone.`))return;
  scripts=scripts.filter(x=>x!==s);saveScripts();renderLibrary();
};

/* ---------- Editor ---------- */
const scriptEl=$('script'),titleEl=$('title');
function loadDoc(s){doc=s;titleEl.value=s.title;scriptEl.value=s.body;$('editorNote').textContent='';$('savedV').textContent=''}
function openEditor(s){
  loadDoc(s);go('editor');updateMeta();fitEditor();scriptEl.scrollTop=0;
}
const MODE_NAME={scroll:'Scroll',voice:'Voice',phrases:'Phrases'};
function updateMeta(){
  const body=scriptEl.value,w=L.words(body),n=w.length,t=L.clock(L.seconds(n,P.wpm));
  $('meta').textContent=n?`${n} ${n===1?'word':'words'} \u00b7 about ${t} at ${P.wpm} wpm`:'No words yet';
  $('wordsV').textContent=`${n} ${n===1?'word':'words'}`;$('timeV').textContent=`${t} at ${P.wpm} wpm`;
  $('pasteBtn').classList.toggle('hide',!!body.trim()||!navigator.clipboard?.readText);
  $('sWords').textContent=n;$('sTime').textContent=t;$('sPhr').textContent=L.phrases(body).length;
  $('pvMode').textContent=MODE_NAME[P.mode]+(P.mode==='voice'?'':` \u00b7 ${P.wpm} wpm`);
  const mini=$('miniText');mini.className='mini-text '+P.width;mini.textContent='';
  if(n){const head=document.createElement('span');head.textContent=w.slice(0,4).join(' ')+' ';const rest=document.createElement('span');rest.className='dim';rest.textContent=w.slice(4,40).join(' ');mini.append(head,rest)}
}
let savedT=0;
function edited(){
  if(!doc)return;
  doc.title=titleEl.value;doc.body=scriptEl.value;doc.updated=Date.now();
  if(!scripts.includes(doc))scripts.unshift(doc);
  saveScripts();updateMeta();$('editorNote').textContent='';
  const sv=$('savedV');sv.textContent='Saved on this device';sv.style.opacity=1;clearTimeout(savedT);savedT=setTimeout(()=>{sv.style.opacity=0},1600);
}
$('pasteBtn').onclick=async()=>{
  try{const t=await navigator.clipboard.readText();if(t.trim()){scriptEl.value=t;edited();scriptEl.focus()}else toast('The clipboard is empty.')}
  catch(e){toast('Paste was blocked. Long-press in the box and choose Paste.')}
};
scriptEl.addEventListener('input',edited);
titleEl.addEventListener('input',edited);
titleEl.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();scriptEl.focus()}});
function closeEditor(){
  if(doc&&!doc.title.trim()&&!doc.body.trim()){scripts=scripts.filter(s=>s!==doc);saveScripts()}
  scriptEl.blur();titleEl.blur();doc=null;renderLibrary();go('library');
}
$('toLibrary').onclick=closeEditor;
$('deleteScript').onclick=async()=>{
  if(!doc)return;
  if(doc.body.trim()&&!await ask('Delete this script? This can\u2019t be undone.'))return;
  scripts=scripts.filter(s=>s!==doc);saveScripts();doc=null;renderLibrary();go('library');
};
function recordFrom(s){loadDoc(s);cameraFrom='library';openCamera()}
$('doneTyping').onclick=()=>{scriptEl.blur();titleEl.blur()};
// iOS keyboards shrink the visual viewport, not the layout viewport.
function fitEditor(){
  const v=window.visualViewport,h=v?v.height:innerHeight,root=document.documentElement.style;
  root.setProperty('--kb-h',h+'px');root.setProperty('--kb-top',(v?v.offsetTop:0)+'px');
  const typing=[scriptEl,titleEl].includes(document.activeElement);
  const kb=typing&&(h<500||h<document.documentElement.clientHeight-120);
  $('editor').classList.toggle('kb',kb);$('doneTyping').classList.toggle('hide',!typing);
}
window.visualViewport?.addEventListener('resize',fitEditor);
window.visualViewport?.addEventListener('scroll',fitEditor);
addEventListener('resize',fitEditor);
[scriptEl,titleEl].forEach(e=>{e.addEventListener('focus',fitEditor);e.addEventListener('blur',()=>setTimeout(fitEditor,50))});

/* ---------- Prompter ---------- */
const text=$('text'),phraseEl=$('phrase'),prompter=$('prompter'),pv=$('pv');
let spans=[],tokens=[],lines=[],wordLine=[],lineH=0,maxY=0,pxPerWord=1;
let flow=1,y=0,playing=false,last=0,frame=0,curLine=-1,pos=0,saidTo=0;
let phrases=[],pi=0,phraseT=0,endT=0;

function buildPrompter(body){
  text.textContent='';spans=[];tokens=[];
  const frag=document.createDocumentFragment();
  for(const part of body.trim().split(/(\s+)/)){
    if(!part)continue;
    if(/^\s+$/.test(part)){const n=(part.match(/\n/g)||[]).length;frag.append(n?'\n'.repeat(Math.min(n,2)):' ');continue}
    const s=document.createElement('span');s.textContent=part;frag.append(s);spans.push(s);tokens.push(L.norm(part));
  }
  text.append(frag);phrases=L.phrases(body);curLine=-1;
}
function applyLook(){
  prompter.style.setProperty('--size',P.size+'px');
  prompter.dataset.width=P.width;
  prompter.classList.toggle('dark',P.look==='dark');
  text.classList.toggle('mirror',P.mirror);phraseEl.classList.toggle('mirror',P.mirror);
  const phr=P.mode==='phrases';
  $('pv').classList.toggle('hide',phr);phraseEl.classList.toggle('hide',!phr);
}
function layout(){
  const anchor=lines[curLine]?.first||0;
  applyLook();
  lineH=parseFloat(getComputedStyle(text).lineHeight)||P.size*1.3;
  lines=[];wordLine=new Array(spans.length);
  let top=null;
  spans.forEach((s,i)=>{
    const t=s.offsetTop;
    if(top===null||Math.abs(t-top)>lineH*.5){lines.push({top:t,first:i});top=t}
    wordLine[i]=lines.length-1;
  });
  const base=lines[0]?.top||0;lines.forEach(l=>l.top-=base);
  maxY=lines.length?lines[lines.length-1].top:0;
  pxPerWord=spans.length?(maxY+lineH)/spans.length:1;
  for(const s of spans)s.classList.remove('cur');
  curLine=-1;
  if(y>0)y=lines[wordLine[anchor]]?.top||0;
  render();
  document.documentElement.style.setProperty('--ph',prompter.offsetHeight+'px');
}
function eachWord(li,fn){const a=lines[li]?.first??0,b=lines[li+1]?.first??spans.length;for(let k=a;k<b;k++)fn(spans[k])}
function render(){
  if(pv.scrollTop)pv.scrollTop=0;
  text.style.transform=`translateY(${-y}px)${P.mirror?' scaleX(-1)':''}`;
  let i=Math.max(0,curLine);
  while(i<lines.length-1&&lines[i+1].top<=y+lineH*.5)i++;
  while(i>0&&lines[i].top>y+lineH*.5)i--;
  if(i!==curLine){if(curLine>=0)eachWord(curLine,s=>s.classList.remove('cur'));curLine=i;if(lines.length)eachWord(i,s=>s.classList.add('cur'))}
  if(P.mode!=='phrases')progress(maxY?y/maxY:0);
}
function progress(f){$('progress').style.width=clamp(f*100,0,100)+'%'}
function markSaid(){
  while(saidTo<pos&&saidTo<spans.length)spans[saidTo++].classList.add('said');
  while(saidTo>pos){saidTo--;spans[saidTo]?.classList.remove('said')}
}
function showPhrase(){
  phraseEl.textContent=phrases[pi]||'';progress(phrases.length?(pi+1)/phrases.length:0);
  phraseEl.classList.remove('pop');void phraseEl.offsetWidth;phraseEl.classList.add('pop');
}
function loop(ts){
  if(!playing)return;
  const dt=last?Math.min(.1,(ts-last)/1000):0;last=ts;
  if(P.mode==='voice'){
    const target=lines[wordLine[Math.min(pos,spans.length-1)]]?.top||0;
    y+=(target-y)*Math.min(1,dt*6);
    if(pos>=spans.length)scriptEnded();
  }else{
    // Ease to a stop while you're quiet and back up to speed when you talk.
    const want=hushed()?0:1;flow+=(want-flow)*Math.min(1,dt*5);if(Math.abs(want-flow)<.02)flow=want;
    y=Math.min(maxY,y+dt*P.wpm/60*pxPerWord*flow);
    if(y>=maxY)scriptEnded();
  }
  showWaiting();
  render();
  frame=requestAnimationFrame(loop);
}
function nextPhrase(){
  clearTimeout(phraseT);
  phraseT=setTimeout(advancePhrase,L.phraseMs(phrases[pi]||'',P.wpm));
}
function advancePhrase(){
  if(!playing)return;
  showWaiting();
  if(hushed()){phraseT=setTimeout(advancePhrase,150);return}
  if(pi<phrases.length-1){pi++;showPhrase();nextPhrase()}else scriptEnded();
}
function setPlaying(on){
  cancelAnimationFrame(frame);clearTimeout(phraseT);playing=on;last=0;
  if(on){if(P.mode==='phrases')nextPhrase();else frame=requestAnimationFrame(loop);if(P.mode==='voice')startVoice()}
  else stopVoice();
  prompter.classList.toggle('paused',!on&&recording());
  setPlayIcon();showWaiting();
  updateRestart();
}
function setPlayIcon(){
  const b=$('playText');b.setAttribute('aria-label',playing?'Pause text':'Play text');
  b.querySelector('use').setAttribute('href',playing?'#i-pause':'#i-play');
}
$('playText').onclick=e=>{e.stopPropagation();togglePlay()};
function scriptEnded(){
  if(!recording()||!P.autostop||endT)return;
  endT=setTimeout(()=>{endT=0;if(recording())stopRecording()},1500);
}
function resetPosition(){
  setPlaying(false);y=0;pos=0;pi=0;markSaid();render();showPhrase();progress(0);updateRestart();
}
function updateRestart(){
  const moved=y>1||pi>0||pos>0;
  $('restart').classList.toggle('hide',!moved||recording()||starting||playing);
}
$('restart').onclick=e=>{e.stopPropagation();resetPosition()};
function togglePlay(){if(starting)return;setPlaying(!playing)}
function jump(d){
  if(P.mode==='phrases'){pi=clamp(pi+d,0,Math.max(0,phrases.length-1));showPhrase();if(playing)nextPhrase()}
  else{const i=clamp(curLine+d,0,Math.max(0,lines.length-1));y=lines[i]?.top||0;pos=lines[i]?.first||0;markSaid();render()}
  updateRestart();
}

// Tap the text to play or pause. Drag it to move through the script.
let drag=null;
prompter.addEventListener('pointerdown',e=>{
  if(e.target.closest('button')||starting)return;
  drag={y0:e.clientY,y,moved:false};
  try{prompter.setPointerCapture(e.pointerId)}catch(err){}
});
prompter.addEventListener('pointermove',e=>{
  if(!drag)return;
  const d=e.clientY-drag.y0;
  if(Math.abs(d)>6)drag.moved=true;
  if(drag.moved&&P.mode!=='phrases'){y=clamp(drag.y-d,0,maxY);render()}
});
function endDrag(e){
  if(!drag)return;
  const d=e.clientY-drag.y0,moved=drag.moved;drag=null;
  if(!moved){togglePlay();return}
  if(P.mode==='phrases'){if(Math.abs(d)>24)jump(d<0?1:-1);return}
  if(P.mode==='voice'){pos=lines[curLine]?.first||0;markSaid()}
  updateRestart();
}
prompter.addEventListener('pointerup',endDrag);
prompter.addEventListener('pointercancel',()=>{drag=null});

/* ---------- Voice follow ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let recog=null,voiceOn=false;
function startVoice(){
  if(!SR){fallbackToScroll('Voice follow isn\u2019t available in this browser. Switched to Scroll.');return}
  voiceOn=true;if(recog)return;
  try{recog=new SR()}catch(e){fallbackToScroll('Voice follow couldn\u2019t start. Switched to Scroll.');return}
  const r=recog;
  r.continuous=true;r.interimResults=true;r.lang=navigator.language||'en-US';
  r.onresult=e=>{
    let said='';
    for(let i=Math.max(0,e.results.length-2);i<e.results.length;i++)said+=' '+e.results[i][0].transcript;
    const next=L.follow(tokens,pos,said.trim().split(/\s+/));
    if(next!==pos){pos=next;markSaid()}
  };
  r.onerror=e=>{
    if(e.error==='not-allowed'||e.error==='service-not-allowed')fallbackToScroll('Speech recognition is blocked here. Switched to Scroll.');
    else if(e.error==='network')fallbackToScroll('Voice follow needs a connection. Switched to Scroll.');
  };
  r.onstart=()=>$('listening').classList.add('on');
  r.onend=()=>{
    if(recog===r)recog=null;
    $('listening').classList.remove('on');
    // Browsers end recognition after a silence; pick it up again while still reading.
    if(voiceOn&&playing)setTimeout(()=>{if(voiceOn&&playing&&!recog)startVoice()},200);
  };
  try{r.start()}catch(e){}
}
function stopVoice(){voiceOn=false;const r=recog;recog=null;$('listening').classList.remove('on');try{r?.abort()}catch(e){}}
function fallbackToScroll(msg){
  stopVoice();toast(msg);
  const was=playing;setPref('mode','scroll');if(was&&!playing)setPlaying(true);
}

/* ---------- Camera ---------- */
const cam=$('cam'),canvas=$('camCanvas');
let stream=null,facing='user',deviceId=null,vtrack=null,caps={},nativeZoom=false,zoom=1,torchOn=false,ultraId=null,needsCrop=false;
let rec=null,parts=[],starting=false,cancelCount=false,countWake=null,t0=0,tick=0,canvasOn=false,canvasRaf=0;
let takes=[],ti=-1,takeNo=0,wakeLock=null;
const recording=()=>rec?.state==='recording';

function getStream(){
  const video={width:{ideal:1080},height:{ideal:1920},frameRate:{ideal:30}};
  if(deviceId)video.deviceId={exact:deviceId};else video.facingMode=facing;
  return navigator.mediaDevices.getUserMedia({video,audio:true});
}
function cameraError(e){
  const n=e?.name;
  return n==='NotAllowedError'||n==='SecurityError'?'Camera and microphone access is blocked. Allow it in your browser settings, then try again.'
    :n==='NotFoundError'||n==='OverconstrainedError'?'No camera or microphone was found.'
    :n==='NotReadableError'?'The camera is being used by another app. Close it and try again.'
    :'Camera and microphone access is needed. Allow it in your browser settings, then try again.';
}
let cameraFrom='editor';
$('go').onclick=()=>{cameraFrom='editor';openCamera()};
async function openCamera(){
  if(!scriptEl.value.trim()){if(screen!=='editor')return openEditor(doc);$('editorNote').textContent='Add some words first.';scriptEl.focus();scriptEl.classList.add('nudge');setTimeout(()=>scriptEl.classList.remove('nudge'),300);return}
  if(!window.MediaRecorder||!navigator.mediaDevices?.getUserMedia){$('editorNote').textContent='This browser can\u2019t record video. Try Safari or Chrome.';return}
  scriptEl.blur();titleEl.blur();$('go').disabled=true;
  // Create the audio context inside the tap, or iOS keeps it suspended.
  try{const AC=window.AudioContext||window.webkitAudioContext;if(AC){actx=actx||new AC();actx.resume?.().catch(()=>{})}}catch(e){}
  try{stream=stream||await getStream()}
  catch(e){if(screen!=='editor')openEditor(doc);$('editorNote').textContent=cameraError(e);return}
  finally{$('go').disabled=false}
  buildPrompter(scriptEl.value);
  go('camera');
  attach();applyOverlays();layout();resetPosition();keepAwake(true);
  if(!sessionStorage.getItem('ll.tip')){sessionStorage.setItem('ll.tip','1');setTimeout(()=>{if(screen==='camera'&&!recording())toast('Tap the text to preview. Drag it to move.')},600)}
}
function attach(){
  cam.srcObject=stream;cam.play?.().catch(()=>{});
  vtrack=stream.getVideoTracks()[0]||null;
  caps=vtrack?.getCapabilities?.()||{};
  nativeZoom=!!(caps.zoom&&caps.zoom.max>caps.zoom.min);
  zoom=nativeZoom?clamp(1,caps.zoom.min,caps.zoom.max):1;
  torchOn=false;$('torch').setAttribute('aria-pressed','false');$('torch').classList.toggle('hide',!caps.torch);
  const ex=caps.exposureCompensation;
  $('exposureRow').classList.toggle('hide',!(ex&&ex.max>ex.min));
  if(ex&&ex.max>ex.min){const r=$('exposure');Object.assign(r,{min:ex.min,max:ex.max,step:ex.step||.1});r.value=vtrack.getSettings?.().exposureCompensation??0;rangeFill(r);$('exposureV').textContent=(+r.value).toFixed(1)}
  applyZoom();buildZoomChips();fitFrame();setupMeter();
  navigator.mediaDevices.enumerateDevices?.().then(list=>{
    const v=list.filter(d=>d.kind==='videoinput');
    $('flipCam').classList.toggle('hide',v.length<2);
    ultraId=facing==='environment'&&!(nativeZoom&&caps.zoom.min<1)?(v.find(d=>/ultra ?wide/i.test(d.label))?.deviceId||null):null;
    buildZoomChips();
  }).catch(()=>{});
}
cam.addEventListener('loadedmetadata',fitFrame);
cam.addEventListener('resize',fitFrame);
function fitFrame(){
  const w=cam.videoWidth,h=cam.videoHeight,native=w&&h?w/h:9/16;
  needsCrop=P.format==='reel'&&Math.abs(native-9/16)>.02;
  $('camera').style.setProperty('--ar',P.format==='reel'?9/16:native);
}
async function switchCamera(next){
  if(recording()||starting)return;
  const prev={facing,deviceId};
  if('facing'in next)facing=next.facing;deviceId=next.deviceId??null;
  stopTracks();
  try{stream=await getStream()}
  catch(e){facing=prev.facing;deviceId=prev.deviceId;try{stream=await getStream()}catch(e2){toast(cameraError(e2));return}}
  attach();
}
function stopTracks(){stream?.getTracks().forEach(t=>t.stop());stream=null;cam.srcObject=null;stopMeter()}
$('flipCam').onclick=()=>switchCamera({facing:facing==='user'?'environment':'user',deviceId:null});
$('torch').onclick=()=>{
  const next=!torchOn;
  vtrack?.applyConstraints?.({advanced:[{torch:next}]}).then(()=>{torchOn=next;$('torch').setAttribute('aria-pressed',String(next))}).catch(()=>toast('Flash isn\u2019t available on this camera.'));
};

/* Zoom: native where the camera supports it, otherwise a centre crop. */
function zoomStops(){
  if(nativeZoom){const s=[1,2,3].filter(z=>z<=caps.zoom.max);if(caps.zoom.min<1)s.unshift(+caps.zoom.min.toFixed(1));return s}
  return ultraId?[.5,1,2]:[1,2];
}
function buildZoomChips(){
  const box=$('zoomChips');box.textContent='';
  const stops=zoomStops(),onUltra=!!deviceId&&deviceId===ultraId;
  const act=onUltra?0:stops.reduce((a,z,i)=>zoom>=z-.05?i:a,0);
  stops.forEach((z,i)=>{
    const b=document.createElement('button');b.type='button';
    b.textContent=(i===act&&!onUltra&&Math.abs(zoom-z)>=.05?zoom.toFixed(1):String(z))+'\u00d7';
    b.setAttribute('aria-pressed',String(i===act));
    b.onclick=()=>setZoom(z);
    box.append(b);
  });
  box.classList.toggle('hide',stops.length<2);
}
async function setZoom(z){
  if(z<1&&ultraId&&!nativeZoom){if(deviceId!==ultraId&&!recording())await switchCamera({deviceId:ultraId});return}
  if(deviceId&&deviceId===ultraId){if(recording())return;await switchCamera({facing:'environment',deviceId:null})}
  zoom=nativeZoom?clamp(z,caps.zoom.min,caps.zoom.max):clamp(z,1,4);
  applyZoom();buildZoomChips();
}
let zoomQueued=false;
function applyZoom(){
  if(nativeZoom){
    $('frame').style.setProperty('--z',1);$('frame').style.setProperty('--zx',facing==='user'?-1:1);
    if(!zoomQueued){zoomQueued=true;requestAnimationFrame(()=>{zoomQueued=false;vtrack?.applyConstraints?.({advanced:[{zoom}]}).catch(()=>{})})}
  }else{
    $('frame').style.setProperty('--z',zoom);$('frame').style.setProperty('--zx',(facing==='user'?-1:1)*zoom);
  }
}
// Pinch to zoom and tap to focus on the picture.
const pts=new Map();let pinch=null,tapAt=null;
$('frame').addEventListener('pointerdown',e=>{
  pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pts.size===2){const [a,b]=[...pts.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),z:zoom};tapAt=null}
  else tapAt={x:e.clientX,y:e.clientY,t:Date.now()};
});
$('frame').addEventListener('pointermove',e=>{
  if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&pts.size===2){
    const [a,b]=[...pts.values()],d=Math.hypot(a.x-b.x,a.y-b.y);
    const max=nativeZoom?caps.zoom.max:4,min=nativeZoom?caps.zoom.min:1;
    zoom=clamp(pinch.z*d/pinch.d,min,max);applyZoom();buildZoomChips();
  }
  if(tapAt&&Math.hypot(e.clientX-tapAt.x,e.clientY-tapAt.y)>10)tapAt=null;
});
function frameUp(e){
  pts.delete(e.pointerId);if(pts.size<2)pinch=null;
  if(tapAt&&e.type==='pointerup'&&Date.now()-tapAt.t<400)focusAt(e.clientX,e.clientY);
  tapAt=null;
}
$('frame').addEventListener('pointerup',frameUp);
$('frame').addEventListener('pointercancel',frameUp);
function focusAt(cx,cy){
  const sup=navigator.mediaDevices.getSupportedConstraints?.()||{};
  if(!sup.pointsOfInterest||!vtrack)return;
  const r=$('frame').getBoundingClientRect();
  let x=(cx-r.left)/r.width,yy=(cy-r.top)/r.height;if(facing==='user')x=1-x;
  const c={pointsOfInterest:[{x,y:yy}]};
  if(caps.focusMode?.includes('single-shot'))c.focusMode='single-shot';
  if(caps.exposureMode?.includes('single-shot'))c.exposureMode='single-shot';
  vtrack.applyConstraints({advanced:[c]}).then(()=>{
    const f=$('focus');f.style.left=(cx-r.left)+'px';f.style.top=(cy-r.top)+'px';
    f.classList.add('hide');void f.offsetWidth;f.classList.remove('hide');
  }).catch(()=>{});
}
$('exposure').oninput=e=>{
  const v=+e.target.value;rangeFill(e.target);$('exposureV').textContent=v.toFixed(1);
  vtrack?.applyConstraints?.({advanced:[{exposureCompensation:v}]}).catch(()=>{});
};

/* Microphone level, so you know you're being heard before and during a take. */
let actx=null,analyser=null,meterSrc=null,meterRaf=0,lit=-1,quietSince=0,quietWarned=false,lastVoice=0,floor=.03;
/* Quiet for a moment while the text is running: hold it until you talk again. */
const hushed=()=>P.waitQuiet&&P.mode!=='voice'&&!!analyser&&performance.now()-lastVoice>900;
function showWaiting(){
  prompter.classList.toggle('waiting',playing&&hushed()&&performance.now()-lastVoice>2200);
}
function setupMeter(){
  stopMeter();
  const AC=window.AudioContext||window.webkitAudioContext,at=stream?.getAudioTracks()[0];
  if(!AC||!at){$('meter').classList.add('hide');return}
  try{
    actx=actx||new AC();actx.resume?.().catch(()=>{});
    meterSrc=actx.createMediaStreamSource(new MediaStream([at]));
    analyser=actx.createAnalyser();analyser.fftSize=512;meterSrc.connect(analyser);
    $('meter').classList.remove('hide');meterLoop();
  }catch(e){$('meter').classList.add('hide')}
}
const meterBuf=new Uint8Array(512),bars=$$('#meter b');
function meterLoop(){
  if(!analyser)return;
  analyser.getByteTimeDomainData(meterBuf);
  let sum=0;for(const v of meterBuf){const d=(v-128)/128;sum+=d*d}
  const level=Math.min(1,Math.sqrt(sum/meterBuf.length)*7),n=Math.round(level*5);
  if(n!==lit){lit=n;bars.forEach((b,i)=>b.classList.toggle('on',i<n))}
  // Background noise sets a floor that drifts up slowly and drops quickly; voice is well above it.
  floor=level<floor?level:floor+(level-floor)*.002;
  if(level>Math.max(.06,floor*2.5+.02))lastVoice=performance.now();
  if(recording()){
    if(level>.06){quietSince=0;$('meter').classList.remove('quiet')}
    else if(!quietSince)quietSince=performance.now();
    else if(performance.now()-quietSince>4000&&!quietWarned){quietWarned=true;$('meter').classList.add('quiet');toast('No sound from the microphone. Check it isn\u2019t muted.')}
  }
  meterRaf=requestAnimationFrame(meterLoop);
}
function stopMeter(){cancelAnimationFrame(meterRaf);try{meterSrc?.disconnect()}catch(e){}meterSrc=null;analyser=null;lit=-1}

async function keepAwake(on){
  try{
    if(on&&'wakeLock'in navigator&&!wakeLock){wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null})}
    if(!on&&wakeLock){const w=wakeLock;wakeLock=null;await w.release()}
  }catch(e){}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&screen==='camera')keepAwake(true)});

/* ---------- Recording ---------- */
function pickType(){
  for(const t of['video/mp4;codecs=avc1,mp4a','video/mp4','video/webm;codecs=vp9,opus','video/webm'])
    if(window.MediaRecorder?.isTypeSupported?.(t))return t;
  return '';
}
// The camera stream is recorded as-is unless it needs cropping to 9:16 or a digital zoom.
function recordingStream(){
  const need=(!nativeZoom&&zoom>1.01)||needsCrop;
  if(!need||typeof canvas.captureStream!=='function')return stream;
  canvasOn=true;drawCanvas();
  return new MediaStream([...canvas.captureStream(30).getVideoTracks(),...stream.getAudioTracks()]);
}
function drawCanvas(){
  if(!canvasOn)return;
  const w=cam.videoWidth,h=cam.videoHeight;
  if(w&&h){
    const ar=P.format==='reel'?9/16:w/h;let cw=w,ch=h;
    if(w/h>ar)cw=h*ar;else ch=w/ar;
    const z=nativeZoom?1:zoom;cw/=z;ch/=z;
    const s=Math.min(1,1920/Math.max(cw,ch)),ow=Math.round(cw*s/2)*2,oh=Math.round(ch*s/2)*2;
    if(canvas.width!==ow||canvas.height!==oh){canvas.width=ow;canvas.height=oh}
    canvas.getContext('2d').drawImage(cam,(w-cw)/2,(h-ch)/2,cw,ch,0,0,ow,oh);
  }
  canvasRaf=requestAnimationFrame(drawCanvas);
}
function stopCanvas(){canvasOn=false;cancelAnimationFrame(canvasRaf)}
function setState(s){
  $('camera').dataset.state=s;
  const busy=s!=='idle';
  $('back').disabled=busy;
  $('recBtn').setAttribute('aria-label',s==='recording'?'Stop recording':s==='counting'?'Cancel countdown':'Start recording');
  $('timer').classList.toggle('hide',s!=='recording');
  $$('.seg[data-pref=format] button').forEach(b=>b.disabled=busy);
  updateRestart();
}
async function countdown(n){
  if(!n)return true;
  const c=$('count'),s=c.firstElementChild;c.classList.remove('hide');
  for(let i=n;i>0&&!cancelCount;i--){
    s.textContent=i;s.classList.remove('pop');void s.offsetWidth;s.classList.add('pop');
    await new Promise(r=>{countWake=r;setTimeout(r,1000)});
  }
  countWake=null;c.classList.add('hide');
  return !cancelCount;
}
$('recBtn').onclick=toggleRecord;
async function toggleRecord(){
  if(starting){cancelCount=true;countWake?.();return}
  if(recording()){stopRecording();return}
  if(!stream)return;
  starting=true;cancelCount=false;closeSheet();setPlaying(false);setState('counting');
  try{
    if(!await countdown(+P.countdown))return;
    const type=pickType();
    const r=rec=new MediaRecorder(recordingStream(),type?{mimeType:type,videoBitsPerSecond:8e6}:undefined);
    parts=[];let failed=false;
    r.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data)};
    r.onerror=()=>{failed=true;recordingError()};
    r.onstop=()=>{
      lastShot=snapshot();const dur=(Date.now()-t0)/1000;finishRecording();
      if(failed)return;
      // An accidental double tap makes a take of a fraction of a second; drop it rather than keep a useless clip.
      if(dur<.5||(!parts.length&&dur<2)){rec=null;parts=[];toast('That take was too short. Hold record a little longer.');return}
      if(!parts.length){recordingError();return}
      const blob=new Blob(parts,{type:r.mimeType||type||'video/mp4'});parts=[];
      addTake(blob,dur);
    };
    r.start(1000);
    t0=Date.now();quietSince=0;quietWarned=false;$('meter').classList.remove('quiet');
    const est=P.mode==='voice'?'':' / '+L.clock(L.seconds(spans.length,P.wpm));
    $('timerV').textContent='0:00';$('timerEst').textContent=est;
    tick=setInterval(()=>{$('timerV').textContent=L.clock(Math.floor((Date.now()-t0)/1000))},250);
    setState('recording');setPlaying(true);
  }catch(e){recordingError()}
  finally{starting=false;if(!recording())setState('idle')}
}
function stopRecording(){
  if(!recording())return;
  $('recBtn').disabled=true;setPlaying(false);
  try{rec.stop()}catch(e){recordingError()}
}
function finishRecording(){
  clearInterval(tick);clearTimeout(endT);endT=0;stopCanvas();
  $('recBtn').disabled=false;setState('idle');resetPosition();
}
function recordingError(){finishRecording();rec=null;toast('Couldn\u2019t record that take. Please try again.')}

/* ---------- Takes ---------- */
function snapshot(){
  try{
    const w=cam.videoWidth,h=cam.videoHeight;if(!w)return'';
    const c=document.createElement('canvas'),ar=9/16;let cw=w,ch=h;if(w/h>ar)cw=h*ar;else ch=w/ar;
    c.width=108;c.height=192;c.getContext('2d').drawImage(cam,(w-cw)/2,(h-ch)/2,cw,ch,0,0,108,192);
    return c.toDataURL('image/jpeg',.7);
  }catch(e){return''}
}
let lastShot='';
function addTake(blob,dur){
  takes.push({blob,url:URL.createObjectURL(blob),dur,n:++takeNo,saved:false,thumb:lastShot});
  ti=takes.length-1;showReview();
}
function showReview(){
  const t=takes[ti];if(!t)return;
  if(screen!=='review')go('review');
  keepAwake(false);
  const out=$('out');if(out.src!==t.url){out.src=t.url;setPlayUI(false);$('seek').value=0;rangeFill($('seek'))}
  $('takeTitle').textContent=takes.length>1?`Take ${t.n} of ${takeNo}`:`Take ${t.n}`;
  const kind=t.blob.type.includes('mp4')?'MP4':'WebM';
  $('takeInfo').textContent=`${L.clock(t.dur)} \u00b7 ${P.format==='reel'?'9:16':'Full camera'} \u00b7 ${kind}`;
  $('vtime').textContent=`0:00 / ${L.clock(t.dur)}`;
  $('saveV').textContent=t.saved?'Saved':'Save video';
  const box=$('takes');box.textContent='';
  if(takes.length>1)takes.forEach((k,i)=>{
    const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed',String(i===ti));b.setAttribute('aria-label',`Take ${k.n}`);
    if(k.thumb)b.style.backgroundImage=`url("${k.thumb}")`;
    b.innerHTML=(k.saved?'<i class="ok"><svg class="ic"><use href="#i-check"/></svg></i>':'')+`<span>${L.clock(k.dur)}</span>`;
    b.onclick=()=>{ti=i;showReview()};box.append(b);
  });
}
/* Video player */
const out=$('out'),vbox=$('vbox');
function setPlayUI(on){
  vbox.classList.toggle('playing',on);
  const u=$('playPause').querySelector('use');u.setAttribute('href',on?'#i-pause':'#i-play');
  $('playPause').setAttribute('aria-label',on?'Pause':'Play');
}
function togglePlayback(){if(out.paused){out.play().catch(()=>{})}else out.pause()}
$('playBig').onclick=togglePlayback;$('playPause').onclick=togglePlayback;
out.addEventListener('click',()=>{vbox.classList.add('touched');setTimeout(()=>vbox.classList.remove('touched'),1800);togglePlayback()});
out.addEventListener('play',()=>setPlayUI(true));
out.addEventListener('pause',()=>setPlayUI(false));
out.addEventListener('ended',()=>setPlayUI(false));
out.addEventListener('timeupdate',()=>{
  const t=takes[ti],d=isFinite(out.duration)?out.duration:(t?.dur||0);
  if(!seeking&&d){$('seek').value=Math.round(out.currentTime/d*1000);rangeFill($('seek'))}
  $('vtime').textContent=`${L.clock(out.currentTime)} / ${L.clock(d)}`;
});
let seeking=false;
$('seek').addEventListener('input',()=>{
  seeking=true;rangeFill($('seek'));
  const d=isFinite(out.duration)?out.duration:(takes[ti]?.dur||0);
  if(d)out.currentTime=$('seek').value/1000*d;
});
$('seek').addEventListener('change',()=>{seeking=false});
function dropTake(i){const t=takes[i];if(!t)return;URL.revokeObjectURL(t.url);takes.splice(i,1)}
function clearTakes(){const out=$('out');out.pause();out.removeAttribute('src');out.load?.();while(takes.length)dropTake(0);ti=-1}
function backToCamera(){$('out').pause();go('camera');keepAwake(true);layout();resetPosition()}
$('again').onclick=backToCamera;
$('reviewBack').onclick=backToCamera;
$('deleteTake').onclick=async()=>{
  const t=takes[ti];if(!t)return;
  if(!t.saved&&!await ask(`Delete take ${t.n}?`))return;
  $('out').pause();$('out').removeAttribute('src');dropTake(ti);ti=Math.min(ti,takes.length-1);
  if(ti<0)backToCamera();else showReview();
};
$('save').onclick=async()=>{
  const t=takes[ti];if(!t)return;
  const ext=t.blob.type.includes('mp4')?'mp4':'webm';
  const name=(L.title(doc||{}).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'lensline')+`-${t.n}.${ext}`;
  const file=new File([t.blob],name,{type:t.blob.type});
  if(navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file]});t.saved=true;showReview();return}
    catch(e){if(e.name==='AbortError')return}
  }
  const a=document.createElement('a');a.href=t.url;a.download=name;document.body.append(a);a.click();a.remove();
  t.saved=true;showReview();toast('Video downloaded',true);
};
$('finish').onclick=()=>closeCamera();

async function closeCamera(){
  if(recording()||starting)return;
  const unsaved=takes.filter(t=>!t.saved).length;
  if(unsaved&&!await ask(unsaved===1?'Leave without saving your take?':`Leave without saving ${unsaved} takes?`,'Leave'))return;
  closeSheet();setPlaying(false);stopCanvas();clearTakes();stopTracks();keepAwake(false);
  rec=null;facing='user';deviceId=null;zoom=1;
  if(doc&&cameraFrom==='editor'){go('editor');updateMeta();fitEditor()}else{doc=null;renderLibrary();go('library')}
}
$('back').onclick=closeCamera;

/* ---------- Settings ---------- */
function rangeFill(r){r.style.setProperty('--p',(r.value-r.min)/(r.max-r.min||1)*100+'%')}
const MODE_HINT={
  scroll:'Moves at a steady pace and holds when you stop talking. Tap the text to pause, drag to go back.',
  voice:SR?'Moves as you talk and waits when you stop. Most browsers need a connection for this.':'Not available in this browser. Chrome and Safari support it.',
  phrases:'A few words at a time, big and right under the lens. Swipe up or down to skip.'
};
function reflectPrefs(){
  $$('.seg[data-pref]').forEach(seg=>seg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(String(P[seg.dataset.pref])===b.dataset.value))));
  $$('input[type=checkbox][data-pref]').forEach(c=>{c.checked=!!P[c.dataset.pref]});
  $('wpm').value=P.wpm;$('wpmV').textContent=P.wpm+' wpm';rangeFill($('wpm'));
  $('size').value=P.size;$('sizeV').textContent=P.size+' px';rangeFill($('size'));
  $('modeHint').textContent=MODE_HINT[P.mode];
  $('speedRow').classList.toggle('hide',P.mode==='voice');
  $('liveV').textContent=P.wpm+' wpm';
  $('live').classList.toggle('hide',P.mode==='voice');$('listening').classList.toggle('hide',P.mode!=='voice');
  $$('#modeTabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===P.mode)));
  $('gridBtn').setAttribute('aria-pressed',String(P.grid));$('ringBtn').setAttribute('aria-pressed',String(P.ring));
}
function applyOverlays(){
  $('grid').classList.toggle('hide',!P.grid);$('safe').classList.toggle('hide',!P.safe);$('ring').classList.toggle('hide',!P.ring);
}
function setPref(k,v){
  const before=P[k];P[k]=v;savePrefs();reflectPrefs();
  if(screen!=='camera'){updateMeta();return}
  if(k==='mode'&&before!==v){const was=playing;setPlaying(false);layout();if(v==='phrases')showPhrase();if(was)setPlaying(true)}
  if(['size','width','look','mirror'].includes(k))layout();
  if(['grid','safe','ring'].includes(k))applyOverlays();
  if(k==='format')fitFrame();
}
$$('.seg[data-pref]').forEach(seg=>{
  for(const opt of seg.dataset.options.split(',')){
    const i=opt.indexOf(':'),v=opt.slice(0,i),b=document.createElement('button');
    b.type='button';b.dataset.value=v;b.textContent=opt.slice(i+1);
    if(seg.dataset.pref==='mode'&&v==='voice'&&!SR)b.disabled=true;
    b.onclick=()=>setPref(seg.dataset.pref,typeof DEFAULTS[seg.dataset.pref]==='number'?+v:v);
    seg.append(b);
  }
});
$$('#modeTabs button').forEach(b=>{if(b.dataset.mode==='voice'&&!SR){b.disabled=true;b.title='Not available in this browser'}b.onclick=()=>setPref('mode',b.dataset.mode)});
$$('input[type=checkbox][data-pref]').forEach(c=>c.onchange=()=>setPref(c.dataset.pref,c.checked));
$('wpm').oninput=e=>setPref('wpm',+e.target.value);
$('size').oninput=e=>setPref('size',+e.target.value);
const nudgeWpm=d=>setPref('wpm',clamp(P.wpm+d,80,240));
const nudgeSize=d=>setPref('size',clamp(P.size+d,20,56));
$('slower').onclick=()=>nudgeWpm(-10);$('faster').onclick=()=>nudgeWpm(10);
for(const [id,d] of [['smaller',-3],['bigger',3]])$(id).onclick=()=>nudgeSize(d);
$('gridBtn').onclick=()=>setPref('grid',!P.grid);
$('ringBtn').onclick=()=>setPref('ring',!P.ring);
function openSheet(){$('sheet').classList.remove('hide');$('sheetClose').focus()}
function closeSheet(){$('sheet').classList.add('hide')}
$('settingsBtn').onclick=openSheet;$('sheetClose').onclick=closeSheet;$('scrim').onclick=closeSheet;

/* ---------- Keyboard and page turners ---------- */
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(!$('menu').classList.contains('hide'))return closeMenu();
    if(!$('dialog').classList.contains('hide'))return answer(false);
    if(!$('sheet').classList.contains('hide'))return closeSheet();
  }
  if(screen!=='camera'||!$('sheet').classList.contains('hide')||!$('dialog').classList.contains('hide'))return;
  if(e.target.closest?.('input,textarea')||e.metaKey||e.ctrlKey||e.altKey)return;
  const k=e.key;
  if((k===' '||k==='Enter')&&e.target.closest?.('button'))return;
  if(k===' '){e.preventDefault();togglePlay()}
  else if(k==='Enter'||k==='r'||k==='R'){e.preventDefault();toggleRecord()}
  else if(k==='ArrowUp'){e.preventDefault();nudgeWpm(10)}
  else if(k==='ArrowDown'){e.preventDefault();nudgeWpm(-10)}
  else if(k==='ArrowRight'||k==='PageDown'){e.preventDefault();jump(1)}
  else if(k==='ArrowLeft'||k==='PageUp'){e.preventDefault();jump(-1)}
  else if(k==='Escape')closeCamera();
});
let resizeT=0;
addEventListener('resize',()=>{clearTimeout(resizeT);resizeT=setTimeout(()=>{if(screen==='camera'){layout();fitFrame()}},120)});
document.fonts?.ready?.then(()=>{if(screen==='camera')layout()});

reflectPrefs();renderLibrary();
