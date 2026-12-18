import test from 'node:test';
import assert from 'node:assert/strict';
import { planDispatch } from '../planner.mjs';
const now=Date.now(),confirmedAt=new Date(now-1000).toISOString();
const supply={id:'s',name:'Supply',item:'Blankets',available:20,lat:28.68,lon:77.21,confirmedAt};
const urgent={id:'urgent',name:'Urgent',item:'Blankets',needed:8,priority:'Urgent',lat:28.681,lon:77.211,confirmedAt};
const high={id:'high',name:'High',item:'Blankets',needed:20,priority:'High',lat:28.682,lon:77.212,confirmedAt};
test('capacity is allocated to urgency first, then remaining need across stops',()=>{
 const {plan}=planDispatch({supplies:[supply],shelters:[urgent,high]},{capacity:15,minutes:60},now);
 assert.equal(plan.quantity,15);assert.equal(plan.score,38);assert.equal(plan.stops.find(s=>s.shelterId==='urgent').quantity,8);assert.equal(plan.stops.find(s=>s.shelterId==='high').quantity,7);
});
test('stale reports cannot make a recommendation; time budget is enforced',()=>{
 const stale={...urgent,confirmedAt:new Date(now-5*3600000).toISOString()};
 const result=planDispatch({supplies:[supply],shelters:[stale]},{capacity:10,minutes:60},now);
 assert.equal(result.plan,null);assert.equal(result.exclusions.length,1);
 const far={...urgent,lat:29.5};
 assert.equal(planDispatch({supplies:[supply],shelters:[far]},{capacity:10,minutes:10},now).plan,null);
});
test('missing coordinates, empty stock and incompatible supplies are not invented',()=>{
 assert.equal(planDispatch({supplies:[{...supply,available:0}],shelters:[urgent]},{},now).plan,null);
 assert.equal(planDispatch({supplies:[supply],shelters:[{...urgent,item:'Jackets'}]},{},now).plan,null);
 assert.equal(planDispatch({supplies:[supply],shelters:[{...urgent,lat:undefined}]},{},now).plan,null);
 assert.throws(()=>planDispatch({supplies:[],shelters:[]},{capacity:1.5},now));
});
