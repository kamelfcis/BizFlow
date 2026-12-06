const endpoints = [
 ['get','/api/health','System health','System'],
 ['get','/api/plans','Free and Premium plan details','Billing'],
 ['post','/api/auth/register','Create an entrepreneur account','Auth'],
 ['post','/api/auth/login','Login and receive JWT','Auth'],
 ['get','/api/auth/me','Current account and subscription plan','Auth'],
 ['get','/api/dashboard','Overview of projects, tasks and finances','Dashboard'],
 ['get','/api/projects','List my projects','Projects'],
 ['post','/api/projects','Create project (free plan: maximum 2)','Projects'],
 ['get','/api/projects/{id}','Get project details','Projects'],
 ['patch','/api/projects/{id}','Update project','Projects'],
 ['delete','/api/projects/{id}','Delete project','Projects'],
 ['get','/api/projects/{id}/tasks','Get tasks for project','Tasks'],
 ['post','/api/projects/{id}/tasks','Create task','Tasks'],
 ['patch','/api/tasks/{id}','Update task status/details','Tasks'],
 ['delete','/api/tasks/{id}','Delete task','Tasks'],
 ['get','/api/projects/{id}/resources','List project resources','Resources'],
 ['post','/api/projects/{id}/resources','Create project resource','Resources'],
 ['patch','/api/resources/{id}','Update resource','Resources'],
 ['delete','/api/resources/{id}','Delete resource','Resources'],
 ['get','/api/projects/{id}/categories','List project product categories','Retail'],
 ['post','/api/projects/{id}/categories','Create project product category','Retail'],
 ['patch','/api/categories/{id}','Rename product category','Retail'],
 ['delete','/api/categories/{id}','Delete unused product category','Retail'],
 ['get','/api/projects/{id}/financial','List project income and expenses','Financial'],
 ['post','/api/projects/{id}/financial','Create financial record','Financial'],
 ['patch','/api/financial/{id}','Update financial record','Financial'],
 ['delete','/api/financial/{id}','Delete financial record','Financial'],
 ['get','/api/locations/resolve','Resolve typed area to map coordinates','Market'],
 ['get','/api/places/search','Search nearby businesses via Google Places (or labeled demo)','Market'],
 ['get','/api/places/{id}','Read place details and available Google reviews','Market'],
 ['post','/api/projects/{id}/analyze','Analyze current market for the project','Market'],
 ['get','/api/projects/{id}/analysis','Get latest saved business analysis','Market'],
 ['get','/api/rent-samples','Illustrative rent sample reference data','Market'],
 ['get','/api/chat','Get AI conversation history','Assistant'],
 ['post','/api/chat','Ask Gemini/OpenAI assistant (or labeled demo)','Assistant'],
 ['get','/api/notifications','List user notifications','Notifications'],
 ['patch','/api/notifications/{id}','Mark notification read','Notifications'],
 ['post','/api/billing/checkout','Start Stripe Premium checkout','Billing'],
 ['post','/api/billing/portal','Open Stripe customer billing portal','Billing'],
 ['post','/api/billing/webhook','Receive Stripe-signed webhook events','Billing'],
];
function schemaFor(path,method){
  if(method!=='post' && method!=='patch') return undefined;
  const examples={
    '/api/auth/register':{name:'Ahmed Ali',email:'ahmed@example.com',password:'StrongPass123!'},
    '/api/auth/login':{email:'ahmed@example.com',password:'StrongPass123!'},
    '/api/projects':{name:'Urban Brew Café',category:'Coffee Shop',location_text:'Nasr City, Cairo',latitude:30.0595,longitude:31.3453,budget:500000,size:'small'},
    '/api/projects/{id}':{name:'Urban Brew Café',status:'planning'},
    '/api/projects/{id}/tasks':{title:'Find a suitable location',priority:'high',due_date:'2026-12-01'},
    '/api/tasks/{id}':{status:'progress'},
    '/api/projects/{id}/resources':{name:'Coffee machine',type:'equipment',quantity:1,unit_cost:70000},
    '/api/resources/{id}':{quantity:2,unit_cost:4000},
    '/api/projects/{id}/categories':{name:'Beverages'},
    '/api/categories/{id}':{name:'Drinks'},
    '/api/projects/{id}/financial':{type:'expense',title:'Shop deposit',category:'rent',amount:30000,date:'2026-11-15'},
    '/api/financial/{id}':{amount:35000},
    '/api/projects/{id}/analyze':{},'/api/chat':{message:'How should I start my café?',projectId:1},
    '/api/billing/checkout':{},'/api/billing/portal':{},'/api/notifications/{id}':{is_read:true}
  };
  return {required:true,content:{'application/json':{schema:{type:'object',additionalProperties:true},example:examples[path]||{}}}};
}
export const swaggerSpec={
  openapi:'3.0.3',info:{title:'BizFlow REST API',version:'1.0.0',description:'BizFlow graduation project API · Node.js native HTTP + SQLite · Swagger/OpenAPI. Login to get a JWT; click Authorize to test protected endpoints. Real Google/AI and Stripe require credentials; demo data is always labeled.'},
  servers:[{url:'http://localhost:5050'}],
  components:{securitySchemes:{BearerAuth:{type:'http',scheme:'bearer',bearerFormat:'JWT'}}},
  tags:[...new Set(endpoints.map(x=>x[3]))].map(name=>({name})),
  paths:Object.fromEntries([...new Set(endpoints.map(x=>x[1]))].map(path=>{
    const methods=Object.fromEntries(endpoints.filter(x=>x[1]===path).map(([method,,summary,tag])=>{
      const req=schemaFor(path,method);
      const hasId=path.includes('{id}');
      return [method,{tags:[tag],summary,operationId:`${method}_${path.replace(/\W+/g,'_')}`,
        ...(hasId?{parameters:[{name:'id',in:'path',required:true,schema:{type:'string'}}]}:{}),
        ...(path==='/api/locations/resolve'?{parameters:[{name:'query',in:'query',required:true,schema:{type:'string'},example:'Nasr City, Cairo'}]}:{}),
        ...(path==='/api/places/search'?{parameters:[{name:'category',in:'query',schema:{type:'string'},example:'Coffee Shop'},{name:'location',in:'query',schema:{type:'string'},example:'Nasr City, Cairo'},{name:'lat',in:'query',schema:{type:'number'},example:30.0595},{name:'lng',in:'query',schema:{type:'number'},example:31.3453},{name:'radius',in:'query',schema:{type:'number'},example:2}]}:{}),
        ...(req?{requestBody:req}:{}),
        ...(tag==='Auth'&&['register','login'].some(w=>path.endsWith(w))||path==='/api/health'||path==='/api/plans'||path==='/api/billing/webhook'?{}:{security:[{BearerAuth:[]}]}),
        responses:{200:{description:'Success',content:{'application/json':{schema:{type:'object'}}}},400:{description:'Invalid request'},401:{description:'Not authenticated'},403:{description:'Forbidden or plan restriction'}}}];
    }));return [path,methods];}))
};
export function swaggerHtml(){return `<!doctype html><html lang="en"><head><meta charset="UTF-8"/><title>BizFlow - Swagger API</title><meta name="viewport" content="width=device-width, initial-scale=1"/><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css"/><style>body{margin:0;background:#f5f7ff}.topbar{background:#071328!important}.topbar-wrapper img{display:none}.swagger-ui .info{margin:20px 0}.brand{background:#071328;color:#fff;padding:14px 28px;font:600 16px Arial}.brand b{color:#ff8836}.hint{font:13px Arial;padding:10px 28px;background:#eaf2ff}</style></head><body><div class="brand">▥ Biz<b>Flow</b> &nbsp; REST API / Swagger</div><div class="hint">Swagger UI assets load from jsDelivr. OpenAPI JSON is always available locally at <a href="/api/openapi.json">/api/openapi.json</a>.</div><div id="swagger-ui"></div><script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script><script>if(window.SwaggerUIBundle){window.ui=SwaggerUIBundle({url:'/api/openapi.json',dom_id:'#swagger-ui',deepLinking:true,persistAuthorization:true,displayRequestDuration:true});}else{document.getElementById('swagger-ui').textContent='Could not load Swagger UI CDN. Open /api/openapi.json to inspect all routes.';}</script></body></html>`;}
