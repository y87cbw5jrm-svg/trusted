import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,reduce,introductions,visibleMatches,actionSchema,addExampleIntroductions,hasUnread} from '../lib/domain.ts';
test('unapproved candidates never enter the member queue or accept a swipe',()=>{const s=initialState();assert(!introductions(s).some(p=>p.id==='sam'));assert.throws(()=>reduce(s,{type:'memberVote',id:'sam',yes:true}),/circle must/)});
test('verified circle introduction unlocks member selection, unilateral interest does not create chat',()=>{let s=reduce(initialState(),{type:'invite',name:'Anna',relation:'Friend'});const inv=s.invites[0];assert.throws(()=>reduce(s,{type:'circleVote',id:'sam',yes:true,note:'A shared outlook',inviteId:inv.id}),/Verify/);s=reduce(s,{type:'verify',id:inv.id,code:inv.code});s=reduce(s,{type:'circleVote',id:'sam',yes:true,note:'A shared outlook',inviteId:inv.id});assert(introductions(s).some(p=>p.id==='sam'));s=reduce(s,{type:'memberVote',id:'sam',yes:true});assert(!s.matches.includes('sam'));assert.throws(()=>reduce(s,{type:'message',id:'sam',text:'Hello'}),/mutual match/)});
test('mutual interest opens a match once',()=>{let s=reduce(initialState(),{type:'memberVote',id:'oliver',yes:true});assert(s.matches.includes('oliver'));assert.throws(()=>reduce(s,{type:'memberVote',id:'oliver',yes:true}),/already/)});
test('focus pauses swiping and other conversations; disabling the flag restores them',()=>{let s=reduce(initialState(),{type:'focus',id:'alex'});assert.deepEqual(visibleMatches(s),['alex']);assert.deepEqual(introductions(s),[]);assert.throws(()=>reduce(s,{type:'memberVote',id:'oliver',yes:true}),/paused/);assert.throws(()=>reduce(s,{type:'message',id:'noah',text:'Hi'}),/active mutual/);s=reduce(s,{type:'flag',key:'focusMode',enabled:false});assert.equal(s.focus,null);assert.equal(visibleMatches(s).length,2)});
test('feature flags are enforced in server domain actions',()=>{let s=reduce(initialState(),{type:'flag',key:'chat',enabled:false});assert.throws(()=>reduce(s,{type:'message',id:'alex',text:'Hi'}),/unavailable/);s=reduce(s,{type:'flag',key:'circleInvites',enabled:false});assert.throws(()=>reduce(s,{type:'invite',name:'Sophie',relation:'Sibling'}),/unavailable/)});
test('codes expire and stop accepting attempts after five failures',()=>{let s=reduce(initialState(),{type:'invite',name:'Anna',relation:'Friend'});const i=s.invites[0];for(let n=0;n<5;n++)s=reduce(s,{type:'verify',id:i.id,code:'000000'});assert.throws(()=>reduce(s,{type:'verify',id:i.id,code:i.code}),/expired or unavailable/)});
test('application schema rejects underage and missing consent',()=>{assert.equal(actionSchema.safeParse({type:'application',application:{firstName:'A',age:17,consent:false}}).success,false)});
test('expired stories cannot be liked, and paused matches stories are inaccessible for actions',()=>{let s=initialState();s.stories[0].at=Date.now()-86400001;assert.throws(()=>reduce(s,{type:'storyLike',id:'example-story'}),/unavailable/);s=reduce(initialState(),{type:'focus',id:'noah'});assert.throws(()=>reduce(s,{type:'storyLike',id:'example-story'}),/active mutual/)});

test('additional examples reach existing demo workspaces without resetting decisions',()=>{const s=initialState();for(const id of ['lucas','daniel','theo','adam','julian','ben'])delete s.circleVotes[id];s.circleVotes.lucas={yes:false,by:'Friend',note:'Already reviewed'};s.memberVotes.daniel=false;const next=addExampleIntroductions(s);assert(!introductions(next).some(p=>p.id==='lucas'||p.id==='daniel'));assert(introductions(next).some(p=>p.id==='adam'));assert.deepEqual(next.matches,s.matches);assert.deepEqual(next.messages,s.messages);assert.deepEqual(addExampleIntroductions(next),next)});

