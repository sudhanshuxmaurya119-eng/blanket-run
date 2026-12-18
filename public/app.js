const $=id=>document.getElementById(id);
let data, busy=false, dispatchRequestId, messageTimer, selectedReport, reportRequestId;
const isFresh=record=>{const age=Date.now()-Date.parse(record.confirmedAt);return age>=0&&age<=4*3600000;};
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
function message(text,error=false){clearTimeout(messageTimer);$('message').textContent=text;$('message').className=error?'error':'';$('message').hidden=false;messageTimer=setTimeout(()=>$('message').hidden=true,error?12000:6000);}
async function api(path,body){const headers={'Content-Type':'application/json'};if($('access-key').value)headers.Authorization=`Bearer ${$('access-key').value}`;const response=await fetch(path,body?{method:'POST',headers,body:JSON.stringify(body)}:{});const result=await response.json();if(!response.ok)throw new Error(result.error||'Request failed');return result;}
function option(value,text){const o=el('option',text);o.value=value;return o;}
function updateShelters(){
  const supply=data.supplies.find(x=>x.id===$('supply').value);const prev=$('shelter').value;
  $('supply-detail').textContent=supply?`${supply.available} ${supply.item.toLowerCase()} available · ${supply.area} · ${supply.hours}`:'No stock available';
  $('shelter').replaceChildren(...data.shelters.filter(x=>x.item===supply?.item&&x.needed>0).map(x=>option(x.id,`${x.name} — ${x.needed} needed`)));
  if([...$('shelter').options].some(o=>o.value===prev))$('shelter').value=prev;
  updateLimit();
}
function updateLimit(){const s=data.supplies.find(x=>x.id===$('supply').value),t=data.shelters.find(x=>x.id===$('shelter').value);const max=Math.min(s?.available||0,t?.needed||0);$('quantity').max=max;$('shelter-detail').textContent=t?`${t.area} · ${t.reserved} reserved · ${t.delivered} delivered`:'No matching unfilled shelter needs';$('reserve-button').disabled=busy||max<1;}
function render(){
  for(const [id,list,key]of[['stock',data.supplies,'available'],['need',data.shelters,'needed'],['reserved',data.shelters,'reserved'],['delivered',data.shelters,'delivered']])$(id).textContent=list.reduce((a,x)=>a+x[key],0);
  $('mode').textContent=data.mode;
  $('cloud-access').hidden=!data.writeAuthRequired;
  $('open-access').hidden=!data.writeAuthRequired;$('cloud-preview-notice').hidden=!data.writeAuthRequired;
  $('connection').textContent=data.writeAuthRequired?'AWS cloud inventory connected':'DynamoDB Local connected';
  $('sync-time').textContent=`Synced ${new Date(data.fetchedAt).toLocaleTimeString()}`;
  const records=[...data.supplies,...data.shelters],freshCount=records.filter(isFresh).length;
  $('fresh-count').textContent=freshCount;$('fresh-summary').textContent=freshCount===records.length?'Every report is within the planning window.':`${records.length-freshCount} report(s) need coordinator confirmation before they can be used by the planner.`;
  const prev=$('supply').value;$('supply').replaceChildren(...data.supplies.sort((a,b)=>a.name.localeCompare(b.name)).map(x=>option(x.id,`${x.name} · ${x.item}`)));if(data.supplies.some(x=>x.id===prev))$('supply').value=prev;updateShelters();
  $('shelter-cards').replaceChildren(...data.shelters.map(s=>{const card=el('article',undefined,'shelter'),head=el('div',undefined,'shelter-heading');head.append(el('h3',s.name),el('span',s.needed?s.priority:s.reserved?'Allocated':'Fulfilled','pill'));card.append(head,el('p',`${s.area} · ${s.item}`));const counts=el('div',undefined,'counts');counts.append(el('strong',String(s.needed)),el('span','still needed'),el('span',`${s.reserved} reserved / ${s.delivered} delivered`));card.append(counts,el('p',s.confirmedAt?`${isFresh(s)?'Fresh report':'Needs reconfirmation'} · ${new Date(s.confirmedAt).toLocaleTimeString()}`:'No report timestamp',isFresh(s)?'fresh-label':'stale-label'));return card;}));
  renderPickups();renderReportDesk();
}
function renderPickups(){
 const filter=$('pickup-filter').value,rows=data.reservations.filter(r=>filter==='all'||(filter==='active'?r.status==='reserved':r.status==='delivered'));
 $('run-list').replaceChildren(...rows.map(r=>{const row=el('article',undefined,'run'),info=el('div');info.append(el('h3',`${r.quantity} ${r.item.toLowerCase()} · ${r.volunteer}`),el('p',`${r.collection} → ${r.destination}`),el('p',`${new Date(r.createdAt).toLocaleString()} · ${r.id.slice(-8)}${r.dispatchId?' · multi-stop run':''}`));const actions=el('div',undefined,'actions');actions.append(el('span',r.status,'pill'));if(r.status==='reserved')for(const [action,label]of[['deliver','Mark delivered'],['cancel','Cancel pickup']]){const button=el('button',label,'quiet');button.disabled=busy;button.addEventListener('click',()=>change(r.id,action));actions.append(button);}row.append(info,actions);return row;}));
 if(!rows.length)$('run-list').append(el('p',filter==='active'?'No active pickups. Plan a run to get started.':'No pickups match this filter.','empty'));
}
function renderReportDesk(){
 const prev=$('report-entity').value;
 $('report-entity').replaceChildren(...[...data.supplies,...data.shelters].map(r=>option(r.id,`${r.name} · ${r.kind==='supply'?'collection':'shelter'} / ${r.item}`)));
 if([...$('report-entity').options].some(o=>o.value===prev))$('report-entity').value=prev;
 selectReport();
 $('report-history').replaceChildren(...(data.reports||[]).slice(0,8).map(r=>{const row=el('article',undefined,'history-item');row.append(el('strong',r.name),el('p',`${r.previousQuantity} → ${r.quantity} ${r.item.toLowerCase()} ${r.entityKind==='supply'?'unreserved stock':'outstanding need'}`),el('p',`${r.operator} · ${new Date(r.createdAt).toLocaleString()}`));return row;}));
 if(!data.reports?.length)$('report-history').append(el('p','No coordinator reports yet. Confirm a count to begin the history.','empty'));
}
function selectReport(){
 selectedReport=[...data.supplies,...data.shelters].find(r=>r.id===$('report-entity').value);reportRequestId=crypto.randomUUID();
 if(!selectedReport){$('report-button').disabled=true;return;}
 const r=selectedReport;$('report-button').disabled=busy;
 $('report-status').textContent=`${r.confirmedAt?`Last confirmed ${new Date(r.confirmedAt).toLocaleString()}`:'Not confirmed'} · ${isFresh(r)?'Fresh':'Needs reconfirmation'}`;
 $('report-quantity').value=r.kind==='supply'?r.available:r.needed+r.reserved;
 $('report-quantity-label').textContent=r.kind==='supply'?'UNRESERVED STOCK AVAILABLE NOW':'TOTAL OUTSTANDING NEED (INCLUDING RESERVED)';
 $('report-help').textContent=r.kind==='supply'?'Count only unreserved stock. Bundles held for active pickups are excluded.':`${r.reserved} items are already reserved. New outstanding need cannot be lower than that; cancel affected pickups first.`;
 $('report-priority-group').hidden=r.kind==='supply';$('report-priority').value=r.priority||'Normal';
}
async function load(){data=await api('/api/state');render();}
async function change(id,action){if(busy)return;busy=true;render();try{await api(`/api/reservations/${id}/${action}`,{});message(action==='deliver'?'Delivery recorded. Thanks for closing the loop.':'Pickup cancelled. Stock and shelter need restored.');}catch(e){message(e.message,true);}finally{busy=false;try{await load();}catch(e){message(e.message,true);}}}
$('supply').addEventListener('change',updateShelters);$('shelter').addEventListener('change',updateLimit);
$('refresh').addEventListener('click',()=>load().then(()=>message('Board refreshed.')).catch(e=>message(e.message,true)));
$('pickup-filter').addEventListener('change',()=>{if(data)renderPickups();});
$('open-access').addEventListener('click',()=>{$('cloud-access').scrollIntoView({behavior:'smooth'});$('access-key').focus({preventScroll:true});});
$('report-entity').addEventListener('change',selectReport);
$('report-form').addEventListener('submit',async event=>{
 event.preventDefault();if(busy||!selectedReport)return;busy=true;$('report-button').disabled=true;
 const r=selectedReport,expectedState=Object.fromEntries(['available','needed','reserved','delivered'].map(key=>[key,r[key]??null]));
 try{await api('/api/reports',{entityId:r.id,quantity:Number($('report-quantity').value),priority:$('report-priority').value,operator:$('report-operator').value,requestId:reportRequestId,expectedConfirmedAt:r.confirmedAt||'',expectedState});message('Report confirmed and count recorded. Generate a new plan to use the latest demand.');$('plan-result').replaceChildren(el('p','Reports changed. Generate a fresh run before reserving.','success-note'));}
 catch(e){message(e.message,true);}finally{busy=false;try{await load();}catch(e){message(e.message,true);}}
});
$('run-form').addEventListener('submit',async event=>{event.preventDefault();if(busy)return;busy=true;updateLimit();try{await api('/api/reserve',{supplyId:$('supply').value,shelterId:$('shelter').value,quantity:Number($('quantity').value),volunteer:$('volunteer').value});message('Pickup reserved. Your bundle is held for the shelter.');}catch(e){message(e.message,true);}finally{busy=false;try{await load();}catch(e){message(e.message,true);}}});
function routeDrawing(plan){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 500 200');svg.setAttribute('role','img');svg.setAttribute('aria-label',`Route schematic from ${plan.collection} through ${plan.stops.length} shelters. Not a street map.`);
 const points=[plan.origin,...plan.stops],lats=points.map(p=>p.lat),lons=points.map(p=>p.lon),minLat=Math.min(...lats),minLon=Math.min(...lons),dy=Math.max(...lats)-minLat||.01,dx=Math.max(...lons)-minLon||.01;
 const xy=points.map(p=>[40+(p.lon-minLon)/dx*420,160-(p.lat-minLat)/dy*120]);
 const line=document.createElementNS(ns,'polyline');line.setAttribute('points',xy.map(p=>p.join(',')).join(' '));line.setAttribute('class','route-line');svg.append(line);
 for(const [i,[x,y]]of xy.entries()){const circle=document.createElementNS(ns,'circle');circle.setAttribute('cx',x);circle.setAttribute('cy',y);circle.setAttribute('r','14');circle.setAttribute('class',i?'stop-dot':'start-dot');const text=document.createElementNS(ns,'text');text.setAttribute('x',x);text.setAttribute('y',y+4);text.setAttribute('text-anchor','middle');text.textContent=i?String(i):'C';svg.append(circle,text);}
 return svg;
}
function showPlan(result){
 $('plan-result').replaceChildren();
 if(result.exclusions.length){const warning=el('p',`Excluded ${result.exclusions.length} report(s): ${result.exclusions.map(x=>`${x.name} — ${x.reason}`).join('; ')}.`, 'report-warning');$('plan-result').append(warning);}
 if(!result.plan){$('plan-result').append(el('p','No run fits these constraints with fresh reports. Try a larger time budget or ask the coordinator to reconfirm demo reports.','empty'));return;}
 const p=result.plan,card=el('div',undefined,'dispatch-card'),summary=el('div',undefined,'dispatch-summary');summary.append(el('h3',`${p.quantity} ${p.item.toLowerCase()} · ${p.stops.length} shelter stop${p.stops.length===1?'':'s'}`),el('p',`≈ ${p.estimatedMinutes} minutes from collection · ${p.distanceKm} km straight-line route · ${p.quantity}/${p.capacity} carrying capacity`));
 card.append(summary,routeDrawing(p),el('p','ROUTE SCHEMATIC / ESTIMATED, NOT STREET NAVIGATION','small'),el('p',`Collect at ${p.collection}`));
 const stops=el('ol',undefined,'route-stops');for(const stop of p.stops){const li=el('li');li.append(el('strong',`${stop.name} · ${stop.quantity} ${p.item.toLowerCase()}`),el('p',`${stop.priority} priority · ${stop.area} · report ${new Date(stop.confirmedAt).toLocaleTimeString()}`));stops.append(li);}card.append(stops);
 card.append(el('p',`Allocation score ${p.score}: urgency-weighted items, not people helped. Reports and inventory are checked again when you reserve.`, 'section-copy'));
 const label=el('label','VOLUNTEER ALIAS');label.htmlFor='dispatch-alias';const input=el('input');input.id='dispatch-alias';input.maxLength=40;input.minLength=2;input.placeholder='e.g. Team Pine';input.autocomplete='off';
 const button=el('button','Reserve entire run →','primary full');button.type='button';button.addEventListener('click',async()=>{if(busy)return;if(input.value.trim().length<2){message('Enter a volunteer alias of at least two characters.',true);input.focus();return;}busy=true;button.disabled=true;
  try{const saved=await api('/api/dispatch',{capacity:p.capacity,minutes:p.minutes,item:p.item,volunteer:input.value,requestId:dispatchRequestId,expectedPlan:p});message(`Run reserved: ${saved.plan.quantity} items across ${saved.plan.stops.length} stops. Track each delivery on the pickup board.`);$('plan-result').replaceChildren(el('p','Run reserved. Each shelter delivery is now on the pickup board.','success-note'));}
  catch(e){message(e.message,true);}finally{busy=false;button.disabled=false;try{await load();}catch(e){message(e.message,true);}}
 });card.append(label,input,el('p','All collection stock and shelter allocations are held together in one DynamoDB transaction.','promise'),button);$('plan-result').append(card);
}
$('planner-form').addEventListener('submit',async event=>{event.preventDefault();if(busy)return;busy=true;$('plan-button').disabled=true;try{const query=new URLSearchParams({capacity:$('capacity').value,minutes:$('minutes').value,item:$('plan-item').value});const result=await api(`/api/plan?${query}`);dispatchRequestId=crypto.randomUUID();showPlan(result);}catch(e){message(e.message,true);}finally{busy=false;$('plan-button').disabled=false;}});
load().catch(e=>{message(e.message,true);$('reserve-button').disabled=true;});
