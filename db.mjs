import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand, GetCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { randomUUID } from 'node:crypto';
export const TABLE = process.env.TABLE_NAME || 'BlanketRun';
export const cloud = process.env.DB_MODE === 'aws';
export const endpoint = cloud ? undefined : process.env.DYNAMODB_ENDPOINT || 'http://127.0.0.1:8000';
if (endpoint && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(endpoint)) throw new Error('Local endpoints must use loopback.');
export const raw = new DynamoDBClient(cloud ? {region:process.env.AWS_REGION||'ap-south-1'} : { region: 'ap-south-1', endpoint, credentials: { accessKeyId: 'localdemo', secretAccessKey: 'localdemo' } });
export const db = DynamoDBDocumentClient.from(raw);
export async function state() {
  let items = [], cursor;
  do { const page = await db.send(new ScanCommand({TableName: TABLE, ConsistentRead: true, ExclusiveStartKey: cursor})); items.push(...page.Items); cursor = page.LastEvaluatedKey; } while(cursor);
  return { supplies: items.filter(x=>x.kind==='supply'), shelters: items.filter(x=>x.kind==='shelter'), reservations: items.filter(x=>x.kind==='reservation').sort((a,b)=>b.createdAt.localeCompare(a.createdAt)), reports:items.filter(x=>x.kind==='report').sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,30).map(({fingerprint,...report})=>report), fetchedAt:new Date().toISOString(), writeAuthRequired:cloud, mode:cloud?'AWS Lambda + DynamoDB · fictional demo data':'AWS DynamoDB Local · fictional demo data' };
}
export function problem(message, status=400) { return Object.assign(new Error(message),{status}); }
export async function reserve({ supplyId, shelterId, quantity, volunteer }) {
  if (!Number.isInteger(quantity) || quantity<1 || quantity>1000) throw problem('Choose a whole quantity between 1 and 1000.');
  if (typeof volunteer !== 'string' || volunteer.trim().length<2 || volunteer.trim().length>40) throw problem('Enter a volunteer alias (2–40 characters).');
  if (typeof supplyId!=='string' || typeof shelterId!=='string') throw problem('Select a collection point and shelter.');
  const [supply,shelter] = await Promise.all([supplyId,shelterId].map(id=>db.send(new GetCommand({TableName:TABLE,Key:{id},ConsistentRead:true})).then(x=>x.Item)));
  if (supply?.kind!=='supply'||shelter?.kind!=='shelter'||supply.item!==shelter.item) throw problem('Choose a shelter needing the same item.');
  const reservation = { id:randomUUID(),kind:'reservation',supplyId,shelterId,quantity,volunteer:volunteer.trim(),item:supply.item,collection:supply.name,destination:shelter.name,status:'reserved',createdAt:new Date().toISOString() };
  try { await db.send(new TransactWriteCommand({TransactItems:[
    { Update:{TableName:TABLE,Key:{id:supplyId},UpdateExpression:'SET available = available - :q',ConditionExpression:'available >= :q',ExpressionAttributeValues:{':q':quantity}}},
    { Update:{TableName:TABLE,Key:{id:shelterId},UpdateExpression:'SET needed = needed - :q, reserved = reserved + :q',ConditionExpression:'needed >= :q',ExpressionAttributeValues:{':q':quantity}}},
    { Put:{TableName:TABLE,Item:reservation,ConditionExpression:'attribute_not_exists(id)'}}
  ]})); } catch(e) { if(e.name==='TransactionCanceledException') throw problem('Stock or shelter needs changed. Refresh and try a smaller quantity.',409); throw e; }
  return reservation;
}
export async function transition(id, action) {
  if(!['deliver','cancel'].includes(action)) throw problem('Unknown action.');
  const {Item:r}=await db.send(new GetCommand({TableName:TABLE,Key:{id},ConsistentRead:true}));
  if(r?.kind!=='reservation') throw problem('Reservation not found.',404);
  const q={':q':r.quantity};
  const changes=[{Update:{TableName:TABLE,Key:{id},UpdateExpression:'SET #s = :next',ConditionExpression:'#s = :old',ExpressionAttributeNames:{'#s':'status'},ExpressionAttributeValues:{':next':action==='deliver'?'delivered':'cancelled',':old':'reserved'}}}];
  if(action==='cancel') changes.push({Update:{TableName:TABLE,Key:{id:r.supplyId},UpdateExpression:'SET available = available + :q',ExpressionAttributeValues:q}});
  changes.push({Update:{TableName:TABLE,Key:{id:r.shelterId},UpdateExpression:action==='cancel'?'SET reserved = reserved - :q, needed = needed + :q':'SET reserved = reserved - :q, delivered = delivered + :q',ConditionExpression:'reserved >= :q',ExpressionAttributeValues:q}});
  try {await db.send(new TransactWriteCommand({TransactItems:changes}));} catch(e){if(e.name==='TransactionCanceledException')throw problem('This pickup has already been updated. Refresh to see its status.',409);throw e;}
  return {status:action==='deliver'?'delivered':'cancelled'};
}
