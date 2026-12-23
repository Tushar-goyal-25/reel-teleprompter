// Static server that sends the same headers as vercel.json, so CSP problems show up locally.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const repo=path.resolve(__dirname,'..');
const types={'.jpg':'image/jpeg','.json':'application/json','.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const headers=JSON.parse(fs.readFileSync(path.join(repo,'vercel.json'),'utf8')).headers[0].headers;
// Serves the repo root by default (the camera app), or another folder such as dist (the built site).
function start(port=0,dir=repo){
  const root=path.resolve(dir);
  const server=http.createServer((req,res)=>{
    let p=decodeURIComponent(new URL(req.url,'http://x').pathname);
    if(p==='/')p='/index.html';
    if(!path.extname(p))p+='.html';
    const file=path.join(root,p);
    if(!file.startsWith(root)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);return res.end()}
    for(const h of headers)res.setHeader(h.key,h.value);
    res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(r=>server.listen(port,'127.0.0.1',()=>r({server,url:`http://127.0.0.1:${server.address().port}`})));
}
module.exports={start};
if(require.main===module)start(+process.argv[2]||4173,process.argv[3]||path.join(repo,'dist')).then(({url})=>console.log(url));
