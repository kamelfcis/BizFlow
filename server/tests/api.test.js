import {test} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {openDb} from '../src/db.js';
import {createApp} from '../src/server.js';
import {swaggerSpec} from '../src/swagger.js';

// Real HTTP integration tests against in-memory SQLite; no API keys or payments required.
test('BizFlow core endpoints, ownership and limits',async (t)=>{
 const db=openDb(':memory:');
 const env={JWT_SECRET:'integration-test-secret-long-enough-xyz',CLIENT_URL:'http://localhost:5173',AI_PROVIDER:'demo',STRIPE_WEBHOOK_SECRET:'whsec_test'};
 const server=createApp({db,env});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin=`http://127.0.0.1:${server.address().port}`;
 const swaggerResults=new Map();
 t.after(async()=>{await new Promise(r=>server.close(r));db.close();});
 function documentedPath(path,method){
   return Object.entries(swaggerSpec.paths).find(([template,operations])=>{
     if(!operations[method.toLowerCase()])return false;
     const pattern=template.split('/').map(part=>part.startsWith('{')&&part.endsWith('}')?'[^/]+':part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('/');
     return new RegExp(`^${pattern}/?$`).test(path);
   })?.[0];
 }
 async function api(method,url,body,token,headers={}){
   const res=await fetch(origin+url,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{}) ,...headers},body:body===undefined?undefined:JSON.stringify(body)});
   const data=await res.json();
   const path=documentedPath(new URL(url,origin).pathname,method);
   if(path){
     const operation=`${method.toUpperCase()} ${path}`;
     if(!swaggerResults.has(operation)||res.ok)swaggerResults.set(operation,{status:res.status,response:JSON.stringify(data,(key,value)=>key==='token'?'[redacted]':value)});
   }
   return {status:res.status,data};
 }
 let r=await api('GET','/api/health');assert.equal(r.status,200);assert.equal(r.data.database,'SQLite');
 r=await api('GET','/api/openapi.json');assert.equal(r.status,200);assert.equal(r.data.openapi,'3.0.3');assert.ok(r.data.paths['/api/projects/{id}/categories'].post);
 r=await api('GET','/api/plans');assert.equal(r.data.plans[0].limit,2);
 r=await api('POST','/api/auth/register',{name:'Test Owner',email:'test@example.com',password:'StrongPass123!'});
 assert.equal(r.status,200);const token=r.data.token; assert.equal(r.data.user.plan,'free');
 r=await api('POST','/api/auth/register',{name:'Test Owner',email:'test@example.com',password:'StrongPass123!'});assert.equal(r.status,409);
 r=await api('POST','/api/auth/login',{email:'test@example.com',password:'wrong'});assert.equal(r.status,401);
 r=await api('POST','/api/auth/login',{email:'test@example.com',password:'StrongPass123!'});assert.equal(r.status,200);
 r=await api('GET','/api/auth/me',undefined,token);assert.equal(r.data.user.email,'test@example.com');
 r=await api('GET','/api/projects');assert.equal(r.status,401);
 r=await api('POST','/api/projects',{name:'Urban Brew',category:'Cafe',budget:500000,location_text:'Nasr City, Cairo'},token);assert.equal(r.status,200);const id=r.data.project.id;
 r=await api('GET',`/api/projects/${id}`,undefined,token);assert.equal(r.status,200);assert.equal(r.data.project.id,id);
 r=await api('GET',`/api/projects/${id}/categories`,undefined,token);assert.equal(r.data.categories[0].name,'General');
 r=await api('POST',`/api/projects/${id}/categories`,{name:'Beverages'},token);assert.equal(r.status,200);const categoryId=r.data.category.id;
 r=await api('POST',`/api/projects/${id}/categories`,{name:'beverages'},token);assert.equal(r.status,409);
 r=await api('POST','/api/projects',{name:'Second project',category:'Gym',budget:200000},token);assert.equal(r.status,200);
 r=await api('POST','/api/projects',{name:'Third project',category:'Store',budget:200000},token);assert.equal(r.status,403);
 r=await api('GET','/api/projects',undefined,token);assert.equal(r.data.projects.length,2);
 r=await api('PATCH',`/api/projects/${id}`,{status:'active'},token);assert.equal(r.data.project.status,'active');
 r=await api('POST',`/api/projects/${id}/tasks`,{title:'Choose location',priority:'high'},token);assert.equal(r.status,200);const taskId=r.data.task.id;
 r=await api('PATCH',`/api/tasks/${taskId}`,{status:'done'},token);assert.equal(r.data.task.status,'done');
 r=await api('GET',`/api/projects/${id}/tasks`,undefined,token);assert.equal(r.data.tasks.length,1);
 r=await api('POST',`/api/projects/${id}/resources`,{name:'Coffee machine',type:'equipment',quantity:1,unit_cost:70000},token);assert.equal(r.status,200);const resId=r.data.resource.id;
 r=await api('PATCH',`/api/resources/${resId}`,{quantity:2},token);assert.equal(r.data.resource.quantity,2);
 r=await api('GET',`/api/projects/${id}/resources`,undefined,token);assert.equal(r.data.resources.length,1);
 r=await api('POST',`/api/projects/${id}/suppliers`,{name:'Local Roasters',phone:'01000000000'},token);assert.equal(r.status,200);const supplierId=r.data.supplier.id;
 r=await api('PATCH',`/api/suppliers/${supplierId}`,{contact_name:'Sam'},token);assert.equal(r.data.supplier.contact_name,'Sam');
 r=await api('GET',`/api/projects/${id}/suppliers`,undefined,token);assert.equal(r.data.suppliers[0].contact_name,'Sam');
 r=await api('POST',`/api/projects/${id}/products`,{name:'Uncategorized',category:'Missing category',cost_price:1,sale_price:2,stock_quantity:0,reorder_level:0},token);assert.equal(r.status,400);
 r=await api('POST',`/api/projects/${id}/products`,{name:'House Blend',category:'Beverages',supplier_id:supplierId,cost_price:120,sale_price:220,stock_quantity:4,reorder_level:5},token);assert.equal(r.status,200);const productId=r.data.product.id;assert.equal(r.data.product.low_stock,true);
 r=await api('GET',`/api/projects/${id}/categories`,undefined,token);assert.equal(r.data.categories.find(category=>category.id===categoryId).product_count,1);
 r=await api('DELETE',`/api/categories/${categoryId}`,undefined,token);assert.equal(r.status,409);
 r=await api('PATCH',`/api/categories/${categoryId}`,{name:'Drinks'},token);assert.equal(r.data.category.name,'Drinks');
 r=await api('GET',`/api/projects/${id}/products`,undefined,token);assert.equal(r.data.products[0].category,'Drinks');
 r=await api('PATCH',`/api/products/${productId}`,{sku:'COF-001',unit:'bag'},token);assert.equal(r.data.product.sku,'COF-001');
 r=await api('GET',`/api/projects/${id}/products`,undefined,token);assert.equal(r.data.products[0].sku,'COF-001');
 r=await api('POST',`/api/products/${productId}/inventory`,{type:'in',quantity:10,note:'Opening delivery'},token);assert.equal(r.status,200);assert.equal(r.data.product.stock_quantity,14);
 r=await api('POST',`/api/products/${productId}/inventory`,{type:'out',quantity:3},token);assert.equal(r.data.product.stock_quantity,11);
 r=await api('GET',`/api/projects/${id}/inventory-movements`,undefined,token);assert.equal(r.status,200);assert.equal(r.data.movements.length,3);assert.equal(r.data.movements[2].note,'Opening stock');
 r=await api('GET',`/api/projects/${id}/inventory-summary`,undefined,token);assert.equal(r.data.summary.productCount,1);assert.equal(r.data.summary.lowStockCount,0);
 r=await api('POST',`/api/products/${productId}/inventory`,{type:'out',quantity:99},token);assert.equal(r.status,400);
 r=await api('POST',`/api/projects/${id}/sales`,{customer_name:'Walk-in customer',payment_method:'cash',items:[{product_id:productId,quantity:2}]},token);assert.equal(r.status,200);assert.equal(r.data.sale.total_amount,440);assert.equal(r.data.sale.items.length,1);
 r=await api('GET',`/api/projects/${id}/inventory-summary`,undefined,token);assert.equal(r.data.products[0].stock_quantity,9);
 r=await api('GET',`/api/projects/${id}/sales`,undefined,token);assert.equal(r.data.summary.saleCount,1);assert.equal(r.data.summary.revenue,440);
 r=await api('POST',`/api/projects/${id}/sales`,{items:[{product_id:productId,quantity:99}]},token);assert.equal(r.status,400);
 r=await api('GET',`/api/projects/${id}/operations-dashboard`,undefined,token);assert.equal(r.status,200);assert.equal(r.data.kpis.revenue,440);assert.equal(r.data.topProducts[0].productName,'House Blend');assert.equal(r.data.topProducts[0].quantity,2);assert.ok(r.data.dailySales.length>=1);assert.ok(r.data.monthlySales.length>=1);
 r=await api('POST',`/api/projects/${id}/financial`,{title:'Rent',type:'expense',amount:30000},token);assert.equal(r.status,200);const finId=r.data.record.id;
 r=await api('PATCH',`/api/financial/${finId}`,{amount:31000},token);assert.equal(r.data.record.amount,31000);
 r=await api('GET',`/api/projects/${id}/financial`,undefined,token);assert.equal(r.data.totals.expense,31000);
 r=await api('GET','/api/dashboard',undefined,token);assert.equal(r.data.metrics.projects,2);assert.equal(r.data.metrics.expenses,31000);assert.equal(r.data.metrics.revenue,440);
 r=await api('GET','/api/locations/resolve?query=Nasr%20City%2C%20Cairo',undefined,token);assert.equal(r.status,200);assert.equal(r.data.mode,'demo');assert.ok(r.data.lat>29);
 r=await api('GET','/api/locations/resolve?query=Unknown%20Place',undefined,token);assert.equal(r.data.lat,null);
 r=await api('GET','/api/places/search?category=Cafe&location=Nasr%20City',undefined,token);assert.equal(r.status,200);assert.equal(r.data.mode,'demo');assert.ok(r.data.places.length>=3);
 r=await api('GET','/api/places/demo-1',undefined,token);assert.equal(r.status,200);assert.ok(r.data.place.reviews.length>0);
 r=await api('GET','/api/rent-samples',undefined,token);assert.ok(r.data.samples.length>0);
 r=await api('POST',`/api/projects/${id}/analyze`,{},token);assert.equal(r.status,200);assert.equal(r.data.analysis.sourceMode,'demo');assert.equal(r.data.analysis.rentMode,'sample');const analysisPlaces=r.data.analysis.places;
 r=await api('GET',`/api/projects/${id}/analysis`,undefined,token);assert.ok(r.data.analysis.recommendation);
 const previousFetch=global.fetch,previousProvider=env.AI_PROVIDER;let translationCalls=0;env.AI_PROVIDER='gemini';env.GEMINI_API_KEY='mock-key';
 global.fetch=async(url,options={})=>{
  if(String(url).includes('generativelanguage.googleapis.com')){
   translationCalls++;const prompt=JSON.parse(options.body).contents[0].parts[0].text;
   const input=JSON.parse(prompt.slice(prompt.indexOf('Input JSON: ')+12));
   const translation={recommendation:'تحقّق من التكاليف قبل الاستثمار.',strengths:input.strengths.map(()=> 'نقطة قوة مترجمة'),weaknesses:input.weaknesses.map(()=> 'نقطة ضعف مترجمة'),opportunities:input.opportunities.map(()=> 'فرصة مترجمة')};
   return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(translation)}]}}]}),{status:200});
  }
  return previousFetch(url,options);
 };
 try{
  r=await api('GET',`/api/projects/${id}/analysis?locale=ar`,undefined,token);assert.equal(r.status,200);assert.match(r.data.analysis.recommendation,/تحقّق/);assert.equal(r.data.analysis.locale,'ar');
  r=await api('GET',`/api/projects/${id}/analysis?locale=ar`,undefined,token);assert.equal(r.status,200);assert.equal(translationCalls,1);
 }finally{global.fetch=previousFetch;env.AI_PROVIDER=previousProvider;delete env.GEMINI_API_KEY;}
 r=await api('POST',`/api/projects/${id}/customer-analytics`,{},token);assert.equal(r.status,200);assert.equal(r.data.analytics.aiMode,'heuristic');assert.ok(r.data.analytics.reviewCount>0);assert.ok(r.data.analytics.complaints.length>0);
 r=await api('POST',`/api/projects/${id}/customer-analytics`,{placeIds:[analysisPlaces[1].id]},token);assert.equal(r.status,200);assert.ok(r.data.analytics.reviewCount>0);
 r=await api('POST',`/api/projects/${id}/customer-analytics`,{placeIds:analysisPlaces.slice(0,4).map(place=>place.id)},token);assert.equal(r.status,400);
 const marketRow=db.prepare('SELECT * FROM market_analyses WHERE project_id=? ORDER BY id DESC LIMIT 1').get(id),cachedPlaces=JSON.parse(marketRow.places_json);cachedPlaces[0].id='place_google_review';cachedPlaces[0].reviews=[{rating:5,text:''}];
 db.prepare('UPDATE market_analyses SET places_json=?,source_mode=? WHERE id=?').run(JSON.stringify(cachedPlaces),'google',marketRow.id);env.GOOGLE_PLACES_API_KEY='mock-google-key';
 const originalFetch=global.fetch;
 try{
  global.fetch=async(url,options)=>String(url).includes('/places/place_google_review')?new Response(JSON.stringify({id:'place_google_review',displayName:{text:'Test Cafe'},reviews:[{rating:5,text:{text:'Excellent coffee and friendly staff'}}]}),{status:200}):originalFetch(url,options);
  r=await api('POST',`/api/projects/${id}/customer-analytics`,{placeIds:['place_google_review']},token);assert.equal(r.status,200);assert.equal(r.data.analytics.reviewCount,1);assert.deepEqual(r.data.reviewFetchErrors,[]);
  const updatedPlaces=JSON.parse(db.prepare('SELECT places_json FROM market_analyses WHERE id=?').get(marketRow.id).places_json);assert.equal(updatedPlaces[0].reviews[0].text,'Excellent coffee and friendly staff');
 }finally{global.fetch=originalFetch;delete env.GOOGLE_PLACES_API_KEY;}
 r=await api('GET',`/api/projects/${id}/customer-analytics`,undefined,token);assert.equal(r.status,200);assert.equal(r.data.analytics.projectId,id);
 r=await api('POST','/api/chat',{message:'How do I plan the business?',projectId:id},token);assert.equal(r.status,200);assert.equal(r.data.mode,'demo');
 r=await api('GET',`/api/chat?projectId=${id}`,undefined,token);assert.equal(r.data.messages.length,2);
 r=await api('GET',`/api/chat?projectId=${id}&locale=ar`,undefined,token);assert.equal(r.status,503);
 r=await api('POST','/api/chat',{message:'How do I plan the business?',projectId:id,locale:'ar'},token);assert.equal(r.status,200);assert.match(r.data.reply,/[\u0600-\u06FF]/);
 r=await api('GET','/api/notifications',undefined,token);assert.ok(r.data.notifications.length>=2);const nId=r.data.notifications[0].id;
 r=await api('PATCH',`/api/notifications/${nId}`,{},token);assert.equal(r.status,200);
 r=await api('POST','/api/billing/checkout',{},token);assert.equal(r.status,503);
 r=await api('POST','/api/billing/portal',{},token);assert.equal(r.status,404);
 r=await api('POST','/api/billing/webhook',{type:'checkout.session.completed'},null,{'Stripe-Signature':'t=1,v1=not-valid'});assert.equal(r.status,400);
 // Simulate a correctly signed Stripe webhook: upgrades only through verified event.
 const event={type:'checkout.session.completed',data:{object:{mode:'subscription',payment_status:'paid',client_reference_id:'1',customer:'cus_test',subscription:'sub_test'}}};
 const raw=JSON.stringify(event),ts=Math.floor(Date.now()/1000);
 const sig=crypto.createHmac('sha256',env.STRIPE_WEBHOOK_SECRET).update(`${ts}.${raw}`).digest('hex');
 r=await api('POST','/api/billing/webhook',event,null,{'Stripe-Signature':`t=${ts},v1=${sig}`});assert.equal(r.status,200);
 r=await api('GET','/api/auth/me',undefined,token);assert.equal(r.data.user.plan,'premium');
 r=await api('POST','/api/projects',{name:'Unlimited third',category:'Store',budget:200000},token);assert.equal(r.status,200);
 const other=await api('POST','/api/auth/register',{name:'Another',email:'other@example.com',password:'StrongPass123!'});const token2=other.data.token;
 r=await api('GET',`/api/projects/${id}`,undefined,token2);assert.equal(r.status,404);
 r=await api('PATCH',`/api/tasks/${taskId}`,{status:'done'},token2);assert.equal(r.status,404);
 r=await api('PATCH',`/api/categories/${categoryId}`,{name:'Private'},token2);assert.equal(r.status,404);
 r=await api('DELETE',`/api/resources/${resId}`,undefined,token);assert.equal(r.status,200);
 r=await api('DELETE',`/api/financial/${finId}`,undefined,token);assert.equal(r.status,200);
 r=await api('DELETE',`/api/tasks/${taskId}`,undefined,token);assert.equal(r.status,200);
 r=await api('DELETE',`/api/suppliers/${supplierId}`,undefined,token);assert.equal(r.status,200);
 r=await api('GET',`/api/projects/${id}/products`,undefined,token);assert.equal(r.data.products[0].supplier_id,null);
 r=await api('DELETE',`/api/products/${productId}`,undefined,token);assert.equal(r.status,200);
 r=await api('GET',`/api/projects/${id}/inventory-movements`,undefined,token);assert.equal(r.data.movements.length,0);
 r=await api('DELETE',`/api/categories/${categoryId}`,undefined,token);assert.equal(r.status,200);
 r=await api('DELETE',`/api/projects/${id}`,undefined,token);assert.equal(r.status,200);
 const documented=Object.entries(swaggerSpec.paths).flatMap(([path,operations])=>Object.keys(operations).map(method=>`${method.toUpperCase()} ${path}`));
 assert.equal(swaggerResults.size,documented.length);
 for(const operation of documented){
   const expectedStatus=operation==='POST /api/billing/checkout'?503:operation==='POST /api/billing/portal'?404:200;
   assert.equal(swaggerResults.get(operation)?.status,expectedStatus,`${operation} should be exercised with its expected response`);
 }
 if(process.env.SWAGGER_TEST_RESULTS_FILE){
   const {writeFileSync}=await import('node:fs');
   writeFileSync(process.env.SWAGGER_TEST_RESULTS_FILE,JSON.stringify(documented.map(operation=>({operation,...swaggerResults.get(operation)})),null,2));
 }
});
