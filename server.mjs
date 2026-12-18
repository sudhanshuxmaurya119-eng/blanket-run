import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { state,reserve,transition,problem } from './db.mjs';
const assets={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8']};
const port=Number(process.env.PORT||3000);
http.createServer(async(req,res)=>{
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
  try {
    const path=new URL(req.url,'http://localhost').pathname;
    if(req.method==='GET'&&assets[path]){const [file,type]=assets[path];res.writeHead(200,{'Content-Type':type,'Content-Security-Policy':"default-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'"});return res.end(await readFile(new URL(`public/${file}`,import.meta.url)));}
    if(req.method==='GET'&&path==='/api/state')return send(200,await state());
    if(req.method!=='POST')return send(404,{error:'Not found'});
    if(req.headers.origin && ![`http://127.0.0.1:${port}`,`http://localhost:${port}`].includes(req.headers.origin))throw problem('Origin not allowed.',403);
    if(!req.headers['content-type']?.startsWith('application/json'))throw problem('JSON body required.',415);
    let body='';for await(const chunk of req){body+=chunk;if(body.length>8192)throw problem('Request too large.',413);}
    let data;try{data=JSON.parse(body);}catch{throw problem('Invalid JSON.');}
    if(!data||Array.isArray(data)||typeof data!=='object')throw problem('JSON object required.');
    if(path==='/api/reserve')return send(201,await reserve(data));
    const match=path.match(/^\/api\/reservations\/([\w-]+)\/(deliver|cancel)$/);
    if(match)return send(200,await transition(match[1],match[2]));
    send(404,{error:'Not found'});
  }catch(e){if(!e.status)console.error(e);send(e.status||503,{error:e.status?e.message:'Database unavailable. Start DynamoDB Local and run npm run seed.'});}
}).listen(port,'127.0.0.1',()=>console.log(`Blanket Run: http://127.0.0.1:${port}`));
