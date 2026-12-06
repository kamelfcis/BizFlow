import React,{useEffect,useMemo,useState} from 'react';
import {AlertTriangle,ArrowDownToLine,ArrowUpFromLine,Boxes,Check,ClipboardList,Edit3,Package,Plus,RefreshCw,Search,ShoppingCart,Tags,Trash2,Truck} from 'lucide-react';
import {useSearchParams} from 'react-router-dom';
import {api,money} from '../lib/api.js';
import {useAuth} from '../context/AuthContext.jsx';
import {LocalizedTree,useLocale} from '../context/LocaleContext.jsx';
import {PageHeader,Button,Field,Select,Badge,Loading,Empty,Feedback,Modal} from '../components/UI.jsx';

const emptySupplier={name:'',contact_name:'',phone:'',email:'',notes:''};
const emptyCategory={name:''};
const emptyProduct={name:'',sku:'',category:'',supplier_id:'',unit:'unit',cost_price:'',sale_price:'',stock_quantity:'0',reorder_level:'0'};
const metricTones={sky:'from-sky-500/15 to-blue-500/5 border-sky-400/20 text-sky-300',amber:'from-amber-500/15 to-orange-500/5 border-amber-400/20 text-amber-300',emerald:'from-emerald-500/15 to-teal-500/5 border-emerald-400/20 text-emerald-300'};
function MetricCard({icon:Icon,label,value,detail,tone='sky'}){return <div className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br p-5 ${metricTones[tone]}`}><div className="absolute -right-4 -top-5 h-24 w-24 rounded-full bg-white/[0.03]"/><div className="relative flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-muted">{label}</p><p className="mt-3 text-3xl font-black tracking-tight text-white">{value}</p><p className="mt-2 text-xs text-soft">{detail}</p></div><div className={`rounded-xl border border-white/10 bg-white/[0.04] p-3 ${metricTones[tone].split(' ').at(-1)}`}><Icon size={20}/></div></div></div>}
function TabButton({active,onClick,icon:Icon,label,count}){return <button type="button" role="tab" aria-selected={active} onClick={onClick} className={`flex min-w-[150px] flex-1 items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition ${active?'bg-sky-500/15 text-white ring-1 ring-sky-400/45':'text-muted hover:bg-white/[0.04] hover:text-white'}`}><span className="flex items-center gap-3"><Icon size={18} className={active?'text-sky-300':'text-muted'}/><span className="font-semibold text-sm">{label}</span></span><span className={`rounded-full px-2 py-0.5 text-[11px] ${active?'bg-sky-400/15 text-sky-200':'bg-white/[0.06]'}`}>{count}</span></button>}
export default function RetailOperations(){
 const {token}=useAuth(),{locale}=useLocale(),[params,setParams]=useSearchParams();
 const [projects,setProjects]=useState([]),[selected,setSelected]=useState(''),[products,setProducts]=useState([]),[suppliers,setSuppliers]=useState([]),[categories,setCategories]=useState([]),[movements,setMovements]=useState([]),[summary,setSummary]=useState({productCount:0,lowStockCount:0,inventoryCost:0});
 const [projectsLoading,setProjectsLoading]=useState(true),[dataLoading,setDataLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[tab,setTab]=useState('inventory'),[query,setQuery]=useState('');
 const [supplierModal,setSupplierModal]=useState(false),[editingSupplier,setEditingSupplier]=useState(null),[supplierForm,setSupplierForm]=useState(emptySupplier);
 const [categoryModal,setCategoryModal]=useState(false),[editingCategory,setEditingCategory]=useState(null),[categoryForm,setCategoryForm]=useState(emptyCategory);
 const [productModal,setProductModal]=useState(false),[editingProduct,setEditingProduct]=useState(null),[productForm,setProductForm]=useState(emptyProduct);
 const [movementModal,setMovementModal]=useState(false),[movementTarget,setMovementTarget]=useState(null),[movementForm,setMovementForm]=useState({type:'in',quantity:'',note:''});

 async function load(id=selected){
  if(!id)return;
  setDataLoading(true);setError('');
  try{
   const [productData,supplierData,categoryData,inventoryData,movementData]=await Promise.all([
    api(`/projects/${id}/products`,{token}),api(`/projects/${id}/suppliers`,{token}),api(`/projects/${id}/categories`,{token}),
    api(`/projects/${id}/inventory-summary`,{token}),api(`/projects/${id}/inventory-movements`,{token})
   ]);
   setProducts(productData.products);setSuppliers(supplierData.suppliers);setCategories(categoryData.categories);setSummary(inventoryData.summary);setMovements(movementData.movements);
  }catch(e){setError(e.message)}finally{setDataLoading(false)}
 }
 useEffect(()=>{
  let active=true;setProjectsLoading(true);
  api('/projects',{token}).then(data=>{
   if(!active)return;
   setProjects(data.projects);
   const id=data.projects.find(project=>String(project.id)===params.get('project'))?.id||data.projects[0]?.id||'';
   setSelected(String(id));
   if(id)setParams(previous=>{const next=new URLSearchParams(previous);next.set('project',String(id));return next});
  }).catch(e=>{if(active)setError(e.message)}).finally(()=>{if(active)setProjectsLoading(false)});
  return()=>{active=false};
 },[token]);
 useEffect(()=>{if(selected)load(selected)},[selected,token]);
 const filteredProducts=useMemo(()=>products.filter(product=>[product.name,product.category,product.sku,product.supplier_name].some(value=>String(value||'').toLowerCase().includes(query.toLowerCase()))),[products,query]);
 const filteredSuppliers=useMemo(()=>suppliers.filter(supplier=>[supplier.name,supplier.contact_name,supplier.phone,supplier.email].some(value=>String(value||'').toLowerCase().includes(query.toLowerCase()))),[suppliers,query]);
 const filteredCategories=useMemo(()=>categories.filter(category=>category.name.toLowerCase().includes(query.toLowerCase())),[categories,query]);

 function changeProject(id){setSelected(id);setQuery('');setParams(previous=>{const next=new URLSearchParams(previous);if(id)next.set('project',id);else next.delete('project');return next})}
 function openSupplier(supplier=null){setEditingSupplier(supplier);setSupplierForm(supplier?{name:supplier.name,contact_name:supplier.contact_name||'',phone:supplier.phone||'',email:supplier.email||'',notes:supplier.notes||''}:{...emptySupplier});setSupplierModal(true)}
 function openCategory(category=null){setEditingCategory(category);setCategoryForm(category?{name:category.name}:{...emptyCategory});setCategoryModal(true)}
 async function saveSupplier(event){
  event.preventDefault();setBusy(true);setError('');
  try{
   if(editingSupplier)await api(`/suppliers/${editingSupplier.id}`,{method:'PATCH',token,body:supplierForm});
   else await api(`/projects/${selected}/suppliers`,{method:'POST',token,body:supplierForm});
   setSupplierModal(false);setEditingSupplier(null);await load(selected);
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function removeSupplier(supplier){
  if(!window.confirm(`Delete supplier "${supplier.name}"? Linked products will remain but lose this supplier.`))return;
  setBusy(true);setError('');
  try{await api(`/suppliers/${supplier.id}`,{method:'DELETE',token});await load(selected)}catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function saveCategory(event){
  event.preventDefault();setBusy(true);setError('');
  try{
   const result=editingCategory
    ?await api(`/categories/${editingCategory.id}`,{method:'PATCH',token,body:categoryForm})
    :await api(`/projects/${selected}/categories`,{method:'POST',token,body:categoryForm});
   if(!editingCategory)setProductForm(form=>({...form,category:form.category||result.category.name}));
   setCategoryModal(false);setEditingCategory(null);setCategoryForm(emptyCategory);await load(selected);
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function removeCategory(category){
  if(category.product_count>0){setError('Move products to another category before deleting this one.');return}
  if(!window.confirm(`Delete category "${category.name}"?`))return;
  setBusy(true);setError('');
  try{await api(`/categories/${category.id}`,{method:'DELETE',token});await load(selected)}catch(e){setError(e.message)}finally{setBusy(false)}
 }
 function openProduct(product=null){
  setEditingProduct(product);
  setProductForm(product?{name:product.name,sku:product.sku||'',category:product.category||categories[0]?.name||'',supplier_id:product.supplier_id?String(product.supplier_id):'',unit:product.unit||'unit',cost_price:String(product.cost_price),sale_price:String(product.sale_price),stock_quantity:String(product.stock_quantity),reorder_level:String(product.reorder_level)}:{...emptyProduct,category:categories[0]?.name||''});
  setProductModal(true);
 }
 async function saveProduct(event){
  event.preventDefault();setBusy(true);setError('');
  const {stock_quantity,...editable}=productForm;
  const body={...editable,supplier_id:productForm.supplier_id||null,cost_price:Number(productForm.cost_price),sale_price:Number(productForm.sale_price),reorder_level:Number(productForm.reorder_level)};
  if(!editingProduct)body.stock_quantity=Number(stock_quantity);
  try{
   if(editingProduct)await api(`/products/${editingProduct.id}`,{method:'PATCH',token,body});
   else await api(`/projects/${selected}/products`,{method:'POST',token,body});
   setProductModal(false);setEditingProduct(null);await load(selected);
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function removeProduct(product){
  if(!window.confirm(`Delete "${product.name}" and its inventory movement history? This cannot be undone.`))return;
  setBusy(true);setError('');
  try{await api(`/products/${product.id}`,{method:'DELETE',token});await load(selected)}catch(e){setError(e.message)}finally{setBusy(false)}
 }
 function openMovement(product,type){setMovementTarget(product);setMovementForm({type,quantity:'',note:''});setMovementModal(true)}
 async function saveMovement(event){
  event.preventDefault();if(!movementTarget)return;
  let type=movementForm.type,quantity=Number(movementForm.quantity),note=movementForm.note.trim();
  if(!Number.isFinite(quantity)||quantity<0||(type!=='adjustment'&&quantity===0)){setError(type==='adjustment'?'Enter a valid stock count':'Enter a quantity greater than zero');return}
  if(type==='adjustment'){
   const difference=quantity-Number(movementTarget.stock_quantity);
   if(difference===0){setError('Stock is already at that quantity');return}
   type=difference>0?'in':'out';quantity=Math.abs(difference);note=note||`Stock count correction to ${movementForm.quantity} ${movementTarget.unit}`;
  }
  setBusy(true);setError('');
  try{
   await api(`/products/${movementTarget.id}/inventory`,{method:'POST',token,body:{type,quantity,note:note||(type==='in'?'Stock received':'Stock removed')}});
   setMovementModal(false);setMovementTarget(null);await load(selected);
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 if(projectsLoading)return <Loading/>;
 if(!projects.length)return <Empty title="Create a business first" subtitle="Retail operations belong to a business project." icon={Boxes}/>;

 const tabs=[{id:'suppliers',label:'Suppliers',icon:Truck,count:suppliers.length},{id:'categories',label:'Categories',icon:Tags,count:categories.length},{id:'products',label:'Products',icon:Package,count:products.length},{id:'inventory',label:'Inventory Items',icon:Boxes,count:products.length}];
 return <LocalizedTree><div className="fade-in">
  <PageHeader eyebrow="Retail Operations" title="Inventory & Supply" subtitle="Keep suppliers, product records, and stock movements organized in one workspace." actions={<Button onClick={()=>load()} loading={dataLoading}><RefreshCw size={16}/> Refresh data</Button>}/>
  <Feedback error={error}/>
  <div className="panel p-4 mb-5 flex flex-wrap items-end gap-4">
   <label className="block min-w-[240px] flex-1 sm:flex-none"><span className="label">Selected Business</span><select className="field" value={selected} onChange={event=>changeProject(event.target.value)}>{projects.map(project=><option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
   <div className="flex-1 text-xs text-muted pb-2">Inventory figures update when you create a product or record a stock movement.</div>
  </div>
  <div className="grid gap-4 md:grid-cols-3 mb-5">
   <MetricCard icon={Package} label="Products tracked" value={summary.productCount} detail={`${products.filter(product=>product.stock_quantity>0).length} currently in stock`} tone="sky"/>
   <MetricCard icon={AlertTriangle} label="Low-stock items" value={summary.lowStockCount} detail={summary.lowStockCount?'Replenishment may be needed':'All products are above reorder level'} tone={summary.lowStockCount?'amber':'emerald'}/>
   <MetricCard icon={ShoppingCart} label="Inventory cost" value={money(summary.inventoryCost)} detail="On-hand quantity × unit cost" tone="emerald"/>
  </div>
  <div className="panel p-2 mb-5" role="tablist" aria-label="Retail operations sections"><div className="flex flex-col gap-2 sm:flex-row">{tabs.map(item=><TabButton key={item.id} active={tab===item.id} onClick={()=>{setTab(item.id);setQuery('')}} icon={item.icon} label={item.label} count={item.count}/>)}</div></div>
  {dataLoading?<div className="panel"><Loading label="Loading retail records..."/></div>:<>
   {tab!=='inventory'&&<div className="panel p-3 mb-4 flex flex-wrap items-center gap-3"><Search size={17} className="text-muted"/><input className="flex-1 min-w-[180px] bg-transparent py-2 text-sm outline-none placeholder:text-muted" value={query} onChange={event=>setQuery(event.target.value)} placeholder={tab==='suppliers'?'Search suppliers by name or contact...':tab==='categories'?'Search categories...':'Search products by name, SKU, category, or supplier...'}/><Badge tone="blue">{tab==='suppliers'?filteredSuppliers.length:tab==='categories'?filteredCategories.length:filteredProducts.length} results</Badge></div>}
   {tab==='suppliers'&&<section className="panel p-5">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-extrabold">Supplier directory</h2><p className="mt-1 text-sm text-muted">Maintain contact details for the businesses that supply your products.</p></div><Button variant="primary" onClick={()=>openSupplier()}><Plus size={16}/> Add supplier</Button></div>
    {filteredSuppliers.length?<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filteredSuppliers.map(supplier=><article key={supplier.id} className="panel-subtle p-5 transition hover:border-sky-500/60"><div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><div className="rounded-xl border border-sky-400/20 bg-sky-400/10 p-3 text-sky-300"><Truck size={20}/></div><div><h3 className="font-bold">{supplier.name}</h3><p className="text-xs text-muted mt-1">{products.filter(product=>Number(product.supplier_id)===supplier.id).length} linked products</p></div></div><Badge tone="blue">Supplier</Badge></div><div className="mt-5 space-y-2 text-sm">{supplier.contact_name&&<p><span className="text-muted">Contact </span>{supplier.contact_name}</p>}{supplier.phone&&<p><span className="text-muted">Phone </span>{supplier.phone}</p>}{supplier.email&&<p className="break-all"><span className="text-muted">Email </span>{supplier.email}</p>}{supplier.notes&&<p className="text-xs text-muted pt-2">{supplier.notes}</p>}{!supplier.phone&&!supplier.email&&!supplier.contact_name&&<p className="text-xs text-muted">Add contact details to complete this supplier record.</p>}</div><div className="mt-5 flex gap-2 border-t border-[#1d3b61] pt-4"><Button className="flex-1" onClick={()=>openSupplier(supplier)}><Edit3 size={15}/> Edit</Button><Button variant="danger" onClick={()=>removeSupplier(supplier)} disabled={busy}><Trash2 size={15}/> Delete</Button></div></article>)}</div>:<Empty title={query?'No suppliers match your search':'No suppliers yet'} subtitle={query?'Try another name, phone, or email.':'Add supplier contacts here, then link them to products.'} icon={Truck}/>}
   </section>}
   {tab==='categories'&&<section className="panel p-5">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-extrabold">Product categories</h2><p className="mt-1 text-sm text-muted">Create reusable categories for this business. Products select from this list.</p></div><Button variant="primary" onClick={()=>openCategory()}><Plus size={16}/> Add category</Button></div>
    {filteredCategories.length?<div className="overflow-x-auto"><table className="w-full min-w-[540px] text-left text-sm"><thead><tr className="border-b border-[#25466e] text-xs uppercase tracking-wide text-muted"><th className="px-3 py-3">Category</th><th className="px-3 py-3">Products</th><th className="px-3 py-3 text-right">Actions</th></tr></thead><tbody>{filteredCategories.map(category=><tr key={category.id} className="border-b border-[#18385e] last:border-0"><td className="px-3 py-4"><div className="flex items-center gap-3"><span className="rounded-lg bg-violet-400/10 p-2 text-violet-300"><Tags size={17}/></span><span className="font-bold">{category.name}</span></div></td><td className="px-3 py-4 text-muted">{category.product_count} {category.product_count===1?'product':'products'}</td><td className="px-3 py-4"><div className="flex justify-end gap-2"><Button onClick={()=>openCategory(category)} aria-label={`Edit ${category.name}`}><Edit3 size={15}/> Edit</Button><Button variant="danger" onClick={()=>removeCategory(category)} disabled={busy||category.product_count>0} title={category.product_count>0?'Move products to another category before deleting':''} aria-label={`Delete ${category.name}`}><Trash2 size={15}/></Button></div></td></tr>)}</tbody></table></div>:<Empty title={query?'No categories match your search':'No categories yet'} subtitle={query?'Try a different category name.':'Add a category before creating products.'} icon={Tags}/>}
   </section>}
   {tab==='products'&&<section className="panel p-5">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-extrabold">Product catalogue</h2><p className="mt-1 text-sm text-muted">Create and maintain product details, pricing, supplier links, and reorder levels.</p></div><Button variant="primary" onClick={()=>openProduct()}><Plus size={16}/> Add product</Button></div>
    {filteredProducts.length?<div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b border-[#25466e] text-xs uppercase tracking-wide text-muted"><th className="px-3 py-3">Product</th><th className="px-3 py-3">Supplier</th><th className="px-3 py-3">Cost</th><th className="px-3 py-3">Sale price</th><th className="px-3 py-3">Stock</th><th className="px-3 py-3 text-right">Actions</th></tr></thead><tbody>{filteredProducts.map(product=><tr key={product.id} className="border-b border-[#18385e] last:border-0"><td className="px-3 py-4"><div className="font-bold">{product.name}</div><div className="text-xs text-muted mt-1">{product.sku||'No SKU'} · {product.category}</div></td><td className="px-3 py-4 text-soft">{product.supplier_name||'Unassigned'}</td><td className="px-3 py-4">{money(product.cost_price)}</td><td className="px-3 py-4">{money(product.sale_price)}</td><td className="px-3 py-4"><span className={product.low_stock?'text-amber-300':'text-emerald-300'}>{product.stock_quantity} {product.unit}</span><div className="text-xs text-muted mt-1">Reorder at {product.reorder_level}</div></td><td className="px-3 py-4"><div className="flex justify-end gap-2"><Button onClick={()=>openProduct(product)} aria-label={`Edit ${product.name}`}><Edit3 size={15}/> Edit</Button><Button variant="danger" onClick={()=>removeProduct(product)} disabled={busy} aria-label={`Delete ${product.name}`}><Trash2 size={15}/></Button></div></td></tr>)}</tbody></table></div>:<Empty title={query?'No products match your search':'No products yet'} subtitle={query?'Try a different product name, SKU, or supplier.':'Add your first product to start managing prices and inventory.'} icon={Package}/>}
   </section>}
   {tab==='inventory'&&<div className="space-y-5">
    <section className="panel p-5"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-extrabold">Stock on hand</h2><p className="mt-1 text-sm text-muted">Receive stock, record stock leaving, or reconcile a physical count.</p></div><Button variant="primary" onClick={()=>openProduct()}><Plus size={16}/> Add inventory item</Button></div>
     {products.length?<div className="overflow-x-auto"><table className="w-full min-w-[920px] text-left text-sm"><thead><tr className="border-b border-[#25466e] text-xs uppercase tracking-wide text-muted"><th className="px-3 py-3">Item</th><th className="px-3 py-3">On hand</th><th className="px-3 py-3">Reorder point</th><th className="px-3 py-3">Stock value</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 text-right">Actions</th></tr></thead><tbody>{products.map(product=><tr key={product.id} className="border-b border-[#18385e] last:border-0"><td className="px-3 py-4"><div className="font-bold">{product.name}</div><div className="text-xs text-muted mt-1">{product.sku||product.category} · {product.supplier_name||'No supplier'}</div></td><td className="px-3 py-4 font-bold">{product.stock_quantity} <span className="text-xs text-muted">{product.unit}</span></td><td className="px-3 py-4 text-muted">{product.reorder_level} {product.unit}</td><td className="px-3 py-4">{money(product.stock_quantity*product.cost_price)}</td><td className="px-3 py-4">{product.low_stock?<Badge tone="amber"><AlertTriangle size={12}/> Low stock</Badge>:<Badge tone="green"><Check size={12}/> In range</Badge>}</td><td className="px-3 py-4"><div className="flex flex-wrap justify-end gap-2"><Button onClick={()=>openMovement(product,'in')} disabled={busy}><ArrowDownToLine size={15}/> Receive</Button><Button onClick={()=>openMovement(product,'out')} disabled={busy}><ArrowUpFromLine size={15}/> Remove</Button><Button onClick={()=>openMovement(product,'adjustment')} disabled={busy}>Set count</Button><Button onClick={()=>openProduct(product)} disabled={busy} aria-label={`Edit ${product.name}`}><Edit3 size={15}/> Edit</Button><Button variant="danger" onClick={()=>removeProduct(product)} disabled={busy} aria-label={`Delete ${product.name}`}><Trash2 size={15}/></Button></div></td></tr>)}</tbody></table></div>:<Empty title="No inventory items yet" subtitle="Create a product first; products are the inventory items tracked here." icon={Boxes}/>}
    </section>
    <section className="panel p-5"><div className="flex items-center gap-3 mb-4"><div className="rounded-xl bg-violet-400/10 p-2.5 text-violet-300"><ClipboardList size={20}/></div><div><h2 className="font-bold text-lg">Recent stock activity</h2><p className="text-xs text-muted">Latest 100 recorded movements</p></div></div>
     {movements.length?<div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead><tr className="border-b border-[#25466e] text-xs uppercase tracking-wide text-muted"><th className="px-3 py-3">Product</th><th className="px-3 py-3">Movement</th><th className="px-3 py-3">Quantity</th><th className="px-3 py-3">Note</th><th className="px-3 py-3">Recorded</th></tr></thead><tbody>{movements.map(movement=><tr key={movement.id} className="border-b border-[#18385e] last:border-0"><td className="px-3 py-3 font-semibold">{movement.product_name}</td><td className="px-3 py-3"><Badge tone={movement.type==='in'?'green':movement.type==='out'?'amber':'blue'}>{movement.type==='in'?'Stock in':movement.type==='out'?'Stock out':'Adjustment'}</Badge></td><td className="px-3 py-3">{movement.quantity} {movement.unit}</td><td className="px-3 py-3 text-muted">{movement.note||'—'}</td><td className="px-3 py-3 text-xs text-muted">{new Date(movement.created_at).toLocaleString(locale==='ar'?'ar-EG':'en-GB')}</td></tr>)}</tbody></table></div>:<p className="rounded-xl border border-dashed border-[#284a73] p-6 text-center text-sm text-muted">No stock movements have been recorded yet.</p>}
    </section>
   </div>}
  </>}
  <Modal open={supplierModal} onClose={()=>setSupplierModal(false)} title={editingSupplier?'Edit supplier':'Add supplier'}>
   <form onSubmit={saveSupplier} className="space-y-4"><Field label="Supplier name" required value={supplierForm.name} onChange={event=>setSupplierForm({...supplierForm,name:event.target.value})} placeholder="Local Roasters"/><Field label="Contact person" value={supplierForm.contact_name} onChange={event=>setSupplierForm({...supplierForm,contact_name:event.target.value})}/><Field label="Phone" value={supplierForm.phone} onChange={event=>setSupplierForm({...supplierForm,phone:event.target.value})}/><Field label="Email" type="email" value={supplierForm.email} onChange={event=>setSupplierForm({...supplierForm,email:event.target.value})}/><Field label="Notes" textarea value={supplierForm.notes} onChange={event=>setSupplierForm({...supplierForm,notes:event.target.value})}/><Button type="submit" variant="primary" loading={busy} className="w-full">{editingSupplier?'Save supplier changes':'Create supplier'}</Button></form>
  </Modal>
  <Modal open={productModal} onClose={()=>setProductModal(false)} title={editingProduct?'Edit product':'Add product'}>
   <form onSubmit={saveProduct} className="space-y-4"><Field label="Product name" required value={productForm.name} onChange={event=>setProductForm({...productForm,name:event.target.value})} placeholder="House Blend"/><div className="grid sm:grid-cols-2 gap-3"><Field label="SKU" value={productForm.sku} onChange={event=>setProductForm({...productForm,sku:event.target.value})} placeholder="COF-001"/><Select label="Category" required value={productForm.category} onChange={event=>setProductForm({...productForm,category:event.target.value})} options={categories.length?categories.map(category=>[category.name,category.name]):[['','Create a category first']]}/></div>{!categories.length&&<Button type="button" onClick={()=>openCategory()}><Plus size={15}/> Create category</Button>}<Select label="Supplier" value={productForm.supplier_id} onChange={event=>setProductForm({...productForm,supplier_id:event.target.value})} options={[[ '', 'No supplier'],...suppliers.map(supplier=>[String(supplier.id),supplier.name])]}/><div className="grid sm:grid-cols-2 gap-3"><Field label="Unit" required value={productForm.unit} onChange={event=>setProductForm({...productForm,unit:event.target.value})} placeholder="piece, kg, bag"/><Field label="Reorder level" required type="number" min="0" step="0.01" value={productForm.reorder_level} onChange={event=>setProductForm({...productForm,reorder_level:event.target.value})}/><Field label="Cost price" required type="number" min="0" step="0.01" value={productForm.cost_price} onChange={event=>setProductForm({...productForm,cost_price:event.target.value})}/><Field label="Sale price" required type="number" min="0" step="0.01" value={productForm.sale_price} onChange={event=>setProductForm({...productForm,sale_price:event.target.value})}/></div>{!editingProduct&&<Field label="Opening stock" required type="number" min="0" step="0.01" value={productForm.stock_quantity} onChange={event=>setProductForm({...productForm,stock_quantity:event.target.value})}/>}<Button type="submit" variant="primary" loading={busy} disabled={!categories.length} className="w-full">{editingProduct?'Save product changes':'Create product'}</Button></form>
  </Modal>
  <Modal open={categoryModal} onClose={()=>setCategoryModal(false)} title={editingCategory?'Edit category':'Add category'}>
   <form onSubmit={saveCategory} className="space-y-4"><Feedback error={error}/><Field label="Category name" required maxLength={80} value={categoryForm.name} onChange={event=>setCategoryForm({...categoryForm,name:event.target.value})} placeholder="Beverages"/><p className="text-xs text-muted">Category names are unique within this business. Renaming one also updates its products.</p><Button type="submit" variant="primary" loading={busy} className="w-full">{editingCategory?'Save category changes':'Create category'}</Button></form>
  </Modal>
  <Modal open={movementModal} onClose={()=>setMovementModal(false)} title={movementForm.type==='in'?'Receive stock':movementForm.type==='out'?'Remove stock':'Set stock count'}>
   {movementTarget&&<form onSubmit={saveMovement} className="space-y-4"><div className="panel-subtle p-3"><p className="font-semibold">{movementTarget.name}</p><p className="text-xs text-muted mt-1">Current stock: {movementTarget.stock_quantity} {movementTarget.unit}</p></div><Field label={movementForm.type==='adjustment'?`Counted stock (${movementTarget.unit})`:'Quantity'} required type="number" min={movementForm.type==='adjustment'?'0':'0.01'} step="0.01" value={movementForm.quantity} onChange={event=>setMovementForm({...movementForm,quantity:event.target.value})} hint={movementForm.type==='adjustment'?'Enter the physical count; BizFlow records the difference as a stock movement.':'Enter the amount to add or remove.'}/><Field label="Note (optional)" value={movementForm.note} onChange={event=>setMovementForm({...movementForm,note:event.target.value})} placeholder="Delivery, sale, damage, stock count..."/><Button type="submit" variant="primary" loading={busy} className="w-full">Save stock movement</Button></form>}
  </Modal>
 </div></LocalizedTree>;
}
