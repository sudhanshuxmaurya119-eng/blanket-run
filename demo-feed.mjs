// Scheduled synthetic feed heartbeat. Never changes inventory or demand.
// This is not confirmation of real stock: the UI labels this feed fictional.
import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { db,TABLE } from './db.mjs';
const ids=['supply-campus','supply-community','supply-jackets','shelter-night','shelter-family','shelter-outreach'];
export async function refreshDemoFeed(){
 let refreshed=0;
 for(const id of ids){
  try{await db.send(new UpdateCommand({TableName:TABLE,Key:{id},UpdateExpression:'SET confirmedAt = :now, feedUpdatedAt = :now',ConditionExpression:'demoSeed = :yes',ExpressionAttributeValues:{':now':new Date().toISOString(),':yes':true}}));refreshed++;}
  catch(e){if(e.name!=='ConditionalCheckFailedException')throw e;}
 }
 return {refreshed,source:'hourly-fictional-demo-feed',inventoryChanged:false};
}
