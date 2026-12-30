// Best-effort browser signals; only server-confirmed process events prove mutations.
const UUID=/^[a-f0-9-]{36}$/;
const route=/^\/api\/internal-admin\//;
const observationRoute='/api/internal-admin/process-observations';
let flushing=false;
function actorKey(){
  try{
    const auth=JSON.parse(sessionStorage.getItem('staffroom_user')||localStorage.getItem('staffroom_user')||'{}');
    let id=auth.user_id||auth.id;
    if(!id){
      const token=sessionStorage.getItem('staffroom_token')||localStorage.getItem('staffroom_token')||'';
      const base=token.split('.')[1]?.replace(/-/g,'+').replace(/_/g,'/');
      const p=JSON.parse(atob(base));id=p.user_id||p.sub;
    }
    return id?'staffroom_process_observations_'+String(id):null;
  }catch{return null;}
}
function read(key){try{return JSON.parse(localStorage.getItem(key)||'[]');}catch{return [];}}
function write(key,list){try{localStorage.setItem(key,JSON.stringify(list.slice(-100)));}catch{/* Private mode may deny storage. */}}
export function newObservationId(){return globalThis.crypto?.randomUUID?.()||null;}
export function observeProcess(action,id,state,processId){
  const key=actorKey(),eventId=newObservationId();
  if(!key||!eventId||!UUID.test(id||''))return;
  write(key,[...read(key),{id,event_id:eventId,action,state,...(processId?{process_id:processId}:{})}]);
}
export async function flushObservations(api){
  const key=actorKey();
  if(!key||flushing||navigator.onLine===false)return;
  const list=read(key).slice(0,50);if(!list.length)return;
  flushing=true;
  try{
    await api.post(observationRoute,{events:list});
    const sent=new Set(list.map(e=>e.event_id));
    write(key,read(key).filter(e=>!sent.has(e.event_id)));
  }catch{/* Never resend the actual operation automatically. Only queue metadata. */}
  finally{flushing=false;}
}
export function recordNetworkObservation(config){
  const url=String(config?.url||'').split('?')[0];
  if(route.test(url)&&url!==observationRoute&&['post','patch','put','delete'].includes(String(config?.method||'').toLowerCase())){
    observeProcess('admin_request',newObservationId(),'client_network_unknown');
  }
}
