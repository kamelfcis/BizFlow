import {getLocale} from './i18n.js';

const API_BASE=(import.meta.env.VITE_API_URL||'').replace(/\/$/,'');
export async function api(path,{method='GET',body,token}={}){
 const response=await fetch(`${API_BASE}/api${path}`,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(result.error||`Request failed (${response.status})`);
 return result;
}
export const money=(n)=>{const locale=getLocale();const amount=new Intl.NumberFormat(locale==='ar'?'ar-EG':'en-EG',{maximumFractionDigits:0}).format(Number(n)||0);return locale==='ar'?`${amount} ج.م.`:`${amount} EGP`};
export const dateLabel=(str)=>str?new Date(str).toLocaleDateString(getLocale()==='ar'?'ar-EG':'en-GB',{day:'2-digit',month:'short',year:'numeric'}):'—';
export const cap=(s)=>String(s||'').replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
export const formatError=(err)=>err?.message||'Something went wrong';
