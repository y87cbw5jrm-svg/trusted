import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {isolatedRuntime,TestClient} from './helpers/isolated-runtime.mjs';
let rt;
before(async()=>{rt=await isolatedRuntime()});after(async()=>{await rt?.close()});beforeEach(async()=>{await rt.reset()});
const identity=email=>({email,displayName:email,fullName:null});
function client(email){return new TestClient(rt,email?identity(email):null)}
async function invitation(memberEmail='member-a@example.test'){
 const member=client(memberEmail);const r=await member.call('workspace',{type:'invite',name:'Test friend',relation:'Friend'});assert.equal(r.status,200);return {member,invite:r.data.invites.at(-1)};
}
async function enroll(circle,invite,email='friend@example.test'){
 assert.equal((await circle.call('circle',{type:'verify',id:invite.id,code:invite.code})).status,200);
 assert.equal((await circle.call('auth',{type:'send',email})).status,200);
 const response=await circle.call('auth',{type:'confirm',email,token:rt.provider.code(email)});assert.equal(response.status,200);return response;
}
async function login(circle,email){assert.equal((await circle.call('auth',{type:'send',email})).status,200);return circle.call('auth',{type:'confirm',email,token:rt.provider.code(email)})}

test('invitation → email registration → swipe → logout → returning login preserves progress',async()=>{
 const {member,invite}=await invitation();const circle=client();const first=await enroll(circle,invite);
 assert.equal(first.data.candidates.length,8);assert(first.headers.getSetCookie().every(c=>c.includes('HttpOnly')&&c.includes('Secure')&&c.includes('SameSite=Strict')));
 assert.equal((await circle.call('circle',{type:'vote',id:'sam',yes:true,note:'Test introduction'})).status,200);
 assert.equal((await member.call('workspace')).data.circleVotes.sam.yes,true);
 assert.equal((await circle.call('auth',{type:'logout'})).status,200);assert.equal((await circle.call('circle')).status,401);
 const returning=await login(circle,'friend@example.test');assert.equal(returning.status,200);assert.equal(returning.data.reviewedCount,1);assert(!returning.data.candidates.some(p=>p.id==='sam'));
});
test('invitation code alone cannot read or swipe; wrong email code cannot enroll',async()=>{
 const {invite}=await invitation();const c=client();assert.equal((await c.call('circle',{type:'verify',id:invite.id,code:invite.code})).status,200);
 assert.deepEqual((await c.call('circle')).data,{enrollment:true});assert.equal((await c.call('circle',{type:'vote',id:'sam',yes:true,note:''})).status,401);
 await c.call('auth',{type:'send',email:'friend@example.test'});assert.equal((await c.call('auth',{type:'confirm',email:'friend@example.test',token:'000000'})).status,400);
 assert.equal((await rt.db.prepare('SELECT count(*) AS count FROM circle_memberships').first()).count,0);
});
test('circle identity cannot read or mutate member accounts or admin data',async()=>{
 const {member,invite}=await invitation();await member.call('workspace',{type:'message',id:'alex',text:'PRIVATE_MESSAGE_SENTINEL'});const c=client();await enroll(c,invite);
 const result=await c.call('circle');assert(!JSON.stringify(result.data).includes('PRIVATE_MESSAGE_SENTINEL'));
 for(const key of ['messages','stories','matches','applications','invites','memberVotes'])assert(!(key in result.data));
 assert.equal((await c.call('workspace')).status,401);assert.equal((await c.call('workspace',{type:'message',id:'alex',text:'intrusion'})).status,401);
 assert.equal((await c.call('admin')).status,403);assert.equal((await c.call('admin',{email:'someone@example.test',status:'reviewed'})).status,403);
 assert.equal((await c.call('circle',{type:'message',id:'alex',text:'intrusion'})).status,403);
});
test('cross-member IDs, injected metadata and wrong tab context grant no access',async()=>{
 const a=await invitation();const b=await invitation('member-b@example.test');const c=client();await enroll(c,a.invite);
 assert.equal((await c.call('circle',undefined,{query:'?invite='+b.invite.id})).status,401);
 assert.equal((await c.call('auth',{type:'select',inviteId:b.invite.id})).status,403);
 assert.equal((await c.call('circle',{type:'vote',id:'sam',yes:true,note:'',inviteId:b.invite.id})).status,403);
 assert.equal((await c.call('circle',{type:'vote',id:'sam',yes:true,note:''},{headers:{'x-circle-context':b.invite.id}})).status,409);
 assert.equal((await b.member.call('workspace')).data.circleVotes.sam,undefined);
});
test('five wrong invitation attempts lock the code; concurrent claims produce only one proof',async()=>{
 const {invite}=await invitation();const c=client();for(let i=0;i<5;i++)assert.equal((await c.call('circle',{type:'verify',id:invite.id,code:'000000'})).status,400);
 assert.equal((await c.call('circle',{type:'verify',id:invite.id,code:invite.code})).status,400);
 const second=await invitation('member-b@example.test');const results=await Promise.all([client(),client()].map(x=>x.call('circle',{type:'verify',id:second.invite.id,code:second.invite.code})));
 assert.equal(results.filter(r=>r.status===200).length,1);
});
test('unregistered expiry blocks signup; registered expiry allows returning login; reset revokes access',async()=>{
 const {member,invite}=await invitation();const c=client();await enroll(c,invite);
 const row=await rt.db.prepare('SELECT data FROM workspaces WHERE owner=?').bind('member-a@example.test').first();const state=JSON.parse(row.data);state.invites[0].expires=1;
 await rt.db.prepare('UPDATE workspaces SET data=? WHERE owner=?').bind(JSON.stringify(state),'member-a@example.test').run();
 assert.equal((await c.call('circle')).status,200);assert.equal((await c.call('circle',{type:'vote',id:'sam',yes:true,note:''})).status,200);
 await member.call('workspace',{type:'reset'});assert.equal((await c.call('circle')).status,401);assert.equal((await login(client(),'friend@example.test')).status,403);
});
test('multiple circles require explicit selection and preserve account isolation',async()=>{
 const a=await invitation();const b=await invitation('member-b@example.test');await enroll(client(),a.invite);await enroll(client(),b.invite);
 const c=client();const result=await login(c,'friend@example.test');assert.equal(result.status,200);assert.equal(result.data.choices.length,2);assert(!JSON.stringify(result.data).includes('member-a@example.test'));
 assert.equal((await c.call('auth',{type:'select',inviteId:b.invite.id})).data.context,b.invite.id);
 assert.equal((await c.call('circle',{type:'vote',id:'sam',yes:true,note:''})).status,200);assert.equal((await a.member.call('workspace')).data.circleVotes.sam,undefined);
});
test('revoked or mismatched provider identities cannot use saved circle cookies',async()=>{
 const a=await invitation();const b=await invitation('member-b@example.test');const alice=client(),bob=client();await enroll(alice,a.invite);await enroll(bob,b.invite,'other@example.test');
 const mismatch=alice.copy();mismatch.cookies.set('trusted_circle_auth',bob.cookies.get('trusted_circle_auth'));assert.equal((await mismatch.call('circle')).status,401);
 rt.provider.revoke('friend@example.test');assert.equal((await alice.call('circle')).status,401);
});
test('logout invalidates copied cookies for both reads and circle selection',async()=>{
 const {invite}=await invitation();const c=client();await enroll(c,invite);const old=c.copy();await c.call('auth',{type:'logout'});
 assert.equal((await old.call('circle')).status,401);assert.equal((await old.call('auth',{type:'select',inviteId:invite.id})).status,401);
});
test('foreign origins and malformed inputs cannot mutate data',async()=>{
 const {invite}=await invitation();const c=client();await enroll(c,invite);
 for(const route of ['circle','auth'])assert.equal((await c.call(route,route==='auth'?{type:'logout'}:{type:'vote',id:'sam',yes:true,note:''},{headers:{origin:'https://attacker.test'}})).status,403);
 assert.equal((await c.call('circle','{')).status,400);assert.equal((await c.call('auth','x'.repeat(3001))).status,413);
});
test('member swipes require circle approval, duplicate swipes fail, and focus can be disabled',async()=>{
 const member=client('member-a@example.test');assert.equal((await member.call('workspace',{type:'memberVote',id:'sam',yes:true})).status,400);
 assert.equal((await member.call('workspace',{type:'memberVote',id:'oliver',yes:true})).status,200);assert.equal((await member.call('workspace',{type:'memberVote',id:'oliver',yes:true})).status,400);
 await member.call('workspace',{type:'focus',id:'alex'});assert.equal((await member.call('workspace',{type:'memberVote',id:'lucas',yes:true})).status,400);
 assert.equal((await member.call('workspace',{type:'flag',key:'focusMode',enabled:false})).status,403);assert.equal((await member.call('workspace',{type:'focus',id:null})).status,200);
});
test('waitlist validation, duplicate handling and administrator-only review work',async()=>{
 const c=client();assert.equal((await c.call('waitlist',{email:'test@example.test',consent:false})).status,400);
 for(let i=0;i<2;i++)assert.equal((await c.call('waitlist',{email:'test@example.test',consent:true})).status,200);
 const admin=client('admin@example.test');const overview=await admin.call('admin');assert.equal(overview.status,200);assert.equal(overview.data.totals.signups,1);
 assert.equal((await client('other@example.test').call('admin')).status,403);assert.equal((await admin.call('admin',{email:'test@example.test',status:'reviewed'})).status,200);
 assert.equal((await admin.call('admin')).data.waitlist[0].status,'reviewed');
});
test('database errors never expose query parameters or private workspace data',async()=>{
 const {invite}=await invitation();const c=client();await enroll(c,invite);
 const realDb=rt.routes.env.DB;
 rt.routes.env.DB={prepare(){throw Error('PRIVATE_DATABASE_SENTINEL: message contents, keys, SQL parameters')}};
 try{const result=await c.call('circle',{type:'vote',id:'sam',yes:true,note:''});assert.equal(result.status,400);assert(!JSON.stringify(result.data).includes('PRIVATE_DATABASE_SENTINEL'));}finally{rt.routes.env.DB=realDb}
});
test('logout invalidates a pending enrollment proof and copied selection cookies',async()=>{
 const a=await invitation();const b=await invitation('member-b@example.test');await enroll(client(),a.invite);await enroll(client(),b.invite);
 const c=client();await login(c,'friend@example.test');const copied=c.copy();await c.call('auth',{type:'logout'});
 assert.equal((await copied.call('auth',{type:'select',inviteId:a.invite.id})).status,401);
 const pendingInvite=await invitation('member-c@example.test');const pending=client();await pending.call('circle',{type:'verify',id:pendingInvite.invite.id,code:pendingInvite.invite.code});const old=pending.copy();await pending.call('auth',{type:'logout'});
 assert.equal((await old.call('circle')).status,401);
});
test('missing origins and explicit cross-site fetches are rejected',async()=>{
 const {invite}=await invitation();const c=client();await enroll(c,invite);
 assert.equal((await c.call('auth',{type:'logout'},{headers:{origin:''}})).status,403);
 assert.equal((await c.call('auth',{type:'logout'},{headers:{'sec-fetch-site':'cross-site'}})).status,403);
 assert.equal((await c.call('circle')).status,200);
});
test('expired enrollment proof cannot register a new circle account',async()=>{
 const {invite}=await invitation();const c=client();await c.call('circle',{type:'verify',id:invite.id,code:invite.code});
 await rt.db.prepare('UPDATE circle_enrollments SET expires=1').run();
 assert.deepEqual((await c.call('auth',{type:'send',email:'new@example.test'})).data,{sent:true});
 assert.deepEqual(rt.provider.sent,[]);assert.equal(rt.provider.users.size,0);
 assert.equal((await c.call('circle')).status,401);
});
test('concurrent email claims cannot bind one invitation to two accounts',async()=>{
 const {invite}=await invitation();const a=client();await a.call('circle',{type:'verify',id:invite.id,code:invite.code});const b=a.copy();
 await a.call('auth',{type:'send',email:'first@example.test'});await b.call('auth',{type:'send',email:'second@example.test'});
 const results=await Promise.all([[a,'first@example.test'],[b,'second@example.test']].map(([c,email])=>c.call('auth',{type:'confirm',email,token:rt.provider.code(email)})));
 assert.equal(results.filter(r=>r.status===200).length,1);assert.equal(results.filter(r=>r.status===409).length,1);
 assert.equal((await rt.db.prepare('SELECT count(*) AS count FROM circle_memberships').first()).count,1);
});
test('Trusted Circle examples require member sign-in and selections reach only their member',async()=>{
 assert.equal((await client().call('preview',{})).status,401);
 const member=client('member-a@example.test');const before=await member.call('workspace');const preview=await member.call('preview',{});assert.equal(preview.status,200);assert.equal(preview.data.preview,true);
 const circle=member.copy();circle.identity=null;
 assert.equal((await circle.call('circle',{type:'vote',id:'sam',yes:true,note:'A good introduction'})).status,200);
 const after=await member.call('workspace');assert.equal(after.data.circleVotes.sam.yes,true);assert.equal(after.data.circleVotes.sam.by,'Sophie · Sister');assert.deepEqual(after.data.messages,before.data.messages);assert.equal((await client('member-b@example.test').call('workspace')).data.circleVotes.sam,undefined);assert.equal((await circle.call('workspace')).status,401);assert(!('messages' in (await circle.call('circle')).data));
});
test('expired local sessions cannot read profiles or reopen a circle',async()=>{
 const {invite}=await invitation();const c=client();await enroll(c,invite);await rt.db.prepare('UPDATE circle_sessions SET expires=1').run();
 assert.equal((await c.call('circle')).status,401);assert.equal((await c.call('auth',{type:'select',inviteId:invite.id})).status,401);
});

