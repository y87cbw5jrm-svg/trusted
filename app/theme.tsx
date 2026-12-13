'use client';
import {useEffect,useState} from 'react';
export function ThemeInit(){useEffect(()=>{document.documentElement.dataset.appTheme=localStorage.getItem('trusted-theme')||'dark'},[]);return null}
export function ThemeToggle(){const [theme,setTheme]=useState('dark');useEffect(()=>setTheme(localStorage.getItem('trusted-theme')||'dark'),[]);return <div className="feature-row"><div><h3>Appearance</h3><p>Choose a light or dark app.</p></div><div className="theme-choices">{['light','dark'].map(value=><button key={value} type="button" aria-pressed={theme===value} onClick={()=>{setTheme(value);localStorage.setItem('trusted-theme',value);document.documentElement.dataset.appTheme=value}}>{value==='light'?'Light':'Dark'}</button>)}</div></div>}
