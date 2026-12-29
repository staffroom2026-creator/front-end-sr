import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { apiErrorMessage } from '../../services/api';
import { DirectoryTable, DirectoryTabs } from './AdminDirectory';
import { directoryDate } from './directory';
import { loadTeachers } from './teacherDirectory';
import './AdminTeachers.css';

const columns = ['Teacher', 'Primary Subject', 'Location', 'Contact Email', 'Date Joined', 'Status', 'Action'];

export function TeacherAvatar({ teacher }) {
  const [failed, setFailed] = useState('');
  const { name, photo } = teacher;
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return (
    <span className="ia-teacher-avatar" aria-hidden="true">
      {photo && failed !== photo ? <img src={photo} alt="" onError={() => setFailed(photo)} /> : initials}
    </span>
  );
}

function TeacherRow({ teacher, onOpen }) {
  const { id, name, title, subject, location, email, joined, status } = teacher;
  const at = email?.indexOf('@') ?? -1;
  return (
    <tr>
      <th scope="row">
        <div>
          <TeacherAvatar teacher={teacher} />
          <span>{name}<small>{title}</small></span>
        </div>
      </th>
      <td data-label="Primary subject">{subject || '—'}</td>
      <td data-label="Location">{location || '—'}</td>
      <td data-label="Contact email">
        {at > 0 ? <span>{email.slice(0, at + 1)}<wbr />{email.slice(at + 1)}</span> : email || '—'}
      </td>
      <td data-label="Date joined">{directoryDate(joined)}</td>
      <td><span className="ia-dir-badge" data-status={status}>{status}</span></td>
      <td>
        <button type="button" disabled={!id} aria-label={`View Profile for ${name}`} onClick={() => onOpen(teacher)}>
          View Profile
        </button>
      </td>
    </tr>
  );
}

export default function AdminTeachers({ query, setQuery, onOpen, onDashboard }) {
  const { filter, page } = query;
  const search = query.search.trim().toLowerCase();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const batches = useRef(new Map());
  const key = JSON.stringify([filter, search, page, attempt]);

  useEffect(() => {
    let current = true;
    const timeout = setTimeout(async () => {
      try {
        const data = await loadTeachers({ filter, search, page }, batches.current, () => current);
        if (!current) return;
        if (page > data.pages) {
          setQuery(prev => ({ ...prev, page: data.pages }));
          return;
        }
        setResult({ ...data, key });
      } catch (err) {
        if (current) setResult({ key, error: apiErrorMessage(err, 'Unable to load teachers.') });
      }
    }, search ? 200 : 0);
    return () => { current = false; clearTimeout(timeout); };
  }, [filter, search, page, key, setQuery]);

  const { rows = [], pages = 1, total, error } = result || {};
  const change = updates => setQuery(prev => ({ ...prev, page: 1, ...updates }));

  return (
    <section className="ia-dir ia-dir-list ia-teachers" aria-labelledby="teachers-title">
      <div className="ia-dir-crumb">
        {onDashboard ? <button type="button" onClick={onDashboard}>Dashboard</button> : 'Dashboard'}
        <ChevronRight size={14} aria-hidden="true" />
      </div>
      <h1 id="teachers-title">Teachers</h1>
      <p>Manage teacher profiles and review their applications on Staffroom.</p>
      <div className="ia-dir-tools">
        <div className="ia-dir-toolbar">
          <DirectoryTabs entity="Teachers" filter={filter} onFilter={value => change({ filter: value })} />
          <label className="ia-teacher-search">
            <Search size={17} aria-hidden="true" />
            <input type="search" aria-label="Search teachers" placeholder="Name, email, subject or location"
              value={query.search} onChange={event => change({ search: event.target.value })} />
          </label>
        </div>
        {filter === 'Recently Joined' && <p className="ia-dir-range">Teachers who joined in the last 30 days</p>}
      </div>
      <DirectoryTable entity="Teachers" filter={filter} columns={columns}
        loading={result?.key !== key} error={error} onRetry={() => setAttempt(n => n + 1)}
        page={page} pages={pages} total={total} onPage={n => change({ page: n })}>
        {rows.map(teacher => <TeacherRow key={teacher.id || teacher.email} teacher={teacher} onOpen={onOpen} />)}
      </DirectoryTable>
    </section>
  );
}