test('member photos survive reload and text edits without granting circle write access',async()=>{
 const {member,invite}=await invitation();const photos=['/images/emma.png','data:image/jpeg;base64,/9j/AA=='];
 assert.equal((await member.call('workspace',{type:'profilePhotos',photos})).status,200);
 const fresh=client('member-a@example.test');assert.deepEqual((await fresh.call('workspace')).data.profile.photos,photos);
 assert.equal((await fresh.call('workspace',{type:'profile',profile:{name:'Emma',age:29,city:'Amsterdam',bio:'Updated profile'}})).status,200);
 assert.deepEqual((await fresh.call('workspace')).data.profile.photos,photos);
 assert.equal((await client('member-b@example.test').call('workspace')).data.profile.photos,undefined);
 const circle=client();await enroll(circle,invite);assert.equal((await circle.call('workspace',{type:'profilePhotos',photos})).status,401);assert.equal((await circle.call('circle',{type:'profilePhotos',photos})).status,403);
 assert.equal((await member.call('workspace',{type:'profilePhotos',photos:['data:image/svg+xml;base64,AAAA']})).status,400);
});

test('each example Trusted Circle member retains individual progress in the member workspace',async()=>{
 const member=client('member-a@example.test');const before=(await member.call('workspace')).data;
 for(const [persona,name] of [['sophie','Sophie'],['maya','Maya'],['david','David'],['nina','Nina']]){
  const response=await member.call('preview',{persona});assert.equal(response.status,200);assert.equal(response.data.participant.name,name);assert.equal(response.data.candidates.length,8);
  const circle=member.copy();circle.identity=null;assert.equal((await circle.call('circle',{type:'vote',id:'sam',yes:true,note:'A thoughtful introduction'})).status,200);
 }
 assert.equal((await member.call('workspace')).data.circleVotes.sam.by,'Nina · Friend');const reopened=await member.call('preview',{persona:'sophie'});assert.equal(reopened.data.reviewedCount,1);assert(!reopened.data.candidates.some(p=>p.id==='sam'));assert.deepEqual((await member.call('workspace')).data.messages,before.messages);
 assert.equal((await member.call('preview',{persona:'unknown'})).status,400);
});

