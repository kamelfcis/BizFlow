import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@libsql/client';
import {applyTursoSchema,openDb,openTursoDb} from '../src/db.js';
import {createApp} from '../src/server.js';

test('Turso schema initialization is idempotent',async ()=>{
 const local=openDb(':memory:');
 const client=createClient({url:'file::memory:',authToken:'local-test-token'});
 try{
  const schema=local.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END").all();
  await applyTursoSchema(client,schema);
  await applyTursoSchema(client,schema);
  const result=await client.execute("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table'");
  assert.ok(Number(result.rows[0].n)>0);
 }finally{
  local.close();
  await client.close();
 }
});

test('Turso-compatible database serves async API reads and writes',async (t)=>{
 const db=await openTursoDb({url:'file::memory:',authToken:'local-test-token'});
 const env={JWT_SECRET:'integration-test-secret-long-enough-xyz',CLIENT_URL:'http://localhost:5173',AI_PROVIDER:'demo'};
 const server=createApp({db,env});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin=`http://127.0.0.1:${server.address().port}`;
 t.after(async()=>{
  await new Promise(resolve=>server.close(resolve));
  await db.close();
 });
 async function api(method,url,body,token){
  const response=await fetch(origin+url,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  return {status:response.status,data:await response.json()};
 }

 let result=await api('GET','/api/health');
 assert.equal(result.data.database,'Turso (libSQL)');
 result=await api('POST','/api/auth/register',{name:'Turso Owner',email:'turso@example.test',password:'StrongPass123!'});
 assert.equal(result.status,200);
 const token=result.data.token;
 await db.prepare("UPDATE users SET plan='premium' WHERE email=?").run('turso@example.test');
 result=await api('POST','/api/projects',{name:'Test Shop',category:'Retail',budget:5000},token);
 assert.equal(result.status,200);
 const projectId=result.data.project.id;
 result=await api('POST',`/api/projects/${projectId}/products`,{name:'Test Item',category:'General',cost_price:2,sale_price:5,stock_quantity:3,reorder_level:0},token);
 assert.equal(result.status,200);
 const productId=result.data.product.id;
 result=await api('POST',`/api/products/${productId}/inventory`,{type:'in',quantity:2},token);
 assert.equal(result.status,200);
 assert.equal(result.data.product.stock_quantity,5);
 result=await api('GET',`/api/projects/${projectId}/products`,undefined,token);
 assert.equal(result.data.products[0].stock_quantity,5);
});
