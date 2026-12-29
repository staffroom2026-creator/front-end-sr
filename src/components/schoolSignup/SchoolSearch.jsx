import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Landmark, Plus, Search, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { profileService } from '../../services/profileService';

function directoryEntry(row) {
  const owner = row.claimed_by ?? row.administrator;
  const status = row.is_claimed ?? row.claimed ?? row.registered ?? row.claim_status;
  // Only an explicit unclaimed status allows a claim, even when owner data is private.
  const claimed = owner || row.claimed_at || [true, 1, '1', 'true', 'claimed'].includes(status)
    ? true
    : [false, 0, '0', 'false', 'unclaimed'].includes(status) ? false : null;
  const city = row.city || row.lga;
  return {
    id: row.school_id ?? row.id ?? row.user_id,
    name: row.school_name || row.name,
    city,
    country: row.country,
    state: row.state,
    address: row.address,
    location: [city || row.state, row.country].filter(Boolean).join(', ') || row.location,
    claimed,
    claimedBy: typeof owner === 'string' ? owner : owner?.full_name || owner?.name || row.admin_name,
    claimedAt: row.claimed_at || row.claimed_on,
    contact: row.contact_email || row.admin_email || owner?.email,
  };
}

export default function SchoolSearch({ query, onQuery, onSelect, onAdd }) {
  const input = useRef(null);
  const term = query.trim();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const directoryUnavailable = Boolean(result?.unavailable && result.attempt === attempt);
  const current = result?.term === term && result.attempt === attempt ? result : null;

  useEffect(() => {
    if (term.length < 2 || directoryUnavailable) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await profileService.searchSchools(term, controller.signal);
        const payload = data?.data ?? data;
        const rows = payload?.schools ?? payload?.results ?? payload?.items ?? payload;
        if (data?.success === false || !Array.isArray(rows)) throw new Error('Invalid directory response');
        const schools = rows.map(directoryEntry).filter(school => school.name && school.id != null);
        if (!controller.signal.aborted) setResult({ term, attempt, schools });
      } catch (error) {
        if (controller.signal.aborted) return;
        const unavailable = [404, 405, 501].includes(error.response?.status);
        setResult({ term, attempt, unavailable, error: !unavailable });
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, attempt, directoryUnavailable]);

  return (
    <>
      <h1>Set up your school</h1>
      <p>Let's add your school to Staffroom. Search for your school to get started.</p>
      <label htmlFor="school-search">Search for your school <em>*</em></label>
      <div className="school-input-wrap">
        <Search size={18} />
        <input ref={input} id="school-search" type="text" autoComplete="off" required
          placeholder="Enter your school name" value={query} onChange={e => onQuery(e.target.value)} />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => { onQuery(''); input.current.focus(); }}>
            <X size={16} />
          </button>
        )}
      </div>
      {term.length === 1 && <p>Enter at least two characters to search.</p>}
      {term.length >= 2 && (
        <div className="school-results" aria-live="polite">
          {!current && !directoryUnavailable && <p role="status">Searching for schools…</p>}
          {directoryUnavailable && (
            <p>
              School lookup is unavailable. <button type="button" onClick={() => setAttempt(attempt + 1)}>Try again</button>
              {' '}or <Link to="/contact" target="_blank" rel="noopener">contact support</Link> to request access to an existing school.
            </p>
          )}
          {current?.error && (
            <p role="alert">
              School search is unavailable. <button type="button" onClick={() => setAttempt(attempt + 1)}>Try again</button>
              {' '}or <Link to="/contact">contact support</Link> for help with an existing school.
            </p>
          )}
          {current?.schools?.length === 0 && <p>No matching schools found.</p>}
          {current?.schools?.map(school => (
            <button key={school.id} type="button" onClick={() => onSelect(school)}>
              <span className="school-icon"><Landmark size={18} /></span>
              <span><strong>{school.name}</strong><small>{school.location}</small></span>
              <ChevronRight size={18} />
            </button>
          ))}
          {current?.schools && !current.error && !current.unavailable && (
            <button type="button" onClick={onAdd}>
              <span className="school-icon"><Plus size={20} /></span>
              <span><strong>Can't find your school?</strong><small>Add a new school to Staffroom</small></span>
              <ChevronRight size={18} />
            </button>
          )}
        </div>
      )}
    </>
  );
}
