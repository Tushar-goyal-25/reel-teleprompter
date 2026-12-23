// Builds the React landing page and loads it under the production CSP.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {execSync}=require('node:child_process');
const {existsSync}=require('node:fs');
const {resolve}=require('node:path');
const {start}=require('./serve.cjs');
let chromium;try{({chromium}=require('playwright'))}catch(e){}
const root=resolve(__dirname,'..');
const skip=!chromium?'playwright is not installed':!existsSync(resolve(root,'node_modules/vite'))?'run npm install first':false;

let browser,server,url;
before(async()=>{
  if(skip)return;
  execSync('npm run build',{cwd:root,stdio:'pipe'});
  ({server,url}=await start(0,resolve(root,'dist')));
  browser=await chromium.launch();
});
after(async()=>{await browser?.close();server?.close()});

async function open(opts={}){
  const p=await browser.newPage({viewport:{width:1280,height:800},...opts});const problems=[];
  // The analytics script only exists on Vercel.
  p.on('requestfailed',r=>{if(!r.url().includes('/_vercel/'))problems.push('failed '+r.url())});
  p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/_vercel/'))problems.push(r.status()+' '+r.url())});
  p.on('console',m=>{if(m.type()==='error'&&!/status of 404/.test(m.text()))problems.push(m.text())});
  p.on('pageerror',e=>problems.push(e.message));
  await p.goto(url+'/');p.problems=problems;return p;
}

test('landing page renders every section with no errors or CSP violations',{skip},async()=>{
  const p=await open();
  await p.waitForSelector('h1');
  // Each line carries a screen-reader copy plus the animated words.
  await p.waitForTimeout(600);const h1=await p.textContent('h1');
  assert.ok(h1.includes('Read your script.')&&h1.includes('Keep eye contact.'),h1);
  for(const sel of ['.eyebrow .rot','.tilted-card','#why .reveal','#how .steps li','#features .spotlight-card','.final .noise'])
    assert.ok(await p.$(sel),sel);
  assert.equal(await p.$$eval('#features .spotlight-card',e=>e.length),6);
  // Scroll to the end so every scroll-triggered piece runs.
  await p.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=400){scrollTo(0,y);await new Promise(r=>setTimeout(r,60))}});
  await p.waitForTimeout(800);
  assert.match(await p.textContent('.final h2'),/Try it on your next video/);
  assert.deepEqual(p.problems,[]);await p.close();
});

test('every call to action opens the app, and the app ships alongside the site',{skip},async()=>{
  const p=await open();
  const hrefs=await p.$$eval('a.btn.ink',a=>a.map(x=>x.getAttribute('href')));
  assert.ok(hrefs.length>=3);for(const h of hrefs)assert.equal(h,'/app');
  await p.goto(url+'/app');await p.waitForSelector('#library');
  assert.deepEqual(p.problems,[]);await p.close();
});

test('with reduced motion the copy is readable straight away',{skip},async()=>{
  const p=await open({reducedMotion:'reduce'});
  await p.waitForSelector('h1');await p.waitForTimeout(500);
  const op=await p.$eval('.lede',e=>{let o=1;for(let n=e;n;n=n.parentElement)o*=+getComputedStyle(n).opacity;return o});
  assert.ok(op>0.95,'lede opacity '+op);
  assert.deepEqual(p.problems,[]);await p.close();
});
