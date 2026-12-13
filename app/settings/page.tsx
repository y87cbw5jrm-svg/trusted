'use client';
import {AgeRange} from '../age-range';
import {Suspense,useState} from 'react';
import {ProductShell,LoadingState,ErrorNotice} from '../product-shell';
import {useWorkspace} from '@/lib/use-workspace';
import {ThemeToggle} from '../theme';
import {PremiumPanel} from '../premium-panel';
import {hasUnread,visibleMatches,introductions} from '@/lib/domain';
import type {State} from '@/lib/domain';
function Preferences({s,busy,save}:{s:State;busy:boolean;save:(p:NonNullable<State['preferences']>)=>Promise<unknown>}){const [minAge,setMin]=useState(s.preferences?.minAge||18),[maxAge,setMax]=useState(s.preferences?.maxAge||100),[gender,setGender]=useState<NonNullable<State['preferences']>['gender']>(s.preferences?.gender||'everyone'),[notice,setNotice]=useState('');return <form className="panel preference-form" onSubmit={async e=>{e.preventDefault();if(await save({minAge,maxAge,gender}))setNotice('Preferences saved.')}}><h2>Who you’d like to meet</h2><AgeRange value={[minAge,maxAge]} onChange={([min,max])=>{setMin(min);setMax(max)}} disabled={busy}/><fieldset><legend>Gender preference</legend>{(['everyone','men','women','nonbinary'] as const).map(v=><label key={v} className="preference-option"><input type="radio" name="gender" value={v} checked={gender===v} onChange={()=>setGender(v)}/>{v==='nonbinary'?'Non-binary people':v[0].toUpperCase()+v.slice(1)}</label>)}</fieldset><button className="button primary" disabled={busy}>Save preferences</button>{notice&&<p role="status">{notice}</p>}</form>}
function Settings(){const {state:s,error,busy,auth,act,refresh}=useWorkspace();return <ProductShell title="Settings" introductionsWaiting={!!s&&introductions(s).length>0} unread={!!s&&visibleMatches(s).some(id=>hasUnread(s,id))}>{!s?<LoadingState error={error} auth={auth} retry={refresh}/>:<><ErrorNotice message={error}/><section className="panel"><ThemeToggle/></section><Preferences s={s} busy={busy} save={p=>act({type:'preferences',...p})}/><PremiumPanel active={!!s.premium?.active&&s.premium.expires>Date.now()} busy={busy} onChange={active=>act({type:'premiumPreview',active})}/></>}</ProductShell>}

export default function Page(){return <Suspense><Settings/></Suspense>}
