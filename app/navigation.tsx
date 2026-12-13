'use client';
import {useEffect,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
export function AppDock({children,label='Navigation'}:{children:ReactNode;label?:string}){const [mounted,setMounted]=useState(false);useEffect(()=>setMounted(true),[]);const navigation=<nav className="trusted-bottom-navigation" aria-label={label}>{children}</nav>;return mounted?createPortal(navigation,document.body):navigation}
