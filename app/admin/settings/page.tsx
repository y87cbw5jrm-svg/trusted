import {env} from 'cloudflare:workers';
import {getChatGPTUser,chatGPTSignInPath} from '@/app/chatgpt-auth';
import {isAdminEmail} from '@/lib/admin-access';
import OwnerSettings from '../owner-settings';
export const dynamic='force-dynamic';
export default async function Page(){const user=await getChatGPTUser();if(!user||!isAdminEmail(user.email,env.ADMIN_EMAILS))return <main className="admin-gate"><h1>Administrator access required</h1><a href={chatGPTSignInPath('/admin/settings')}>Sign in</a></main>;return <OwnerSettings/>}
