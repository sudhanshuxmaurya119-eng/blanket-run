// Explicit demo-only migration: updates metadata, never stock or demand counts.
import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { db,TABLE,endpoint } from '../db.mjs';
if(!endpoint)throw new Error('Demo metadata confirmation only runs against DynamoDB Local.');
const locations=[['supply-campus',28.688,77.209],['supply-community',28.676,77.218],['supply-jackets',28.710,77.191],['shelter-night',28.667,77.229],['shelter-family',28.680,77.221],['shelter-outreach',28.706,77.195]];
for(const [id,lat,lon]of locations)await db.send(new UpdateCommand({TableName:TABLE,Key:{id},UpdateExpression:'SET lat = :lat, lon = :lon, confirmedAt = :now',ConditionExpression:'attribute_exists(id)',ExpressionAttributeValues:{':lat':lat,':lon':lon,':now':new Date().toISOString()}}));
console.log('Reconfirmed six fictional demo reports; inventory quantities preserved. Reports expire from dispatch planning after four hours.');
