import http from 'node:http';
import crypto from 'node:crypto';
import { URL } from 'node:url';
import { openDb, publicUser, ownProject } from './db.js';
import { hashPassword, checkPassword, signJwt, verifyJwt } from './auth.js';
import { demoPlaces, heuristicAdvice } from './demo.js';
import { searchPlaces, placeDetails, resolveLocation, generateChat, enrichAnalysis, analyzeCustomerReviews, translateAnalysisContent, translateChatContent } from './integrations.js';
import {swaggerSpec,swaggerHtml} from './swagger.js';

const bad=(message,status=400)=>Object.assign(new Error(message),{status});
const safeNumber=(v, fallback=0)=>{const n=Number(v);return Number.isFinite(n)?n:fallback;};
const requiredText=(v,field,max=250)=>{if(typeof v!=='string'||!v.trim())throw bad(`${field} is required`);return v.trim().slice(0,max);};
const intId=(v)=>{const n=Number(v);if(!Number.isSafeInteger(n)||n<=0)throw bad('Invalid ID');return n;};
const json=(res,code,obj)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj));};
const columns=(o,allow)=>Object.fromEntries(Object.entries(o||{}).filter(([k,v])=>allow.includes(k)&&v!==undefined));
const update=async (db,table,id,fields)=>{
  if(!Object.keys(fields).length) throw bad('No valid fields supplied');
  await (db.prepare(`UPDATE ${table} SET ${Object.keys(fields).map(k=>`${k}=?`).join(',')} WHERE id=?`).run(...Object.values(fields),id));
};
async function transaction(db,work){
  if(typeof db.transaction==='function')return db.transaction(work);
  db.exec('BEGIN');
  try{const result=await work(db);db.exec('COMMIT');return result;}
  catch(error){try{db.exec('ROLLBACK')}catch{}throw error;}
}
async function readRaw(req){
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>1024*1024)throw bad('Body too large',413);chunks.push(chunk);}
  return Buffer.concat(chunks);
}
const parseJson=(raw)=>{if(!raw?.length)return {};try{return JSON.parse(raw.toString('utf8'));}catch{throw bad('Invalid JSON');}};
function getAnalysis(row){if(!row)return null;return {id:row.id,projectId:row.project_id,competitorCount:row.competitor_count,avgRating:row.avg_rating,
  rentMin:row.rent_min,rentMax:row.rent_max,score:row.score,risk:row.risk,recommendation:row.recommendation,
  strengths:JSON.parse(row.strengths_json||'[]'),weaknesses:JSON.parse(row.weaknesses_json||'[]'),opportunities:JSON.parse(row.opportunities_json||'[]'),
  places:JSON.parse(row.places_json||'[]'),reviews:JSON.parse(row.reviews_json||'[]'),sourceMode:row.source_mode,rentMode:row.rent_mode,aiMode:row.ai_mode,locale:row.locale||'en',createdAt:row.created_at};}
