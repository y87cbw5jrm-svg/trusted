import {validOrigin} from '@/lib/workspace-server';
import {readBoundedBody} from '@/lib/request-body';
import {BodyTooLargeError} from '@/lib/public-error';
import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {isAdminEmail} from '@/lib/admin-access';
import {z} from 'zod';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
async function authorized(){const u=await getChatGPTUser();return u&&isAdminEmail(u.email,env.ADMIN_EMAILS)?u:null}
export async function GET(){const user=await authorized();if(!user)return json({error:'Administrator access required.'},403);try{
 const [waitlist,members,totals,activity,reports]=await Promise.all([
 env.DB.prepare('SELECT email, consent_at AS joinedAt, status FROM waitlist ORDER BY consent_at DESC LIMIT 500').all(),
 env.DB.prepare("SELECT owner AS email,json_extract(data,'$.profile.name') AS name,json_extract(data,'$.profile.city') AS city,json_array_length(data,'$.matches') AS matches,json_array_length(data,'$.invites') AS circleCount FROM workspaces WHERE owner NOT LIKE 'circle-preview:%' ORDER BY owner LIMIT 500").all(),
 env.DB.prepare("SELECT (SELECT count(*) FROM waitlist) AS signups,(SELECT count(*) FROM waitlist WHERE status='new') AS newSignups,(SELECT count(*) FROM workspaces WHERE owner NOT LIKE 'circle-preview:%') AS members,(SELECT coalesce(sum(json_array_length(data,'$.matches')),0) FROM workspaces WHERE owner NOT LIKE 'circle-preview:%') AS demoMatches").first(),
 env.DB.prepare("SELECT strftime('%Y-%m-%d',consent_at/1000,'unixepoch') AS day,count(*) AS count FROM waitlist WHERE consent_at >= ? GROUP BY day ORDER BY day").bind(Date.parse(new Date().toISOString().slice(0,10))-29*86400000).all(),
 env.DB.prepare("SELECT w.owner AS reporter,json_extract(r.value,'$.id') AS id,json_extract(r.value,'$.matchId') AS matchId,json_extract(r.value,'$.reason') AS reason,json_extract(r.value,'$.details') AS details,json_extract(r.value,'$.at') AS at FROM workspaces w,json_each(w.data,'$.reports') r WHERE w.owner NOT LIKE 'circle-preview:%' ORDER BY at DESC LIMIT 500").all()
 ]);return json({admin:user.displayName,waitlist:waitlist.results,members:members.results,totals,activity:activity.results,reports:reports.results,updatedAt:Date.now()});
 }catch{console.error('Admin overview unavailable');return json({error:'The dashboard could not load. Please try again.'},503)}}
const change=z.object({email:z.string().email().max(254),status:z.enum(['new','reviewed'])}).strict();
export async function POST(req:Request){if(!await authorized())return json({error:'Administrator access required.'},403);if(!validOrigin(req))return json({error:'Request origin not accepted.'},403);try{const raw=await readBoundedBody(req,1024);if(raw.length>1024)return json({error:'Request too large.'},413);const input=change.safeParse(JSON.parse(raw));if(!input.success)return json({error:'Invalid update.'},400);const result=await env.DB.prepare('UPDATE waitlist SET status=? WHERE email=?').bind(input.data.status,input.data.email).run();if(!result.meta.changes)return json({error:'This signup no longer exists.'},404);return json({ok:true})}catch(e){return json({error:e instanceof BodyTooLargeError?'Request too large.':'Unable to save. Please try again.'},e instanceof BodyTooLargeError?413:503)}}
