import React,{useEffect,useRef,useState} from 'react';
import {MapPin,Navigation,Compass} from 'lucide-react';
import {useLocale} from '../context/LocaleContext.jsx';
let loadPromise;
function loadGoogle(key){
 if(window.google?.maps)return Promise.resolve(window.google.maps);
 if(!loadPromise){loadPromise=new Promise((resolve,reject)=>{
   const callback='__baseflowMapsLoaded';window[callback]=()=>{resolve(window.google.maps);delete window[callback]};
   const s=document.createElement('script');s.src=`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&loading=async&callback=${callback}&v=weekly`;
   s.async=true;s.onerror=()=>reject(new Error('Could not load Google Maps'));document.head.appendChild(s);
 });}
 return loadPromise;
}
export default function MapView({center={lat:30.0595,lng:31.3453},onPick,places=[],radius=2,selectedId,onSelect}){
 const {t}=useLocale();
 const browserKey=import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY;
 const ref=useRef(null),mapRef=useRef(null),markersRef=useRef([]),infoWindowRef=useRef(null),[failed,setFailed]=useState(false),[ready,setReady]=useState(false);
 useEffect(()=>{if(!browserKey||!ref.current)return;let active=true;loadGoogle(browserKey).then(maps=>{
    if(!active||!ref.current)return;
    const map=new maps.Map(ref.current,{center,zoom:14,disableDefaultUI:false,streetViewControl:false,mapTypeControl:false,fullscreenControl:false,styles:[{elementType:'geometry',stylers:[{color:'#132648'}]},{elementType:'labels.text.fill',stylers:[{color:'#8aaee0'}]},{featureType:'road',elementType:'geometry',stylers:[{color:'#233a60'}]},{featureType:'water',elementType:'geometry',stylers:[{color:'#0c2546'}]},{featureType:'poi',stylers:[{visibility:'off'}]}]});
    mapRef.current=map;infoWindowRef.current=new maps.InfoWindow({maxWidth:220});setReady(true);
    if(onPick)map.addListener('click',e=>onPick({lat:e.latLng.lat(),lng:e.latLng.lng()}));
  }).catch(()=>setFailed(true));return()=>{active=false};},[browserKey]);
 useEffect(()=>{if(!mapRef.current||!window.google?.maps)return;const maps=window.google.maps;
  markersRef.current.forEach(m=>m.setMap(null));markersRef.current=[];
  const selection=new maps.Marker({map:mapRef.current,position:center,title:t('Your planned business location'),label:{text:'★',color:'#fff',fontWeight:'bold'},icon:{path:maps.SymbolPath.CIRCLE,fillColor:'#087fff',fillOpacity:1,strokeColor:'#d4ebff',strokeWeight:3,scale:17}});markersRef.current.push(selection);
  let selectedMarker=null,selectedPlace=null;
  for(const p of places){if(!Number.isFinite(p.lat)||!Number.isFinite(p.lng))continue;const marker=new maps.Marker({map:mapRef.current,position:{lat:p.lat,lng:p.lng},title:p.name,label:{text:'☕',color:'#fff'},icon:{path:maps.SymbolPath.CIRCLE,fillColor:'#e43d5d',fillOpacity:1,strokeColor:selectedId===p.id?'#fff':'#a02d4c',strokeWeight:2,scale:selectedId===p.id?16:13}});marker.addListener('click',()=>onSelect?.(p));markersRef.current.push(marker);if(p.id===selectedId){selectedMarker=marker;selectedPlace=p;}}
  if(selectedMarker&&selectedPlace){
   const content=document.createElement('div'),name=document.createElement('strong');
   content.style.cssText='max-width:180px;color:#172033;font-family:Arial,sans-serif;font-size:11px;line-height:1.35;overflow-wrap:anywhere;';
   name.style.cssText='display:block;margin-bottom:2px;color:#111827;font-size:12px;font-weight:700;line-height:1.25;';
   name.textContent=selectedPlace.name;content.appendChild(name);
   if(selectedPlace.address){const address=document.createElement('div');address.style.cssText='color:#475569;font-size:10px;line-height:1.3;';address.textContent=selectedPlace.address;content.appendChild(address);}
   infoWindowRef.current.setContent(content);infoWindowRef.current.open({map:mapRef.current,anchor:selectedMarker});
   mapRef.current.panTo({lat:selectedPlace.lat,lng:selectedPlace.lng});
  }else{infoWindowRef.current?.close();mapRef.current.panTo(center);}
 },[places,center.lat,center.lng,selectedId,ready,t]);
 if(browserKey&&!failed)return <div ref={ref} className="w-full h-full min-h-[360px] rounded-xl" aria-label={t('Interactive Google Map')}/>;
 return <div className="relative w-full h-full min-h-[360px] rounded-xl overflow-hidden bg-[#0b2040] grid-dots" role="img" aria-label={t('Schematic map preview, not to scale; configure Google Maps browser key for actual map')}>
   <svg className="absolute inset-0 w-full h-full" viewBox="0 0 780 570" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
     <rect width="780" height="570" fill="#0b1f3a"/>
     <g stroke="#2c4362" strokeWidth="3" opacity=".75" fill="none"><path d="M-40 80L360 255L800 40M-20 380L340 195L780 430M135 -50L230 590M480 -30L565 590M-20 520L780 250M-20 135L780 350M370 -10L115 580"/><path d="M100 0L800 510M-10 220L790 220M-10 460L790 460" strokeWidth="1.2" stroke="#244163"/></g>
     <circle cx="390" cy="285" r="174" fill="#077ddf" fillOpacity=".09" stroke="#13a9f9" strokeWidth="2" strokeDasharray="8 4"/>
     <g fill="#6489b6" fontSize="19" fontWeight="600"><text x="280" y="84">Nasr City</text><text x="72" y="390">Heliopolis</text><text x="565" y="445">City Stars</text><text x="510" y="180">Cairo</text></g>
   </svg>
   <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 bg-blue-600 border-2 border-sky-300 rounded-xl p-2 text-white shadow-[0_0_23px_#126fff] flex items-center gap-2 text-xs font-bold"><Navigation size={19}/> {t('Your planned business')}</div>
   {(()=>{const positions=[[19,28],[71,20],[81,61],[27,72],[55,79],[73,42]],visiblePlaces=places.slice(0,6),selectedPlace=places.find(p=>p.id===selectedId);if(selectedPlace&&!visiblePlaces.some(p=>p.id===selectedId))visiblePlaces.push(selectedPlace);return visiblePlaces.map(p=>{const i=places.findIndex(place=>place.id===p.id),position=positions[i%positions.length];return <button type="button" key={p.id} onClick={()=>onSelect?.(p)} style={{left:`${position[0]}%`,top:`${position[1]}%`}} className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center gap-1 rounded-lg border border-[#b73d5a] px-2 py-1 bg-[#142846] text-xs font-semibold shadow-lg hover:bg-[#1e3b65] ${selectedId===p.id?'ring-2 ring-white bg-[#26507d]':''}`} title={p.name} aria-pressed={selectedId===p.id}><span className="flex items-center gap-1"><MapPin size={14} className="text-rose-400 fill-rose-600/40"/>{p.name}</span></button>})})()}
   <span className="absolute bottom-3 left-3 badge badge-amber z-20">{t('DEMO schematic map · not to scale')}</span>
   <span className="absolute top-3 right-3 badge badge-blue z-20">{t('Configure Google Maps for real geography')}</span>
 </div>;
}
