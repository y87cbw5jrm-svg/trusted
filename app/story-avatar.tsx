'use client';
export function StoryAvatar({name,photo,seen,onOpen}:{name:string;photo:string;seen:boolean;onOpen:()=>void}){return <button className={`story-circle ${seen?'story-seen':''}`} onClick={onOpen}><img src={photo} alt=""/><span>{name}</span></button>}
