'use client';
import Link from 'next/link';
import {SettingsToggle} from './settings-toggle';
import {Brand} from './brand';
import {useEffect,useState,type ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import {Copy,Circle,MessageCircle,UserRound,SlidersHorizontal,ChevronLeft} from 'lucide-react';
import {AppDock} from './navigation';
export function ProductShell({children,title,subtitle,immersive=false,unread=false,introductionsWaiting=false}:{children:ReactNode;title:string;subtitle?:string;immersive?:boolean;unread?:boolean;introductionsWaiting?:boolean}){
 const path=usePathname();const active=path==='/settings'?'settings':title==='Your people.'?'circle':title==='A conversation worth having.'?'matches':title==='A little more you.'?'profile':'introductions';
 const names:Record<string,string>={introductions:'For you',circle:'Trusted Circle',matches:'My introductions',profile:'My profile',settings:'Settings'};
 return <div className={`app-surface screen-${active} ${immersive?'immersive-screen':''}`}><div className="app-frame"><header className="app-header">{immersive?<Link href="/member?view=home" className="icon-link swipe-back" aria-label="Back to For you"><ChevronLeft size={23}/><span>Back</span></Link>:<span className="header-spacer" aria-hidden="true"/>}{immersive?<div className="photo-header-tabs"><Link href="/member" className="current">For you</Link><Link href="/member?view=circle">Trusted Circle</Link></div>:<Link href="/member" className="app-brand"><Brand/></Link>}<SettingsToggle/></header><main className="product-main">{!immersive&&<><div className="app-page-heading"><h1>{names[active]}</h1><Link href="/member?view=profile" className="header-portrait" aria-label="My profile"><img src="/images/emma.png" alt=""/></Link></div></>}{children}</main></div>{!immersive&&<AppDock label="Member navigation">{[
 {key:'introductions',href:'/member',label:'For you',Icon:Copy},{key:'circle',href:'/member?view=circle',label:'Trusted Circle',Icon:Circle},{key:'matches',href:'/member?view=matches',label:'Chats',Icon:MessageCircle},{key:'profile',href:'/member?view=profile',label:'Profile',Icon:UserRound}
 ].map(({key,href,label,Icon})=><Link key={key} href={href} className={active===key?'active':''} aria-current={active===key?'page':undefined}><span className="dock-icon"><Icon size={23} strokeWidth={1.6}/>{key==='introductions'&&introductionsWaiting&&<i className="unread-dot" aria-label="New introductions"/>}{key==='matches'&&unread&&<i className="unread-dot" aria-label="Unread chats"/>}</span><span>{label}</span></Link>)}</AppDock>}</div>
}
export function LoadingState({error,auth,retry}:{error:string;auth:boolean;retry:()=>void}){const [returnTo,setReturnTo]=useState('/member');useEffect(()=>{setReturnTo(window.location.pathname+window.location.search)},[]);return <div className="panel empty-panel"><h3>{error?'Your workspace needs a moment.':'Opening your membership…'}</h3><p>{error||'Loading your private preview.'}</p>{auth?<a className="button primary" href={`/signin-with-chatgpt?return_to=${encodeURIComponent(returnTo)}`} target="_top">Open private preview</a>:error&&<button className="button outline" onClick={retry}>Try again</button>}</div>}
export function ErrorNotice({message}:{message:string}){return message?<p className="error-notice" role="alert">{message}</p>:null}
