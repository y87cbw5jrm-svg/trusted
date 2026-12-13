'use client';
import {useRef,type ReactNode} from 'react';
import {MapPin,X,Heart,MessageCircle} from 'lucide-react';
import type {Person} from '@/lib/domain';
import {ProfileDetails} from './profile-details';
import {ProfileGallery} from './profile-gallery';
import {Dialog,DialogTrigger,DialogContent,DialogTitle,DialogDescription} from '@/app/page-view';
export function ProfileCard({person:p,onSwipe,context='Chosen by your Trusted Circle',note,disabled=false,extraDetails}:{context?:string;note?:string;disabled?:boolean;extraDetails?:ReactNode;person:Omit<Person,'likedYou'>;onSwipe?:(yes:boolean)=>void}){
 const start=useRef<{x:number;y:number}|null>(null);
 return <article className="profile-card cinematic-card" style={{touchAction:'pan-y'}} onPointerDown={e=>{if(!(e.target as HTMLElement).closest('button,input,textarea,a,[role=dialog]'))start.current={x:e.clientX,y:e.clientY}}} onPointerCancel={()=>{start.current=null}} onPointerUp={e=>{if(start.current){const dx=e.clientX-start.current.x,dy=e.clientY-start.current.y;if(!disabled&&Math.abs(dx)>85&&Math.abs(dx)>Math.abs(dy)*1.5)onSwipe?.(dx>0);start.current=null}}}>
 <ProfileGallery key={p.id} photos={p.photos} name={p.name} immersive/>
 <div className="cinematic-overlay"><p className="intro-attribution">{context}</p><h2>{p.name}, {p.age}</h2><p className="photo-location"><MapPin size={15}/>{p.city}</p>
 <div className="photo-actions"><button className="photo-action pass" aria-label={`Pass on ${p.name}`} disabled={disabled} onClick={()=>onSwipe?.(false)}><X size={25}/></button><button className="photo-action like" aria-label={`Choose ${p.name} for an introduction`} disabled={disabled} onClick={()=>onSwipe?.(true)}><Heart size={29} fill="currentColor" strokeWidth={1.4}/></button><Dialog id={`context-${p.id}`}><DialogTrigger asChild><button className="photo-action context" aria-label="Read introduction context"><MessageCircle size={22}/></button></DialogTrigger><DialogContent className="app-dialog"><DialogTitle>{context}</DialogTitle><DialogDescription>{note||'Your judgment shapes the introduction. The member makes the final decision.'}</DialogDescription>{extraDetails}</DialogContent></Dialog></div>
 <ProfileDetails person={p} note={note} context={context} extraDetails={extraDetails}><button className="view-profile-button">View profile</button></ProfileDetails>
 </div></article>
}
