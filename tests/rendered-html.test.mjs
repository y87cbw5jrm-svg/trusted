import assert from 'node:assert/strict';
import test from 'node:test';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {fileURLToPath} from 'node:url';
import {readdir,readFile} from 'node:fs/promises';
import path from 'node:path';

// A Worker uses cloudflare: imports and must be tested in its real runtime,
// rather than imported into Node's ESM loader.
async function builtWorker(options={}){
 const server=fileURLToPath(new URL('../dist/server/',import.meta.url));
 const files=(await readdir(server,{recursive:true})).filter(f=>f.endsWith('.js')||f.endsWith('.mjs'));
 const ordered=['index.js',...files.filter(f=>f!=='index.js')];
 return new Miniflare(convertV4MiniflareOptions({modules:ordered.map(f=>({type:'ESModule',path:path.join(server,f)})),modulesRoot:server,compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],cf:false,assets:{directory:fileURLToPath(new URL('../dist/client',import.meta.url)),binding:'ASSETS',routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}},...options}));
}
test('built Worker renders landing and keeps member and admin APIs protected',async()=>{
 const mf=await builtWorker();
 try{
 const response=await mf.dispatchFetch('https://trusted.test/',{headers:{accept:'text/html'}});
 assert.equal(response.status,200);assert.match(response.headers.get('content-type')||'',/text\/html/);
 const html=await response.text();assert.match(html,/Join the waitlist/);assert.match(html,/Trusted/);
 assert.equal((await mf.dispatchFetch('https://trusted.test/api/workspace')).status,401);
 assert.equal((await mf.dispatchFetch('https://trusted.test/api/admin')).status,403);
 assert.equal((await mf.dispatchFetch('https://trusted.test/api/circle')).status,401);
 }finally{await mf.dispose()}
});
test('built Worker answers a sign-in request first and asks the email provider afterwards',async()=>{
 const asked=[];let open;const gate=new Promise(resolve=>{open=resolve});
 const mf=await builtWorker({bindings:{SUPABASE_URL:'https://auth.trusted.test',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_TEST_ONLY'},outboundService:async req=>{const {email}=await req.json();await gate;asked.push(email);return email==='friend@example.test'?Response.json({}):Response.json({code:'otp_disabled'},{status:422,headers:{'x-supabase-api-version':'2024-01-01'}})}});
 try{
 const db=await mf.getD1Database('DB'),migrations=fileURLToPath(new URL('../drizzle/',import.meta.url));
 for(const file of (await readdir(migrations)).filter(f=>f.endsWith('.sql')).sort())for(const part of (await readFile(path.join(migrations,file),'utf8')).split('--> statement-breakpoint'))if(part.trim())await db.prepare(part.trim()).run();
 const ask=async(email,network)=>{const response=await mf.dispatchFetch('https://trusted.test/api/circle/auth',{method:'POST',headers:{'content-type':'application/json',origin:'https://trusted.test','cf-connecting-ip':network},body:JSON.stringify({type:'send',email})});return {status:response.status,headers:[...response.headers].filter(([name])=>name!=='date'),body:await response.text()}};
 const known=await ask('friend@example.test','203.0.113.1');assert.equal(known.status,200);assert.equal(known.body,'{"sent":true}');
 assert.deepEqual(await ask('stranger@example.test','203.0.113.2'),known);assert.deepEqual(asked,[]);
 open();for(let i=0;i<100&&asked.length<2;i++)await new Promise(resolve=>setTimeout(resolve,50));assert.deepEqual(asked.sort(),['friend@example.test','stranger@example.test']);
 // An address that has to wait looks the same too, and gets no second email.
 for(let i=1;i<=3;i++)assert.deepEqual(await ask('friend@example.test','198.51.100.'+i),known);
 const rest=await Promise.all(Array.from({length:20},(_,i)=>ask(`person-${i}@example.test`,'203.0.113.2')));assert.equal(rest.filter(r=>r.status===429).length,1);
 for(let i=0;i<100&&asked.length<21;i++)await new Promise(resolve=>setTimeout(resolve,50));assert.equal(asked.length,21);assert.equal(asked.filter(email=>email==='friend@example.test').length,1);
 }finally{open();await mf.dispose()}
});
