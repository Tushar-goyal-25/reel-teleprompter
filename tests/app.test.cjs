// Drives the real page in Chromium with a fake camera and microphone.
// Needs Playwright: npm i -D playwright && npx playwright install chromium
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {start}=require('./serve.cjs');
let chromium;try{({chromium}=require('playwright'))}catch(e){}
const skip=chromium?false:'playwright is not installed';

const BODY='First line of the script.\nSecond line of the script, which is a little longer than the first one.\nThird line wraps up the take.';
let browser,server,url;
before(async()=>{
  if(skip)return;
  ({server,url}=await start());
  browser=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
});
after(async()=>{await browser?.close();server?.close()});

async function page({prefs={countdown:0},scripts=[{id:'s1',title:'Test take',body:BODY,updated:1}],init,raw}={}){
  const ctx=await browser.newContext({viewport:{width:390,height:844},permissions:['camera','microphone'],acceptDownloads:true});
  await ctx.addInitScript(([prefs,scripts,raw])=>{
    if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');sessionStorage.setItem('ll.tip','1');
    if(raw)for(const [k,v] of Object.entries(raw))localStorage.setItem(k,v);
    else{localStorage.setItem('ll.prefs',JSON.stringify(prefs));if(scripts)localStorage.setItem('ll.scripts',JSON.stringify(scripts))}
    navigator.canShare=undefined;
  },[prefs,scripts,raw]);
  if(init)await ctx.addInitScript(init);
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url+'/app');
  p.errors=errors;p.ctx=ctx;
  p.state=expr=>p.evaluate(expr);
  // waitForFunction compiles strings with eval, which the page's CSP blocks, so poll instead.
  p.until=async(expr,arg,ms=8000)=>{
    const t=Date.now();
    while(Date.now()-t<ms){if(await p.evaluate(expr,arg))return;await new Promise(r=>setTimeout(r,40))}
    throw new Error('Timed out waiting for '+expr);
  };
  p.openCamera=async()=>{await p.click('.item');await p.click('#go');await p.waitForSelector('#camera:not(.hide)');await p.until('lines.length>0')};
  return p;
}
const hidden=(p,sel)=>p.$eval(sel,e=>e.classList.contains('hide'));

test('a new script is saved as you type and listed with its length',{skip},async()=>{
  const p=await page({scripts:null});
  assert.equal(await hidden(p,'#empty'),false);
  await p.click('#firstScript');await p.fill('#title','Morning update');await p.fill('#script','one two three four five');
  assert.match(await p.textContent('#meta'),/^5 words/);
  await p.click('#toLibrary');
  assert.equal(await p.textContent('.item b'),'Morning update');
  await p.reload();
  assert.equal(await p.textContent('.item b'),'Morning update');
  // A script left empty is not kept.
  await p.click('#newScript');await p.click('#toLibrary');
  assert.equal(await p.locator('.item').count(),1);
  assert.deepEqual(p.errors,[]);await p.ctx.close();
});

test('scripts and settings from the earlier version carry over',{skip},async()=>{
  const p=await page({raw:{script:'Old script text',speed:'60',size:'40',mode:'chunk'}});
  assert.equal(await p.textContent('.item b'),'Old script text');
  const prefs=await p.state('P');
  assert.equal(prefs.wpm,180);assert.equal(prefs.size,40);assert.equal(prefs.mode,'phrases');
  await p.ctx.close();
});

test('editor follows the on-screen keyboard and hides the footer while typing',{skip},async()=>{
  const p=await page({init:()=>{
    const vv={height:844,offsetTop:0,l:{},addEventListener(n,f){this.l[n]=f}};
    Object.defineProperty(window,'visualViewport',{value:vv,configurable:true});window.__vv=vv;
  }});
  await p.click('.item');await p.focus('#script');
  await p.evaluate(()=>{__vv.height=310;__vv.offsetTop=90;__vv.l.resize()});
  const css=await p.evaluate(()=>[document.documentElement.style.getPropertyValue('--kb-h'),document.documentElement.style.getPropertyValue('--kb-top')]);
  assert.deepEqual(css,['310px','90px']);
  assert.ok(await p.$eval('#editor',e=>e.classList.contains('kb')));
  assert.equal(await hidden(p,'#doneTyping'),false);
  await p.click('#doneTyping');await p.waitForTimeout(80);
  assert.ok(!await p.$eval('#editor',e=>e.classList.contains('kb')));
  await p.ctx.close();
});

