import React,{useEffect,useState} from 'react';
import {ArrowLeft,BrainCircuit,CheckCircle2,MessageSquare,RefreshCw,ThumbsDown,ThumbsUp,Users,Lightbulb} from 'lucide-react';
import {Link,useParams} from 'react-router-dom';
import {api} from '../lib/api.js';
import {useAuth} from '../context/AuthContext.jsx';
import {LocalizedTree,useLocale} from '../context/LocaleContext.jsx';
import {PageHeader,Button,Loading,Feedback,Empty,Badge} from '../components/UI.jsx';

const toneClasses={sky:['border-sky-700/50','text-sky-400'],emerald:['border-emerald-700/50','text-emerald-400'],rose:['border-rose-700/50','text-rose-400'],amber:['border-amber-700/50','text-amber-400']};
function ListCard({title,items,Icon,tone='sky'}){const [border,iconColor]=toneClasses[tone]||toneClasses.sky;return <section className={`panel p-5 ${border}`}><h2 className="flex items-center gap-3 font-extrabold text-lg"><Icon size={21} className={iconColor}/>{title}</h2>{items?.length?<ul className="mt-4 space-y-3">{items.map((item,i)=><li key={i} className="flex gap-3 text-sm text-soft leading-6"><CheckCircle2 size={16} className="text-emerald-400 shrink-0 mt-1"/>{item}</li>)}</ul>:<p className="text-muted text-sm mt-4">No evidence found in the available reviews.</p>}</section>}
function Sentiment({data}){const total=Math.max(1,(data.positive||0)+(data.negative||0)+(data.neutral||0));const bars=[['Positive',data.positive,'text-emerald-300','bg-emerald-400'],['Neutral',data.neutral,'text-amber-300','bg-amber-400'],['Negative',data.negative,'text-rose-300','bg-rose-400']];return <section className="panel p-5"><div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-3 font-extrabold text-lg"><BrainCircuit className="text-cyan-400" size={22}/>Sentiment Summary</h2><Badge tone="blue">{total} classified mentions</Badge></div><div className="grid sm:grid-cols-3 gap-3 mt-5">{bars.map(([label,value,textColor,barColor])=><div key={label} className="panel-subtle p-4"><p className="text-muted text-xs">{label}</p><strong className={`text-2xl ${textColor}`}>{value||0}</strong><div className="h-2 rounded-full bg-[#102b50] mt-3 overflow-hidden"><div className={`h-full ${barColor}`} style={{width:`${Math.min(100,((value||0)/total)*100)}%`}}/></div></div>)}</div><p className="text-soft text-sm leading-6 mt-5">{data.summary}</p></section>}
export default function CustomerAnalytics(){
 const {id}=useParams(),{token}=useAuth(),{locale}=useLocale();
 const [project,setProject]=useState(null),[analytics,setAnalytics]=useState(null),[places,setPlaces]=useState([]),[selectedPlaceIds,setSelectedPlaceIds]=useState([]),[reviewFetchErrors,setReviewFetchErrors]=useState([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function refresh(){
  setLoading(true);setError('');
  try{
   const [projectResult,analyticsResult,analysisResult]=await Promise.all([api(`/projects/${id}`,{token}),api(`/projects/${id}/customer-analytics?locale=${locale}`,{token}),api(`/projects/${id}/analysis?locale=${locale}`,{token})]);
   const availablePlaces=analysisResult.analysis?.places||[];
   setProject(projectResult.project);setAnalytics(analyticsResult.analytics);setPlaces(availablePlaces);setSelectedPlaceIds(availablePlaces.slice(0,3).map(place=>place.id));
  }catch(e){setError(e.message)}finally{setLoading(false)}
 }
 useEffect(()=>{refresh()},[id,token,locale]);
 function togglePlace(id){
  setSelectedPlaceIds(current=>current.includes(id)?current.filter(placeId=>placeId!==id):current.length<3?[...current,id]:current);
 }
 async function run(){
  if(!selectedPlaceIds.length){setError('Select at least one competitor before analyzing reviews');return}
  setBusy(true);setError('');setReviewFetchErrors([]);
  try{
   const result=await api(`/projects/${id}/customer-analytics`,{method:'POST',body:{placeIds:selectedPlaceIds,locale},token});
   setAnalytics(result.analytics);setReviewFetchErrors(result.reviewFetchErrors||[]);
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 if(loading)return <Loading/>;if(error&&!project)return <Feedback error={error}/>;
 return <LocalizedTree><div>
  <PageHeader eyebrow="Customer Intelligence" title="Customer Analytics" subtitle={`${project?.name||'Business'} · Review-based insights for better retail decisions.`} actions={<div className="flex gap-2"><Link className="btn btn-secondary" to={`/app/market/${id}`}><ArrowLeft size={16}/> Market Report</Link><Button variant="primary" onClick={run} loading={busy} disabled={!places.length}>{analytics?'Refresh Analysis':'Analyze Selected Reviews'}</Button></div>}/>
  <Feedback error={error}/>
  {places.length>0&&<section className="panel p-5 mb-5">
   <div className="flex flex-wrap items-start justify-between gap-3 mb-4"><div><h2 className="font-bold text-lg">Choose review sources</h2><p className="text-sm text-muted mt-1">Select up to 3 businesses. Google may return up to five reviews per business, or none.</p></div><Badge tone="blue">{selectedPlaceIds.length} / 3 selected</Badge></div>
   <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[440px] overflow-y-auto scrollbar">
    {places.map(place=>{const selected=selectedPlaceIds.includes(place.id);return <label key={place.id} className={`panel-subtle p-3 flex items-start gap-3 cursor-pointer transition ${selected?'border-sky-400 ring-1 ring-sky-400/40':''}`}>
     <input type="checkbox" className="mt-1 accent-sky-400" checked={selected} disabled={busy||(!selected&&selectedPlaceIds.length>=3)} onChange={()=>togglePlace(place.id)}/>
     <span className="min-w-0"><span className="block font-semibold text-sm truncate">{place.name}</span><span className="block text-xs text-muted mt-1">★ {place.rating??'—'} · {place.reviewCount||0} ratings</span><span className="block text-[11px] text-muted mt-1 truncate">{place.address}</span></span>
    </label>})}
   </div>
  </section>}
  {reviewFetchErrors.length>0&&<div className="panel border-amber-500/40 p-4 mb-5 text-sm text-amber-200"><strong>Some place details could not be loaded:</strong> {reviewFetchErrors.map(item=>`${item.place}: ${item.error}`).join(' · ')}</div>}
  {!analytics?<Empty title="No customer analysis yet" subtitle={places.length?'Choose businesses above, then analyze their available reviews.':'Run market analysis first to find nearby businesses.'} icon={Users}/>:analytics.reviewCount===0?
   <Empty title="No written reviews were returned" subtitle="Google returned no review text for the selected businesses, so there is no real review content to analyze. Try selecting different businesses above." icon={MessageSquare}/>:
   <><div className="flex flex-wrap items-center gap-3 mb-5"><Badge tone={analytics.aiMode==='gemini'?'green':'amber'}>{analytics.aiMode==='gemini'?'Gemini analysis':'Heuristic analysis'}</Badge><Badge tone="blue">{analytics.reviewCount} available reviews analyzed</Badge><span className="text-muted text-xs">Results are observations from available review text, not a customer census.</span></div><Sentiment data={analytics.sentiment||{}}/><div className="grid lg:grid-cols-2 gap-5 mt-5"><ListCard title="Common Complaints" items={analytics.complaints} Icon={ThumbsDown} tone="rose"/><ListCard title="Appreciated Services" items={analytics.appreciatedServices} Icon={ThumbsUp} tone="emerald"/><ListCard title="Customer Preferences" items={analytics.preferences} Icon={Users} tone="sky"/><ListCard title="Mentioned Product Categories" items={analytics.productCategories} Icon={MessageSquare} tone="amber"/><ListCard title="Competitor Strengths" items={analytics.competitorStrengths} Icon={ThumbsUp} tone="emerald"/><ListCard title="Competitor Weaknesses" items={analytics.competitorWeaknesses} Icon={ThumbsDown} tone="rose"/></div><div className="mt-5"><ListCard title="Suggested Marketing and Experience Actions" items={analytics.marketingSuggestions} Icon={Lightbulb} tone="sky"/></div></>}
 </div></LocalizedTree>;
}