test('member preferences and read receipts persist; only admins can change product flags',async()=>{
 const m=client('member-a@example.test');assert.equal((await m.call('workspace',{type:'preferences',minAge:28,maxAge:36,gender:'men'})).status,200);
 assert.deepEqual((await m.call('workspace')).data.preferences,{minAge:28,maxAge:36,gender:'men'});
 assert.equal((await m.call('workspace',{type:'preferences',minAge:40,maxAge:20,gender:'men'})).status,400);
 const read=await m.call('workspace',{type:'readMessages',id:'alex'});assert.equal(read.status,200);assert(read.data.readAt.alex>0);
 assert.equal((await m.call('workspace',{type:'readMessages',id:'sam'})).status,400);
 assert.equal((await m.call('workspace',{type:'flag',key:'chat',enabled:false})).status,403);
 assert.equal((await client('admin@example.test').call('workspace',{type:'flag',key:'chat',enabled:false})).status,200);
});
test('verified circle can sponsor test Premium only for its own member and cannot change member preferences',async()=>{
 const {member,invite}=await invitation();const c=client();assert.equal((await c.call('circle',{type:'premiumPreview',active:true})).status,401);await enroll(c,invite);
 const premium=await c.call('circle',{type:'premiumPreview',active:true});assert.equal(premium.status,200);assert.equal(premium.data.premium,true);
 const s=(await member.call('workspace')).data;assert.equal(s.premium.source,'Test friend');assert.equal(s.premium.active,true);
 assert.equal((await client('member-b@example.test').call('workspace')).data.premium,undefined);
 assert.equal((await c.call('circle',{type:'preferences',minAge:18,maxAge:100,gender:'everyone'})).status,403);
 assert.equal((await member.call('workspace',{type:'circlePremium',active:true,inviteId:invite.id})).status,403);
});


