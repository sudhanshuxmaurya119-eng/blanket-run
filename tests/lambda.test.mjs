import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { handler } from '../lambda.mjs';
import { readFile } from 'node:fs/promises';
test('Lambda adapter serves the same interface as the local server',async()=>{
 const result=await handler({requestContext:{http:{method:'GET'}},rawPath:'/',headers:{}});
 assert.equal(result.statusCode,200);assert.equal(result.body,await readFile(new URL('../public/index.html',import.meta.url),'utf8'));assert.match(result.headers['Content-Security-Policy'],/frame-ancestors 'none'/);
});
test('cloud mutations require access key before any database operation',()=>{
 const code=`import {route} from './router.mjs';
 const base={method:'POST',path:'/api/reserve',headers:{'content-type':'application/json'},body:'{}'};
 const results=[];results.push((await route(base)).statusCode);
 results.push((await route({...base,headers:{...base.headers,authorization:'Bearer incorrect'}})).statusCode);
 results.push((await route({...base,headers:{...base.headers,authorization:'Bearer '+process.env.DISPATCH_TOKEN},body:'broken json'})).statusCode);
 results.push((await route({...base,headers:{...base.headers,origin:'https://other.example',host:'demo.example'}})).statusCode);
 console.log(JSON.stringify(results));`;
 const output=execFileSync(process.execPath,['--input-type=module','-e',code],{cwd:new URL('..',import.meta.url),env:{...process.env,DB_MODE:'aws',DISPATCH_TOKEN:'test-only-placeholder-access-key-123456789'},encoding:'utf8'});
 assert.deepEqual(JSON.parse(output),[401,401,400,403]);
});
