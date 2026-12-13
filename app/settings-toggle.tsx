'use client';
import Link from 'next/link';
import {usePathname,useSearchParams} from 'next/navigation';
import {SlidersHorizontal} from 'lucide-react';
export function SettingsToggle(){const path=usePathname(),query=useSearchParams();const isOpen=path==='/settings';const raw=query.get('return');const back=raw&&/^\/member(?:\?|$)/.test(raw)?raw:'/member';const here=path+'?'+query.toString();return <Link href={isOpen?back:`/settings?return=${encodeURIComponent(here)}`} className="icon-link" aria-label={isOpen?'Close settings':'Open settings'} aria-expanded={isOpen}><SlidersHorizontal size={22}/></Link>}
