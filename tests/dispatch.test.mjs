import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
process.env.TABLE_NAME=`BlanketRunTest-${randomUUID()}`;
const {raw,db,TABLE,state,transition}=await import('../db.mjs');
const {dispatch}=await import('../dispatch.mjs');
const {planDispatch}=await import('../planner.mjs');
const {CreateTableCommand,DeleteTableCommand,waitUntilTableExists}=await import('@aws-sdk/client-dynamodb');
const {PutCommand}=await import('@aws-sdk/lib-dynamodb');
test('multi-shelter dispatch is atomic, retry-safe and rejects changed plans',async()=>{
 await raw.send(new CreateTableCommand({TableName:TABLE,KeySchema:[{AttributeName:'id',KeyType:'HASH'}],AttributeDefinitions:[{AttributeName:'id',AttributeType:'S'}],BillingMode:'PAY_PER_REQUEST'}));
 try{
  await waitUntilTableExists({client:raw,maxWaitTime:30,minDelay:1},{TableName:TABLE});
  const common={item:'Blankets',lat:28.68,lon:77.21,confirmedAt:new Date().toISOString()};
  for(const Item of [{...common,id:'s',kind:'supply',name:'Supply',available:20},{...common,id:'a',kind:'shelter',name:'A',needed:8,reserved:0,delivered:0,priority:'Urgent'},{...common,id:'b',kind:'shelter',name:'B',needed:15,reserved:0,delivered:0,priority:'High'}])await db.send(new PutCommand({TableName:TABLE,Item}));
  const constraints={capacity:15,minutes:60,item:'Blankets'},expectedPlan=planDispatch(await state(),constraints).plan;
  const request={...constraints,expectedPlan,requestId:randomUUID(),volunteer:'Dispatch test'};
  const first=await dispatch(request),retry=await dispatch(request);
  assert.equal(first.id,retry.id);
  let snapshot=await state();assert.equal(snapshot.reservations.length,2);assert.equal(snapshot.supplies[0].available,5);assert.equal(snapshot.shelters.reduce((n,s)=>n+s.reserved,0),15);
  await assert.rejects(()=>dispatch({...request,requestId:randomUUID()}),{status:409});
  assert.equal((await state()).supplies[0].available,5);
  await assert.rejects(()=>dispatch({...request,volunteer:'Changed alias'}),{status:409});
  for(const reservation of snapshot.reservations)await transition(reservation.id,'cancel');
  snapshot=await state();assert.equal(snapshot.supplies[0].available,20);assert.equal(snapshot.shelters.reduce((n,s)=>n+s.needed,0),23);
 }finally{await raw.send(new DeleteTableCommand({TableName:TABLE}));}
});
