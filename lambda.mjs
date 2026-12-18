import { route } from './router.mjs';
export async function handler(event){
 if(!event.requestContext&&event.source==='aws.events'&&event['detail-type']==='Scheduled Event'){
  const {refreshDemoFeed}=await import('./demo-feed.mjs');return refreshDemoFeed();
 }
 // Direct IAM-authorized console invocation only; HTTP cannot trigger seeding.
 if(!event.requestContext&&event.action==='seed-demo'){
  const { seedDemo }=await import('./seed-data.mjs');
  return await seedDemo();
 }
 return route({method:event.requestContext?.http?.method||'',path:event.rawPath||'/',query:event.queryStringParameters||{},headers:event.headers||{},body:event.isBase64Encoded?Buffer.from(event.body||'','base64').toString():event.body||''});
}
