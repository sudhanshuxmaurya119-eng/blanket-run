import { readFile } from 'node:fs/promises';
import { timingSafeEqual } from 'node:crypto';
import { state,reserve,transition,problem,cloud } from './db.mjs';
import { planDispatch } from './planner.mjs';
import { dispatch } from './dispatch.mjs';
import { confirmReport } from './reports.mjs';
const assets={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8']};
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"};
export async function route({method,path,query={},headers:requestHeaders={},body=''}) {
 const json=(statusCode,value)=>({statusCode,headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(value)});
 try {
  if(method==='GET'&&assets[path]){const [file,type]=assets[path];return {statusCode:200,headers:{...headers,'Content-Type':type},body:await readFile(new URL(`public/${file}`,import.meta.url),'utf8')};}
  if(method==='GET'&&path==='/api/state')return json(200,await state());
  if(method==='GET'&&path==='/api/plan'){
   const snapshot=await state();
   let result;try{result=planDispatch(snapshot,{capacity:Number(query.capacity||20),minutes:Number(query.minutes||60),item:query.item||'Blankets'});}catch(e){throw problem(e.message);}
   return json(200,result);
  }
  if(method!=='POST')return json(404,{error:'Not found'});
  const origin=requestHeaders.origin,host=requestHeaders.host;
  if(origin&&(!host||![`http://${host}`,`https://${host}`].includes(origin)))throw problem('Origin not allowed.',403);
  if(cloud){
   const expected=process.env.DISPATCH_TOKEN;
   if(!expected||expected.length<32)throw problem('Cloud dispatch access is not configured.',503);
   const received=Buffer.from(requestHeaders.authorization||''),valid=Buffer.from(`Bearer ${expected}`);
   if(received.length!==valid.length||!timingSafeEqual(received,valid))throw problem('Enter the coordinator access key to change demo data.',401);
  }
  if(!requestHeaders['content-type']?.startsWith('application/json'))throw problem('JSON body required.',415);
  if(Buffer.byteLength(body)>8192)throw problem('Request too large.',413);
  let data;try{data=JSON.parse(body);}catch{throw problem('Invalid JSON.');}
  if(!data||Array.isArray(data)||typeof data!=='object')throw problem('JSON object required.');
  if(path==='/api/reserve')return json(201,await reserve(data));
  if(path==='/api/dispatch')return json(201,await dispatch(data));
  if(path==='/api/reports')return json(201,await confirmReport(data));
  const match=path.match(/^\/api\/reservations\/([\w-]+)\/(deliver|cancel)$/);
  if(match)return json(200,await transition(match[1],match[2]));
  return json(404,{error:'Not found'});
 }catch(e){if(!e.status)console.error(e.name);return json(e.status||503,{error:e.status?e.message:'Database unavailable. Check the database connection and demo seed.'});}
}
