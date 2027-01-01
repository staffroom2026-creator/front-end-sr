import { useState } from 'react';
import { recruitmentService } from '../services/recruitmentService';
import { interviewState, interviewCategory, interviewStart } from '../services/recruitmentView';
import { apiErrorMessage } from '../services/api';

const buttonStyle = { border: '1px solid #b7c7be', borderRadius: 6, padding: '6px 10px', background: 'white', color: '#225a3d' };

export default function SchoolRecruitmentHistory({ history }) {
  const { data, loading, error, reload } = history;
  const [tab, setTab] = useState('upcoming');
  const [busy, setBusy] = useState('');
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState({ proposed_date: '', proposed_time: '', message: '' });
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState(null);
  const rows = data?.interviews || [];
  const invitations = data?.invitations || [];
  const act = async (row, action, extra = {}) => {
    if (busy || error || !data) return;
    setNotice('');
    setBusy(row.interview_id);
    try {
      await recruitmentService.respond(row.interview_id, { action, version: row.version, ...extra });
      setEditing(null);
      setConfirm(null);
      const updated = await reload();
      setNotice(updated ? 'Interview updated.' : 'Update saved, but history could not be refreshed. Retry before making another change.');
    } catch (err) {
      setNotice(apiErrorMessage(err, 'Unable to update interview. Retry history before trying again.'));
      await reload();
    } finally { setBusy(''); }
  };
  const selected = rows.filter(row => interviewCategory(row) === tab);
  const button = (label, onClick) => <button type="button" style={buttonStyle} disabled={Boolean(busy || error)} onClick={onClick}>{label}</button>;
  return <section className="school-overview-section school-interviews-section">
    <div className="school-section-heading"><h3>Interviews &amp; invitations</h3>{button('Refresh', reload)}</div>
    <div style={{padding:'0 16px 16px'}}>
      {error && <p role="alert">{error} {data ? 'Showing last loaded records; actions are disabled.' : ''} <button type="button" onClick={reload}>Retry</button></p>}
      {loading && !data && <p role="status">Loading recruitment history…</p>}
      {notice && <p role="status">{notice}</p>}
      <div style={{display:'flex', flexWrap:'wrap', gap:8, marginBottom:12}}>
        {['upcoming','awaiting','completed','cancelled','invitations'].map(key =>
          <button key={key} type="button" aria-pressed={tab===key} style={{...buttonStyle,background:tab===key?'#dcefe5':'white'}} onClick={()=>{setTab(key);setEditing(null);setConfirm(null)}}>{key === 'awaiting' ? 'Awaiting outcome' : key[0].toUpperCase()+key.slice(1)} ({key==='invitations'?invitations.length:rows.filter(row=>interviewCategory(row)===key).length})</button>)}
      </div>
      {tab==='invitations' ? invitations.map(row => <article key={row.invitation_id} style={{borderTop:'1px solid #e2e8e3',padding:'12px 0',overflowWrap:'anywhere'}}>
        <strong>{row.teacher_name || 'Teacher'} · {row.job_title || 'Teaching opportunity'}</strong>
        <p>{row.status === 'sent' ? 'Awaiting response' : row.status} · {row.created_at}</p>
        <p>{row.message}</p>
      </article>) : selected.map(row => {
        const start = interviewStart(row);
        const canFinish = start && start <= new Date() && !row.proposed_by && !['withdrawn','rejected','hired','closed'].includes(row.application_status);
        const canManage = ['upcoming','awaiting'].includes(interviewCategory(row));
        const blockedApplication = ['withdrawn','rejected','hired','closed'].includes(row.application_status);
        const proposal = row.proposed_by === 'teacher' && !blockedApplication;
        return <article key={row.interview_id} style={{borderTop:'1px solid #e2e8e3',padding:'12px 0',overflowWrap:'anywhere'}}>
          <strong>{row.teacher_name || 'Teacher'} · {row.job_title || 'Teaching opportunity'}</strong>
          <p>{row.interview_date} · {row.interview_time} (WAT) · {interviewState(row)}</p>
          <p>{row.interview_type==='virtual'?'Online':'In-person'} · {row.venue || row.meeting_link}</p>
          {row.proposed_by && <p>{row.proposed_by==='school'?'School proposed':'Teacher requested'}: {row.proposed_date} · {row.proposed_time} (WAT)</p>}
          {row.response_message && <p>{row.response_message}</p>}
          {canManage && <div style={{display:'flex', flexWrap:'wrap', gap:8}}>
            {proposal && button('Approve requested time',()=>act(row,'approve_reschedule'))}
            {proposal && button('Keep original time',()=>act(row,'decline_reschedule'))}
            {!blockedApplication && row.proposed_by !== 'school' && (start > new Date() || Boolean(row.proposed_by)) && button('Propose another time',()=>{setEditing(row.interview_id);setDraft({proposed_date:'',proposed_time:'',message:''});setConfirm(null)})}
            {button('Cancel interview',()=>{setConfirm({id:row.interview_id,action:'cancel',label:'Cancel this interview?'});setEditing(null)})}
            {canFinish && button('Mark held',()=>{setConfirm({id:row.interview_id,action:'mark_held',label:'Confirm this interview was held?'});setEditing(null)})}
            {canFinish && button('Mark no-show',()=>{setConfirm({id:row.interview_id,action:'mark_no_show',label:'Confirm the candidate did not attend?'});setEditing(null)})}
          </div>}
          {editing===row.interview_id && canManage && <form style={{display:'grid',gap:8,marginTop:8}} onSubmit={event=>{event.preventDefault();void act(row,'propose_time',draft)}}>
            <label>Date (WAT) <input required type="date" value={draft.proposed_date} onChange={event=>setDraft({...draft,proposed_date:event.target.value})}/></label>
            <label>Time (WAT) <input required type="time" value={draft.proposed_time} onChange={event=>setDraft({...draft,proposed_time:event.target.value})}/></label>
            <label>Message <textarea maxLength={1000} value={draft.message} onChange={event=>setDraft({...draft,message:event.target.value})}/></label>
            <div><button style={buttonStyle} type="submit" disabled={Boolean(busy||error)}>Send proposed time</button> {button('Back',()=>setEditing(null))}</div>
          </form>}
          {confirm?.id===row.interview_id && canManage && <div role="group" aria-label="Confirm interview update"><p>{confirm.label}</p>{button('Confirm',()=>act(row,confirm.action))} {button('Back',()=>setConfirm(null))}</div>}
        </article>;
      })}
      {data && (tab==='invitations' ? invitations.length===0 : selected.length===0) && <p>No {tab} records.</p>}
    </div>
  </section>;
}
