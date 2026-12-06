// Examples only. Never label this data as actual Google results or current rental prices.
const businesses=[
  ['Starbucks',4.4,421,30.0603,31.3446,'Coffee shop','Good atmosphere and comfortable seating.','Coffee quality is good but it becomes crowded during evening hours.'],
  ['Costa Coffee',4.1,312,30.0566,31.3384,'Coffee shop','Friendly staff and lovely coffee.','Service can take a long time at busy hours.'],
  ['Seven Fortunes Coffee',4.5,230,30.0647,31.3551,'Cafe','Great pastries, cozy design, good experience.','Prices are a little high for everyday visits.'],
  ["Beano's Café",4.0,165,30.0587,31.3540,'Cafe','Nice place to sit and work.','Sometimes noisy and seating is limited.'],
  ['Cilantro Café',4.2,192,30.0537,31.3420,'Cafe','Convenient location, good drinks.','Not enough power outlets for students.'],
  ['Caribou Coffee',4.1,138,30.0609,31.3313,'Coffee shop','Good staff and fresh snacks.','Queues can get long on weekends.']
];
export function demoPlaces(category='Coffee Shop'){
  return businesses.map((b,i)=>({id:`demo-${i+1}`,name:b[0],rating:b[1],reviewCount:b[2],lat:b[3],lng:b[4],category:b[5],address:'Nasr City, Cairo (illustrative)',googleMapsUri:null,mode:'demo',reviews:[{author:'Sample reviewer A',rating:5,text:b[6],relativeTime:'Example review'},{author:'Sample reviewer B',rating:3,text:b[7],relativeTime:'Example review'}]}));
}
export function getDemoPlace(id){return demoPlaces().find(p=>p.id===id)||null;}
export function heuristicAdvice(project,places,rent){
  const count=places.length, ratings=places.filter(x=>Number.isFinite(x.rating));
  const avg=ratings.length?+(ratings.reduce((a,p)=>a+p.rating,0)/ratings.length).toFixed(1):null;
  const yearlyRent = ((rent?.rent_min||0)+(rent?.rent_max||0))/2*12;
  const affordability = yearlyRent?Math.max(5,Math.min(100,Math.round(project.budget/yearlyRent*65))):50;
  const competition = Math.max(20,100-count*6);
  const score=Math.round(competition*0.45+affordability*0.4+50*0.15);
  const risk=score>=70?'Low':score>=45?'Medium':'High';
  const strengths=['Existing businesses suggest activity in this category (demand is not independently measured).','Public ratings help identify competitor experience.'];
  const weaknesses=['Some sample feedback mentions waiting times and higher prices.','Competitors may already have established customers.'];
  const opportunities=['Test a clear point of difference: fast service, value, or better seating.','Run customer interviews and visit the area before signing a lease.'];
  const recommendation=`${score>=70?'Promising to explore':score>=45?'Proceed with caution':'High uncertainty'}: Based on ${count} observed results and the entered budget. This is a planning indicator, NOT a guarantee of success. Verify rental prices, licenses, foot traffic and actual customer demand.`;
  return {competitorCount:count,avgRating:avg,rentMin:rent?.rent_min??null,rentMax:rent?.rent_max??null,score,risk,recommendation,strengths,weaknesses,opportunities};
}
export function demoChat(message,project){
  const projectText=project?` For ${project.name} (${project.category}) in ${project.location_text}, start with your budget of ${Math.round(project.budget).toLocaleString()} EGP.`:'';
  if(/rent|location|area|مكان|ايجار/i.test(message)) return `Compare at least three actual properties, visit at different times, and verify commercial licensing before signing.${projectText} Sample rent ranges in this demo are NOT market quotes.`;
  if(/task|plan|start|خطه|ابدا|مشروع/i.test(message)) return `A practical starting plan: 1) validate customer needs, 2) compare competitors, 3) confirm location and legal requirements, 4) create a detailed budget, 5) assign opening tasks, 6) track expenses weekly.${projectText}`;
  return `I can help with market research, budgeting, tasks, competition and risk analysis.${projectText} In DEMO mode this guidance is rule-based. Add an AI API key for generated answers.`;
}
