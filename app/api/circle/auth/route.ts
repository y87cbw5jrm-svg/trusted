import {readBoundedBody} from '@/lib/request-body';
import {BodyTooLargeError,publicErrorMessage} from '@/lib/public-error';
import {z} from 'zod';
import {after} from 'next/server';
import {eq} from 'drizzle-orm';
import {getDb} from '@/db';
import {circleEnrollments,circleMemberships,circleSessions} from '@/db/schema';
import {circleAuth,cookie,setCookie} from '@/lib/circle-auth';
import {hashToken} from '@/lib/circle-access';
import {createCircleSession,createCircleSelectionSession,readCircleIdentity} from '@/lib/circle-server';
import {apiJson,validOrigin,stateFor} from '@/lib/workspace-server';
import {countAttempt,clearAttempts} from '@/lib/sign-in-limits';
const email=z.string().email().max(254).transform(s=>s.trim().toLowerCase());
const input=z.discriminatedUnion('type',[
 z.object({type:z.literal('send'),email}).strict(),
 z.object({type:z.literal('confirm'),email,token:z.string().regex(/^\d{6,10}$/)}).strict(),
 z.object({type:z.literal('select'),inviteId:z.string().uuid()}).strict(),
 z.object({type:z.literal('logout')}).strict()
]);
async function pending(req:Request){const token=cookie(req,'trusted_circle_enroll');if(!token)return null;const [row]=await getDb().select().from(circleEnrollments).where(eq(circleEnrollments.tokenHash,await hashToken(token)));if(!row||row.expires<=Date.now())return null;const {state}=await stateFor(row.owner);return state.flags.circleInvites&&state.invites.some(i=>i.id===row.inviteId&&i.verified)?row:null}
function tooMany(message:string,wait:number){
 const time=wait<120000?`${Math.ceil(wait/10000)*10} seconds`:`${Math.ceil(wait/60000)} minutes`;const response=apiJson({error:`${message} ${time}.`},429);
 response.headers.set('Retry-After',String(Math.ceil(wait/1000)));return response;
}
export async function POST(req:Request){
 if(!validOrigin(req))return apiJson({error:'Request origin was not accepted.'},403);
 try{
 const raw=await readBoundedBody(req,3000);if(raw.length>3000)return apiJson({error:'The request is too large.'},413);
 const a=input.parse(JSON.parse(raw));const db=getDb();
 if(a.type==='logout'){
  const token=cookie(req,'trusted_circle');if(token)await db.delete(circleSessions).where(eq(circleSessions.tokenHash,await hashToken(token)));
  const enrollmentToken=cookie(req,'trusted_circle_enroll');if(enrollmentToken)await db.delete(circleEnrollments).where(eq(circleEnrollments.tokenHash,await hashToken(enrollmentToken)));
  const response=apiJson({signedOut:true});for(const name of ['trusted_circle','trusted_circle_auth','trusted_circle_enroll'])setCookie(response,name,'',0);return response;
 }
 const auth=circleAuth();const enrollment=await pending(req);
 if(a.type==='send'){
  const wait=await countAttempt(req,'send',a.email);
  if(wait.network)return tooMany('Too many codes were requested from your network. Try again in',wait.network);
  const send=()=>auth.auth.signInWithOtp({email:a.email,options:{shouldCreateUser:!!enrollment}});
  if(!enrollment){
   // Everyone gets the same answer at the same moment. Whether an account exists and an email went out only shows in the inbox.
   after(async()=>{if(wait.address)return;const {error}=await send();if(error&&error.code!=='otp_disabled')console.error('Sign-in email could not be sent',error.code||error.status)});
   return apiJson({sent:true});
  }
  if(wait.address)return tooMany('You can request another code for this address in',wait.address);
  const {error}=await send();
  if(error){if(error.status===429)return apiJson({error:'Please wait a minute before requesting another email.'},429);if(error.code==='email_address_not_authorized')return apiJson({error:'Email delivery is not ready for invited friends yet. Please ask the member to contact support.'},503);return apiJson({error:'We could not send a code. Check your email address and try again shortly.'},400)}
  return apiJson({sent:true});
 }
 let accessToken:string|undefined;let expiresAt=0;
 if(a.type==='select'){const verified=await readCircleIdentity(req);if(!verified)return apiJson({error:'Sign in with your email to continue.'},401);accessToken=verified.identity.accessToken;expiresAt=verified.identity.expiresAt;}
 if(a.type==='confirm'){
  const wait=await countAttempt(req,'confirm',a.email);
  if(wait.network)return tooMany('Too many wrong codes from your network. Try again in',wait.network);
  const result=wait.address?null:await auth.auth.verifyOtp({email:a.email,token:a.token,type:'email'});
  const session=result?.data.session;
  if(!session)return apiJson({error:'That code is wrong or has expired. Request a new one. After too many tries you have to wait up to an hour.'},400);
  await clearAttempts(req,a.email);
  accessToken=session.access_token;expiresAt=(session.expires_at||0)*1000;
 }
 if(!accessToken)return apiJson({error:'Sign in with your email to continue.'},401);
 const {data,error}=await auth.auth.getUser(accessToken);
 if(error||!data.user?.email_confirmed_at)return apiJson({error:'Verify your email to continue.'},401);
 const userId=data.user.id;
 if(a.type==='confirm'&&enrollment){
  // The invitation PK makes claiming atomic. Client metadata cannot grant membership.
  await db.insert(circleMemberships).values({inviteId:enrollment.inviteId,owner:enrollment.owner,authUserId:userId,createdAt:Date.now()}).onConflictDoNothing();
  const [claimed]=await db.select().from(circleMemberships).where(eq(circleMemberships.inviteId,enrollment.inviteId));
  if(claimed?.authUserId!==userId)return apiJson({error:'This invitation has already been registered.'},409);
  await db.delete(circleEnrollments).where(eq(circleEnrollments.tokenHash,enrollment.tokenHash));
 }
 const memberships=await db.select().from(circleMemberships).where(eq(circleMemberships.authUserId,userId));
 const choices=[];
 for(const m of memberships){const {state}=await stateFor(m.owner);if(state.invites.some(i=>i.id===m.inviteId&&i.verified))choices.push({...m,name:state.profile.name})}
 const selected=a.type==='select'?choices.find(m=>m.inviteId===a.inviteId):enrollment?choices.find(m=>m.inviteId===enrollment.inviteId):choices.length===1?choices[0]:undefined;
 if(selected){const response=await createCircleSession(selected.owner,selected.inviteId,false,{id:userId,accessToken,expiresAt},req);setCookie(response,'trusted_circle_enroll','',0);return response}
 if(!choices.length)return apiJson({error:'No circle is linked to this email yet. Open your invitation link and verify its code first.'},403);
 if(a.type==='select')return apiJson({error:'This circle is not linked to your account.'},403);
 return await createCircleSelectionSession(choices.map(m=>({inviteId:m.inviteId,name:m.name})),{id:userId,accessToken,expiresAt},req);
 }catch(e){return apiJson({error:e instanceof z.ZodError?'Check your email and code.':publicErrorMessage(e,'Unable to sign in. Please try again.')},e instanceof BodyTooLargeError?413:400)}
}