test('member gallery persists when editing profile text and rejects unsafe or oversized photos',()=>{const photos=['/images/emma.png','data:image/jpeg;base64,/9j/AA=='];const action=actionSchema.parse({type:'profilePhotos',photos});let s=reduce(initialState(),action);s=reduce(s,{type:'profile',profile:{name:'Emma',age:29,city:'Amsterdam',bio:'Updated bio'}});assert.deepEqual(s.profile.photos,photos);for(const invalid of [[],Array(5).fill(photos[0]),['https://example.com/photo.jpg'],['data:image/svg+xml;base64,AAAA'],['data:image/png;base64,'+'A'.repeat(450000)]])assert.equal(actionSchema.safeParse({type:'profilePhotos',photos:invalid}).success,false)});

test('ten member decisions allowed, eleventh blocked, Premium retains approval gate',()=>{
 let s=initialState();s.swipeUsage={day:new Date().toISOString().slice(0,10),member:9,circle:{}};
 s=reduce(s,{type:'memberVote',id:'oliver',yes:false});assert.equal(s.swipeUsage.member,10);
 assert.throws(()=>reduce(s,{type:'memberVote',id:'julian',yes:true}),/10 free swipes/);
 s=reduce(s,{type:'premiumPreview',active:true});s=reduce(s,{type:'memberVote',id:'julian',yes:true});assert(s.matches.includes('julian'));
 assert.throws(()=>reduce(s,{type:'memberVote',id:'sam',yes:true}),/circle must/);
});
test('circle quota counts likes per person, allows passes after ten, and resets daily',()=>{
 let s=reduce(initialState(),{type:'invite',name:'Anna',relation:'Friend'});let i=s.invites[0];s=reduce(s,{type:'verify',id:i.id,code:i.code});
 s=reduce(s,{type:'invite',name:'Ben',relation:'Sibling'});const j=s.invites.find(x=>x.id!==i.id);s=reduce(s,{type:'verify',id:j.id,code:j.code});
 s.swipeUsage={day:new Date().toISOString().slice(0,10),member:0,circle:{},circleLikes:{[i.id]:9}};
 s=reduce(s,{type:'circleVote',id:'oliver',yes:true,note:'A good fit',inviteId:i.id});assert.equal(s.swipeUsage.circleLikes[i.id],10);
 assert.throws(()=>reduce(s,{type:'circleVote',id:'sam',yes:true,note:'Good fit',inviteId:i.id}),/10 free likes/);
 s=reduce(s,{type:'circleVote',id:'sam',yes:false,note:'',inviteId:i.id});assert.equal(s.swipeUsage.circleLikes[i.id],10);
 s=reduce(s,{type:'circleVote',id:'sam',yes:true,note:'Good fit',inviteId:j.id});assert.equal(s.swipeUsage.circleLikes[j.id],1);
 s.swipeUsage.day='2000-01-01';s=reduce(s,{type:'circleVote',id:'lucas',yes:true,note:'Good fit',inviteId:i.id});assert.equal(s.swipeUsage.circleLikes[i.id],1);
});

test('a new empty chat is unread until opened; either ordering of mutual likes opens one match',()=>{
 let s=initialState();s.circleVotes.sam={yes:true,by:'Maya',note:''};s=reduce(s,{type:'memberVote',id:'sam',yes:true});assert(!s.matches.includes('sam'));
 assert.throws(()=>reduce(s,{type:'examplePeer',id:'sam',step:'like'}),/Trusted Circle/);
 s=reduce(s,{type:'examplePeer',id:'sam',step:'circleApprove'});assert(!s.matches.includes('sam'));
 s=reduce(s,{type:'examplePeer',id:'sam',step:'like'});assert.equal(s.matches.filter(x=>x==='sam').length,1);assert(hasUnread(s,'sam'));assert.equal(visibleMatches(s)[0],'sam');
 s=reduce(s,{type:'readMessages',id:'sam'});assert(!hasUnread(s,'sam'));
 s=reduce(s,{type:'examplePeer',id:'sam',step:'message'});assert(hasUnread(s,'sam'));
 s=reduce(s,{type:'readMessages',id:'sam'});assert(!hasUnread(s,'sam'));
 let before=initialState();before.circleVotes.sam={yes:true,by:'David',note:''};before=reduce(before,{type:'examplePeer',id:'sam',step:'circleApprove'});before=reduce(before,{type:'examplePeer',id:'sam',step:'like'});assert(!before.matches.includes('sam'));before=reduce(before,{type:'memberVote',id:'sam',yes:true});assert(hasUnread(before,'sam'));
});
