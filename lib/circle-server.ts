import {PublicError} from './public-error.ts';
import {getDb} from '@/db';
import {circleSessions,circleMemberships} from '@/db/schema';
import {and,eq} from 'drizzle-orm';
import {hashToken,circleProjection} from './circle-access';
import {stateFor,apiJson} from './workspace-server';
import {circleAuth,cookie,setCookie} from './circle-auth';
type Identity={id:string;accessToken:string;expiresAt:number};
async function storedSession(req:Request){
 const token=cookie(req,'trusted_circle');if(!token)return null;
 const [session]=await getDb().select().from(circleSessions).where(eq(circleSessions.tokenHash,await hashToken(token)));
 return session&&session.expires>Date.now()?session:null;
}
/** Auth tokens alone cannot resurrect a logged-out local session. */
export async function readCircleIdentity(req:Request){
 const session=await storedSession(req);const accessToken=cookie(req,'trusted_circle_auth');
 if(!session||session.preview||!session.authUserId||!accessToken)return null;
 const {data,error}=await circleAuth().auth.getUser(accessToken);
 if(error||!data.user?.email_confirmed_at||data.user.id!==session.authUserId)return null;
 return {session,identity:{id:data.user.id,accessToken,expiresAt:session.expires}};
}
async function issueSession(response:Response,owner:string,inviteId:string,preview:boolean,identity?:Identity,req?:Request){
 const expires=identity?Math.min(identity.expiresAt,Date.now()+3600000):Date.now()+86400000;
 if(expires<=Date.now())throw new PublicError('Sign in again to continue.');
 const token=crypto.randomUUID()+crypto.randomUUID();
 await getDb().insert(circleSessions).values({tokenHash:await hashToken(token),owner,inviteId,expires,preview,authUserId:identity?.id});
 // Rotate the browser's previous proof when signing in or switching circles.
 const previous=req&&cookie(req,'trusted_circle');if(previous)await getDb().delete(circleSessions).where(eq(circleSessions.tokenHash,await hashToken(previous)));
 const ttl=Math.max(0,Math.floor((expires-Date.now())/1000));setCookie(response,'trusted_circle',token,ttl);
 if(identity)setCookie(response,'trusted_circle_auth',identity.accessToken,ttl);
 return response;
}
export async function createCircleSelectionSession(choices:{inviteId:string;name:string}[],identity:Identity,req:Request){
 // An unselected account session cannot read profiles; selecting requires membership.
 return issueSession(apiJson({choices}),'','',false,identity,req);
}
export async function createCircleSession(owner:string,inviteId:string,preview=false,identity?:Identity,req?:Request){
 if(!preview&&!identity)throw new PublicError('Sign in with your email to open your circle.');
 const {state}=await stateFor(owner);
 return issueSession(apiJson(circleProjection(state,inviteId,preview,!!identity)),owner,inviteId,preview,identity,req);
}
export async function readCircleSession(req:Request){
 const session=await storedSession(req);if(!session||!session.owner||!session.inviteId)return null;
 const {state}=await stateFor(session.owner);const invitation=state.invites.find(i=>i.id===session.inviteId);
 if(!invitation?.verified)return null;
 if(session.preview){if(invitation.expires<=Date.now())return null;return {session,state}}
 const verified=await readCircleIdentity(req);if(!verified)return null;
 const [membership]=await getDb().select().from(circleMemberships).where(and(eq(circleMemberships.inviteId,session.inviteId),eq(circleMemberships.owner,session.owner),eq(circleMemberships.authUserId,verified.identity.id)));
 return membership?{session,state}:null;
}
