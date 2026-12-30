import { useEffect, useState } from 'react';
import { api, apiErrorMessage } from '../services/api';
import { payload } from '../services/managedRecruitmentService';

const base = '/api/internal-admin';
const box = 'rounded-xl border border-[#d5ddd8] bg-white p-5 space-y-3';
const button = 'rounded-lg border border-[#c5d8c9] px-3 py-2 text-sm disabled:opacity-40';
const input = 'block w-full rounded-lg border border-[#cbd5cc] bg-white px-3 py-2 text-sm';
const labels = { started:'Started', completed:'Completed', committed:'Changes committed', failed:'Request failed', interrupted:'Interrupted after commit', outcome_unknown:'Outcome unknown', reversed:'Reversed', delivery_failed:'Email delivery failed', client_started:'Draft started (browser)', client_cancelled:'Draft cancelled (browser)', client_submitted:'Submitted (browser)', client_interrupted:'Draft interrupted (browser)', client_reviewed:'Draft reviewed (browser)', client_network_unknown:'Network outcome unknown (browser)' };
const eventLabel = value => labels[value] || value;

export function ProcessAuditPanel({ canReverse, onReverse }) {
  const [search,setSearch]=useState('');
  const [page,setPage]=useState(1);
  const [refresh,setRefresh]=useState(0);
  const [data,setData]=useState({items:[],total:0,last_page:1});
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    let active=true;
    const timer=setTimeout(()=>{
      api.get(base+'/processes',{params:{search,page}}).then(r=>{if(active){setData(payload(r));setError('');setLoading(false);}}).catch(e=>{if(active){setError(apiErrorMessage(e,'Unable to load process history'));setLoading(false);}});
    },200);
    return()=>{active=false;clearTimeout(timer);};
  },[search,page,refresh]);
  return <section className={box} aria-label="Process activity">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-xl font-bold">Process activity</h2><p className="text-sm text-gray-600">Server-recorded admin activity and separately labelled browser observations. Network uncertainty is not proof of failure. Read-only history.</p></div>
    <button className={button} onClick={()=>{setLoading(true);setRefresh(v=>v+1);}}>Refresh</button></div>
    <input className={input} aria-label="Search all processes" placeholder="Search process ID, batch ID, actor, action or status" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);setLoading(true);}}/>
    {error?<p role="alert" className="text-red-700">{error}</p>:loading?<p>Loading processes...</p>:!data.items?.length?<p>No matching processes.</p>:<div className="space-y-2">{data.items.map(p=><details key={p.process_id} className="rounded-lg border border-[#d5ddd8] p-3">
      <summary className="cursor-pointer"><strong>{p.action.split('@').pop().replace(/^client:/,'Browser: ').replace(/_/g,' ')}</strong> <span className="ml-2 text-sm">{eventLabel(p.status)}</span> {p.reversed_at&&<span className="text-red-700">• Batch reversed</span>}<small className="block break-all text-gray-600">{p.process_id} • {p.started_at} UTC</small></summary>
      <div className="mt-3 text-sm space-y-1"><p className="break-all">Administrator: {p.actor_id}</p>{p.entity_id&&<p className="break-all">Record: {p.entity_id}</p>}{p.batch_id&&<p className="break-all">Batch: {p.batch_id}</p>}{p.related_process_id&&<p className="break-all">Original process: {p.related_process_id}</p>}
      <ol className="list-disc pl-5">{p.events.map((event,i)=><li key={i}>{eventLabel(event.event_type)} {event.http_status?'(HTTP '+event.http_status+')':''} — {event.created_at} UTC</li>)}</ol>
      {canReverse&&p.batch_id&&!p.reversed_at&&<button className={button+' text-red-700'} onClick={()=>onReverse(p.batch_id)}>Review reversal</button>}</div>
    </details>)}</div>}
    <div className="flex justify-between items-center text-sm"><button className={button} disabled={page<=1||loading} onClick={()=>{setPage(p=>p-1);setLoading(true);}}>Previous</button><span>Page {page} of {data.last_page||1} · {data.total||0} processes</span><button className={button} disabled={page>=data.last_page||loading} onClick={()=>{setPage(p=>p+1);setLoading(true);}}>Next</button></div>
  </section>;
}
export function ProcessReversalPanel({ initialId='' }) {
  const [id,setId]=useState(initialId);const [impact,setImpact]=useState(null);
  const [challenge,setChallenge]=useState(null);const [code,setCode]=useState('');
  const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const [error,setError]=useState('');
  const route = value=>base+'/process-reversals/'+encodeURIComponent(value);
  async function review(value){
    setBusy(true);setImpact(null);setChallenge(null);setMessage('');setError('');
    try{setImpact(payload(await api.get(route(value.trim()))));}catch(e){setError(apiErrorMessage(e,'Unable to find batch'));}finally{setBusy(false);}
  }
  async function requestCode(){
    setBusy(true);setError('');setCode('');
    try{setChallenge(payload(await api.post(route(impact.batch_id)+'/challenge',{})));}catch(e){setError(apiErrorMessage(e,'Code delivery failed'));}finally{setBusy(false);}
  }
  async function confirm(e){
    e.preventDefault();if(!challenge||busy||!/^\d{6}$/.test(code))return;
    setBusy(true);setError('');
    try{
      await api.post(route(impact.batch_id)+'/confirm',{challenge_id:challenge.challenge_id,code});
      setChallenge(null);setCode('');setImpact(previous=>({...previous,eligible:false,reversed_at:'now'}));setMessage('Batch successfully reversed. Recruitment history has been preserved.');
    }catch(e){setError(apiErrorMessage(e,'Reversal status unknown; review the batch before retrying'));}finally{setBusy(false);}
  }
  return <section className="space-y-4 p-4 mx-auto max-w-5xl text-[#34453d]">
    <header><h1 className="text-2xl font-bold">Process reversal</h1><p className="text-sm text-gray-600">Super Admin only. Review the impact, then verify with an email code.</p></header>
    <form className={box} onSubmit={e=>{e.preventDefault();review(id);}}><label className="text-sm font-semibold">Batch ID or process ID<input className={input+' mt-1'} value={id} onChange={e=>setId(e.target.value)} required disabled={busy}/></label>
      <button className={button} disabled={busy}>Find process</button></form>
    {message&&<p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3">{message}</p>}
    {error&&!challenge&&<p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3">{error}</p>}
    {impact&&<div className={box}><h2 className="font-semibold text-lg">{impact.school_name}</h2><p className="text-xs break-all">{impact.batch_id}</p><p>{impact.jobs?.length||0} {(impact.jobs?.length||0)===1?'vacancy':'vacancies'} · {impact.applications||0} existing {impact.applications===1?'application':'applications'}</p><ul className="list-disc pl-5">{impact.jobs?.map(j=><li key={j.job_id}>{j.title} ({j.status})</li>)}</ul>
      <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">Reversal closes intake for this batch. Job records, existing applications, school and recruitment history remain intact. Delivered email cannot be unsent; other batches are unaffected.</p>
      {impact.eligible?<button className={button+' bg-red-700 text-white'} onClick={requestCode} disabled={busy}>Reverse this batch</button>:<p role="status">Batch already reversed or not eligible.</p>}
    </div>}
    {challenge&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><form className={box+' w-full max-w-md'} onSubmit={confirm} role="dialog" aria-modal="true" aria-labelledby="reverse-otp-title">
      <h2 className="font-semibold text-xl" id="reverse-otp-title">Verify batch reversal</h2><p className="text-sm">A six-digit code was sent to your verified admin email. It expires in five minutes.</p>
      <label className="text-sm">Verification code<input className={input} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))} required/></label>
      {error&&<p role="alert" className="text-red-700 text-sm">{error}</p>}
      <div className="flex gap-2"><button type="button" className={button} disabled={busy} onClick={()=>{setChallenge(null);setCode('');setError('');}}>Cancel</button><button className={button+' bg-red-700 text-white'} disabled={busy||code.length!==6}>{busy?'Verifying...':'Confirm reversal'}</button></div>
    </form></div>}
  </section>;
}
