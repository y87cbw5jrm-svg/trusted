import {PublicError} from './public-error.ts';
import {createClient} from '@supabase/supabase-js';
import {env} from 'cloudflare:workers';
export function circleAuth(){
 if(!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)throw new PublicError('Email sign-in is being set up. Please try again later.');
 return createClient(env.SUPABASE_URL,env.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}
export function cookie(req:Request,name:string){return req.headers.get('cookie')?.split(';').map(c=>c.trim()).find(c=>c.startsWith(name+'='))?.slice(name.length+1)}
export function setCookie(response:Response,name:string,value:string,seconds:number){response.headers.append('Set-Cookie',`${name}=${value}; HttpOnly; Secure; SameSite=Strict; Path=/api/circle; Max-Age=${seconds}`)}
