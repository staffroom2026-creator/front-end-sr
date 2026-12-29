import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Landmark, ListFilter, Plus, X } from 'lucide-react';
import { apiErrorMessage } from '../../services/api';
import { DirectoryTable, DirectoryTabs } from './AdminDirectory';
import { directoryDate, pageSize } from './directory';
import { loadDirectory, schoolFields } from './schoolDirectory';

export function SchoolLogo({ src }) {
  const [failed, setFailed] = useState('');
  return (
    <span className="ia-sch-logo" aria-hidden="true">
      {src && src !== failed ? <img src={src} alt="" onError={() => setFailed(src)} /> : <Landmark />}
    </span>
  );
}

function DirectoryFilters({ query, change, onCreate }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);
  const { filter, search, location } = query;
  const hasFilters = search || location;

  function choose(name) {
    change({ filter: name, page: 1 });
  }

  function closeFilters() {
    setOpen(false);
    toggle.current.focus();
  }

  return (
    <div className="ia-dir-tools">
      <div className="ia-dir-toolbar">
        <DirectoryTabs entity="Schools" filter={filter} onFilter={choose} />
        <div className="ia-dir-controls">
          {onCreate && <button type="button" onClick={onCreate}><Plus size={15} />Create School</button>}
          <button type="button" ref={toggle} aria-label="Filter by school or location" aria-expanded={open}
            onClick={() => setOpen(!open)}><ListFilter size={15} /></button>
        </div>
      </div>
      {filter === 'Recently Joined' && <p className="ia-dir-range">Schools that joined in the last 30 days</p>}
      {open ? (
        <form onKeyDown={event => { if (event.key === 'Escape') closeFilters(); }} onSubmit={event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          change({ search: fields.get('search').trim(), location: fields.get('location').trim(), page: 1 });
          closeFilters();
        }}>
          <label>School name or email<input name="search" type="search" defaultValue={search} /></label>
          <label>Location<input name="location" defaultValue={location} /></label>
          <button type="button" onClick={closeFilters}>Cancel</button>
          <button type="submit">Apply filters</button>
        </form>
      ) : hasFilters && (
        <button type="button" className="ia-dir-clear" onClick={() => change({ search: '', location: '', page: 1 })}>
          {[search, location].filter(Boolean).join(' · ')} <X size={14} /> Clear filters
        </button>
      )}
    </div>
  );
}

function SchoolRow({ school, onOpen }) {
  const { name, logo, type, location, email, joined, status, id } = schoolFields(school);
  return (
    <tr>
      <th scope="row"><div><SchoolLogo src={logo} />{name}</div></th>
      <td data-label="Type">{type}</td>
      <td data-label="Location">{location}</td>
      <td data-label="Contact email">{email || '—'}</td>
      <td data-label="Date joined">{directoryDate(joined)}</td>
      <td><span className="ia-dir-badge" data-status={status}>{status}</span></td>
      <td><button type="button" disabled={!id} aria-label={`View Profile for ${name}`} onClick={() => onOpen(school)}>View Profile</button></td>
    </tr>
  );
}

export default function AdminSchools({ query, setQuery, onOpen, onCreate, onDashboard }) {
  const { filter, page, search, location } = query;
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const recent = filter === 'Recently Joined';
  const requestPage = recent ? 1 : page;
  const key = JSON.stringify([filter, search, location, requestPage, attempt]);

  useEffect(() => {
    let current = true;
    loadDirectory({ filter, search, location, page: requestPage }, () => current).then(data => {
      if (!current) return;
      if (requestPage > data.pages) {
        setQuery(prev => ({ ...prev, page: data.pages }));
        return;
      }
      setResult({ ...data, key });
    }).catch(err => {
      if (current) setResult({ key, error: apiErrorMessage(err, 'Unable to load schools.') });
    });
    return () => { current = false; };
  }, [filter, search, location, requestPage, key, setQuery]);

  const loading = result?.key !== key;
  const { rows = [], pages = 1, total = 0, error } = result || {};
  const currentPage = Math.min(page, pages);
  const start = (currentPage - 1) * pageSize;
  const schools = recent ? rows.slice(start, start + pageSize) : rows;
  const change = updates => setQuery(prev => ({ ...prev, ...updates }));

  return (
    <section className="ia-dir ia-dir-list" aria-labelledby="schools-title">
      <div className="ia-dir-crumb">
        {onDashboard ? <button type="button" onClick={onDashboard}>Dashboard</button> : 'Dashboard'}
        <ChevronRight size={14} aria-hidden="true" />
      </div>
      <h1 id="schools-title">Schools</h1>
      <p>Manage and monitor all institutions registered on Staffroom.</p>
      <DirectoryFilters query={query} change={change} onCreate={onCreate} />
      <DirectoryTable entity="Schools" filter={filter}
        columns={['School', 'Type', 'Location', 'Contact Email', 'Date Joined', 'Status', 'Action']}
        loading={loading} error={error} onRetry={() => setAttempt(n => n + 1)}
        page={currentPage} pages={pages} total={total} onPage={n => change({ page: n })}>
        {schools.map(school => <SchoolRow school={school} key={schoolFields(school).id} onOpen={onOpen} />)}
      </DirectoryTable>
    </section>
  );
}
