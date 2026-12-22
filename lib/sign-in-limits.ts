import {eq,inArray,lte,sql} from 'drizzle-orm';
import {getDb} from '@/db';
import {signInAttempts} from '@/db/schema';
import {hashToken} from './circle-access';
import {visitorNetwork} from './visitor-network';
const SECOND=1000,MINUTE=60*SECOND,HOUR=60*MINUTE;
/**
 * How often a sign-in code may be requested, and entered wrongly. Attempts are counted before the email
 * provider is asked and in the same way for every address, so the limits don't show who has an account.
 * One network gets fewer wrong codes than an address, so nobody can lock someone else out from one network.
 *
 * Supabase refuses a second email within a minute, but only to an address with an account. Our own limit is a
 * little longer and comes first, so that refusal can't tell an invited visitor which addresses have one.
 */
const limits={
 send:{network:{max:20,window:15*MINUTE},address:[{max:1,window:70*SECOND},{max:5,window:15*MINUTE}]},
 confirm:{network:{max:10,window:HOUR},address:[{max:25,window:HOUR}]}
};
type Kind=keyof typeof limits;
let warned=false;
const networkKey=(kind:Kind,visitor:string)=>hashToken(`${kind}:network:${visitor}`);
const addressKey=(kind:Kind,window:number,email:string)=>hashToken(`${kind}:address:${window}:${email}`);
/** Counts one attempt in a single step, so attempts at the same moment all count. Returns the wait in ms, or 0. */
async function count(key:string,{max,window}:{max:number;window:number}){
 const db=getDb(),now=Date.now();
 const [,[row]]=await db.batch([
  db.delete(signInAttempts).where(lte(signInAttempts.expires,now)),
  db.insert(signInAttempts).values({key,count:1,expires:now+window}).onConflictDoUpdate({target:signInAttempts.key,set:{count:sql`${signInAttempts.count}+1`}}).returning()
 ]);
 return row.count>max?row.expires-now:0;
}
/** How long this network and this address have to wait. Without an invitation, a visitor may only be told about the network. */
export async function countAttempt(req:Request,kind:Kind,email:string){
 const visitor=visitorNetwork(req);
 if(!visitor&&!warned){warned=true;console.warn('The host does not pass on visitor addresses: sign-in limits per network are off')}
 const network=visitor?await count(await networkKey(kind,visitor),limits[kind].network):0;
 // A refused attempt doesn't count for the next limit, so a network that has to wait can't use up an address either.
 let address=0;
 if(!network)for(const limit of limits[kind].address)address||=await count(await addressKey(kind,limit.window,email),limit);
 return {network,address};
}
/** After a right code: it doesn't count as an attempt, and the address starts afresh. */
export async function clearAttempts(req:Request,email:string){
 const db=getDb(),visitor=visitorNetwork(req);
 if(visitor)await db.update(signInAttempts).set({count:sql`max(${signInAttempts.count}-1,0)`}).where(eq(signInAttempts.key,await networkKey('confirm',visitor)));
 const keys=(['send','confirm'] as const).flatMap(kind=>limits[kind].address.map(({window})=>addressKey(kind,window,email)));
 await db.delete(signInAttempts).where(inArray(signInAttempts.key,await Promise.all(keys)));
}
