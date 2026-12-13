import {exampleCircle} from '@/lib/example-circle';
import {readBoundedBody} from '@/lib/request-body';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {createCircleSession} from '@/lib/circle-server';
import {apiJson,validOrigin,mutateWorkspace} from '@/lib/workspace-server';
export const dynamic='force-dynamic';
export async function POST(req:Request){if(!validOrigin(req))return apiJson({error:'Request origin was not accepted.'},403);const user=await getChatGPTUser();if(!user)return apiJson({error:'Sign in to try your circle preview.'},401);try{const input=JSON.parse(await readBoundedBody(req,1000));const persona=exampleCircle.find(p=>p.id===(input?.persona||'sophie'));if(!persona)return apiJson({error:'Choose an example circle member.'},400);const owner=user.email;const state=await mutateWorkspace(owner,{type:'exampleCircle',persona:persona.id,name:persona.name,relation:persona.relation});const invitation=state.invites.find(i=>i.examplePersona===persona.id)!;return await createCircleSession(owner,invitation.id,true,undefined,req)}catch{return apiJson({error:'Unable to open the circle preview. Please try again.'},503)}}
