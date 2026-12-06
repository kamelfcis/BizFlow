import React,{useEffect,useMemo,useState} from 'react';
import {BadgeDollarSign,Boxes,CheckCircle2,Package,Plus,Receipt,RefreshCw,Search,ShoppingBag,TrendingUp} from 'lucide-react';
import {useSearchParams} from 'react-router-dom';
import {api,money,dateLabel} from '../lib/api.js';
import {useAuth} from '../context/AuthContext.jsx';
import {LocalizedTree} from '../context/LocaleContext.jsx';
import {PageHeader,Button,Field,Select,Badge,Loading,Empty,Feedback} from '../components/UI.jsx';

const metricTones={
 sky:'from-sky-500/15 to-blue-500/5 border-sky-400/20 text-sky-300',
 emerald:'from-emerald-500/15 to-teal-500/5 border-emerald-400/20 text-emerald-300',
 violet:'from-violet-500/15 to-indigo-500/5 border-violet-400/20 text-violet-300'
};

function SalesMetric({icon:Icon,label,value,detail,tone='sky'}){
 return <div className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br p-5 ${metricTones[tone]}`}>
  <div className="absolute -right-4 -top-5 h-24 w-24 rounded-full bg-white/[0.03]"/>
  <div className="relative flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-muted">{label}</p><p className="mt-3 text-3xl font-black tracking-tight text-white">{value}</p><p className="mt-2 text-xs text-soft">{detail}</p></div><div className={`rounded-xl border border-white/10 bg-white/[0.04] p-3 ${metricTones[tone].split(' ').at(-1)}`}><Icon size={20}/></div></div>
 </div>;
}

export default function Sales(){
 const {token}=useAuth(),[params,setParams]=useSearchParams();
 const [projects,setProjects]=useState([]),[selected,setSelected]=useState(''),[products,setProducts]=useState([]),[sales,setSales]=useState([]);
 const [summary,setSummary]=useState({saleCount:0,revenue:0,averageSale:0}),[loading,setLoading]=useState(true),[dataLoading,setDataLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[query,setQuery]=useState('');
 const [form,setForm]=useState({product_id:'',quantity:'1',customer_name:'',payment_method:'cash'});

 async function load(id=selected){
  if(!id)return;
  setDataLoading(true);setError('');
  try{
   const [productData,salesData]=await Promise.all([api(`/projects/${id}/products`,{token}),api(`/projects/${id}/sales`,{token})]);
   setProducts(productData.products);setSales(salesData.sales);setSummary(salesData.summary);
   setForm(current=>({...current,product_id:current.product_id&&productData.products.some(product=>String(product.id)===String(current.product_id))?current.product_id:String(productData.products[0]?.id||'')}));
  }catch(loadError){setError(loadError.message)}finally{setDataLoading(false)}
 }

 useEffect(()=>{
  let active=true;
  api('/projects',{token}).then(data=>{
   if(!active)return;
   setProjects(data.projects);
   const id=data.projects.find(project=>String(project.id)===params.get('project'))?.id||data.projects[0]?.id||'';
   setSelected(String(id));
   if(id)setParams(previous=>{const next=new URLSearchParams(previous);next.set('project',String(id));return next});
  }).catch(loadError=>{if(active)setError(loadError.message)}).finally(()=>{if(active)setLoading(false)});
  return()=>{active=false};
 },[token]);
 useEffect(()=>{if(selected)load(selected)},[selected,token]);

 const chosen=products.find(product=>String(product.id)===String(form.product_id));
 const quantity=Number(form.quantity),total=chosen&&Number.isFinite(quantity)?Number(chosen.sale_price||0)*quantity:0;
 const filteredSales=useMemo(()=>sales.filter(sale=>[
  sale.id,sale.customer_name,sale.payment_method,sale.created_at,...sale.items.map(item=>item.product_name)
 ].some(value=>String(value||'').toLowerCase().includes(query.toLowerCase()))),[sales,query]);

 function changeProject(id){
  setSelected(id);setQuery('');
  setParams(previous=>{const next=new URLSearchParams(previous);if(id)next.set('project',id);else next.delete('project');return next});
 }

 async function submit(event){
  event.preventDefault();
  if(!chosen||!Number.isFinite(quantity)||quantity<=0)return;
  setBusy(true);setError('');
  try{
   await api(`/projects/${selected}/sales`,{method:'POST',token,body:{customer_name:form.customer_name,payment_method:form.payment_method,items:[{product_id:Number(form.product_id),quantity}]}});
   setForm(current=>({...current,quantity:'1',customer_name:''}));
   await load(selected);
  }catch(submitError){setError(submitError.message)}finally{setBusy(false)}
 }

 if(loading)return <Loading/>;
 if(!projects.length)return <LocalizedTree><div><PageHeader eyebrow="Retail Operations" title="Sales & Revenue" subtitle="Record sales, update stock automatically, and monitor realized revenue."/><Empty title="Create a business first" subtitle="Sales belong to a business project." icon={Boxes}/></div></LocalizedTree>;

 return <LocalizedTree><div className="fade-in">
  <PageHeader eyebrow="Retail Operations" title="Sales & Revenue" subtitle="Record sales, update stock automatically, and monitor realized revenue." actions={<Button onClick={()=>load()} loading={dataLoading}><RefreshCw size={16}/> Refresh data</Button>}/>
  <Feedback error={error}/>
  <div className="panel p-4 mb-5 flex flex-wrap items-end gap-4"><label className="block min-w-[240px] flex-1 sm:flex-none"><span className="label">Selected Business</span><select className="field" value={selected} onChange={event=>changeProject(event.target.value)}>{projects.map(project=><option key={project.id} value={project.id}>{project.name}</option>)}</select></label><div className="flex-1 pb-2 text-xs text-muted">Sales update revenue and reduce inventory for the selected business.</div></div>
  <div className="grid gap-4 md:grid-cols-3 mb-5">
   <SalesMetric icon={Receipt} label="Recorded sales" value={summary.saleCount} detail="Completed transactions" tone="sky"/>
   <SalesMetric icon={TrendingUp} label="Revenue" value={money(summary.revenue)} detail="Realized from recorded sales" tone="emerald"/>
   <SalesMetric icon={BadgeDollarSign} label="Average sale" value={money(summary.averageSale)} detail="Revenue divided by sales" tone="violet"/>
  </div>
  {dataLoading?<div className="panel"><Loading label="Loading sales and products..."/></div>:<div className="grid gap-5 xl:grid-cols-[minmax(300px,.8fr)_minmax(0,1.2fr)]">
   <form className="panel p-5 space-y-4" onSubmit={submit}>
    <div className="flex items-start gap-3 border-b border-[#1d3b61] pb-4"><div className="rounded-xl bg-emerald-400/10 p-3 text-emerald-300"><ShoppingBag size={21}/></div><div><h2 className="font-extrabold text-lg">Record a sale</h2><p className="mt-1 text-xs text-muted">Stock and revenue update when you save.</p></div></div>
    {products.length?<>
     <Select label="Product" required value={form.product_id} onChange={event=>setForm({...form,product_id:event.target.value})} options={products.map(product=>[String(product.id),`${product.name} — ${money(product.sale_price)} (${product.stock_quantity} in stock)`])}/>
     {chosen&&chosen.stock_quantity<=0&&<p className="rounded-lg border border-amber-400/25 bg-amber-400/5 p-3 text-xs text-amber-200">This product is out of stock. Receive inventory before recording a sale.</p>}
     <Field label="Quantity" required type="number" min="0.01" step="0.01" max={chosen?.stock_quantity||undefined} value={form.quantity} onChange={event=>setForm({...form,quantity:event.target.value})}/>
     <Field label="Customer name (optional)" value={form.customer_name} onChange={event=>setForm({...form,customer_name:event.target.value})} placeholder="Walk-in customer"/>
     <Select label="Payment method" value={form.payment_method} onChange={event=>setForm({...form,payment_method:event.target.value})} options={[['cash','Cash'],['card','Card'],['wallet','Mobile wallet'],['other','Other']]}/>
     <div className="rounded-xl border border-emerald-400/15 bg-gradient-to-br from-emerald-500/10 to-teal-500/5 p-4"><div className="flex items-center justify-between gap-3"><span className="text-sm text-muted">Sale total</span><strong className="text-2xl font-black text-emerald-300">{money(total)}</strong></div><p className="mt-2 text-xs text-muted">{chosen?`${chosen.name} × ${Number.isFinite(quantity)?quantity:0}`:'Select a product to preview the total'}</p></div>
    </>:<Empty title="No products available" subtitle="Add a product in Retail Operations before recording sales." icon={Package}/>}
    <Button type="submit" variant="primary" loading={busy} disabled={!chosen||chosen.stock_quantity<=0||!Number.isFinite(quantity)||quantity<=0}><Plus size={16}/> Save sale</Button>
    <p className="text-xs leading-5 text-muted">Each sale automatically creates a stock-out movement and a financial income record.</p>
   </form>
   <section className="panel p-5">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-extrabold text-lg">Recent sales</h2><p className="mt-1 text-xs text-muted">Latest transactions for this business</p></div><Badge tone="blue">{filteredSales.length} shown</Badge></div>
    <div className="panel-subtle mb-4 flex items-center gap-3 p-3"><Search size={16} className="text-muted"/><input className="min-w-0 flex-1 bg-transparent py-1 text-sm outline-none placeholder:text-muted" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search sale, customer, product, or payment..."/></div>
    {filteredSales.length?<div className="space-y-3">{filteredSales.map(sale=><article key={sale.id} className="panel-subtle p-4 transition hover:border-sky-500/40">
     <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-start gap-3"><div className="rounded-xl bg-sky-400/10 p-2.5 text-sky-300"><Receipt size={18}/></div><div><h3 className="font-bold">Sale #{sale.id}</h3><p className="mt-1 text-xs text-muted">{dateLabel(sale.created_at)}{sale.customer_name?` · ${sale.customer_name}`:''}</p></div></div><div className="text-right"><strong className="text-lg text-emerald-300">{money(sale.total_amount)}</strong><div className="mt-1"><Badge tone={sale.payment_method==='cash'?'green':'blue'}>{sale.payment_method==='wallet'?'Mobile wallet':sale.payment_method}</Badge></div></div></div>
     <div className="mt-4 flex flex-wrap gap-2 border-t border-[#1d3b61] pt-3">{sale.items.map(item=><span key={item.id} className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-xs text-soft"><Package size={13} className="text-sky-300"/>{item.product_name} <span className="text-muted">× {item.quantity}</span></span>)}</div>
     <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted"><CheckCircle2 size={13} className="text-emerald-400"/>Inventory and financial record updated</p>
    </article>)}</div>:<Empty title={query?'No sales match your search':'No sales recorded'} subtitle={query?'Try searching by another sale, customer, or product.':'Record the first sale to start tracking revenue.'} icon={Receipt}/>}
   </section>
  </div>}
 </div></LocalizedTree>;
}
