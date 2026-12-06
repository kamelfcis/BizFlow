import {demoPlaces,getDemoPlace,demoChat} from './demo.js';

async function fetchJson(url, options={}) {
  const response=await fetch(url,{...options,signal:AbortSignal.timeout(18000)});
  const body=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(body.error?.message||`External API returned ${response.status}`);
  return body;
}

// Resolve typed areas to map coordinates. The no-key fallback uses approximate
// demonstration centers only; it is never presented as live geocoding.
export async function resolveLocation(query,env=process.env,locale='en'){
  const text=String(query||'').trim().slice(0,120);
  if(!text)throw new Error('Location is required');
  if(env.GOOGLE_PLACES_API_KEY){
    const data=await fetchJson('https://places.googleapis.com/v1/places:searchText',{
      method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':env.GOOGLE_PLACES_API_KEY,'X-Goog-FieldMask':'places.displayName,places.formattedAddress,places.location'},
      body:JSON.stringify({textQuery:text,maxResultCount:1,languageCode:locale==='ar'?'ar':'en'})
    });
    const p=data.places?.[0];if(!p?.location)throw new Error('No matching location found');
    return {label:p.formattedAddress||p.displayName?.text||text,lat:p.location.latitude,lng:p.location.longitude,mode:'google'};
  }
  const areas=[['Nasr City',30.0595,31.3453],['New Cairo',30.0267,31.4883],['Maadi',29.9594,31.2586],['Heliopolis',30.0930,31.3239],['Giza',30.0131,31.2089],['6th of October',29.9285,30.9188]];
  const hit=areas.find(a=>text.toLowerCase().includes(a[0].toLowerCase()));
  if(!hit)return {label:text,lat:null,lng:null,mode:'demo',note:'No sample coordinates for this area. Pick a map position with Google Maps enabled.'};
  return {label:text,lat:hit[1],lng:hit[2],mode:'demo',note:'Approximate demonstration center, not verified geocoding.'};
}

