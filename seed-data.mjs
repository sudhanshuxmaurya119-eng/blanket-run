import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { db,TABLE } from './db.mjs';
export async function seedDemo(){
 const confirmedAt=new Date().toISOString();
 const items=[
  {id:'supply-campus',kind:'supply',name:'North Campus drive',area:'University Road',item:'Blankets',available:40,hours:'09:00–19:00',lat:28.688,lon:77.209},
  {id:'supply-community',kind:'supply',name:'Community cupboard',area:'Civil Lines',item:'Blankets',available:25,hours:'10:00–18:00',lat:28.676,lon:77.218},
  {id:'supply-jackets',kind:'supply',name:'Neighbourhood collection',area:'Model Town',item:'Jackets',available:30,hours:'09:00–17:00',lat:28.710,lon:77.191},
  {id:'shelter-night',kind:'shelter',name:'Night shelter A',area:'Kashmere Gate',item:'Blankets',needed:35,reserved:0,delivered:0,priority:'Urgent',lat:28.667,lon:77.229},
  {id:'shelter-family',kind:'shelter',name:'Family shelter B',area:'Civil Lines',item:'Blankets',needed:25,reserved:0,delivered:0,priority:'High',lat:28.680,lon:77.221},
  {id:'shelter-outreach',kind:'shelter',name:'Outreach centre C',area:'Model Town',item:'Jackets',needed:20,reserved:0,delivered:0,priority:'High',lat:28.706,lon:77.195}
 ];
 let added=0;
 for(const item of items)try{await db.send(new PutCommand({TableName:TABLE,Item:{...item,confirmedAt,demoSeed:true},ConditionExpression:'attribute_not_exists(id)'}));added++;}catch(e){if(e.name!=='ConditionalCheckFailedException')throw e;}
 return {added,preserved:items.length-added,message:'Fictional demo seed; existing inventory preserved.'};
}
