import { CreateTableCommand, DescribeTableCommand, waitUntilTableExists } from '@aws-sdk/client-dynamodb';
import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { raw,db,TABLE } from '../db.mjs';
try{await raw.send(new DescribeTableCommand({TableName:TABLE})); console.log('Table exists. Preserving data; no reset performed.');process.exit(0);}catch(e){if(e.name!=='ResourceNotFoundException')throw e;}
await raw.send(new CreateTableCommand({TableName:TABLE,KeySchema:[{AttributeName:'id',KeyType:'HASH'}],AttributeDefinitions:[{AttributeName:'id',AttributeType:'S'}],BillingMode:'PAY_PER_REQUEST'}));
await waitUntilTableExists({client:raw,maxWaitTime:30,minDelay:1},{TableName:TABLE});
const items=[
 {id:'supply-campus',kind:'supply',name:'North Campus drive',area:'University Road',item:'Blankets',available:40,hours:'09:00–19:00'},
 {id:'supply-community',kind:'supply',name:'Community cupboard',area:'Civil Lines',item:'Blankets',available:25,hours:'10:00–18:00'},
 {id:'supply-jackets',kind:'supply',name:'Neighbourhood collection',area:'Model Town',item:'Jackets',available:30,hours:'09:00–17:00'},
 {id:'shelter-night',kind:'shelter',name:'Night shelter A',area:'Kashmere Gate',item:'Blankets',needed:35,reserved:0,delivered:0,priority:'Urgent'},
 {id:'shelter-family',kind:'shelter',name:'Family shelter B',area:'Civil Lines',item:'Blankets',needed:25,reserved:0,delivered:0,priority:'High'},
 {id:'shelter-outreach',kind:'shelter',name:'Outreach centre C',area:'Model Town',item:'Jackets',needed:20,reserved:0,delivered:0,priority:'High'}
];
for(const Item of items)await db.send(new PutCommand({TableName:TABLE,Item}));
console.log('Seeded 3 collection points and 3 fictional shelters.');
