import { useEffect, useState } from 'react';
import { managedRecruitment, payload } from '../services/managedRecruitmentService';
import { apiErrorMessage } from '../services/api';
const modules = {users:'Users',schools:'School directory',jobs:'Jobs & publication',applications:'Applications',verification:'Verification',reports:'Reports',settings:'Settings',guest_access:'Guest access'};
const actions = ['view','create','edit','approve','delete'];
export default function InternalRoleManager({ onRolesChanged }) {
  const [roles, setRoles] = useState([]);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(false);
  const [matrix, setMatrix] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const load = async () => { const r = payload(await managedRecruitment.roles()).roles || []; setRoles(r); onRolesChanged?.(r); };
  useEffect(() => { managedRecruitment.roles().then(r => { setRoles(payload(r).roles || []); }).catch(e => setMessage(apiErrorMessage(e,'Could not load roles.'))); }, []);
  const choose = (role) => { setEditing(true);setName(role.role_name);setMatrix(role.permissions);setMessage(''); };
  const save = async (event) => {
    event.preventDefault(); setBusy(true);setMessage('');
    try {
      const body = {role_name:name.trim(),permissions:matrix};
      if(editing) await managedRecruitment.editRole(name, body); else await managedRecruitment.createRole(body);
      await load();setMessage('Role saved. Permissions apply on the next server request.');setEditing(false);setName('');setMatrix({});
    } catch(e) {setMessage(apiErrorMessage(e,'Role could not be saved.'));} finally{setBusy(false);}
  };
  return <section className="mx-auto max-w-5xl space-y-5 p-4 text-[#34453d]">
    <header><h1 className="text-2xl font-bold">Roles & permissions</h1><p className="text-sm text-gray-600">Create reusable internal staff roles. Only the Super Admin can manage staff access.</p></header>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{roles.map(r=><button key={r.role_name} type="button" disabled={r.is_system} onClick={()=>choose(r)} className="rounded-xl border border-[#d5ddd8] bg-white p-4 text-left disabled:opacity-70"><strong>{r.role_name}</strong><p className="text-xs text-gray-500">{r.is_system?'System role':'Custom role · Edit permissions'}</p></button>)}</div>
    <form onSubmit={save} className="space-y-4 rounded-xl border border-[#d5ddd8] bg-white p-5">
      <h2 className="font-bold">{editing?'Edit custom role':'Create custom role'}</h2>
      <label className="block text-sm">Role name<input required maxLength={50} readOnly={editing} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Recruitment Operations" className="mt-1 block w-full rounded-lg border border-gray-300 p-2.5"/></label>
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th className="p-2 text-left">Module</th>{actions.map(a=><th className="p-2 capitalize" key={a}>{a}</th>)}</tr></thead><tbody>{Object.entries(modules).map(([k,label])=><tr key={k} className="border-t border-gray-100"><th className="p-2 text-left font-medium">{label}</th>{actions.map(a=><td key={a} className="p-2 text-center"><input type="checkbox" aria-label={label+' '+a} checked={!!matrix[k]?.[a]} onChange={e=>setMatrix(old=>({...old,[k]:{...old[k],[a]:e.target.checked}}))} className="accent-[#266b42]"/></td>)}</tr>)}</tbody></table></div>
      <p className="text-xs text-gray-500">Batch publishing requires Jobs create and approve; School directory view and Guest access create allow assisted school publication. Guest access edit allows revocation.</p>
      <div className="flex flex-wrap gap-2"><button disabled={busy} className="rounded-lg bg-[#266b42] px-4 py-2 text-white disabled:opacity-60">{busy?'Saving…':'Save role'}</button><button type="button" onClick={()=>{setEditing(false);setName('');setMatrix({});}} className="rounded-lg border px-4 py-2">Clear</button></div>
      {message&&<p role="status" className="text-sm">{message}</p>}
    </form>
  </section>;
}
