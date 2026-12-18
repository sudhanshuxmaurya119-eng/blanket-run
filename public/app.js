const $=id=>document.getElementById(id);
let data, busy=false;
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
function message(text,error=false){$('message').textContent=text;$('message').className=error?'error':'';$('message').hidden=false;}
async function api(path,body){const response=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});const result=await response.json();if(!response.ok)throw new Error(result.error||'Request failed');return result;}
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
  const prev=$('supply').value;$('supply').replaceChildren(...data.supplies.sort((a,b)=>a.name.localeCompare(b.name)).map(x=>option(x.id,`${x.name} · ${x.item}`)));if(data.supplies.some(x=>x.id===prev))$('supply').value=prev;updateShelters();
  $('shelter-cards').replaceChildren(...data.shelters.map(s=>{const card=el('article',undefined,'shelter'),head=el('div',undefined,'shelter-heading');head.append(el('h3',s.name),el('span',s.needed?s.priority:'Covered','pill'));card.append(head,el('p',`${s.area} · ${s.item}`));const counts=el('div',undefined,'counts');counts.append(el('strong',String(s.needed)),el('span','still needed'),el('span',`${s.reserved} reserved / ${s.delivered} delivered`));card.append(counts);return card;}));
  $('run-list').replaceChildren(...data.reservations.map(r=>{const row=el('article',undefined,'run'),info=el('div');info.append(el('h3',`${r.quantity} ${r.item.toLowerCase()} · ${r.volunteer}`),el('p',`${r.collection} → ${r.destination}`),el('p',`${new Date(r.createdAt).toLocaleString()} · ${r.id.slice(0,8)}`));const actions=el('div',undefined,'actions');actions.append(el('span',r.status,'pill'));if(r.status==='reserved')for(const [action,label]of[['deliver','Mark delivered'],['cancel','Cancel pickup']]){const button=el('button',label,'quiet');button.disabled=busy;button.addEventListener('click',()=>change(r.id,action));actions.append(button);}row.append(info,actions);return row;}));
  if(!data.reservations.length)$('run-list').append(el('p','No pickups yet. Reserve the first run above.','empty'));
}
async function load(){data=await api('/api/state');render();}
async function change(id,action){if(busy)return;busy=true;render();try{await api(`/api/reservations/${id}/${action}`,{});message(action==='deliver'?'Delivery recorded. Thanks for closing the loop.':'Pickup cancelled. Stock and shelter need restored.');}catch(e){message(e.message,true);}finally{busy=false;try{await load();}catch(e){message(e.message,true);}}}
$('supply').addEventListener('change',updateShelters);$('shelter').addEventListener('change',updateLimit);
$('refresh').addEventListener('click',()=>load().then(()=>message('Board refreshed.')).catch(e=>message(e.message,true)));
$('run-form').addEventListener('submit',async event=>{event.preventDefault();if(busy)return;busy=true;updateLimit();try{await api('/api/reserve',{supplyId:$('supply').value,shelterId:$('shelter').value,quantity:Number($('quantity').value),volunteer:$('volunteer').value});message('Pickup reserved. Your bundle is held for the shelter.');}catch(e){message(e.message,true);}finally{busy=false;try{await load();}catch(e){message(e.message,true);}}});
load().catch(e=>{message(e.message,true);$('reserve-button').disabled=true;});
