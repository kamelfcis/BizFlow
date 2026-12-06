import {test} from 'node:test';
import assert from 'node:assert/strict';
import {searchPlaces,placeDetails,resolveLocation,askAI,generateChat,enrichAnalysis,translateAnalysisContent,translateChatContent} from '../src/integrations.js';

// Offline contract tests: third-party HTTP replies are MOCKED, not charged/verified live calls.
test('Google Places (New) search, details/reviews and typed area with stubbed remote replies',async ()=>{
 const original=global.fetch;const called=[];
 try{
  global.fetch=async (url,opts={})=>{
   called.push({url,opts});
   if(url.includes('places:searchText')){
    const body=JSON.parse(opts.body);
    if(body.textQuery==='Nasr City, Cairo')return new Response(JSON.stringify({places:[{displayName:{text:'Nasr City'},formattedAddress:'Nasr City, Cairo, Egypt',location:{latitude:30.06,longitude:31.34}}]}),{status:200});
    return new Response(JSON.stringify({places:[{id:'place_123',displayName:{text:'Test Coffee'},formattedAddress:'Example Road',location:{latitude:30.06,longitude:31.34},rating:4.3,userRatingCount:12,googleMapsUri:'https://maps.google.com/?q=example'}]}),{status:200});
   }
   if(url.includes('/places/place_123'))return new Response(JSON.stringify({id:'place_123',displayName:{text:'Test Coffee'},rating:4.3,userRatingCount:12,reviews:[{authorAttribution:{displayName:'Example Customer'},rating:4,text:{text:'Friendly service'},relativePublishTimeDescription:'a week ago'},{rating:5,text:'Plain text review'}]}),{status:200});
   throw new Error(`Unexpected mock URL: ${url}`);
  };
  const env={GOOGLE_PLACES_API_KEY:'not-a-real-key'};
  const area=await resolveLocation('Nasr City, Cairo',env);assert.equal(area.mode,'google');assert.equal(area.lat,30.06);
  const search=await searchPlaces({category:'Coffee Shop',location:'Nasr City',latitude:30.06,longitude:31.34,radiusKm:2},env);
  assert.equal(search.mode,'google');assert.equal(search.places[0].name,'Test Coffee');assert.equal(search.places[0].rating,4.3);
  const detail=await placeDetails('place_123',env);assert.equal(detail.reviews.length,2);assert.equal(detail.reviews[0].text,'Friendly service');assert.equal(detail.reviews[1].text,'Plain text review');
  assert.equal(called.length,3);assert.ok(called[0].opts.headers['X-Goog-FieldMask']);assert.ok(called[1].opts.headers['X-Goog-FieldMask']);assert.ok(called[2].opts.headers['X-Goog-FieldMask'].includes('reviews.text'));
 }finally{global.fetch=original;}
});

test('Gemini, OpenAI and no-key AI provider contracts using mocked responses',async ()=>{
 const original=global.fetch;const requests=[];
 try{
  global.fetch=async(url,opts={})=>{
   requests.push({url,opts});
   if(url.includes('generativelanguage.googleapis.com'))return new Response(JSON.stringify({candidates:[{content:{parts:[{text:'Plan your expenses and talk to customers first.'}]}}]}),{status:200});
   if(url.includes('api.openai.com'))return new Response(JSON.stringify({choices:[{message:{content:'Create a budget and validate demand.'}}]}),{status:200});
   throw new Error('Unexpected URL');
  };
  const gemini=await askAI('Give me advice',{AI_PROVIDER:'gemini',GEMINI_API_KEY:'mock-secret',GEMINI_MODEL:'gemini-2.5-flash'});
  assert.equal(gemini.mode,'gemini');assert.match(gemini.text,/expenses/);
  const openai=await askAI('Give me advice',{AI_PROVIDER:'openai',OPENAI_API_KEY:'mock-secret',OPENAI_MODEL:'gpt-4.1-mini'});
  assert.equal(openai.mode,'openai');assert.match(openai.text,/budget/);
  const demo=await generateChat('How do I start?',{name:'Sample Shop',category:'cafe',location_text:'Cairo',budget:200000},{AI_PROVIDER:'demo'});
  assert.equal(demo.mode,'demo');assert.ok(demo.text.length>20);
  const structured=await askAI('Return valid JSON',{AI_PROVIDER:'gemini',GEMINI_API_KEY:'mock-secret'},{jsonMode:true});
  assert.equal(structured.mode,'gemini');
  const chat=await generateChat('Why are reviews not showing?',null,{AI_PROVIDER:'gemini',GEMINI_API_KEY:'mock-secret'});
  assert.equal(chat.text,'Plan your expenses and talk to customers first.');
  assert.equal(requests.length,4);
  assert.equal(requests[0].opts.headers['x-goog-api-key'],'mock-secret');
  assert.equal(requests[1].opts.headers.Authorization,'Bearer mock-secret');
  assert.equal(JSON.parse(requests[0].opts.body).generationConfig.responseMimeType,undefined);
  assert.equal(JSON.parse(requests[2].opts.body).generationConfig.responseMimeType,'application/json');
  assert.match(JSON.parse(requests[3].opts.body).contents[0].parts[0].text,/never JSON or a serialized object/);
 }finally{global.fetch=original;}
});

test('AI prompts follow the selected locale and saved analyses require a real translation provider',async ()=>{
 const original=global.fetch,requests=[];
 try{
  global.fetch=async(url,opts={})=>{
   requests.push({url,opts});
   const prompt=JSON.parse(opts.body).contents[0].parts[0].text;
   const text=prompt.includes('market analysis JSON')
    ?JSON.stringify({recommendation:'تحقّق من الطلب قبل الاستثمار.',strengths:['موقع مناسب'],weaknesses:['بيانات محدودة'],opportunities:['مقابلة العملاء']})
    :prompt.includes('Translate the following assistant response')
     ?'راجِع ميزانيتك قبل الالتزام.'
     :'مرحباً. اختبر الفكرة مع العملاء أولاً.';
   return new Response(JSON.stringify({candidates:[{content:{parts:[{text}]}}]}),{status:200});
  };
  const project={name:'Urban Brew',category:'cafe',location_text:'Cairo',budget:200000};
  const chat=await generateChat('What should I do?',project,{AI_PROVIDER:'gemini',GEMINI_API_KEY:'mock'},{locale:'ar'});
  assert.match(chat.text,/مرحباً/);
  assert.match(JSON.parse(requests[0].opts.body).contents[0].parts[0].text,/in Arabic/);
  const translated=await translateAnalysisContent('market',{recommendation:'Research the market.',strengths:['Good location'],weaknesses:['High costs'],opportunities:['Ask customers']},'ar',{AI_PROVIDER:'gemini',GEMINI_API_KEY:'mock'});
  assert.equal(translated.recommendation,'تحقّق من الطلب قبل الاستثمار.');
  assert.deepEqual(translated.strengths,['موقع مناسب']);
  const oldChat=await translateChatContent('Review your budget.', 'ar',{AI_PROVIDER:'gemini',GEMINI_API_KEY:'mock'});
  assert.equal(oldChat,'راجِع ميزانيتك قبل الالتزام.');
  await assert.rejects(()=>translateChatContent('Review your budget.','ar',{AI_PROVIDER:'demo'}),{status:503});
  assert.equal(requests.length,3);
 }finally{global.fetch=original;}
});
