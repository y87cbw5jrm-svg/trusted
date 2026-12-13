'use client';
import {useState,useEffect,useRef} from 'react';
import type {State,Action} from './domain';
export function useWorkspace(){
 const [state,setState]=useState<State|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[auth,setAuth]=useState(false);const writing=useRef(false),reading=useRef(false);
 function accept(data:State){setState(old=>!old||data.revision>=old.revision?data:old)}
 async function refresh(){if(reading.current||writing.current)return;reading.current=true;try{const res=await fetch('/api/workspace',{cache:'no-store'});setAuth(res.status===401);const data=await res.json();if(!res.ok)throw Error(data.error);accept(data);setError('')}catch(e){setError((e as Error).message)}finally{reading.current=false}}
 useEffect(()=>{refresh();const onFocus=()=>{if(document.visibilityState==='visible')refresh()};const timer=setInterval(onFocus,10000);window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onFocus);return()=>{clearInterval(timer);window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus)}},[]);
 async function act(action:Action){if(writing.current)return null;writing.current=true;setBusy(true);setError('');try{const res=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action)});const data=await res.json();if(!res.ok)throw Error(data.error);accept(data);return data as State}catch(e){setError((e as Error).message);return null}finally{writing.current=false;setBusy(false)}}
 return {state,error,busy,auth,act,refresh,setError};
}
