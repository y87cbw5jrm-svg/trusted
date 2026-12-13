'use client';
import {useState} from 'react';
import {Heart,Send} from 'lucide-react';
import type {State} from '@/lib/domain';
export function StoryContent({story:st,name,busy,chat,like,reply}:{story:State['stories'][number];name:string;busy:boolean;chat:boolean;like:()=>unknown;reply:(text:string)=>Promise<boolean>}){
 const [text,setText]=useState(''),[status,setStatus]=useState('');
 return <><div className="story-media">{st.url.startsWith('data:video')?<video src={st.url} controls playsInline/>:<img src={st.url} alt={st.caption||'Match story'}/>}</div><header className="story-heading"><h1>{name}</h1><p>{st.example?'Example story · ':''}{Math.max(1,Math.ceil((st.at+86400000-Date.now())/3600000))} hours left</p></header><div className="story-frame-controls"><p>{st.caption}</p>{st.owner!=='you'&&<div className="story-actions">{chat&&<form onSubmit={async e=>{e.preventDefault();if(await reply(text.trim())){setText('');setStatus('Reply saved privately.')}else setStatus('Could not send. Please try again.')}}><input aria-label="Reply privately to story" value={text} onChange={e=>setText(e.target.value)} maxLength={1600} placeholder="Reply privately…" required/><button aria-label="Send story reply" disabled={busy||!text.trim()}><Send size={21}/></button></form>}<button className="story-heart" aria-label="Like story" aria-pressed={st.likes.includes('you')} disabled={busy||st.likes.includes('you')} onClick={()=>like()}><Heart size={27} fill={st.likes.includes('you')?'currentColor':'none'}/></button></div>}{status&&<p role="status">{status}</p>}</div></>
}
