import React,{createContext,useContext,useEffect,useState} from 'react';
import {api} from '../lib/api.js';
const AuthCtx=createContext(null);
export function AuthProvider({children}){
 const [token,setToken]=useState(()=>localStorage.getItem('baseflow_token')||'');
 const [user,setUser]=useState(null);const [loading,setLoading]=useState(!!token);
 async function refresh(){if(!token){setUser(null);return null;}try{const data=await api('/auth/me',{token});setUser(data.user);return data.user;}catch{localStorage.removeItem('baseflow_token');setToken('');setUser(null);return null;}}
 useEffect(()=>{let active=true;if(!token){setLoading(false);setUser(null);return;}api('/auth/me',{token}).then(d=>{if(active)setUser(d.user)}).catch(()=>{if(active){localStorage.removeItem('baseflow_token');setToken('');setUser(null)}}).finally(()=>{if(active)setLoading(false)});return()=>{active=false};},[token]);
 function save(result){localStorage.setItem('baseflow_token',result.token);setToken(result.token);setUser(result.user);setLoading(false)}
 function logout(){localStorage.removeItem('baseflow_token');setToken('');setUser(null)}
 return <AuthCtx.Provider value={{token,user,loading,save,logout,refresh}}>{children}</AuthCtx.Provider>;
}
export const useAuth=()=>useContext(AuthCtx);
