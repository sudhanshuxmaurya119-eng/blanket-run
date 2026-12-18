import { CreateTableCommand, DescribeTableCommand, waitUntilTableExists } from '@aws-sdk/client-dynamodb';
import { raw,TABLE,cloud } from '../db.mjs';
import { seedDemo } from '../seed-data.mjs';
if(cloud && process.env.ALLOW_CLOUD_SEED!=='fictional-demo')throw new Error('Cloud seed requires ALLOW_CLOUD_SEED=fictional-demo.');
try{await raw.send(new DescribeTableCommand({TableName:TABLE}));}catch(e){
 if(e.name!=='ResourceNotFoundException')throw e;
 if(cloud)throw new Error('Deploy the table before seeding cloud demo data.');
 await raw.send(new CreateTableCommand({TableName:TABLE,KeySchema:[{AttributeName:'id',KeyType:'HASH'}],AttributeDefinitions:[{AttributeName:'id',AttributeType:'S'}],BillingMode:'PAY_PER_REQUEST'}));
 await waitUntilTableExists({client:raw,maxWaitTime:30,minDelay:1},{TableName:TABLE});
}
console.log(await seedDemo());