export async function searchPlaces({category='cafe',location='Nasr City, Cairo',latitude,longitude,radiusKm=2,locale='en'},env=process.env){
  if(!env.GOOGLE_PLACES_API_KEY) return {places:demoPlaces(category),mode:'demo',note:'Sample entries only. Configure GOOGLE_PLACES_API_KEY for real Google Places results.'};
  const body={textQuery:`${category} in ${location}`,pageSize:20,languageCode:locale==='ar'?'ar':'en'};
  if(Number.isFinite(latitude)&&Number.isFinite(longitude)) body.locationBias={circle:{center:{latitude,longitude},radius:Math.max(500,Math.min(10000,Number(radiusKm)*1000))}};
  const result=await fetchJson('https://places.googleapis.com/v1/places:searchText',{
    method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':env.GOOGLE_PLACES_API_KEY,
      'X-Goog-FieldMask':'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.googleMapsUri,places.primaryType,nextPageToken'},
    body:JSON.stringify(body)});
  const places=(result.places||[]).map(p=>({id:p.id,name:p.displayName?.text||'Unnamed business',rating:p.rating??null,reviewCount:p.userRatingCount||0,
    lat:p.location?.latitude,lng:p.location?.longitude,address:p.formattedAddress||'',category:p.primaryType||category,googleMapsUri:p.googleMapsUri||null,mode:'google',reviews:[]}));
  return {places,mode:'google',note:`${places.length} search results returned (not the total number of businesses). Google data may be incomplete.`,hasMore:!!result.nextPageToken};
}
export async function placeDetails(id,env=process.env,locale='en'){
  if(id.startsWith('demo-')) return getDemoPlace(id);
  if(!env.GOOGLE_PLACES_API_KEY) throw new Error('Configure GOOGLE_PLACES_API_KEY to get real place details');
  if(!/^[A-Za-z0-9_-]{3,200}$/.test(id)) throw new Error('Invalid place ID');
  const p=await fetchJson(`https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=${locale==='ar'?'ar':'en'}`,{
    headers:{'X-Goog-Api-Key':env.GOOGLE_PLACES_API_KEY,'X-Goog-FieldMask':'id,displayName,formattedAddress,rating,userRatingCount,location,googleMapsUri,reviews.authorAttribution,reviews.rating,reviews.text,reviews.originalText,reviews.relativePublishTimeDescription,reviews.googleMapsUri'}});
  return {id:p.id,name:p.displayName?.text||'',rating:p.rating??null,reviewCount:p.userRatingCount||0,address:p.formattedAddress||'',
    lat:p.location?.latitude,lng:p.location?.longitude,googleMapsUri:p.googleMapsUri||null,mode:'google',
    reviews:(p.reviews||[]).map(r=>({author:r.authorAttribution?.displayName||'Google reviewer',rating:r.rating,text:(typeof r.originalText==='string'?r.originalText:r.originalText?.text)||(typeof r.text==='string'?r.text:r.text?.text)||'',relativeTime:r.relativePublishTimeDescription||'',url:r.googleMapsUri||null}))};
}
function parseJsonFromAi(s){
  const raw=String(s||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  try{return JSON.parse(raw);}catch{const start=raw.indexOf('{'),end=raw.lastIndexOf('}');if(start>=0&&end>start){try{return JSON.parse(raw.slice(start,end+1));}catch{}}return null;}
}
export async function askAI(prompt,env=process.env,{jsonMode=false}={}){
  const provider=(env.AI_PROVIDER||'gemini').toLowerCase();
  if(provider==='gemini' && env.GEMINI_API_KEY){
    const model=env.GEMINI_MODEL||'gemini-2.5-flash';
    const data=await fetchJson(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{
      method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':env.GEMINI_API_KEY},
      body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:0.35,maxOutputTokens:1200,...(jsonMode?{responseMimeType:'application/json'}:{})}})});
    return {text:data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('')||'',mode:'gemini'};
  }
  if(provider==='openai' && env.OPENAI_API_KEY){
    const data=await fetchJson('https://api.openai.com/v1/chat/completions',{
      method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${env.OPENAI_API_KEY}`},
      body:JSON.stringify({model:env.OPENAI_MODEL||'gpt-4.1-mini',messages:[{role:'user',content:prompt}],temperature:0.35,max_tokens:650})});
    return {text:data.choices?.[0]?.message?.content||'',mode:'openai'};
  }
  return {text:'',mode:'demo'};
}
const languageName=(locale)=>locale==='ar'?'Arabic':'English';
const validLocale=(locale)=>locale==='ar'?'ar':'en';
export async function generateChat(message,project,env=process.env,{locale='en'}={}){
  locale=validLocale(locale);
  const trimmed=String(message).slice(0,2000);
  const context=project?`Business: ${project.name}; category ${project.category}; location ${project.location_text}; budget ${project.budget} EGP.`:'No current business selected.';
  const prompt=`You are a practical startup adviser for a first-time entrepreneur in Egypt. Answer in ${languageName(locale)} using clear, natural ${languageName(locale)}. Answer in simple language, 120 words maximum. Use readable Markdown with short paragraphs and clear headings or bullets when helpful. Return a normal human-readable answer, never JSON or a serialized object. Separate observations from assumptions. Never invent actual business counts, rent prices, revenue, or customer reviews. Never guarantee success. ${context}\nUser question: ${trimmed}`;
  const result=await askAI(prompt,env);
  if(locale==='ar'&&result.mode==='demo')return {text:'لم يتم إعداد مزوّد الذكاء الاصطناعي بعد، لذلك لا يمكنني تقديم إجابة مخصّصة. أضف مفتاح Gemini أو OpenAI إلى إعدادات الخادم ثم أعد المحاولة.',mode:'demo'};
  return result.text?result:{text:demoChat(trimmed,project),mode:'demo'};
}
export async function enrichAnalysis(base,project,places,env=process.env,locale='en'){
  locale=validLocale(locale);
  const sampledReviews=places.slice(0,5).flatMap(p=>(p.reviews||[]).slice(0,3).map(r=>({business:p.name,rating:r.rating,text:r.text}))).slice(0,15);
  const prompt=`You are an AI assistant helping a beginner consider a local small business. Write every natural-language value in ${languageName(locale)}. Do not infer demand or success probability from Google ratings alone. Only use these supplied inputs.\nBusiness: ${project.name}; category: ${project.category}; location: ${project.location_text}; budget ${project.budget} EGP.\nObserved competitors: ${base.competitorCount}; average rating ${base.avgRating}; rental price source is ONLY illustrative sample data.\nReview samples: ${JSON.stringify(sampledReviews)}\nReturn only JSON with arrays "strengths" (2 short strings), "weaknesses" (2), "opportunities" (2), and "recommendation" (max 70 words). Include uncertainty and caution. No fabricated statistics.`;
  const answer=await askAI(prompt,env,{jsonMode:true});
  const obj=parseJsonFromAi(answer.text);
  if(obj && Array.isArray(obj.strengths)&&Array.isArray(obj.weaknesses)&&Array.isArray(obj.opportunities)&&typeof obj.recommendation==='string'){
    return {...base,strengths:obj.strengths.slice(0,3).map(String),weaknesses:obj.weaknesses.slice(0,3).map(String),opportunities:obj.opportunities.slice(0,3).map(String),recommendation:obj.recommendation,aiMode:answer.mode};
  }
  if(locale==='ar')return {...base,strengths:['يمكن أن تساعدك البيانات المتاحة على بدء دراسة أولية للسوق.','تتيح لك مقارنة الأنشطة القريبة تحديد فرص للتميّز.'],weaknesses:['بيانات المنافسين والمراجعات المتاحة ليست شاملة.','تكاليف الإيجار والطلب الفعلي يحتاجان إلى تحقق مستقل.'],opportunities:['أجرِ مقابلات مباشرة مع العملاء المحتملين.','قارن الأسعار والخدمات في المنطقة قبل الاستثمار.'],recommendation:'استخدم هذه النتائج كبداية للبحث فقط. تحقّق من التكاليف والطلب والاشتراطات محلياً قبل اتخاذ قرار الاستثمار.',aiMode:'heuristic'};
  return {...base,aiMode:'heuristic'};
}

const analyticsArray=(value,fallback=[])=>Array.isArray(value)?value.map(String).map(x=>x.trim()).filter(Boolean).slice(0,6):fallback;
function demoCustomerAnalytics(reviews=[],locale='en'){
  if(locale==='ar')return {sentiment:{positive:0,negative:0,neutral:0,summary:'النصوص المتاحة لا تكفي لاستخلاص أنماط موثوقة. اجمع مزيداً من آراء العملاء قبل اتخاذ قرارات.'},complaints:['اجمع مزيداً من المراجعات المكتوبة قبل اعتبار أي ملاحظة نمطاً متكرراً.'],appreciatedServices:['تحقق من نقاط القوة عبر مقابلات مباشرة مع العملاء.'],preferences:['بيئة مريحة','جودة خدمة متسقة'],productCategories:['لا تتوفر فئات منتجات مؤكدة في النصوص الحالية.'],competitorStrengths:['المراجعات المتاحة محدودة؛ تحقّق من نقاط القوة مباشرةً.'],competitorWeaknesses:['المراجعات المتاحة محدودة؛ لا يمكن تأكيد نقاط ضعف محددة.'],marketingSuggestions:['اختبر تحسين سرعة الخدمة خلال أوقات الذروة.','اسأل العملاء عن المنتجات والتجارب الأكثر أهمية لهم.'],reviewCount:reviews.length,mode:'demo',aiMode:'heuristic'};
  const texts=reviews.map(r=>String(r.text||'').toLowerCase());
  const count=(words)=>texts.filter(t=>words.some(w=>t.includes(w))).length;
  const negative=[];
  if(count(['slow','long','queue','wait','بطء','انتظار'])) negative.push('Waiting time or slow service is mentioned in some reviews.');
  if(count(['crowded','noise','seating','outlet','زحام','مقاعد'])) negative.push('Crowding, noise, or limited seating may affect the experience.');
  if(count(['price','expensive','سعر','غالي'])) negative.push('Some customers may consider prices high for frequent visits.');
  if(!negative.length) negative.push('Collect more written reviews before treating any weakness as a pattern.');
  const positive=[];
  if(count(['good','great','friendly','cozy','comfortable','جيد','رائع'])) positive.push('Customers appreciate the atmosphere, service, or product quality.');
  if(!positive.length) positive.push('Available review text is limited; validate strengths with direct customer interviews.');
  return {sentiment:{positive:Math.max(0,count(['good','great','friendly','cozy','comfortable','fresh'])),negative:Math.max(0,count(['slow','long','queue','wait','crowded','noise','limited','price','expensive'])),neutral:0,summary:'Illustrative rule-based review summary; add Gemini to analyze real review language.'},complaints:negative,appreciatedServices:positive,preferences:['Comfortable environment','Consistent service quality'],productCategories:['Products mentioned in available reviews'],competitorStrengths:positive,competitorWeaknesses:negative,marketingSuggestions:['Test a faster service flow during busy periods.','Ask customers which products and experiences they value most.'],reviewCount:reviews.length,mode:'demo',aiMode:'heuristic'};
}
export async function analyzeCustomerReviews({project,reviews=[],places=[]},env=process.env,locale='en'){
  locale=validLocale(locale);
  const input=reviews.slice(0,60).map(r=>({business:r.business||'Competitor',rating:r.rating??null,text:String(r.text||'').slice(0,500)})).filter(r=>r.text);
  const fallback=demoCustomerAnalytics(input,locale);
  if(!input.length)return fallback;
  const prompt=`You are a careful customer analytics assistant for a small retail business. Write every natural-language value in ${languageName(locale)}. Analyze ONLY the supplied review text. Do not invent customers, percentages, demographics, demand, or facts. If evidence is weak, say so. Business category: ${project.category}; target location: ${project.location_text}. Return ONLY valid JSON with this exact shape: {"sentiment":{"positive":0,"negative":0,"neutral":0,"summary":""},"complaints":[],"appreciatedServices":[],"preferences":[],"productCategories":[],"competitorStrengths":[],"competitorWeaknesses":[],"marketingSuggestions":[]}. Counts must be counts of supplied reviews, not percentages. Each array may contain at most 6 concise strings. Reviews: ${JSON.stringify(input)}`;
  const answer=await askAI(prompt,env,{jsonMode:true});
  const parsed=parseJsonFromAi(answer.text);
  if(!parsed||!parsed.sentiment||typeof parsed.sentiment!=='object')return fallback;
  return {sentiment:{positive:Number(parsed.sentiment.positive)||0,negative:Number(parsed.sentiment.negative)||0,neutral:Number(parsed.sentiment.neutral)||0,summary:String(parsed.sentiment.summary||'Evidence is limited to the supplied reviews.')},complaints:analyticsArray(parsed.complaints,fallback.complaints),appreciatedServices:analyticsArray(parsed.appreciatedServices,fallback.appreciatedServices),preferences:analyticsArray(parsed.preferences,fallback.preferences),productCategories:analyticsArray(parsed.productCategories,fallback.productCategories),competitorStrengths:analyticsArray(parsed.competitorStrengths,fallback.competitorStrengths),competitorWeaknesses:analyticsArray(parsed.competitorWeaknesses,fallback.competitorWeaknesses),marketingSuggestions:analyticsArray(parsed.marketingSuggestions,fallback.marketingSuggestions),reviewCount:input.length,mode:answer.mode,aiMode:answer.mode==='gemini'?'gemini':'heuristic'};
}

export async function translateChatContent(content,locale,env=process.env){
  const target=validLocale(locale);
  const answer=await askAI(`Translate the following assistant response into natural ${languageName(target)}. Preserve Markdown structure, facts, names, figures, and meaning. Return only the translated response, with no prefatory note.\n\n${String(content).slice(0,6000)}`,env);
  if(answer.mode==='demo'||!answer.text.trim())throw Object.assign(new Error('Configure an AI provider to translate saved assistant responses'),{status:503});
  return answer.text.trim();
}

export async function translateAnalysisContent(type,payload,locale,env=process.env){
  const target=validLocale(locale),jsonMode=true;
  const isCustomer=type==='customer';
  const source=isCustomer?{
    sentiment:payload.sentiment||{},complaints:payload.complaints||[],appreciatedServices:payload.appreciatedServices||[],
    preferences:payload.preferences||[],productCategories:payload.productCategories||[],competitorStrengths:payload.competitorStrengths||[],
    competitorWeaknesses:payload.competitorWeaknesses||[],marketingSuggestions:payload.marketingSuggestions||[]
  }:{
    recommendation:payload.recommendation||'',strengths:payload.strengths||[],weaknesses:payload.weaknesses||[],opportunities:payload.opportunities||[]
  };
  const schema=isCustomer
    ?'{"sentiment":{"summary":"translated text"},"complaints":["translated text"],"appreciatedServices":["translated text"],"preferences":["translated text"],"productCategories":["translated text"],"competitorStrengths":["translated text"],"competitorWeaknesses":["translated text"],"marketingSuggestions":["translated text"]}'
    :'{"recommendation":"translated text","strengths":["translated text"],"weaknesses":["translated text"],"opportunities":["translated text"]}';
  const answer=await askAI(`Translate all natural-language text values in this ${isCustomer?'customer analytics':'market analysis'} JSON into natural ${languageName(target)}. Preserve the exact JSON structure, all numbers, facts, names, and uncertainty. Return valid JSON only, matching this shape: ${schema}\n\nInput JSON: ${JSON.stringify(source)}`,env,{jsonMode});
  if(answer.mode==='demo')throw Object.assign(new Error('Configure an AI provider to translate saved analyses'),{status:503});
  const translated=parseJsonFromAi(answer.text);
  if(!translated)throw Object.assign(new Error('The AI provider returned an invalid translation'),{status:502});
  const keys=isCustomer?['complaints','appreciatedServices','preferences','productCategories','competitorStrengths','competitorWeaknesses','marketingSuggestions']:['strengths','weaknesses','opportunities'];
  if(keys.some(key=>!Array.isArray(translated[key])||translated[key].length!==source[key].length||translated[key].some(item=>typeof item!=='string'))||
      !translated.sentiment&&isCustomer||isCustomer&&typeof translated.sentiment.summary!=='string'||!isCustomer&&typeof translated.recommendation!=='string'){
    throw Object.assign(new Error('The AI provider returned an incomplete translation'),{status:502});
  }
  return translated;
}
