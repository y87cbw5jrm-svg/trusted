import {env} from 'cloudflare:workers';
import {getChatGPTUser,chatGPTSignInPath} from '@/app/chatgpt-auth';
import {isAdminEmail} from '@/lib/admin-access';
import AdminDashboard from './dashboard';
export const dynamic='force-dynamic';
export default async function AdminPage(){const user=await getChatGPTUser();if(!user||!isAdminEmail(user.email,env.ADMIN_EMAILS))return <main className="admin-gate"><p>TRUSTED / ADMIN</p><h1>{user?'Access restricted.':'Your control room.'}</h1><p>{user?'This dashboard is available to the site administrator only.':'Sign in with the site owner’s ChatGPT account to continue.'}</p>{!user&&<a className="button primary" href={chatGPTSignInPath('/admin')} target="_top">Sign in with ChatGPT</a>}<a href="/">Back to Trusted</a></main>;return <AdminDashboard/>}
