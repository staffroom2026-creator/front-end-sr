import { useEffect, useState } from 'react';
import { internalAdminService } from '../services/internalAdminService';
import { apiErrorMessage } from '../services/api';

const getMember = (response) => (response?.data?.data ?? response?.data ?? {}).member ?? null;

export default function SchoolMembershipPanel({ schoolId }) {
  const [state, setState] = useState({ status: 'loading', member: null });
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  useEffect(() => {
    let active = true;
    internalAdminService.getSchoolMembership(schoolId).then((response) => {
      if (active) setState({ status: 'ready', member: getMember(response) });
    }).catch(() => {
      if (active) setState({ status: 'unavailable', member: null });
    });
    return () => { active = false; };
  }, [schoolId]);

  const assign = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const response = await internalAdminService.assignSchoolMembership(schoolId, { email: email.trim() });
      setState({ status: 'ready', member: getMember(response) });
      setEmail('');
      setMessage('School access assigned.');
    } catch (error) { setMessage(apiErrorMessage(error, 'Could not assign access.')); }
    finally { setBusy(false); }
  };
  const revoke = async () => {
    setBusy(true);
    setMessage('');
    try {
      const response = await internalAdminService.revokeSchoolMembership(schoolId, state.member.user_id);
      setState({ status: 'ready', member: getMember(response) });
      setConfirmRemoval(false);
      setMessage('School access removed. The school and its recruitment history were preserved.');
    } catch (error) { setMessage(apiErrorMessage(error, 'Could not remove access.')); }
    finally { setBusy(false); }
  };
  // Older API versions and administrators without edit permission must not expose controls.
  if (state.status === 'unavailable') return null;
  return (
    <section className="internal-admin-school-profile-panel mb-4 rounded-lg border border-[#d5ddd8] bg-white p-4 text-[#33423a]">
      <h3 className="mb-4 border-b border-[#dce2dd] pb-2 text-sm font-bold">School administrator</h3>
      {state.status === 'loading' ? <p>Loading access...</p> : state.member ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-semibold">{state.member.full_name || 'School administrator'}</p>
            <p>{state.member.email}</p>
            {state.member.administrator_position && <p>{state.member.administrator_position}</p>}
            <p className="text-xs text-gray-600">Active school access</p>
          </div>
          {confirmRemoval ? (
            <div className="max-w-sm">
              <p className="mb-2 text-sm">Remove this user's school access? Their personal account and all school records will remain.</p>
              <button type="button" disabled={busy} className="internal-admin-school-suspend-button rounded border border-[#ee827a] bg-white px-4 py-2 text-sm font-semibold text-[#d7584f] disabled:opacity-50" onClick={revoke}>Confirm removal</button>
              <button type="button" disabled={busy} className="ml-3 text-sm underline" onClick={() => setConfirmRemoval(false)}>Cancel</button>
            </div>
          ) : <button type="button" className="internal-admin-school-suspend-button rounded border border-[#ee827a] bg-white px-4 py-2 text-sm font-semibold text-[#d7584f] disabled:opacity-50" onClick={() => setConfirmRemoval(true)}>Remove access</button>}
        </div>
      ) : (
        <form onSubmit={assign} className="flex flex-wrap items-end gap-3">
          <div className="grow">
            <p className="mb-2 text-sm text-gray-600">No administrator assigned. The school still exists independently.</p>
            <label className="block text-sm font-medium" htmlFor="school-admin-email">Existing user's email</label>
            <input id="school-admin-email" className="mt-1 w-full rounded border border-gray-300 p-2" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button type="submit" disabled={busy} className="rounded bg-[#006044] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Assign access</button>
        </form>
      )}
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    </section>
  );
}
