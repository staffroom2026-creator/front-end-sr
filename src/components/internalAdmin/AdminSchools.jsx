import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Landmark, ListFilter, Plus, X } from 'lucide-react';
import { apiErrorMessage } from '../../services/api';
import { loadDirectory, pageSize, schoolDate, schoolFields } from './schoolDirectory';
import './AdminSchools.css';

const filters = ['All Schools', 'Active', 'Suspended', 'Recently Joined'];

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

  function navigate(event, index) {
    const next = {
      ArrowRight: (index + 1) % filters.length,
      ArrowLeft: (index + filters.length - 1) % filters.length,
      Home: 0, End: filters.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.currentTarget.parentElement.children[next].focus();
    choose(filters[next]);
  }

  function closeFilters() {
    setOpen(false);
    toggle.current.focus();
  }

  return (
    <div className="ia-sch-tools">
      <div className="ia-sch-toolbar">
        <div role="tablist" aria-label="Filter schools">
          {filters.map((name, i) => (
            <button type="button" role="tab" key={name} aria-selected={filter === name}
              tabIndex={filter === name ? 0 : -1} aria-controls="school-results" id={`school-filter-${i}`}
              onClick={() => choose(name)} onKeyDown={event => navigate(event, i)}>{name}</button>
          ))}
        </div>
        <div className="ia-sch-controls">
          {onCreate && <button type="button" onClick={onCreate}><Plus size={15} />Create School</button>}
          <button type="button" ref={toggle} aria-label="Filter by school or location" aria-expanded={open}
            onClick={() => setOpen(!open)}><ListFilter size={15} /></button>
        </div>
      </div>
      {filter === 'Recently Joined' && <p className="ia-sch-range">Schools that joined in the last 30 days</p>}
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
        <button type="button" className="ia-sch-clear" onClick={() => change({ search: '', location: '', page: 1 })}>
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
      <td data-label="Date joined">{schoolDate(joined)}</td>
      <td><span className="ia-sch-badge" data-status={status}>{status}</span></td>
      <td><button type="button" disabled={!id} aria-label={`View Profile for ${name}`} onClick={() => onOpen(school)}>View Profile</button></td>
    </tr>
  );
}

export function SchoolPages({ page, pages, onPage }) {
  const first = Math.max(1, Math.min(page - 1, pages - 2));
  const numbers = Array.from({ length: Math.min(pages, 3) }, (_, i) => first + i);
  return (
    <nav aria-label="Pages">
      <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={14} /></button>
      {first > 1 && <button type="button" onClick={() => onPage(1)}>1</button>}
      {first > 2 && <span>…</span>}
      {numbers.map(n => (
        <button key={n} type="button" aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n}</button>
      ))}
      {first + 2 < pages && <span>…</span>}
      <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}><ChevronRight size={14} /></button>
    </nav>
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
    <section className="ia-sch ia-sch-directory" aria-labelledby="schools-title">
      <div className="ia-sch-crumb">
        {onDashboard ? <button type="button" onClick={onDashboard}>Dashboard</button> : 'Dashboard'}
        <ChevronRight size={14} aria-hidden="true" />
      </div>
      <h1 id="schools-title">Schools</h1>
      <p>Manage and monitor all institutions registered on Staffroom.</p>
      <DirectoryFilters query={query} change={change} onCreate={onCreate} />
      <div id="school-results" role="tabpanel" aria-labelledby={`school-filter-${filters.indexOf(filter)}`}
        className="ia-sch-results" tabIndex={0} aria-busy={loading}>
        <table aria-label="Schools">
          <thead><tr>
            <th scope="col">School</th><th scope="col">Type</th><th scope="col">Location</th>
            <th scope="col">Contact Email</th><th scope="col">Date<br />Joined</th>
            <th scope="col">Status</th><th scope="col">Action</th>
          </tr></thead>
          <tbody>
            {loading || error || !schools.length ? (
              <tr><td className="ia-sch-message" colSpan={7}>
                {loading ? 'Loading schools…' : error ? (
                  <div role="alert">{error} <button type="button" onClick={() => setAttempt(n => n + 1)}>Try again</button></div>
                ) : 'No schools match these filters.'}
              </td></tr>
            ) : schools.map(school => <SchoolRow school={school} key={schoolFields(school).id} onOpen={onOpen} />)}
          </tbody>
        </table>
        {!loading && !error && (
          <footer>
            <span aria-live="polite">Showing {schools.length ? start + 1 : 0} to {start + schools.length} of {total} {total === 1 ? 'entry' : 'entries'}</span>
            <SchoolPages page={currentPage} pages={pages} onPage={n => change({ page: n })} />
          </footer>
        )}
      </div>
    </section>
  );
}
