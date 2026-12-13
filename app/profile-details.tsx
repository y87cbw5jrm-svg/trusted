'use client';
import type {ReactNode} from 'react';
import type {Person} from '@/lib/domain';
import {Dialog,DialogTrigger,DialogContent,DialogTitle,DialogDescription} from '@/app/page-view';
import {ProfileGallery} from './profile-gallery';
export function ProfileDetails({person:p,children,note,context,extraDetails}:{person:Omit<Person,'likedYou'>;children:ReactNode;note?:string;context?:string;extraDetails?:ReactNode}){
 return <Dialog id={`profile-${p.id}`}><DialogTrigger asChild>{children}</DialogTrigger><DialogContent className="app-dialog profile-dialog"><DialogTitle>{p.name}, {p.age}</DialogTitle><DialogDescription>{p.job} · {p.city}</DialogDescription><ProfileGallery key={p.id} photos={p.photos} name={p.name}/><p>{p.bio}</p><div className="value-tags">{p.values.map(v=><span key={v}>{v}</span>)}</div><h3>What I’m hoping to find</h3><p>{p.prompt}</p>{note&&<><h3>{context||'Your introduction'}</h3><p>{note}</p></>}{extraDetails}<small>Fictional member · Generated photographs</small></DialogContent></Dialog>
}