test('profile identity is immutable and cities are constrained by the API',async()=>{
 const m=client('member-a@example.test');const profile=(await m.call('workspace')).data.profile;
 for(const change of [{name:'Changed'},{age:40},{city:'Paris'}])assert.equal((await m.call('workspace',{type:'profile',profile:{...profile,...change}})).status,400);
 for(const city of ['Amsterdam','Utrecht','Elsewhere'])assert.equal((await m.call('workspace',{type:'profile',profile:{...profile,city}})).status,200);
 assert.equal((await m.call('workspace',{type:'exampleCircle',persona:'fake',name:'Fake',relation:'Friend'})).status,403);
});
test('story seen state persists privately and rejects unavailable stories',async()=>{
 const m=client('member-a@example.test');const seen=await m.call('workspace',{type:'storySeen',id:'example-story'});assert.equal(seen.status,200);assert(seen.data.seenStories['example-story']>0);
 assert((await client('member-a@example.test').call('workspace')).data.seenStories['example-story']>0);
 assert.equal((await m.call('workspace',{type:'storySeen',id:'unknown'})).status,400);
 await m.call('preview',{});const c=m.copy();c.identity=null;const projection=(await c.call('circle')).data;assert(!('seenStories' in projection));assert(!('stories' in projection));assert.equal((await c.call('circle',{type:'storySeen',id:'example-story'})).status,403);
 await m.call('workspace',{type:'focus',id:'noah'});assert.equal((await m.call('workspace',{type:'storySeen',id:'example-story'})).status,400);
});

