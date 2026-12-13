import {env} from 'cloudflare:workers';
import {isAdminEmail} from '@/lib/admin-access';
import {readBoundedBody} from '@/lib/request-body';
import {BodyTooLargeError,publicErrorMessage} from '@/lib/public-error';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {actionSchema} from '@/lib/domain';
import {stateFor,mutateWorkspace,indexInvitations,apiJson,validOrigin} from '@/lib/workspace-server';
export const dynamic='force-dynamic';
export async function GET(){const user=await getChatGPTUser();if(!user)return apiJson({error:'Sign in to open your member workspace.'},401);try{const {state}=await stateFor(user.email);await indexInvitations(user.email,state);state.stories=state.stories.filter(s=>s.at>Date.now()-86400000);return apiJson(state)}catch{return apiJson({error:'Your workspace could not be loaded. Please try again.'},503)}}
export async function POST(req:Request){const user=await getChatGPTUser();if(!user)return apiJson({error:'Sign in to continue.'},401);if(!validOrigin(req))return apiJson({error:'Request origin was not accepted.'},403);try{const raw=await readBoundedBody(req,500000);if(raw.length>500000)return apiJson({error:'The image is too large. Choose a smaller file.'},413);const parsed=actionSchema.safeParse(JSON.parse(raw));if(!parsed.success)return apiJson({error:parsed.error.issues[0]?.message||'Please check your entries.'},400);if(parsed.data.type==='flag'&&!isAdminEmail(user.email,env.ADMIN_EMAILS))return apiJson({error:'Administrator access required.'},403);if(['verify','circleVote','circlePremium','exampleCircle'].includes(parsed.data.type))return apiJson({error:'Use your verified circle session for this action.'},403);return apiJson(await mutateWorkspace(user.email,parsed.data))}catch(e){return apiJson({error:publicErrorMessage(e,'Unable to save. Please try again.')},e instanceof BodyTooLargeError?413:400)}}
