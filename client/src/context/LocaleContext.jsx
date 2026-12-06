import React,{createContext,cloneElement,useCallback,useContext,useEffect,useMemo,useState} from 'react';
import {Languages} from 'lucide-react';
import {getLocale,setStoredLocale,translate} from '../lib/i18n.js';

const LocaleContext=createContext(null);

export function LocaleProvider({children}){
 const [locale,setLocaleState]=useState(getLocale);
 const isRtl=locale==='ar';
 const setLocale=useCallback((next)=>{
  if(next!=='en'&&next!=='ar')return;
  setStoredLocale(next);
  setLocaleState(next);
 },[]);
 useEffect(()=>{
  document.documentElement.lang=locale==='ar'?'ar':'en';
  document.documentElement.dir=isRtl?'rtl':'ltr';
 },[locale,isRtl]);
 const value=useMemo(()=>({locale,isRtl,setLocale,t:(text)=>translate(text,locale)}),[locale,isRtl,setLocale]);
 return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(){
 const context=useContext(LocaleContext);
 if(!context)throw new Error('useLocale must be used within LocaleProvider');
 return context;
}

export function LanguageToggle({className=''}){
 const {locale,setLocale,t}=useLocale();
 const next=locale==='en'?'ar':'en';
 return <button type="button" onClick={()=>setLocale(next)} className={`btn btn-secondary !min-h-[38px] !px-3 !py-2 ${className}`} aria-label={t(locale==='en'?'Switch to Arabic':'Switch to English')} title={t(locale==='en'?'Switch to Arabic':'Switch to English')}>
  <Languages size={16}/><span>{locale==='en'?'العربية':'English'}</span>
 </button>;
}

const textAttributes=['aria-label','aria-description','title','placeholder','alt'];
export function LocalizedTree({children}){
 const {t}=useLocale();
 function localize(node){
  if(typeof node==='string'){
   const text=node.trim();
   if(!text)return node;
   const start=node.indexOf(text),end=start+text.length;
   return `${node.slice(0,start)}${t(text)}${node.slice(end)}`;
  }
  if(Array.isArray(node))return React.Children.map(node,localize);
  if(!React.isValidElement(node))return node;
  const props={};
  for(const name of textAttributes)if(typeof node.props[name]==='string')props[name]=t(node.props[name]);
  if(node.props.children!==undefined)props.children=localize(node.props.children);
  return cloneElement(node,props);
 }
 return <>{localize(children)}</>;
}
