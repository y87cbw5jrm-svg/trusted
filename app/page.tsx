'use client';
import {useState,type FormEvent} from 'react';
import {ArrowUpRight,Check} from 'lucide-react';
import {Brand} from './brand';
import {Dialog,DialogTrigger,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
export default function Home(){
 const [email,setEmail]=useState(''),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState('');
 async function join(e:FormEvent<HTMLFormElement>){e.preventDefault();if(busy)return;setBusy(true);setError('');try{const response=await fetch('/api/waitlist',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,consent})});const result=await response.json();if(!response.ok)throw Error(result.error||'Please try again.');setDone(true)}catch(e){setError(e instanceof Error?e.message:'Unable to join right now. Please try again.')}finally{setBusy(false)}}
 return <main className="waitlist-landing">
  <img className="landing-background" src="/images/dinner.png" alt="Friends sharing a candlelit dinner" fetchPriority="high"/>
  <header className="landing-header"><Brand/><span>GOOD PEOPLE. REAL CONNECTION.</span></header>
  <section className="landing-message" aria-labelledby="landing-title"><p className="landing-kicker">INTRODUCED BY YOUR PEOPLE</p><h1 id="landing-title">Someone worth<br/>knowing.<br/><span>Chosen by those<br/>who know you.</span></h1><p className="landing-description">A more personal way to meet.<br/>Your trusted circle makes the introduction.<br/>You decide where it goes.</p>
   <Dialog><DialogTrigger asChild><button className="landing-cta">Join the waitlist <ArrowUpRight size={19}/></button></DialogTrigger><DialogContent className="app-dialog waitlist-dialog">
    {done?<><div className="waitlist-success-icon"><Check size={25}/></div><DialogTitle>You’re on the list.</DialogTitle><DialogDescription>Your interest is saved. Thank you for being part of the beginning.</DialogDescription><p className="waitlist-small">Joining the waitlist does not guarantee membership.</p></>:<><DialogTitle>A thoughtful beginning.</DialogTitle><DialogDescription>Join the Trusted waitlist for launch news and early access updates.</DialogDescription><form onSubmit={join}><label htmlFor="waitlist-email">Email address</label><input id="waitlist-email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/><label className="waitlist-consent"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>I’m 18 or older and agree to receive Trusted launch and early access updates by email.</span></label>{error&&<p className="waitlist-error" role="alert">{error}</p>}<button className="landing-cta" disabled={busy}>{busy?'Joining…':'Join the waitlist'}<ArrowUpRight size={18}/></button><p className="waitlist-small">Your email is saved privately. No account needed.</p></form></>}
   </DialogContent></Dialog>
  </section>
  <div className="landing-footnote"><span>STARTING IN AMSTERDAM & UTRECHT</span><span>A CIRCLE. A CONNECTION. A BEGINNING.</span></div>
 </main>
}