for(const mode of ['scroll','phrases']){
  test(`${mode}: text holds still through the countdown, then records and moves`,{skip},async()=>{
    const p=await page({prefs:{countdown:3,mode}});await p.openCamera();
    const first=await p.textContent('#phrase');
    await p.click('#recBtn');
    for(let s=3;s>0;s--){
      await p.until(n=>document.querySelector('#count span').textContent===String(n),s);
      assert.equal(await p.state('playing'),false);assert.equal(await p.state('y'),0);
      assert.equal(await p.state('rec'),null);assert.equal(await p.$eval('#back',e=>e.disabled),true);
      assert.equal(await p.textContent('#phrase'),first);
    }
    await p.until('recording()');
    assert.equal(await hidden(p,'#count'),true);assert.equal(await hidden(p,'#timer'),false);
    assert.equal(await p.state('playing'),true);
    if(mode==='scroll')await p.until('y>0');
    else await p.until(f=>document.getElementById('phrase').textContent!==f,first);
    // Takes under half a second are dropped as accidental taps.
    await p.until('(Date.now()-t0)>600');
    await p.click('#recBtn');await p.waitForSelector('#review:not(.hide)');
    assert.deepEqual(p.errors,[]);await p.ctx.close();
  });
}

test('tapping the record button during the countdown cancels it',{skip},async()=>{
  const p=await page({prefs:{countdown:5}});await p.openCamera();
  await p.click('#recBtn');await p.until("document.querySelector('#camera').dataset.state==='counting'");
  await p.click('#recBtn');
  await p.until("document.querySelector('#camera').dataset.state==='idle'");
  assert.equal(await p.state('rec'),null);assert.equal(await hidden(p,'#count'),true);
  assert.equal(await p.$eval('#back',e=>e.disabled),false);
  await p.ctx.close();
});

test('tap the text to pause and resume without stacking animation loops',{skip},async()=>{
  const p=await page();await p.openCamera();
  await p.click('#recBtn');await p.until('recording()&&y>0');
  await p.click('#prompter',{position:{x:195,y:60}});
  assert.equal(await p.state('playing'),false);
  const y=await p.state('y');await p.waitForTimeout(250);assert.equal(await p.state('y'),y);
  assert.ok(await p.$eval('#prompter',e=>e.classList.contains('paused')));
  await p.click('#prompter',{position:{x:195,y:60}});
  assert.equal(await p.state('playing'),true);await p.until(v=>y>v,y);
  // Live speed control changes the pace while recording.
  await p.click('#faster');assert.equal(await p.state('P.wpm'),150);
  await p.click('#recBtn');await p.waitForSelector('#review:not(.hide)');
  assert.equal(await p.state('playing'),false);
  await p.ctx.close();
});

test('the pause button stops and restarts the text',{skip},async()=>{
  const p=await page();await p.openCamera();
  assert.equal(await p.getAttribute('#playText','aria-label'),'Play text');
  await p.click('#recBtn');await p.until('recording()&&y>0');
  assert.equal(await p.getAttribute('#playText','aria-label'),'Pause text');
  await p.click('#playText');
  assert.equal(await p.state('playing'),false);assert.equal(await p.state('recording()'),true);
  const y=await p.state('y');await p.waitForTimeout(250);assert.equal(await p.state('y'),y);
  await p.click('#playText');assert.equal(await p.state('playing'),true);await p.until(v=>y>v,y);
  await p.click('#recBtn');await p.waitForSelector('#review:not(.hide)');
  assert.deepEqual(p.errors,[]);await p.ctx.close();
});

