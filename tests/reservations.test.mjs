import test from 'node:test';
import assert from 'node:assert/strict';
import { PutCommand, DeleteCommand, GetCommand } from '@aws-sdk/lib-dynamodb';
import { db,TABLE,reserve,transition } from '../db.mjs';
import { randomUUID } from 'node:crypto';
test('competing claims cannot overbook; cancellation and delivery are applied once', async()=>{
 const tag=randomUUID(),supplyId=`test-supply-${tag}`,shelterId=`test-shelter-${tag}`,claims=[];
 const get=async id=>(await db.send(new GetCommand({TableName:TABLE,Key:{id},ConsistentRead:true}))).Item;
 try{
  for(const Item of [{id:supplyId,kind:'supply',name:'Test supply',item:'Blankets',available:10},{id:shelterId,kind:'shelter',name:'Test shelter',item:'Blankets',needed:10,reserved:0,delivered:0}])await db.send(new PutCommand({TableName:TABLE,Item}));
  const results=await Promise.allSettled(['Team A','Team B'].map(volunteer=>reserve({supplyId,shelterId,quantity:7,volunteer})));
  claims.push(...results.filter(x=>x.status==='fulfilled').map(x=>x.value));
  assert.equal(claims.length,1);assert.equal(results.find(x=>x.status==='rejected').reason.status,409);
  assert.equal((await get(supplyId)).available,3);assert.equal((await get(shelterId)).needed,3);
  await transition(claims[0].id,'cancel');
  await assert.rejects(()=>transition(claims[0].id,'cancel'),{status:409});
  assert.equal((await get(supplyId)).available,10);assert.equal((await get(shelterId)).needed,10);
  const delivery=await reserve({supplyId,shelterId,quantity:10,volunteer:'Team C'});claims.push(delivery);
  await transition(delivery.id,'deliver');
  await assert.rejects(()=>transition(delivery.id,'cancel'),{status:409});
  await assert.rejects(()=>transition(delivery.id,'deliver'),{status:409});
  assert.equal((await get(supplyId)).available,0);const shelter=await get(shelterId);assert.equal(shelter.needed,0);assert.equal(shelter.reserved,0);assert.equal(shelter.delivered,10);
  await assert.rejects(()=>reserve({supplyId,shelterId,quantity:-1,volunteer:'Team A'}),{status:400});
 }finally{for(const id of [supplyId,shelterId,...claims.map(x=>x.id)])await db.send(new DeleteCommand({TableName:TABLE,Key:{id}}));}
});