function getCustomerAnalytics(row){if(!row)return null;const read=(key)=>JSON.parse(row[key]||'[]');return {id:row.id,projectId:row.project_id,sentiment:JSON.parse(row.sentiment_json||'{}'),complaints:read('complaints_json'),appreciatedServices:read('appreciated_services_json'),preferences:read('preferences_json'),productCategories:read('product_categories_json'),competitorStrengths:read('competitor_strengths_json'),competitorWeaknesses:read('competitor_weaknesses_json'),marketingSuggestions:read('marketing_suggestions_json'),reviewCount:row.review_count,sourceMode:row.source_mode,aiMode:row.ai_mode,locale:row.locale||'en',createdAt:row.created_at};}
function verifyStripeWebhook(raw,signature,secret){
  if(!signature||!secret)return false;
  const parts=Object.fromEntries(signature.split(',').map(x=>x.split('=')));
  const ts=Number(parts.t); if(!ts||Math.abs(Date.now()/1000-ts)>300)return false;
  const expected=crypto.createHmac('sha256',secret).update(`${ts}.${raw.toString('utf8')}`).digest('hex');
  const provided=parts.v1||'';
  return expected.length===provided.length&&crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(provided));
}
async function stripePost(endpoint,params,secret){
  const response=await fetch(`https://api.stripe.com/v1/${endpoint}`,{method:'POST',headers:{Authorization:`Bearer ${secret}`,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params),signal:AbortSignal.timeout(15000)});
  const data=await response.json();if(!response.ok)throw bad(data.error?.message||'Stripe request failed',502);return data;
}
async function stripeGet(endpoint,secret){
  const response=await fetch(`https://api.stripe.com/v1/${endpoint}`,{headers:{Authorization:`Bearer ${secret}`},signal:AbortSignal.timeout(15000)});
  const data=await response.json();if(!response.ok)throw bad(data.error?.message||'Stripe request failed',502);return data;
}
export function createApp({db=openDb(),env=process.env}={}){
  const secret=env.JWT_SECRET||'LOCAL_DEV_ONLY_CHANGE_ME_MINIMUM_32_CHARACTERS';
  const clientUrl=(env.CLIENT_URL||'http://localhost:5173').replace(/\/$/,'');
  const router=[];
  function route(method,pattern,handler,{auth=true}={}){
    const keys=[...pattern.matchAll(/:([A-Za-z]+)/g)].map(m=>m[1]);
    const re=new RegExp('^'+pattern.replace(/:([A-Za-z]+)/g,'([^/]+)')+'/?$');
    router.push({method,re,keys,handler,auth});
  }
  const requirePremium=(user)=>{
    if(user.plan!=='premium')throw bad('Premium subscription required to manage projects and CRM. Upgrade to Premium first.',403);
  };
  const owns=async (ctx,pid)=>{const p=await ownProject(db,ctx.user.id,intId(pid));if(!p)throw bad('Project not found',404);return p;};
  const notify=async (userId,msg,projectId=null)=>await (db.prepare('INSERT INTO notifications(user_id,project_id,message) VALUES(?,?,?)').run(userId,projectId,msg));
  const localeOf=(value)=>value==='ar'?'ar':'en';
  async function localizeAnalysis(row,locale){
    const analysis=getAnalysis(row);if(!analysis||analysis.locale===locale)return analysis;
    let translated=await (db.prepare('SELECT content_json FROM market_analysis_translations WHERE analysis_id=? AND locale=?').get(row.id,locale));
    if(!translated){
      try{
        const content=await translateAnalysisContent('market',analysis,locale,env);
        await (db.prepare('INSERT OR IGNORE INTO market_analysis_translations(analysis_id,locale,content_json) VALUES(?,?,?)').run(row.id,locale,JSON.stringify(content)));
        translated=await (db.prepare('SELECT content_json FROM market_analysis_translations WHERE analysis_id=? AND locale=?').get(row.id,locale));
      }catch(error){throw bad(locale==='ar'?'تعذّرت ترجمة التحليل المحفوظ. تحقّق من إعداد مزوّد الذكاء الاصطناعي وحاول مجدداً.':error.message,error.status||503);}
    }
    return {...analysis,...JSON.parse(translated.content_json),locale};
  }
  async function localizeCustomerAnalytics(row,locale){
    const analytics=getCustomerAnalytics(row);if(!analytics||analytics.locale===locale)return analytics;
    let translated=await (db.prepare('SELECT content_json FROM customer_analytics_translations WHERE analytics_id=? AND locale=?').get(row.id,locale));
    if(!translated){
      try{
        const content=await translateAnalysisContent('customer',analytics,locale,env);
        await (db.prepare('INSERT OR IGNORE INTO customer_analytics_translations(analytics_id,locale,content_json) VALUES(?,?,?)').run(row.id,locale,JSON.stringify(content)));
        translated=await (db.prepare('SELECT content_json FROM customer_analytics_translations WHERE analytics_id=? AND locale=?').get(row.id,locale));
      }catch(error){throw bad(locale==='ar'?'تعذّرت ترجمة تحليل العملاء المحفوظ. تحقّق من إعداد مزوّد الذكاء الاصطناعي وحاول مجدداً.':error.message,error.status||503);}
    }
    const content=JSON.parse(translated.content_json);
    return {...analytics,...content,sentiment:{...analytics.sentiment,...content.sentiment},locale};
  }

  route('GET','/api/health',()=>({ok:true,app:'BizFlow',database:db.type||'SQLite',swagger:'/swagger'}),{auth:false});
  route('GET','/api/plans',()=>({plans:[{id:'free',name:'Free',limit:2,features:['Create up to 2 projects','View projects and reports','Read-only CRM access','General AI assistant']},{id:'premium',name:'Premium',limit:null,features:['Unlimited project creation','Full CRM management','Tasks, financials and resources','Market and customer analysis','Priority for future features'],priceLabel:'Price shown securely in Stripe checkout'}]}),{auth:false});
  route('POST','/api/auth/register',async ({body})=>{
    const name=requiredText(body.name,'Name',100),email=requiredText(body.email,'Email',254).toLowerCase(),password=body.password;
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw bad('Valid email required');
    if(typeof password!=='string'||password.length<8||password.length>128)throw bad('Password must be between 8 and 128 characters');
    if(await (db.prepare('SELECT id FROM users WHERE email=?').get(email)))throw bad('Email is already registered',409);
    const id=Number((await (db.prepare('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)').run(name,email,hashPassword(password)))).lastInsertRowid);
    const u=await (db.prepare('SELECT * FROM users WHERE id=?').get(id));
    return {token:signJwt(u,secret),user:publicUser(u)};
  },{auth:false});
  route('POST','/api/auth/login',async ({body})=>{
    const u=await (db.prepare('SELECT * FROM users WHERE email=?').get(String(body.email||'').toLowerCase().trim()));
    if(!u||!checkPassword(String(body.password||''),u.password_hash))throw bad('Incorrect email or password',401);
    return {token:signJwt(u,secret),user:publicUser(u)};
  },{auth:false});
  route('GET','/api/auth/me',({user})=>({user:publicUser(user)}));
  route('GET','/api/dashboard',async ({user})=>{
    const projects=await (db.prepare('SELECT * FROM projects WHERE user_id=? ORDER BY id DESC').all(user.id));
    const metrics=await (db.prepare(`SELECT
      (SELECT COUNT(*) FROM tasks t JOIN projects p ON p.id=t.project_id WHERE p.user_id=? AND t.status != 'done') activeTasks,
      (SELECT COALESCE(SUM(f.amount),0) FROM financial_records f JOIN projects p ON p.id=f.project_id WHERE p.user_id=? AND f.type='expense') expenses,
      (SELECT COALESCE(SUM(f.amount),0) FROM financial_records f JOIN projects p ON p.id=f.project_id WHERE p.user_id=? AND f.type='income') revenue,
      (SELECT COUNT(*) FROM notifications WHERE user_id=? AND is_read=0) unread`).get(user.id,user.id,user.id,user.id));
    return {projects:await Promise.all(projects.map(async p=>({...p,taskCount:(await (db.prepare('SELECT COUNT(*) n FROM tasks WHERE project_id=?').get(p.id))).n,completedTasks:(await (db.prepare("SELECT COUNT(*) n FROM tasks WHERE project_id=? AND status='done'").get(p.id))).n}))),metrics:{projects:projects.length,...metrics}};
  });
  route('GET','/api/projects',async ({user})=>({projects:await (db.prepare('SELECT * FROM projects WHERE user_id=? ORDER BY created_at DESC,id DESC').all(user.id))}));
  route('POST','/api/projects',async ({user,body})=>{
    if(user.plan==='free' && (await (db.prepare('SELECT COUNT(*) n FROM projects WHERE user_id=?').get(user.id))).n>=2) throw bad('Free plan supports up to 2 projects. Upgrade to Premium to manage your CRM.',403);
    const name=requiredText(body.name,'Business name'),category=requiredText(body.category,'Business category');
    const budget=safeNumber(body.budget,-1);if(budget<0||budget>1e12)throw bad('Budget must be a positive number');
    const size=['small','medium','large'].includes(body.size)?body.size:'small';
    const type=['physical','online','hybrid'].includes(body.business_type)?body.business_type:'physical';
    const latitude=safeNumber(body.latitude,30.0595),longitude=safeNumber(body.longitude,31.3453);
    if(latitude<-90||latitude>90||longitude<-180||longitude>180)throw bad('Invalid coordinates');
    const result=await (db.prepare(`INSERT INTO projects(user_id,name,category,description,business_type,size,location_text,latitude,longitude,radius_km,budget,opening_date,status)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(user.id,name,category,String(body.description||'').slice(0,1000),type,size,String(body.location_text||'Nasr City, Cairo').slice(0,200),latitude,longitude,Math.max(.5,Math.min(10,safeNumber(body.radius_km,2))),budget,body.opening_date||null,'planning'));
    const id=Number(result.lastInsertRowid);await (db.prepare('INSERT INTO product_categories(project_id,name) VALUES(?,?)').run(id,'General'));await (notify(user.id,`Your new business “${name}” is ready to plan.`,id));
    return {project:await (db.prepare('SELECT * FROM projects WHERE id=?').get(id))};
  });
  route('GET','/api/projects/:id',async ({user,params})=>({project:await (owns({user},params.id))}));
  route('PATCH','/api/projects/:id',async ({user,params,body})=>{
    const p=await (owns({user},params.id)); const fields=columns(body,['name','description','category','size','status','budget','location_text','opening_date','latitude','longitude','radius_km']);
    if(fields.budget!==undefined&&(safeNumber(fields.budget,-1)<0||safeNumber(fields.budget)>1e12))throw bad('Invalid budget');
    if(fields.status!==undefined&&!['idea','planning','active','completed'].includes(fields.status))throw bad('Invalid project status');
    if(fields.name!==undefined)fields.name=requiredText(fields.name,'Business name');
    if(fields.category!==undefined)fields.category=requiredText(fields.category,'Business category');
    if(fields.latitude!==undefined&&(safeNumber(fields.latitude,999)>90||safeNumber(fields.latitude,999)<-90))throw bad('Invalid latitude');
    if(fields.longitude!==undefined&&(safeNumber(fields.longitude,999)>180||safeNumber(fields.longitude,999)<-180))throw bad('Invalid longitude');
    await (update(db,'projects',p.id,fields));return {project:await (owns({user},p.id))};
  });
  route('DELETE','/api/projects/:id',async ({user,params})=>{const p=await (owns({user},params.id));await (db.prepare('DELETE FROM projects WHERE id=?').run(p.id));return {success:true};});
  route('GET','/api/projects/:id/tasks',async ({user,params})=>{const p=await (owns({user},params.id));return {tasks:await (db.prepare('SELECT * FROM tasks WHERE project_id=? ORDER BY id DESC').all(p.id))};});
  route('POST','/api/projects/:id/tasks',async ({user,params,body})=>{
    const p=await (owns({user},params.id)),title=requiredText(body.title,'Task title');
    const priority=['low','medium','high'].includes(body.priority)?body.priority:'medium';
    const r=await (db.prepare('INSERT INTO tasks(project_id,title,description,priority,due_date) VALUES(?,?,?,?,?)').run(p.id,title,String(body.description||''),priority,body.due_date||null));
    await (notify(user.id,`Task added: ${title}`,p.id));
    return {task:await (db.prepare('SELECT * FROM tasks WHERE id=?').get(Number(r.lastInsertRowid)))};
  });
  async function ownedChild(user,table,id){
    const row=await (db.prepare(`SELECT c.* FROM ${table} c JOIN projects p ON p.id=c.project_id WHERE c.id=? AND p.user_id=?`).get(intId(id),user.id));
    if(!row)throw bad('Record not found',404);return row;
  }
  route('PATCH','/api/tasks/:id',async ({user,params,body})=>{
    const t=await (ownedChild(user,'tasks',params.id)),f=columns(body,['title','description','status','priority','due_date']);
    if(f.status!==undefined&&!['todo','progress','done'].includes(f.status))throw bad('Invalid task status');
    if(f.priority!==undefined&&!['low','medium','high'].includes(f.priority))throw bad('Invalid priority');
    if(f.title!==undefined)f.title=requiredText(f.title,'Title');
    await (update(db,'tasks',t.id,f));return {task:await (db.prepare('SELECT * FROM tasks WHERE id=?').get(t.id))};
  });
  route('DELETE','/api/tasks/:id',async ({user,params})=>{const t=await (ownedChild(user,'tasks',params.id));await (db.prepare('DELETE FROM tasks WHERE id=?').run(t.id));return {success:true};});
  route('GET','/api/projects/:id/resources',async ({user,params})=>{const p=await (owns({user},params.id));return {resources:await (db.prepare('SELECT * FROM resources WHERE project_id=? ORDER BY id DESC').all(p.id))};});
  route('POST','/api/projects/:id/resources',async ({user,params,body})=>{
    const p=await (owns({user},params.id));const name=requiredText(body.name,'Resource name'),quantity=safeNumber(body.quantity,1),cost=safeNumber(body.unit_cost,0);
    if(quantity<0||cost<0)throw bad('Quantity and unit cost must be non-negative');
    const r=await (db.prepare('INSERT INTO resources(project_id,name,type,quantity,unit_cost) VALUES(?,?,?,?,?)').run(p.id,name,String(body.type||'equipment'),quantity,cost));
    return {resource:await (db.prepare('SELECT * FROM resources WHERE id=?').get(Number(r.lastInsertRowid)))};
  });
  route('PATCH','/api/resources/:id',async ({user,params,body})=>{
    const p=await (ownedChild(user,'resources',params.id)),f=columns(body,['name','type','quantity','unit_cost']);
    for(const key of ['quantity','unit_cost'])if(f[key]!==undefined && safeNumber(f[key],-1)<0)throw bad('Cost and quantity must be non-negative');
    if(f.name!==undefined)f.name=requiredText(f.name,'Resource name');
    await (update(db,'resources',p.id,f));return {resource:await (db.prepare('SELECT * FROM resources WHERE id=?').get(p.id))};
  });
  route('DELETE','/api/resources/:id',async ({user,params})=>{const r=await (ownedChild(user,'resources',params.id));await (db.prepare('DELETE FROM resources WHERE id=?').run(r.id));return {success:true};});
  route('GET','/api/projects/:id/categories',async ({user,params})=>{
    const p=await (owns({user},params.id));
    return {categories:await (db.prepare(`SELECT c.*,COUNT(pr.id) product_count FROM product_categories c
      LEFT JOIN products pr ON pr.project_id=c.project_id AND pr.category=c.name COLLATE NOCASE
      WHERE c.project_id=? GROUP BY c.id ORDER BY c.name COLLATE NOCASE`).all(p.id))};
  });
  route('POST','/api/projects/:id/categories',async ({user,params,body})=>{
    const p=await (owns({user},params.id)),name=requiredText(body.name,'Category name',80);
    if(await (db.prepare('SELECT id FROM product_categories WHERE project_id=? AND name=? COLLATE NOCASE').get(p.id,name)))throw bad('A category with this name already exists',409);
    const result=await (db.prepare('INSERT INTO product_categories(project_id,name) VALUES(?,?)').run(p.id,name));
    return {category:await (db.prepare('SELECT * FROM product_categories WHERE id=?').get(Number(result.lastInsertRowid)))};
  });
  route('PATCH','/api/categories/:id',async ({user,params,body})=>{
    const category=await (ownedChild(user,'product_categories',params.id)),name=requiredText(body.name,'Category name',80);
    if(await (db.prepare('SELECT id FROM product_categories WHERE project_id=? AND name=? COLLATE NOCASE AND id<>?').get(category.project_id,name,category.id)))throw bad('A category with this name already exists',409);
    await transaction(db,async tx=>{
      await tx.prepare('UPDATE product_categories SET name=? WHERE id=?').run(name,category.id);
      await tx.prepare('UPDATE products SET category=? WHERE project_id=? AND category=? COLLATE NOCASE').run(name,category.project_id,category.name);
    });
    return {category:await (db.prepare('SELECT * FROM product_categories WHERE id=?').get(category.id))};
  });
  route('DELETE','/api/categories/:id',async ({user,params})=>{
    const category=await (ownedChild(user,'product_categories',params.id));
    if(await (db.prepare('SELECT id FROM products WHERE project_id=? AND category=? COLLATE NOCASE LIMIT 1').get(category.project_id,category.name)))throw bad('Move or delete products in this category before deleting it',409);
    await (db.prepare('DELETE FROM product_categories WHERE id=?').run(category.id));return {success:true};
  });
  route('GET','/api/projects/:id/suppliers',async ({user,params})=>{const p=await (owns({user},params.id));return {suppliers:await (db.prepare('SELECT * FROM suppliers WHERE project_id=? ORDER BY name').all(p.id))};});
  route('POST','/api/projects/:id/suppliers',async ({user,params,body})=>{const p=await (owns({user},params.id)),name=requiredText(body.name,'Supplier name');const r=await (db.prepare('INSERT INTO suppliers(project_id,name,contact_name,phone,email,notes) VALUES(?,?,?,?,?,?)').run(p.id,name,String(body.contact_name||'').slice(0,120),String(body.phone||'').slice(0,60),String(body.email||'').slice(0,254),String(body.notes||'').slice(0,500)));return {supplier:await (db.prepare('SELECT * FROM suppliers WHERE id=?').get(Number(r.lastInsertRowid)))};});
  route('PATCH','/api/suppliers/:id',async ({user,params,body})=>{const s=await (ownedChild(user,'suppliers',params.id)),f=columns(body,['name','contact_name','phone','email','notes']);if(f.name!==undefined)f.name=requiredText(f.name,'Supplier name');await (update(db,'suppliers',s.id,f));return {supplier:await (db.prepare('SELECT * FROM suppliers WHERE id=?').get(s.id))};});
  route('DELETE','/api/suppliers/:id',async ({user,params})=>{const s=await (ownedChild(user,'suppliers',params.id));await (db.prepare('DELETE FROM suppliers WHERE id=?').run(s.id));return {success:true};});
  async function ownedProduct(user,id){const row=await (db.prepare('SELECT pr.*,s.name supplier_name FROM products pr JOIN projects p ON p.id=pr.project_id LEFT JOIN suppliers s ON s.id=pr.supplier_id WHERE pr.id=? AND p.user_id=?').get(intId(id),user.id));if(!row)throw bad('Product not found',404);return row;}
  async function productCategory(projectId,value){
    const name=requiredText(value,'Product category',80),category=await (db.prepare('SELECT name FROM product_categories WHERE project_id=? AND name=? COLLATE NOCASE').get(projectId,name));
    if(!category)throw bad('Select a category belonging to this project');return category.name;
  }
  function publicProduct(row){return {...row,low_stock:Number(row.stock_quantity)<=Number(row.reorder_level)};}
  route('GET','/api/projects/:id/products',async ({user,params})=>{const p=await (owns({user},params.id));return {products:(await (db.prepare('SELECT pr.*,s.name supplier_name FROM products pr LEFT JOIN suppliers s ON s.id=pr.supplier_id WHERE pr.project_id=? ORDER BY pr.name').all(p.id))).map(publicProduct)};});
  route('POST','/api/projects/:id/products',async ({user,params,body})=>{const p=await (owns({user},params.id)),name=requiredText(body.name,'Product name'),category=await (productCategory(p.id,body.category===undefined?'General':body.category)),cost=safeNumber(body.cost_price,-1),sale=safeNumber(body.sale_price,-1),stock=safeNumber(body.stock_quantity,-1),reorder=safeNumber(body.reorder_level,-1);if([cost,sale,stock,reorder].some(n=>n<0))throw bad('Product prices and stock values must be non-negative');let supplierId=body.supplier_id?intId(body.supplier_id):null;if(supplierId&&!await (db.prepare('SELECT id FROM suppliers WHERE id=? AND project_id=?').get(supplierId,p.id)))throw bad('Supplier does not belong to this project');const r=await (db.prepare('INSERT INTO products(project_id,supplier_id,name,sku,category,unit,sale_price,cost_price,stock_quantity,reorder_level) VALUES(?,?,?,?,?,?,?,?,?,?)').run(p.id,supplierId,name,String(body.sku||'').slice(0,80),category,String(body.unit||'unit').slice(0,30),sale,cost,stock,reorder));const productId=Number(r.lastInsertRowid);if(stock>0)await (db.prepare("INSERT INTO inventory_movements(product_id,type,quantity,note) VALUES(?,?,?,?)").run(productId,'in',stock,'Opening stock'));return {product:publicProduct(await (db.prepare('SELECT pr.*,s.name supplier_name FROM products pr LEFT JOIN suppliers s ON s.id=pr.supplier_id WHERE pr.id=?').get(productId)))};});
  route('PATCH','/api/products/:id',async ({user,params,body})=>{const product=await (ownedProduct(user,params.id)),f=columns(body,['supplier_id','name','sku','category','unit','sale_price','cost_price','stock_quantity','reorder_level']);if(f.name!==undefined)f.name=requiredText(f.name,'Product name');if(f.category!==undefined)f.category=await (productCategory(product.project_id,f.category));for(const key of ['sale_price','cost_price','stock_quantity','reorder_level'])if(f[key]!==undefined&&safeNumber(f[key],-1)<0)throw bad('Product prices and stock values must be non-negative');if(f.supplier_id!==undefined&&f.supplier_id!==null&&!await (db.prepare('SELECT id FROM suppliers WHERE id=? AND project_id=?').get(intId(f.supplier_id),product.project_id)))throw bad('Supplier does not belong to this project');await (update(db,'products',product.id,f));return {product:publicProduct(await (ownedProduct(user,product.id)))};});
  route('DELETE','/api/products/:id',async ({user,params})=>{const product=await (ownedProduct(user,params.id));await (db.prepare('DELETE FROM products WHERE id=?').run(product.id));return {success:true};});
  route('POST','/api/products/:id/inventory',async ({user,params,body})=>{const product=await (ownedProduct(user,params.id)),type=body.type,quantity=safeNumber(body.quantity,-1);if(!['in','out','adjustment'].includes(type)||quantity<=0)throw bad('Inventory movement type or quantity is invalid');if(type==='out'&&quantity>product.stock_quantity)throw bad('Insufficient stock');const next=type==='in'?product.stock_quantity+quantity:type==='out'?product.stock_quantity-quantity:quantity;await (db.prepare('INSERT INTO inventory_movements(product_id,type,quantity,note) VALUES(?,?,?,?)').run(product.id,type,quantity,String(body.note||'').slice(0,250)));await (db.prepare('UPDATE products SET stock_quantity=? WHERE id=?').run(next,product.id));return {product:publicProduct(await (ownedProduct(user,product.id))),movement:await (db.prepare('SELECT * FROM inventory_movements WHERE product_id=? ORDER BY id DESC LIMIT 1').get(product.id))};});
  route('GET','/api/projects/:id/inventory-summary',async ({user,params})=>{const p=await (owns({user},params.id)),products=(await (db.prepare('SELECT pr.*,s.name supplier_name FROM products pr LEFT JOIN suppliers s ON s.id=pr.supplier_id WHERE pr.project_id=? ORDER BY pr.name').all(p.id))).map(publicProduct);return {products,summary:{productCount:products.length,lowStockCount:products.filter(x=>x.low_stock).length,inventoryCost:products.reduce((sum,x)=>sum+x.stock_quantity*x.cost_price,0)}};});
  route('GET','/api/projects/:id/inventory-movements',async ({user,params})=>{const p=await (owns({user},params.id));return {movements:await (db.prepare(`SELECT im.id,im.product_id,im.type,im.quantity,im.note,im.created_at,pr.name product_name,pr.unit FROM inventory_movements im JOIN products pr ON pr.id=im.product_id WHERE pr.project_id=? ORDER BY im.id DESC LIMIT 100`).all(p.id))};});
  async function publicSale(row){if(!row)return null;const items=await (db.prepare('SELECT * FROM sale_items WHERE sale_id=? ORDER BY id').all(row.id));return {...row,items};}
  route('GET','/api/projects/:id/sales',async ({user,params})=>{const p=await (owns({user},params.id)),sales=await Promise.all((await (db.prepare('SELECT * FROM sales WHERE project_id=? ORDER BY id DESC LIMIT 100').all(p.id))).map(publicSale)),summary=await (db.prepare('SELECT COUNT(*) sale_count,COALESCE(SUM(total_amount),0) revenue FROM sales WHERE project_id=?').get(p.id));return {sales,summary:{saleCount:summary.sale_count,revenue:summary.revenue,averageSale:summary.sale_count?summary.revenue/summary.sale_count:0}};});
  route('POST','/api/projects/:id/sales',async ({user,params,body})=>{
    const p=await (owns({user},params.id)),rawItems=Array.isArray(body.items)?body.items:[];if(!rawItems.length||rawItems.length>50)throw bad('At least one sale item is required');
    const quantities=new Map();for(const item of rawItems){const productId=intId(item.product_id),quantity=safeNumber(item.quantity,0);if(quantity<=0)throw bad('Sale quantities must be positive');quantities.set(productId,(quantities.get(productId)||0)+quantity);}
    const lines=[];for(const [productId,quantity] of quantities){const product=await (ownedProduct(user,productId));if(product.project_id!==p.id)throw bad('Product does not belong to this project');if(quantity>product.stock_quantity)throw bad(`Insufficient stock for ${product.name}`);lines.push({product,quantity,lineTotal:quantity*product.sale_price});}
    const total=lines.reduce((sum,line)=>sum+line.lineTotal,0),payment=['cash','card','wallet','other'].includes(body.payment_method)?body.payment_method:'cash';let saleId;
    await transaction(db,async tx=>{
      const sale=await tx.prepare('INSERT INTO sales(project_id,customer_name,payment_method,total_amount) VALUES(?,?,?,?)').run(p.id,String(body.customer_name||'').slice(0,120),payment,total);
      saleId=Number(sale.lastInsertRowid);
      for(const line of lines){
        await tx.prepare('INSERT INTO sale_items(sale_id,product_id,product_name,quantity,unit_price,line_total) VALUES(?,?,?,?,?,?)').run(saleId,line.product.id,line.product.name,line.quantity,line.product.sale_price,line.lineTotal);
        await tx.prepare('UPDATE products SET stock_quantity=stock_quantity-? WHERE id=?').run(line.quantity,line.product.id);
        await tx.prepare("INSERT INTO inventory_movements(product_id,type,quantity,note) VALUES(?,?,?,?)").run(line.product.id,'out',line.quantity,`Sale #${saleId}`);
      }
      await tx.prepare("INSERT INTO financial_records(project_id,type,title,category,amount,date) VALUES(?,?,?,?,?,?)").run(p.id,'income',`Sale #${saleId}`,'sales',total,new Date().toISOString().slice(0,10));
    });
    await (notify(user.id,`Sale #${saleId} recorded for ${p.name}.`,p.id));return {sale:await publicSale(await (db.prepare('SELECT * FROM sales WHERE id=?').get(saleId)))};
  });
  route('GET','/api/projects/:id/operations-dashboard',async ({user,params})=>{
    const p=await (owns({user},params.id));
    const revenue=await (db.prepare("SELECT COALESCE(SUM(total_amount),0) value,COUNT(*) count FROM sales WHERE project_id=?").get(p.id));
    const finance=await (db.prepare("SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) income,COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) expense FROM financial_records WHERE project_id=?").get(p.id));
    const inventory=await (db.prepare("SELECT COUNT(*) product_count,COALESCE(SUM(stock_quantity*cost_price),0) inventory_cost,COALESCE(SUM(CASE WHEN stock_quantity<=reorder_level THEN 1 ELSE 0 END),0) low_stock_count FROM products WHERE project_id=?").get(p.id));
    const tasks=await (db.prepare("SELECT COUNT(*) total,COALESCE(SUM(CASE WHEN status='done' THEN 1 ELSE 0 END),0) completed,COALESCE(SUM(CASE WHEN status!='done' THEN 1 ELSE 0 END),0) active FROM tasks WHERE project_id=?").get(p.id));
    const topProducts=await (db.prepare("SELECT si.product_id productId,si.product_name productName,ROUND(SUM(si.quantity),2) quantity,ROUND(SUM(si.line_total),2) revenue FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE s.project_id=? GROUP BY si.product_id,si.product_name ORDER BY quantity DESC,revenue DESC LIMIT 10").all(p.id));
    const cogs=(await (db.prepare("SELECT COALESCE(SUM(si.quantity*pr.cost_price),0) value FROM sale_items si JOIN sales s ON s.id=si.sale_id LEFT JOIN products pr ON pr.id=si.product_id WHERE s.project_id=?").get(p.id))).value;
    const dailySales=(await (db.prepare("SELECT substr(created_at,1,10) date,ROUND(SUM(total_amount),2) revenue,COUNT(*) sales FROM sales WHERE project_id=? GROUP BY substr(created_at,1,10) ORDER BY date DESC LIMIT 14").all(p.id))).reverse();
    const monthlySales=(await (db.prepare("SELECT substr(created_at,1,7) month,ROUND(SUM(total_amount),2) revenue,COUNT(*) sales FROM sales WHERE project_id=? GROUP BY substr(created_at,1,7) ORDER BY month DESC LIMIT 12").all(p.id))).reverse();
    return {project:{id:p.id,name:p.name,category:p.category},kpis:{revenue:revenue.value,saleCount:revenue.count,averageSale:revenue.count?revenue.value/revenue.count:0,recordedIncome:finance.income,expenses:finance.expense,netCashFlow:finance.income-finance.expense,estimatedGrossSalesProfit:revenue.value-cogs,inventoryCost:inventory.inventory_cost,productCount:inventory.product_count,lowStockCount:inventory.low_stock_count,taskCount:tasks.total,completedTasks:tasks.completed,activeTasks:tasks.active},topProducts,dailySales,monthlySales};
  });
  route('GET','/api/projects/:id/financial',async ({user,params})=>{const p=await (owns({user},params.id));const records=await (db.prepare('SELECT * FROM financial_records WHERE project_id=? ORDER BY date DESC,id DESC').all(p.id));
    return {records,totals:{income:records.filter(x=>x.type==='income').reduce((s,x)=>s+x.amount,0),expense:records.filter(x=>x.type==='expense').reduce((s,x)=>s+x.amount,0)}};
  });
  route('POST','/api/projects/:id/financial',async ({user,params,body})=>{
    const p=await (owns({user},params.id)),type=body.type;if(!['income','expense'].includes(type))throw bad('Type must be income or expense');
    const title=requiredText(body.title,'Title'),amount=safeNumber(body.amount,-1);if(amount<0||amount>1e12)throw bad('Invalid amount');
    const r=await (db.prepare('INSERT INTO financial_records(project_id,type,title,category,amount,date) VALUES(?,?,?,?,?,?)').run(p.id,type,title,String(body.category||'general'),amount,body.date||new Date().toISOString().slice(0,10)));
    const spent=(await (db.prepare("SELECT SUM(amount) total FROM financial_records WHERE project_id=? AND type='expense'").get(p.id))).total||0;
    if(spent>p.budget && p.budget>0)await (notify(user.id,`Budget alert: expenses for ${p.name} exceed the planned budget.`,p.id));
    return {record:await (db.prepare('SELECT * FROM financial_records WHERE id=?').get(Number(r.lastInsertRowid)))};
  });
  route('PATCH','/api/financial/:id',async ({user,params,body})=>{
    const r=await (ownedChild(user,'financial_records',params.id)),f=columns(body,['type','title','category','amount','date']);
    if(f.type!==undefined&&!['income','expense'].includes(f.type))throw bad('Invalid type');
    if(f.amount!==undefined&&safeNumber(f.amount,-1)<0)throw bad('Amount must be >= 0');
    if(f.title!==undefined)f.title=requiredText(f.title,'Title');
    await (update(db,'financial_records',r.id,f));return {record:await (db.prepare('SELECT * FROM financial_records WHERE id=?').get(r.id))};
  });
  route('DELETE','/api/financial/:id',async ({user,params})=>{const r=await (ownedChild(user,'financial_records',params.id));await (db.prepare('DELETE FROM financial_records WHERE id=?').run(r.id));return {success:true};});
  route('GET','/api/locations/resolve',async ({query})=>await resolveLocation(query.get('query'),env,localeOf(query.get('locale'))));
  route('GET','/api/places/search',async ({query})=>{
    const category=String(query.get('category')||'cafe').slice(0,80),location=String(query.get('location')||'Nasr City, Cairo').slice(0,120);
    const lat=query.has('lat')?safeNumber(query.get('lat'),NaN):NaN,lng=query.has('lng')?safeNumber(query.get('lng'),NaN):NaN;
    return await searchPlaces({category,location,latitude:lat,longitude:lng,radiusKm:safeNumber(query.get('radius'),2),locale:localeOf(query.get('locale'))},env);
  });
  route('GET','/api/places/:id',async ({params,query})=>({place:await placeDetails(params.id,env,localeOf(query.get('locale')))}));
  route('GET','/api/rent-samples',async ()=>({samples:await (db.prepare('SELECT * FROM rent_samples ORDER BY area').all()),note:'Illustrative student dataset; not verified current rental prices.'}));
  route('POST','/api/projects/:id/analyze',async ({user,params,body})=>{
    const locale=localeOf(body.locale);
    const p=await (owns({user},params.id));
    const lookup=await searchPlaces({category:p.category,location:p.location_text,latitude:p.latitude,longitude:p.longitude,radiusKm:p.radius_km,locale},env);
    const places=lookup.places;
    // Real reviews require a separate Place Details call; limit to avoid accidental expensive API usage.
    if(lookup.mode==='google'){
      for(const place of places.slice(0,3)){
        try{const detail=await placeDetails(place.id,env,locale);place.reviews=detail.reviews;}catch{place.reviews=[];}
      }
    }
    const area=String(p.location_text).toLowerCase();
    const samples=await (db.prepare('SELECT * FROM rent_samples').all());
    const rent=samples.find(s=>area.includes(s.area.toLowerCase()))||null;
    const basic=heuristicAdvice(p,places,rent), result=await enrichAnalysis(basic,p,places,env,locale);
    const allReviews=places.flatMap(place=>(place.reviews||[]).map(r=>({...r,business:place.name}))).slice(0,15);
    const r=await (db.prepare(`INSERT INTO market_analyses (project_id,competitor_count,avg_rating,rent_min,rent_max,score,risk,recommendation,strengths_json,weaknesses_json,opportunities_json,places_json,reviews_json,source_mode,rent_mode,ai_mode,locale)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(p.id,result.competitorCount,result.avgRating,result.rentMin,result.rentMax,result.score,result.risk,result.recommendation,
      JSON.stringify(result.strengths),JSON.stringify(result.weaknesses),JSON.stringify(result.opportunities),JSON.stringify(places),JSON.stringify(allReviews),lookup.mode,rent?'sample':'unavailable',result.aiMode,locale));
    await (notify(user.id,`Market analysis completed for ${p.name}.`,p.id));
    return {analysis:getAnalysis(await (db.prepare('SELECT * FROM market_analyses WHERE id=?').get(Number(r.lastInsertRowid)))),note:`Google mode: ${lookup.mode}. Rent mode: ${rent?'illustrative sample':'unavailable'}. Opportunity score is a planning heuristic, not probability of success.`};
  });
  route('GET','/api/projects/:id/analysis',async ({user,params,query})=>{const p=await (owns({user},params.id));const a=await (db.prepare('SELECT * FROM market_analyses WHERE project_id=? ORDER BY id DESC LIMIT 1').get(p.id));return {analysis:await localizeAnalysis(a,localeOf(query.get('locale')))};});
  route('POST','/api/projects/:id/customer-analytics',async ({user,params,body})=>{
    const p=await (owns({user},params.id));const market=await (db.prepare('SELECT * FROM market_analyses WHERE project_id=? ORDER BY id DESC LIMIT 1').get(p.id));
    const locale=localeOf(body.locale);
    if(!market)throw bad('Run market analysis before customer analytics',400);
    const places=JSON.parse(market.places_json||'[]');
    const requestedIds=body.placeIds===undefined?places.slice(0,3).map(place=>place.id):body.placeIds;
    if(!Array.isArray(requestedIds)||requestedIds.length<1||requestedIds.length>3||requestedIds.some(id=>typeof id!=='string'||id.length>200)||new Set(requestedIds).size!==requestedIds.length)throw bad('Select between 1 and 3 unique competitors for review analysis');
    const selectedPlaces=requestedIds.map(id=>places.find(place=>place.id===id));
    if(selectedPlaces.some(place=>!place))throw bad('One or more selected competitors are not in this project analysis');
    const reviewFetchErrors=[];
    if(market.source_mode==='google'){
      for(const place of selectedPlaces){
        if(place.reviews?.some(review=>String(review.text||'').trim()))continue;
        try{const detail=await placeDetails(place.id,env,locale);place.reviews=detail.reviews;}
        catch(e){reviewFetchErrors.push({place:place.name,error:e.message});}
      }
      const cachedReviews=places.flatMap(place=>(place.reviews||[]).map(review=>({...review,business:place.name}))).slice(0,15);
      await (db.prepare('UPDATE market_analyses SET places_json=?,reviews_json=? WHERE id=?').run(JSON.stringify(places),JSON.stringify(cachedReviews),market.id));
    }
    const reviews=selectedPlaces.flatMap(place=>(place.reviews||[]).map(review=>({...review,business:place.name}))).slice(0,15);
    const result=await analyzeCustomerReviews({project:p,reviews,places:selectedPlaces},env,locale);
    const r=await (db.prepare(`INSERT INTO customer_analytics (project_id,sentiment_json,complaints_json,appreciated_services_json,preferences_json,product_categories_json,competitor_strengths_json,competitor_weaknesses_json,marketing_suggestions_json,review_count,source_mode,ai_mode,locale) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(p.id,JSON.stringify(result.sentiment),JSON.stringify(result.complaints),JSON.stringify(result.appreciatedServices),JSON.stringify(result.preferences),JSON.stringify(result.productCategories),JSON.stringify(result.competitorStrengths),JSON.stringify(result.competitorWeaknesses),JSON.stringify(result.marketingSuggestions),result.reviewCount,market.source_mode,result.aiMode,locale));
    await (notify(user.id,`Customer analytics completed for ${p.name}.`,p.id));
    return {analytics:getCustomerAnalytics(await (db.prepare('SELECT * FROM customer_analytics WHERE id=?').get(Number(r.lastInsertRowid)))),reviewFetchErrors,note:'Review insights are observations from the selected places’ available review sample, not a customer census.'};
  });
  route('GET','/api/projects/:id/customer-analytics',async ({user,params,query})=>{const p=await (owns({user},params.id));const row=await (db.prepare('SELECT * FROM customer_analytics WHERE project_id=? ORDER BY id DESC LIMIT 1').get(p.id));return {analytics:await localizeCustomerAnalytics(row,localeOf(query.get('locale')))};});
  route('GET','/api/chat',async ({user,query})=>{
    let p=null;if(query.has('projectId'))p=await (owns({user},query.get('projectId')));
    const locale=localeOf(query.get('locale'));
    const messages=await (db.prepare(`SELECT * FROM chat_messages WHERE user_id=? AND ${p?'project_id=?':'project_id IS NULL'} ORDER BY id ASC LIMIT 100`).all(...(p?[user.id,p.id]:[user.id])));
    for(const message of messages){
      if(message.role!=='assistant'||(message.locale||'en')===locale)continue;
      const cached=await (db.prepare('SELECT content FROM chat_message_translations WHERE message_id=? AND locale=?').get(message.id,locale));
      if(cached){message.content=cached.content;continue;}
      try{
        const content=await translateChatContent(message.content,locale,env);
        await (db.prepare('INSERT OR IGNORE INTO chat_message_translations(message_id,locale,content) VALUES(?,?,?)').run(message.id,locale,content));
        message.content=(await (db.prepare('SELECT content FROM chat_message_translations WHERE message_id=? AND locale=?').get(message.id,locale))).content;
      }catch(error){throw bad(locale==='ar'?'تعذّرت ترجمة المحادثة المحفوظة. تحقّق من إعداد مزوّد الذكاء الاصطناعي وحاول مجدداً.':error.message,error.status||503);}
    }
    return {messages};
  });
  route('POST','/api/chat',async ({user,body})=>{
    const message=requiredText(body.message,'Message',2000);const p=body.projectId?await (owns({user},body.projectId)):null;const locale=localeOf(body.locale);
    await (db.prepare('INSERT INTO chat_messages(user_id,project_id,role,content,locale) VALUES(?,?,?,?,?)').run(user.id,p?.id||null,'user',message,locale));
    const answer=await generateChat(message,p,env,{locale});
    const r=await (db.prepare('INSERT INTO chat_messages(user_id,project_id,role,content,mode,locale) VALUES(?,?,?,?,?,?)').run(user.id,p?.id||null,'assistant',answer.text,answer.mode,locale));
    return {reply:answer.text,mode:answer.mode,messageId:Number(r.lastInsertRowid)};
  });
  route('GET','/api/notifications',async ({user})=>({notifications:await (db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100').all(user.id))}));
  route('PATCH','/api/notifications/:id',async ({user,params})=>{const r=await (db.prepare('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?').run(intId(params.id),user.id));if(!r.changes)throw bad('Notification not found',404);return {success:true};});
  route('POST','/api/billing/checkout',async ({user})=>{
    if(!env.STRIPE_SECRET_KEY||!env.STRIPE_PREMIUM_PRICE_ID)throw bad('Stripe is not configured. Add the Stripe secret key and Premium Price ID to enable checkout.',503);
    if(user.plan==='premium')throw bad('You already have Premium');
    const session=await stripePost('checkout/sessions',{
      mode:'subscription',success_url:`${clientUrl}/billing?status=return&session_id={CHECKOUT_SESSION_ID}`,cancel_url:`${clientUrl}/pricing?status=cancel`,
      'line_items[0][price]':env.STRIPE_PREMIUM_PRICE_ID,'line_items[0][quantity]':'1',
      client_reference_id:String(user.id),'metadata[user_id]':String(user.id),'subscription_data[metadata][user_id]':String(user.id),
      customer_email:user.email
    },env.STRIPE_SECRET_KEY);
    return {url:session.url};
  });
  route('POST','/api/billing/confirm',async ({user,body})=>{
    if(!env.STRIPE_SECRET_KEY)throw bad('Stripe is not configured.',503);
    const sessionId=requiredText(body.sessionId,'Checkout session ID',255);
    const session=await stripeGet(`checkout/sessions/${encodeURIComponent(sessionId)}?expand%5B%5D=subscription`,env.STRIPE_SECRET_KEY);
    if(String(session.client_reference_id||session.metadata?.user_id)!==String(user.id))throw bad('Checkout session does not belong to this account.',403);
    if(session.status!=='complete'||session.mode!=='subscription'||!['paid','no_payment_required'].includes(session.payment_status))throw bad('Stripe has not confirmed this payment yet.',409);
    if(!session.subscription)throw bad('Stripe has not created a subscription for this checkout yet.',409);
    const subscription=typeof session.subscription==='object'?session.subscription:await stripeGet(`subscriptions/${encodeURIComponent(session.subscription)}`,env.STRIPE_SECRET_KEY);
    if(!['active','trialing'].includes(subscription.status))throw bad('The Stripe subscription is not active yet.',409);
    const result=await (db.prepare("UPDATE users SET plan='premium',stripe_customer_id=?,stripe_subscription_id=? WHERE id=?").run(session.customer||null,subscription.id,user.id));
    if(result.changes&&user.plan!=='premium')await notify(user.id,'Premium subscription activated. Unlimited projects unlocked.');
    return {user:publicUser(await (db.prepare('SELECT * FROM users WHERE id=?').get(user.id)))};
  });
  route('POST','/api/billing/portal',async ({user})=>{
    if(!env.STRIPE_SECRET_KEY||!user.stripe_customer_id)throw bad('No Stripe subscription found for this account',404);
    const s=await stripePost('billing_portal/sessions',{customer:user.stripe_customer_id,return_url:`${clientUrl}/billing`},env.STRIPE_SECRET_KEY);
    return {url:s.url};
  });
  route('POST','/api/billing/webhook',async ({raw,req})=>{
    if(!verifyStripeWebhook(raw,req.headers['stripe-signature'],env.STRIPE_WEBHOOK_SECRET))throw bad('Invalid Stripe webhook signature',400);
    const evt=parseJson(raw),object=evt.data?.object||{};
    if(evt.type==='checkout.session.completed' && object.mode==='subscription'&&object.payment_status!=='unpaid'){
      const userId=Number(object.client_reference_id||object.metadata?.user_id);
      if(Number.isSafeInteger(userId)){
        const r=await (db.prepare("UPDATE users SET plan='premium',stripe_customer_id=?,stripe_subscription_id=? WHERE id=?").run(object.customer||null,object.subscription||null,userId));
        if(r.changes)await (notify(userId,'Premium subscription activated. Unlimited projects unlocked.'));
      }
    }
    if(['customer.subscription.deleted','customer.subscription.updated'].includes(evt.type)){
      const isActive=['active','trialing'].includes(object.status);
      await (db.prepare('UPDATE users SET plan=? WHERE stripe_subscription_id=?').run(isActive?'premium':'free',object.id||''));
    }
    return {received:true};
  },{auth:false});

  return http.createServer(async (req,res)=>{
    // Minimal development CORS and security headers. For production configure trusted host/HTTPS.
    const origin=req.headers.origin;
    if(origin===clientUrl||origin==='http://127.0.0.1:5173') {res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
    res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, Stripe-Signature');
    res.setHeader('Access-Control-Allow-Methods','GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Referrer-Policy','same-origin');
    if(req.method==='OPTIONS'){res.writeHead(204);res.end();return;}
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/api/openapi.json')return json(res,200,swaggerSpec);
    if(url.pathname==='/swagger'||url.pathname==='/swagger/') {res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(swaggerHtml());return;}
    if(url.pathname==='/swagger-ui'){res.writeHead(302,{Location:'/swagger'});res.end();return;}
    const found=router.find(r=>r.method===req.method&&r.re.test(url.pathname));
    if(!found)return json(res,404,{error:'Route not found',docs:'/swagger'});
    try {
      let user=null;
      if(found.auth){
        const token=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
        const id=verifyJwt(token,secret);if(!id)throw bad('Authentication required',401);
        user=await (db.prepare('SELECT * FROM users WHERE id=?').get(id));if(!user)throw bad('Account not found',401);
      }
      const raw=['POST','PATCH','PUT'].includes(req.method)?await readRaw(req):Buffer.alloc(0);
      const args=Object.fromEntries(found.keys.map((key,i)=>[key,url.pathname.match(found.re)[i+1]]));
      const premiumFeature=/^\/api\/projects\/[^/]+\/(?:products|suppliers|categories|inventory-summary|inventory-movements|sales|operations-dashboard)(?:\/|$)/.test(url.pathname)||
        /^\/api\/(?:products|suppliers|categories)\//.test(url.pathname);
      if(user&&premiumFeature)requirePremium(user);
      if(user && ['POST','PATCH','DELETE'].includes(req.method)){
        const crmMutation=/^\/api\/projects\/[^/]+(?:\/|$)/.test(url.pathname)||
          /^\/api\/(tasks|resources|suppliers|categories|products|financial)\//.test(url.pathname);
        const marketAnalysis= /^\/api\/projects\/[^/]+\/(analyze|customer-analytics)$/.test(url.pathname);
        if(crmMutation&&!marketAnalysis)requirePremium(user);
      }
      const result=await found.handler({req,user,body:parseJson(raw),raw,query:url.searchParams,params:args});
      json(res,200,result||{success:true});
    } catch(error){
      const code=error.status||500;
      console.error(`[${req.method} ${url.pathname}]`,error.message);
      json(res,code,{error:code===500?'Unexpected server error':error.message});
    }
  });
}
