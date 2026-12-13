import {PublicError} from './public-error.ts';
import {z} from 'zod';
import {people} from './domain.ts';
import type {State} from './domain.ts';
export const circleInput=z.discriminatedUnion('type',[
 z.object({type:z.literal('premiumPreview'),active:z.boolean()}).strict(),
 z.object({type:z.literal('verify'),id:z.string().uuid(),code:z.string().regex(/^\d{6}$/)}).strict(),
 z.object({type:z.literal('vote'),id:z.string().min(1).max(100),yes:z.boolean(),note:z.string().max(500)}).strict()
]);
/** Deliberate allowlist. Never return workspace state to a circle client. */
export function circleProjection(state:State,inviteId:string,preview=false,registered=false){
 const invitation=state.invites.find(i=>i.id===inviteId);
 if(!invitation||(!registered&&invitation.expires<=Date.now()))throw new PublicError('This invitation has expired. Ask for a new link.');
 const reviewed=invitation.reviewed||[];const remaining=people.filter(p=>!state.removedMatches?.[p.id]&&!reviewed.includes(p.id)&&state.memberVotes[p.id]===undefined);
 return {
  context:invitation.id,
  premium:!!state.premium?.active&&state.premium.expires>Date.now(),
  member:{name:state.profile.name,age:state.profile.age,city:state.profile.city,bio:state.profile.bio,photo:'/images/emma.png'},
  participant:{name:invitation.name,relation:invitation.relation},
  enabled:state.flags.circleInvites,
  candidates:state.flags.circleInvites?remaining.map(({likedYou,...p})=>p):[],
  reviewedCount:reviewed.length,total:reviewed.length+remaining.length,preview
 };
}
export type CircleView=ReturnType<typeof circleProjection>;
export function circleAction(inviteId:string,input:unknown){const a=circleInput.parse(input);if(a.type==='premiumPreview')return {type:'circlePremium' as const,inviteId,active:a.active};if(a.type!=='vote')throw new PublicError('Only circle selections are allowed.');return {type:'circleVote' as const,id:a.id,yes:a.yes,note:a.note,inviteId}}
export async function hashToken(value:string){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')}