test('Maya, David and Nina introductions reach member swiping and reciprocal example likes open private chats',async()=>{
 for(const persona of ['maya','david','nina']){
  const member=client(`${persona}@example.test`);await member.call('preview',{persona});const circle=member.copy();circle.identity=null;
  assert.equal((await circle.call('circle',{type:'vote',id:'sam',yes:true,note:'A thoughtful fit'})).status,200);
  let s=(await member.call('workspace')).data;assert.equal(s.circleVotes.sam.yes,true);assert.equal(s.memberVotes.sam,undefined);
  assert.equal((await circle.call('circle',{type:'examplePeer',id:'sam',step:'like'})).status,403);
  await member.call('workspace',{type:'memberVote',id:'sam',yes:true});assert(!(await member.call('workspace')).data.matches.includes('sam'));
  assert.equal((await member.call('workspace',{type:'examplePeer',id:'sam',step:'like'})).status,400);
  await member.call('workspace',{type:'examplePeer',id:'sam',step:'circleApprove'});await member.call('workspace',{type:'examplePeer',id:'sam',step:'like'});
  s=(await member.call('workspace')).data;assert(s.matches.includes('sam'));assert(s.matchCreatedAt.sam>0);
  assert.equal((await member.call('workspace',{type:'message',id:'sam',text:'Hello Sam'})).status,200);
  assert.equal((await member.call('workspace',{type:'examplePeer',id:'sam',step:'message'})).status,200);
  assert(!(await circle.call('circle')).data.messages);assert(!(await client('different@example.test').call('workspace')).data.matches.includes('sam'));
 }
});

