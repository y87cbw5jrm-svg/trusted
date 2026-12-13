import assert from 'node:assert/strict';
import test from 'node:test';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {fileURLToPath} from 'node:url';
import {readdir} from 'node:fs/promises';
import path from 'node:path';

test('built Worker renders landing and keeps member and admin APIs protected',async()=>{
 // A Worker uses cloudflare: imports and must be tested in its real runtime,
 // rather than imported into Node's ESM loader.
 const server=fileURLToPath(new URL('../dist/server/',import.meta.url));
 const files=(await readdir(server,{recursive:true})).filter(f=>f.endsWith('.js')||f.endsWith('.mjs'));
 const ordered=['index.js',...files.filter(f=>f!=='index.js')];
 const mf=new Miniflare(convertV4MiniflareOptions({modules:ordered.map(f=>({type:'ESModule',path:path.join(server,f)})),modulesRoot:server,compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],cf:false,assets:{directory:fileURLToPath(new URL('../dist/client',import.meta.url)),binding:'ASSETS',routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}}}));
 try{
 const response=await mf.dispatchFetch('https://trusted.test/',{headers:{accept:'text/html'}});
 assert.equal(response.status,200);assert.match(response.headers.get('content-type')||'',/text\/html/);
 const html=await response.text();assert.match(html,/Join the waitlist/);assert.match(html,/Trusted/);
 assert.equal((await mf.dispatchFetch('https://trusted.test/api/workspace')).status,401);
 assert.equal((await mf.dispatchFetch('https://trusted.test/api/admin')).status,403);
 assert.equal((await mf.dispatchFetch('https://trusted.test/api/circle')).status,401);
 }finally{await mf.dispose()}
});
