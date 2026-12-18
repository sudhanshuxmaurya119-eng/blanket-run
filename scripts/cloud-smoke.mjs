// Explicit cloud QA: reserves fictional items, checks retry behavior, then
// cancels its own pickups. The coordinator key is read locally, never logged.
import { readFile,writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
const base=process.argv[2];
if(!base||!/^https:\/\/[a-z0-9]+\.execute-api\.ap-south-1\.amazonaws\.com\/$/.test(base))throw new Error('Pass the deployed Mumbai API URL.');
const key=(await readFile(new URL('../.local/cloud-dispatch-token.txt',import.meta.url),'utf8')).trim();
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function request(path,body,authorized=true){
 for(let attempt=0;attempt<4;attempt++){
  await pause(650);
  const response=await fetch(new URL(path,base),body?{method:'POST',headers:{'Content-Type':'application/json',...(authorized?{Authorization:`Bearer ${key}`}:{})},body:JSON.stringify(body)}:{});
  if(response.status===429){await pause(1000*(attempt+1));continue;}
  const data=await response.json();return {status:response.status,data};
 }
 throw new Error('Repeated API throttling');
}
const before=await request('api/state');
if(before.status!==200||!before.data.writeAuthRequired||!before.data.mode.includes('AWS Lambda'))throw new Error('Cloud state mode not confirmed.');
const denied=await request('api/reserve',{supplyId:'supply-campus',shelterId:'shelter-night',quantity:1,volunteer:'Cloud QA'},false);
if(denied.status!==401)throw new Error('Unauthenticated mutation was not rejected.');
const recommendation=await request('api/plan?capacity=40&minutes=60&item=Blankets');
if(recommendation.status!==200||recommendation.data.plan?.stops.length!==2)throw new Error('Expected a two-shelter plan on the fresh demo dataset.');
const body={capacity:40,minutes:60,item:'Blankets',volunteer:'Cloud QA',requestId:randomUUID(),expectedPlan:recommendation.data.plan};
let reserved,after;
try{
 reserved=await request('api/dispatch',body);if(reserved.status!==201)throw new Error(`Dispatch failed: ${reserved.status} ${reserved.data.error||''}`);
 const retry=await request('api/dispatch',body);if(retry.status!==201||retry.data.id!==reserved.data.id)throw new Error('Retry created a different dispatch.');
 after=await request('api/state');
 const rows=after.data.reservations.filter(r=>r.dispatchId===reserved.data.id);
 if(rows.length!==2||rows.reduce((n,r)=>n+r.quantity,0)!==40)throw new Error('Multi-stop quantities differ from the plan.');
 const stock=x=>x.supplies.reduce((n,s)=>n+s.available,0);
 if(stock(before.data)-stock(after.data)!==40)throw new Error('Stock did not drop by exactly 40 items.');
}finally{
 if(reserved?.status===201){
  const current=await request('api/state');
  for(const row of current.data.reservations.filter(r=>r.dispatchId===reserved.data.id&&r.status==='reserved')){
   const result=await request(`api/reservations/${row.id}/cancel`,{});
   if(result.status!==200)throw new Error('QA pickup cleanup failed.');
  }
 }
}
const final=await request('api/state');
for(const s of before.data.supplies)if(final.data.supplies.find(x=>x.id===s.id).available!==s.available)throw new Error('Stock was not restored.');
for(const s of before.data.shelters){const end=final.data.shelters.find(x=>x.id===s.id);if(end.needed!==s.needed||end.reserved!==s.reserved||end.delivered!==s.delivered)throw new Error('Shelter quantities were not restored.');}
const evidence={checkedAt:new Date().toISOString(),url:base,mode:before.data.mode,unauthorizedWriteStatus:denied.status,plan:recommendation.data.plan,reservationId:reserved.data.id,retrySafe:true,stopCount:2,quantity:40,inventoryRestored:true};
await writeFile(new URL('../artifacts/cloud-smoke.json',import.meta.url),JSON.stringify(evidence,null,2));
console.log(JSON.stringify({cloudMode:true,unauthorizedWritesBlocked:true,multiStopQuantity:40,stopCount:2,retrySafe:true,inventoryRestored:true}));