test('unmatching blocks stale messages, stories and rematching; reporting is private and survives reset',async()=>{
 const {member,invite}=await invitation();const other=client('member-b@example.test'),circle=client();await enroll(circle,invite);
 const report={type:'reportMatch',id:'alex',reason:'Harassment or threats',details:'REPORT_PRIVATE_SENTINEL <script>test</script>'};
 assert.equal((await client().call('workspace',report)).status,401);
 assert.equal((await circle.call('circle',report)).status,403);
 assert.equal((await member.call('workspace',report,{headers:{origin:'https://foreign.test'}})).status,403);
 assert.equal((await member.call('workspace',{...report,owner:'member-b@example.test'})).status,400);
 assert.equal((await member.call('workspace',{...report,id:'not-my-match'})).status,400);
 await member.call('workspace',{type:'focus',id:'alex'});
 const row=await rt.db.prepare('SELECT data FROM workspaces WHERE owner=?').bind('member-a@example.test').first();const paused=JSON.parse(row.data);paused.flags.chat=false;paused.flags.matchStories=false;await rt.db.prepare('UPDATE workspaces SET data=? WHERE owner=?').bind(JSON.stringify(paused),'member-a@example.test').run();
 const reported=await member.call('workspace',report);assert.equal(reported.status,200);
 assert(!reported.data.matches.includes('alex'));assert.equal(reported.data.focus,null);assert.equal(reported.data.messages.alex,undefined);assert(reported.data.removedMatches.alex);
 assert.equal(reported.data.reports.length,1);
 for(const a of [{type:'message',id:'alex',text:'stale'},{type:'examplePeer',id:'alex',step:'like'},{type:'examplePeer',id:'alex',step:'message'},{type:'memberVote',id:'alex',yes:true},{type:'storySeen',id:'example-story'}])assert.equal((await member.call('workspace',a)).status,400);
 assert.equal((await member.call('workspace',report)).status,400);
 const projected=await circle.call('circle');assert(!JSON.stringify(projected.data).includes('REPORT_PRIVATE_SENTINEL'));assert(!('reports' in projected.data));assert(!('removedMatches' in projected.data));
 assert.equal((await other.call('admin')).status,403);const otherState=await other.call('workspace');assert.equal(otherState.data.reports,undefined);assert(otherState.data.matches.includes('alex'));
 const admin=client('admin@example.test');const overview=await admin.call('admin');assert.equal(overview.status,200);assert.equal(overview.data.reports.length,1);assert.equal(overview.data.reports[0].reporter,'member-a@example.test');assert(!('messages' in overview.data.reports[0]));
 const reset=await member.call('workspace',{type:'reset'});assert.equal(reset.data.reports.length,1);assert(!reset.data.matches.includes('alex'));assert.equal((await member.call('workspace',{type:'examplePeer',id:'alex',step:'like'})).status,400);
 const removed=await member.call('workspace',{type:'unmatch',id:'noah'});assert.equal(removed.status,200);assert(!removed.data.matches.includes('noah'));assert.equal(removed.data.reports.length,1);
 assert.equal((await member.call('workspace',{type:'message',id:'noah',text:'after unmatch'})).status,400);
 assert.equal((await admin.call('admin',{email:'member-a@example.test',status:'reviewed'},{headers:{'sec-fetch-site':'cross-site'}})).status,403);
});

