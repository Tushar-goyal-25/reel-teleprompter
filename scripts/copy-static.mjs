// Copies the camera app and shared assets into dist next to the built landing page.
import {cpSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..'),out=resolve(root,'dist');
const files=['app.html','app.js','app.css','lib.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','icon-maskable.png','apple-touch-icon.png','fonts','brand','shots'];
for(const f of files){
  if(!existsSync(resolve(root,f)))throw new Error('Missing '+f);
  cpSync(resolve(root,f),resolve(out,f),{recursive:true,filter:s=>!s.endsWith('preview.png')});
}
console.log('copied',files.length,'static entries into dist');
