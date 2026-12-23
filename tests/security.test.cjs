const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const root=resolve(__dirname,'..');
const pages=['site/index.html','app.html'].map(f=>readFileSync(resolve(root,f),'utf8'));
const csp=JSON.parse(readFileSync(resolve(root,'vercel.json'),'utf8')).headers[0].headers.find(h=>h.key==='Content-Security-Policy').value;

test('CSP allows only same-origin scripts and styles',()=>{
  assert.match(csp,/script-src 'self'(;|$)/);
  assert.match(csp,/style-src 'self'(;|$)/);
  assert.doesNotMatch(csp,/unsafe-inline|unsafe-eval/);
});

test('pages have no inline script, style or event handler the CSP would block',()=>{
  for(const html of pages){
  for(const tag of html.matchAll(/<script\b[^>]*>/g))assert.match(tag[0],/\ssrc=/,tag[0]);
  assert.doesNotMatch(html,/<style\b/);
  assert.doesNotMatch(html,/\sstyle=/);
  assert.doesNotMatch(html,/\son[a-z]+=/);
  }
});

test('camera, microphone and wake lock are allowed for this origin only',()=>{
  const pp=JSON.parse(readFileSync(resolve(root,'vercel.json'),'utf8')).headers[0].headers.find(h=>h.key==='Permissions-Policy').value;
  for(const f of ['camera','microphone','screen-wake-lock'])assert.ok(pp.includes(`${f}=(self)`),f);
});