for(const mode of ['scroll','phrases']){
  test(`${mode}: text waits while you are quiet and carries on when you talk`,{skip},async()=>{
    const p=await page({prefs:{countdown:0,mode}});await p.openCamera();
    await p.until('!!analyser');
    // Silence the fake microphone, then make it loud again.
    const mic=level=>p.evaluate(l=>{analyser.getByteTimeDomainData=b=>{for(let i=0;i<b.length;i++)b[i]=128+(i%2?l:-l)}},level);
    await mic(0);await p.evaluate('lastVoice=0');
    await p.click('#recBtn');await p.until('recording()');
    await p.waitForTimeout(1200);
    const y=await p.state('y'),pi=await p.state('pi');
    await p.waitForTimeout(600);
    assert.equal(await p.state('y'),y);assert.equal(await p.state('pi'),pi);
    await p.until("document.getElementById('prompter').classList.contains('waiting')");
    await mic(60);
    if(mode==='scroll')await p.until(v=>y>v,y);else await p.until(v=>pi>v,pi,6000);
    assert.equal(await p.$eval('#prompter',e=>e.classList.contains('waiting')),false);
    // Turned off, the text keeps its pace through silence.
    await mic(0);await p.evaluate("setPref('waitQuiet',false)");
    if(mode==='scroll'){const y2=await p.state('y');await p.waitForTimeout(1500);assert.ok(await p.state('y')>y2)}
    await p.click('#recBtn');await p.waitForSelector('#review:not(.hide)');
    assert.deepEqual(p.errors,[]);await p.ctx.close();
  });
}

test('keyboard: R records and stops, Space pauses, arrows change speed',{skip},async()=>{
  const p=await page();await p.openCamera();
  await p.keyboard.press('r');await p.until('recording()');
  await p.keyboard.press(' ');assert.equal(await p.state('playing'),false);
  await p.keyboard.press('ArrowUp');assert.equal(await p.state('P.wpm'),150);
  await p.keyboard.press('PageDown');assert.ok(await p.state('curLine')>=1);
  await p.waitForTimeout(800);
  await p.keyboard.press('r');await p.waitForSelector('#review:not(.hide)');
  await p.ctx.close();
});

test('takes can be saved, retaken, deleted, and the script survives leaving',{skip},async()=>{
  const p=await page();await p.openCamera();
  await p.click('#recBtn');await p.until('recording()');await p.waitForTimeout(1200);
  await p.click('#recBtn');await p.waitForSelector('#review:not(.hide)');
  assert.match(await p.textContent('#takeTitle'),/^Take 1/);
  const firstURL=await p.$eval('#out',e=>e.src);assert.match(firstURL,/^blob:/);
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('#save')]);
  assert.match(download.suggestedFilename(),/^test-take-1\.(mp4|webm)$/);
  assert.equal(await p.textContent('#saveV'),'Saved');
  // Retake returns to the camera at the top of the script.
  await p.click('#again');assert.equal(await hidden(p,'#camera'),false);
  assert.equal(await p.state('y'),0);assert.equal(await p.state('playing'),false);
  await p.click('#recBtn');await p.until('recording()');await p.waitForTimeout(1200);
  await p.click('#recBtn');await p.waitForSelector('#review:not(.hide)');
  assert.equal(await p.locator('#takes button').count(),2);
  // Deleting an unsaved take asks first.
  await p.click('#deleteTake');await p.click('#dialogYes');
  assert.equal(await p.state('takes.length'),1);
  // Leaving with only saved takes does not ask, stops the camera and frees the video.
  await p.click('#finish');await p.waitForSelector('#editor:not(.hide)');
  assert.equal(await p.state('stream'),null);assert.equal(await p.state('takes.length'),0);
  assert.equal(await p.inputValue('#script'),BODY);
  await p.ctx.close();
});

test('leaving with unsaved takes asks before throwing them away',{skip},async()=>{
  const p=await page();await p.openCamera();
  await p.click('#recBtn');await p.until('recording()');await p.waitForTimeout(1100);
  await p.click('#recBtn');await p.waitForSelector('#review:not(.hide)');
  await p.click('#finish');assert.equal(await hidden(p,'#dialog'),false);
  await p.click('#dialogNo');assert.equal(await hidden(p,'#review'),false);
  await p.click('#finish');await p.click('#dialogYes');await p.waitForSelector('#editor:not(.hide)');
  await p.ctx.close();
});

