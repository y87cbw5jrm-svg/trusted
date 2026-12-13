'use client';
import {createContext,useContext,useEffect,useState,useRef,type ReactNode,type HTMLAttributes} from 'react';
import {createPortal} from 'react-dom';
import {useRouter,useSearchParams} from 'next/navigation';
import {ChevronLeft} from 'lucide-react';
const Context=createContext<{open:boolean;change:(v:boolean)=>void}>({open:false,change:()=>{}});
export function Dialog({children,open,onOpenChange,id='details'}:{children:ReactNode;open?:boolean;onOpenChange?:(v:boolean)=>void;id?:string}){
 const router=useRouter(),query=useSearchParams();const entered=useRef(false),closing=useRef(false);const selected=query.get('page')===id;
 function change(value:boolean){if(!value&&closing.current)return;if(!value)closing.current=true;else closing.current=false;const url=new URL(location.href);if(value){entered.current=true;url.searchParams.set('page',id);router.push(url.pathname+url.search,{scroll:false})}else if(selected){if(entered.current)router.back();else{url.searchParams.delete('page');router.replace(url.pathname+url.search,{scroll:false})}}onOpenChange?.(value)}
 const previousOpen=useRef(open),previousSelected=useRef(selected);
 useEffect(()=>{if(open!==previousOpen.current){if(open&&!selected)change(true);if(!open&&selected&&previousOpen.current)change(false);previousOpen.current=open}},[open,selected]);
 useEffect(()=>{if(!selected)closing.current=false;if(previousSelected.current&&!selected)onOpenChange?.(false);previousSelected.current=selected},[selected]);
 return <Context.Provider value={{open:selected,change}}>{children}</Context.Provider>
}
export function DialogTrigger({children}:{children:ReactNode;asChild?:boolean}){const c=useContext(Context);return <span className="page-trigger" onClick={()=>c.change(true)}>{children}</span>}
export function DialogContent({children,className=''}:{children:ReactNode;className?:string}){const c=useContext(Context);const [mounted,setMounted]=useState(false);useEffect(()=>setMounted(true),[]);useEffect(()=>{if(c.open&&mounted){const frame=requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.app-full-page .page-back')?.focus());return()=>cancelAnimationFrame(frame)}},[c.open,mounted]);if(!c.open||!mounted)return null;return createPortal(<main className={`app-full-page ${className}`}><div className="full-page-inner"><button className="page-back" onClick={()=>c.change(false)}><ChevronLeft size={23}/>Back</button>{children}</div></main>,document.body)}
export function DialogTitle(props:HTMLAttributes<HTMLHeadingElement>){return <h1 {...props}/>}
export function DialogDescription(props:HTMLAttributes<HTMLParagraphElement>){return <p {...props}/>}
