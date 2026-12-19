import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
process.env.TABLE_NAME=`BlanketRunReports-${randomUUID()}`;
const {raw,db,TABLE,state,reserve}=await import('../db.mjs');
const {confirmReport}=await import('../reports.mjs');
const {refreshDemoFeed}=await import('../demo-feed.mjs');
const {CreateTableCommand,DeleteTableCommand,waitUntilTableExists}=await import('@aws-sdk/client-dynamodb');
const {PutCommand}=await import('@aws-sdk/lib-dynamodb');
const snapshot=x=>Object.fromEntries(['available','needed','reserved','delivered'].map(k=>[k,x[k]??null]));
test('coordinator reports preserve reservations, reject stale forms and keep a retry-safe audit',async()=>{
 await raw.send(new CreateTableCommand({TableName:TABLE,KeySchema:[{AttributeName:'id',KeyType:'HASH'}],AttributeDefinitions:[{AttributeName:'id',AttributeType:'S'}],BillingMode:'PAY_PER_REQUEST'}));
 try{
  await waitUntilTableExists({client:raw,maxWaitTime:30,minDelay:1},{TableName:TABLE});
  const confirmedAt=new Date(Date.now()-3600000).toISOString();
  const supply={id:'supply-campus',kind:'supply',name:'Test supply',item:'Blankets',available:20,confirmedAt,demoSeed:true};
  const shelter={id:'t',kind:'shelter',name:'Test shelter',item:'Blankets',needed:15,reserved:0,delivered:0,priority:'High',confirmedAt};
  for(const Item of [supply,shelter])await db.send(new PutCommand({TableName:TABLE,Item}));
  const report={entityId:'t',quantity:10,priority:'Urgent',operator:'Coordinator',requestId:randomUUID(),expectedConfirmedAt:confirmedAt,expectedState:snapshot(shelter)};
  await reserve({supplyId:supply.id,shelterId:'t',quantity:7,volunteer:'Volunteer'});
  await assert.rejects(()=>confirmReport(report),{status:409});
  let current=(await state()).shelters[0];
  await assert.rejects(()=>confirmReport({...report,quantity:6,expectedState:snapshot(current)}),{status:409});
  const valid={...report,expectedState:snapshot(current)};
  const reporter={sub:'test-coordinator-subject',role:'coordinator'};
  const first=await confirmReport(valid,reporter),second=await confirmReport(valid,reporter);assert.equal(first.id,second.id);
  assert.equal(first.actor,reporter.sub);assert.equal(first.role,reporter.role);
  const result=await state();current=result.shelters[0];assert.equal(current.needed,3);assert.equal(current.reserved,7);assert.equal(current.priority,'Urgent');assert.equal(result.reports.length,1);
  assert.equal(result.reports[0].previousQuantity,15);assert.equal(result.reports[0].quantity,10);
  await assert.rejects(()=>confirmReport({...valid,requestId:randomUUID()}),{status:409});
  const feed=await refreshDemoFeed();assert.equal(feed.refreshed,1);assert.equal(feed.inventoryChanged,false);
  const refreshed=await state();assert.equal(refreshed.supplies[0].available,13);assert.notEqual(refreshed.supplies[0].confirmedAt,confirmedAt);assert.equal(refreshed.shelters[0].confirmedAt,current.confirmedAt);
 }finally{await raw.send(new DeleteTableCommand({TableName:TABLE}));}
});