test('expired unused invitations disappear and release a slot without revoking a registered circle',async()=>{
 const {member,invite}=await invitation();const circle=client();await enroll(circle,invite);
 for(let i=0;i<9;i++)assert.equal((await member.call('workspace',{type:'invite',name:'Pending '+i,relation:'Friend'})).status,200);
 const row=await rt.db.prepare('SELECT data FROM workspaces WHERE owner=?').bind('member-a@example.test').first();const state=JSON.parse(row.data);state.invites.forEach(i=>i.expires=Date.now()-1);
 await rt.db.prepare('UPDATE workspaces SET data=? WHERE owner=?').bind(JSON.stringify(state),'member-a@example.test').run();
 const current=await member.call('workspace');assert.equal(current.data.invites.length,1);assert.equal(current.data.invites[0].id,invite.id);assert.equal(current.data.invites[0].code,'');
 assert.equal((await circle.call('circle')).status,200);
 const fresh=await member.call('workspace',{type:'invite',name:'New friend',relation:'Friend'});assert.equal(fresh.status,200);assert.equal(fresh.data.invites.length,2);
 const persisted=await rt.db.prepare('SELECT data FROM workspaces WHERE owner=?').bind('member-a@example.test').first();assert.equal(JSON.parse(persisted.data).invites.length,2);
});
function from(network){const c=client();c.network=network;return c}
async function registered(email='friend@example.test'){const {invite}=await invitation();await enroll(client(),invite,email);rt.provider.sent=[];rt.provider.verified=[]}
const answer=({status,data,headers})=>({status,data,headers:[...headers]});
const later=seconds=>rt.db.prepare('UPDATE sign_in_attempts SET expires=expires-?').bind(seconds*1000).run();
test('asking for a sign-in code gets the same answer for every address, whatever happens to the email',async()=>{
 await registered();const ask=email=>client().call('auth',{type:'send',email});const errors=[];const original=console.error;console.error=(...x)=>errors.push(x.join(' '));
 try{
  const known=answer(await ask('friend@example.test'));assert.deepEqual(known.data,{sent:true});assert.equal(known.status,200);
  assert.deepEqual(answer(await ask('stranger@example.test')),known);
  for(const failure of [{status:429,code:'over_email_send_rate_limit'},{status:400,code:'email_address_not_authorized'},{status:500,code:'unexpected_failure'}]){await later(70);rt.provider.failure=failure;assert.deepEqual(answer(await ask('friend@example.test')),known)}
 }finally{console.error=original}
 assert.deepEqual(rt.provider.sent,['friend@example.test']);assert(!rt.provider.users.has('stranger@example.test'));
 assert.equal(errors.length,3);assert(errors.every(line=>!line.includes('@')));
});
test('an invited friend is told why a code could not be sent',async()=>{
 const {invite}=await invitation();const c=client();await c.call('circle',{type:'verify',id:invite.id,code:invite.code});
 for(const [failure,status] of [[{status:429,code:'over_email_send_rate_limit'},429],[{status:400,code:'email_address_not_authorized'},503],[{status:500,code:'unexpected_failure'},400]]){await later(70);rt.provider.failure=failure;assert.equal((await c.call('auth',{type:'send',email:'friend@example.test'})).status,status)}
});
test('a second request does not show an invited visitor which addresses have an account',async()=>{
 await registered();rt.provider.interval=60000;const seen=[];
 for(const [email,member] of [['friend@example.test','member-b@example.test'],['stranger@example.test','member-c@example.test']]){
  const {invite}=await invitation(member);const c=client();await c.call('circle',{type:'verify',id:invite.id,code:invite.code});
  await client().call('auth',{type:'send',email});const {status,data}=await c.call('auth',{type:'send',email});seen.push({status,data});
 }
 assert.deepEqual(seen[0],{status:429,data:{error:'You can request another code for this address in 70 seconds.'}});assert.deepEqual(seen[1],seen[0]);
});
test('the answer to a sign-in request does not wait for the email provider',{timeout:10000},async()=>{
 await registered();let open;rt.provider.gate=new Promise(resolve=>{open=resolve});
 for(const email of ['friend@example.test','stranger@example.test'])assert.deepEqual((await client().call('auth',{type:'send',email},{background:true})).data,{sent:true});
 assert.deepEqual(rt.provider.sent,[]);open();await rt.routes.settled();assert.deepEqual(rt.provider.sent,['friend@example.test']);
});
test('a wrong code gets the same answer with and without an account',async()=>{
 await registered();await client().call('auth',{type:'send',email:'friend@example.test'});
 const tryCode=email=>client().call('auth',{type:'confirm',email,token:'000000'});const known=answer(await tryCode('friend@example.test'));
 assert.equal(known.status,400);assert.deepEqual(answer(await tryCode('stranger@example.test')),known);
});
test('one network can request twenty codes in fifteen minutes; other networks are not affected',async()=>{
 const results=await Promise.all(Array.from({length:21},(_,i)=>from('203.0.113.7').call('auth',{type:'send',email:`person-${i}@example.test`})));
 assert.equal(results.filter(r=>r.status===200).length,20);const refused=results.find(r=>r.status===429);
 assert.match(refused.data.error,/from your network\. Try again in 15 minutes\./);assert(Number(refused.headers.get('retry-after'))>890&&Number(refused.headers.get('retry-after'))<=900);
 assert.equal((await from('203.0.113.8').call('auth',{type:'send',email:'person-1@example.test'})).status,200);
});
test('an address gets one code in 70 seconds and five in fifteen minutes; more requests look the same, and an invited friend is told',async()=>{
 await registered();const ask=network=>from(network).call('auth',{type:'send',email:'friend@example.test'});const first=answer(await ask('203.0.113.1'));
 for(let i=2;i<=8;i++)assert.deepEqual(answer(await ask('203.0.113.'+i)),first);assert.equal(rt.provider.sent.length,1);
 for(let i=2;i<=8;i++){await later(70);assert.deepEqual(answer(await ask('203.0.113.'+i)),first)}assert.equal(rt.provider.sent.length,5);await later(70);
 const {invite}=await invitation('member-b@example.test');const invited=client();await invited.call('circle',{type:'verify',id:invite.id,code:invite.code});
 const told=await invited.call('auth',{type:'send',email:'friend@example.test'});assert.equal(told.status,429);assert.match(told.data.error,/another code for this address in [5-7] minutes/);
 // The newest code still works, and signing in lifts the limit.
 assert.equal((await from('203.0.113.9').call('auth',{type:'confirm',email:'friend@example.test',token:rt.provider.code('friend@example.test')})).status,200);
 await ask('203.0.113.1');assert.equal(rt.provider.sent.length,6);
});
test('ten wrong codes stop a network, but not the owner of the address on another network',async()=>{
 await registered();await from('203.0.113.1').call('auth',{type:'send',email:'friend@example.test'});
 const guess=()=>from('2001:db8:1:2:'+Math.random().toString(16).slice(2,6)+'::1').call('auth',{type:'confirm',email:'friend@example.test',token:'000000'});
 const results=await Promise.all(Array.from({length:30},guess));assert.equal(results.filter(r=>r.status===400).length,10);assert.equal(results.filter(r=>r.status===429).length,20);
 // The provider simulation blocks a code after five wrong tries; ask for a new one.
 await later(70);await from('203.0.113.1').call('auth',{type:'send',email:'friend@example.test'});const right={type:'confirm',email:'friend@example.test',token:rt.provider.code('friend@example.test')};
 assert.equal((await from('2001:db8:1:2::9').call('auth',right)).status,429);assert.equal((await from('203.0.113.1').call('auth',right)).status,200);
});
test('twenty-five wrong codes from several networks stop an address for an hour, with the answer of a wrong code',async()=>{
 await registered();const attempt=(network,token)=>from(network).call('auth',{type:'confirm',email:'friend@example.test',token});const wrong=answer(await attempt('198.51.100.1','000000'));
 for(let i=1;i<25;i++)await attempt('198.51.100.'+(1+i%5),'000000');assert.equal(rt.provider.verified.length,25);
 await client().call('auth',{type:'send',email:'friend@example.test'});const code=rt.provider.code('friend@example.test');
 assert.deepEqual(answer(await attempt('203.0.113.1',code)),wrong);assert.equal(rt.provider.verified.length,25);
 await later(3600);assert.equal((await attempt('203.0.113.1',code)).status,200);
});
test('right codes do not use up the attempts of a network',async()=>{
 await registered();const c=from('203.0.113.7');for(let i=0;i<12;i++)assert.equal((await login(c,'friend@example.test')).status,200);
});
test('attempts are kept without the address or the network, and expired ones are removed',async()=>{
 await from('203.0.113.7').call('auth',{type:'send',email:'friend@example.test'});await from('203.0.113.7').call('auth',{type:'confirm',email:'friend@example.test',token:'000000'});
 const rows=async()=>(await rt.db.prepare('SELECT * FROM sign_in_attempts').all()).results;const before=await rows();assert.equal(before.length,5);
 assert(before.every(r=>/^[0-9a-f]{64}$/.test(r.key)&&r.count===1&&r.expires<=Date.now()+3600000));
 await rt.db.prepare('UPDATE sign_in_attempts SET expires=1').run();await client().call('auth',{type:'send',email:'other@example.test'});assert.equal((await rows()).length,2);
});
