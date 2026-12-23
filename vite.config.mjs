import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {createReadStream,existsSync,statSync} from 'node:fs';
import {resolve,extname} from 'node:path';

const root=resolve(import.meta.dirname);
// The camera app and shared assets are plain files at the repo root. Serve them in dev; the build copies them.
const staticRoot={
  name:'static-root',
  configureServer(server){
    server.middlewares.use((req,res,next)=>{
      let p=decodeURIComponent(new URL(req.url,'http://x').pathname);
      if(p==='/app')p='/app.html';
      const f=resolve(root,'.'+p);
      if(p==='/'||!f.startsWith(root)||f.includes('node_modules')||!existsSync(f)||statSync(f).isDirectory())return next();
      const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
      res.setHeader('Content-Type',types[extname(f)]||'application/octet-stream');createReadStream(f).pipe(res);
    });
  }
};

export default defineConfig({
  root:'site',
  publicDir:false,
  plugins:[react(),staticRoot],
  build:{
    outDir:'../dist',emptyOutDir:true,
    // The CSP has no data: in font-src, so never inline assets.
    assetsInlineLimit:0,
    modulePreload:{polyfill:false}
  }
});