test('phrase mode starts each take from phrase one',{skip},async()=>{
  const p=await page({prefs:{countdown:0,mode:'phrases'}});await p.openCamera();
  const first=await p.textContent('#phrase');assert.equal(first,'First line of the');
  await p.click('#recBtn');await p.until('recording()');
  await p.evaluate('pi=2;showPhrase()');
  await p.waitForTimeout(800);
  await p.click('#recBtn');await p.waitForSelector('#review:not(.hide)');
  await p.click('#again');assert.equal(await p.textContent('#phrase'),first);
  await p.ctx.close();
});

test('a take stopped instantly is reported as too short',{skip},async()=>{
  const p=await page();await p.openCamera();
  await p.evaluate(()=>{const M=MediaRecorder;window.MediaRecorder=class extends M{start(){super.start(60000)}}});
  await p.click('#recBtn');await p.until('recording()');await p.click('#recBtn');
  await p.until(()=>!document.getElementById('toast').classList.contains('hide'));
  assert.equal(await hidden(p,'#review'),true);
  await p.ctx.close();
});

test('a recorder failure restores the controls and explains what happened',{skip},async()=>{
  const p=await page({init:()=>{
    const M=window.MediaRecorder;
    window.MediaRecorder=class{static isTypeSupported(t){return M.isTypeSupported(t)}constructor(){throw new Error('Encoder unavailable')}};
  }});
  await p.openCamera();await p.click('#recBtn');
  await p.waitForSelector('#toast:not(.hide)');
  assert.match(await p.textContent('#toast'),/Couldn.t record/);
  assert.equal(await p.$eval('#recBtn',e=>e.disabled),false);assert.equal(await p.$eval('#back',e=>e.disabled),false);
  assert.equal(await p.state('playing'),false);assert.equal(await p.$eval('#camera',e=>e.dataset.state),'idle');
  await p.ctx.close();
});

test('blocked camera access keeps you in the editor with a clear message',{skip},async()=>{
  const p=await page({init:()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('denied','NotAllowedError')}}});
  await p.click('.item');await p.click('#go');
  assert.equal(await hidden(p,'#editor'),false);
  assert.equal(await p.$eval('#go',e=>e.disabled),false);
  assert.match(await p.textContent('#editorNote'),/access is blocked/);
  await p.ctx.close();
});

test('voice mode falls back to scroll where speech recognition is missing',{skip},async()=>{
  const p=await page({prefs:{countdown:0,mode:'voice'},init:()=>{delete window.webkitSpeechRecognition;delete window.SpeechRecognition}});
  await p.openCamera();
  await p.click('#prompter',{position:{x:195,y:60}});
  assert.equal(await p.state('P.mode'),'scroll');assert.equal(await p.state('playing'),true);
  assert.match(await p.textContent('#toast'),/isn.t available/);
  await p.ctx.close();
});

test('settings apply live: size, width, look, grid and frame',{skip},async()=>{
  const p=await page();await p.openCamera();
  await p.click('#settingsBtn');
  await p.click('.seg[data-pref=width] button[data-value=wide]');
  await p.click('.seg[data-pref=look] button[data-value=dark]');
  await p.click('label:has(input[data-pref=grid])');
  assert.equal(await p.$eval('#prompter',e=>e.dataset.width),'wide');
  assert.ok(await p.$eval('#prompter',e=>e.classList.contains('dark')));
  assert.equal(await hidden(p,'#grid'),false);
  await p.click('#sheetClose');await p.click('#bigger');
  assert.equal(await p.state('P.size'),33);
  assert.equal(await p.$eval('#prompter',e=>e.style.getPropertyValue('--size')),'33px');
  // The 9:16 frame is the default, and the full-camera frame follows the stream's own shape.
  assert.equal(await p.$eval('#camera',e=>e.style.getPropertyValue('--ar')),String(9/16));
  await p.click('#settingsBtn');await p.click('.seg[data-pref=format] button[data-value=full]');
  const ar=await p.evaluate(()=>cam.videoWidth/cam.videoHeight);
  assert.equal(await p.$eval('#camera',e=>e.style.getPropertyValue('--ar')),String(ar));
  assert.deepEqual(p.errors,[]);await p.ctx.close();
});
