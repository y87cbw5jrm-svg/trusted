// Test-only harness: real application handlers, real Drizzle queries and local D1.
// Identity and email delivery are simulated here, never in deployable app code.
import {build} from 'esbuild';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {mkdir,readFile,readdir,rm} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../../',import.meta.url));
export async function isolatedRuntime(){
 const dir=path.join(root,'node_modules/.cache/trusted-security-tests');await mkdir(dir,{recursive:true});
 const outfile=path.join(dir,`routes-${process.pid}.mjs`);
 await build({stdin:{contents:`export * as circle from './app/api/circle/route';export * as auth from './app/api/circle/auth/route';export * as workspace from './app/api/workspace/route';export * as admin from './app/api/admin/route';export * as waitlist from './app/api/waitlist/route';export * as preview from './app/api/circle/preview/route';export {env} from 'cloudflare:workers';export {setIdentity} from './app/chatgpt-auth';export {settled} from 'next/server';`,resolveDir:root,loader:'ts'},outfile,bundle:true,platform:'node',format:'esm',packages:'external',logLevel:'silent',tsconfig:path.join(root,'tsconfig.json'),plugins:[{name:'isolated-boundaries',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'bindings',namespace:'test'}));
 b.onResolve({filter:/(^|\/)chatgpt-auth$/},()=>({path:'identity',namespace:'test'}));
 b.onResolve({filter:/^next\/server$/},()=>({path:'background',namespace:'test'}));
 b.onLoad({filter:/.*/,namespace:'test'},({path:p})=>({contents:{
  bindings:`export const env={};`,
  identity:`let identity=null;export function setIdentity(value){identity=value}export async function getChatGPTUser(){return identity}`,
  // Work after the response, as in the Worker. tests/rendered-html.test.mjs checks the real one.
  background:`const tasks=[];export function after(task){tasks.push(Promise.resolve().then(task))}export async function settled(){while(tasks.length)await tasks.shift()}`
 }[p],loader:'js'}));
 }}]});
 const routes=await import(pathToFileURL(outfile));
 const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script:'export default {fetch(){return new Response("isolated test")}}',d1Databases:['DB'],d1Persist:false,cf:false}));
 const db=await mf.getD1Database('DB');
 for(const file of (await readdir(path.join(root,'drizzle'))).filter(n=>n.endsWith('.sql')).sort()){
  const sql=await readFile(path.join(root,'drizzle',file),'utf8');
  for(const part of sql.split('--> statement-breakpoint'))if(part.trim())await db.prepare(part.trim()).run();
 }
 Object.assign(routes.env,{DB:db,ADMIN_EMAILS:'admin@example.test',SUPABASE_URL:'https://auth.trusted.test',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_TEST_ONLY'});
 const provider=new FakeEmailProvider();const originalFetch=globalThis.fetch;
 globalThis.fetch=async(input,init)=>{const req=new Request(input,init);if(new URL(req.url).origin!=='https://auth.trusted.test')throw Error('Unexpected network request blocked in isolated tests');return provider.fetch(req)};
 return {routes,db,provider,async reset(){routes.setIdentity(null);provider.reset();for(const table of ['circle_sessions','circle_enrollments','circle_memberships','circle_invitations','workspaces','waitlist','sign_in_attempts'])await db.prepare(`DELETE FROM ${table}`).run()},async close(){globalThis.fetch=originalFetch;await mf.dispose();await rm(outfile,{force:true})}};
}
class FakeEmailProvider{
 users=new Map();codes=new Map();sessions=new Map();sent=[];verified=[];failure=null;gate=null;lastSent=new Map();interval=0;
 reset(){this.users.clear();this.codes.clear();this.sessions.clear();this.sent=[];this.verified=[];this.failure=null;this.gate=null;this.lastSent.clear();this.interval=0}
 code(email){return this.codes.get(email)?.token}
 revoke(email){for(const [key,value]of this.sessions)if(value.email===email)this.sessions.delete(key)}
 async fetch(req){
  const endpoint=new URL(req.url).pathname;const json=(data,status=200)=>Response.json(data,{status,headers:{'x-supabase-api-version':'2024-01-01'}});
  if(endpoint==='/auth/v1/otp'){
   await this.gate;
   const {email,create_user}=await req.json();if(!create_user&&!this.users.has(email))return json({code:'otp_disabled',msg:'Signups not allowed for otp'},422);
   if(this.users.has(email)&&Date.now()-(this.lastSent.get(email)||0)<this.interval)return json({code:'over_email_send_rate_limit',msg:'Simulated interval'},429);
   this.lastSent.set(email,Date.now());
   if(this.failure)return json({code:this.failure.code,msg:'Simulated failure'},this.failure.status);
   if(!this.users.has(email))this.users.set(email,{id:crypto.randomUUID(),email,email_confirmed_at:null});
   this.codes.set(email,{token:String(100000+Math.floor(Math.random()*900000)),expires:Date.now()+120000,attempts:0});this.sent.push(email);return json({});
  }
  if(endpoint==='/auth/v1/verify'){
   const {email,token}=await req.json();this.verified.push(email);const code=this.codes.get(email);
   if(!code||code.expires<=Date.now()||code.attempts++>=5||code.token!==token)return json({code:'otp_expired',msg:'Invalid code'},403);
   this.codes.delete(email);const user=this.users.get(email);user.email_confirmed_at=new Date().toISOString();
   const expiry=Math.floor(Date.now()/1000)+3600;
   const access=[{alg:'HS256',typ:'JWT'},{sub:user.id,exp:expiry,iss:'https://auth.trusted.test/auth/v1'},'TEST_ONLY'].map(x=>Buffer.from(typeof x==='string'?x:JSON.stringify(x)).toString('base64url')).join('.');
   this.sessions.set(access,user);return json({access_token:access,refresh_token:crypto.randomUUID(),expires_in:3600,expires_at:expiry,token_type:'bearer',user});
  }
  if(endpoint==='/auth/v1/user'){
   const user=this.sessions.get(req.headers.get('authorization')?.replace('Bearer ',''));return user?json(user):json({code:'bad_jwt',msg:'Invalid identity'},401);
  }
  throw Error('Unexpected auth endpoint: '+endpoint);
 }
}
export class TestClient{
 cookies=new Map();context=null;network=null;
 constructor(runtime,identity=null){this.runtime=runtime;this.identity=identity}
 copy(){const c=new TestClient(this.runtime,this.identity);c.cookies=new Map(this.cookies);c.context=this.context;return c}
 async call(route,body,options={}){
  this.runtime.routes.setIdentity(this.identity);
  const headers={'content-type':'application/json',origin:'https://trusted.test',cookie:[...this.cookies].map(([k,v])=>`${k}=${v}`).join('; '),...(this.context?{'x-circle-context':this.context}:{}),...(this.network?{'cf-connecting-ip':this.network}:{}),...options.headers};
  const req=new Request('https://trusted.test/api/'+route+(options.query||''),{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:typeof body==='string'?body:JSON.stringify(body)})});
  const handler=this.runtime.routes[route.replace('circle/','')==='auth'?'auth':route][body===undefined?'GET':'POST'];
  const response=await handler(req);const data=await response.json();
  for(const raw of response.headers.getSetCookie()){const [key,value]=raw.split(';')[0].split('=');if(raw.includes('Max-Age=0'))this.cookies.delete(key);else this.cookies.set(key,value)}
  if(data.context)this.context=data.context;
  if(!options.background)await this.runtime.routes.settled();
  return {status:response.status,data,headers:response.headers};
 }
}
