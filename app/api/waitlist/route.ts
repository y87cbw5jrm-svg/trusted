import {readBoundedBody} from '@/lib/request-body';
import {BodyTooLargeError} from '@/lib/public-error';
import {env} from 'cloudflare:workers';
import {waitlistSchema} from '@/lib/waitlist';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request){
 const origin=req.headers.get('origin');if(origin!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return json({error:'Please join from the Trusted website.'},403);
 if(Number(req.headers.get('content-length')||0)>2048)return json({error:'Please check your email address.'},413);
 let input;try{const raw=await readBoundedBody(req,2048);if(raw.length>2048)return json({error:'Please check your email address.'},413);input=waitlistSchema.safeParse(JSON.parse(raw))}catch(e){return json({error:'Please check your entries.'},e instanceof BodyTooLargeError?413:400)}
 if(!input.success)return json({error:'Enter a valid email and confirm that you’re 18 or older and agree to updates.'},400);
 try{await env.DB.prepare('INSERT INTO waitlist (email, consent_at, source) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING').bind(input.data.email,Date.now(),'landing').run();return json({ok:true})}catch{console.error('Waitlist entry could not be saved');return json({error:'We couldn’t save your place just now. Please try again.'},503)}
}
