import { FiChevronLeft, FiChevronRight, FiClock } from 'react-icons/fi';
import './AdminJobs.css';

const jobActions = {
  'Pending Review': 'Review',
  'Changes Requested': 'Review',
  Published: 'View',
  Rejected: 'Details',
  Closed: 'Details',
  Reported: 'Details',
};
const filters = ['All', ...Object.keys(jobActions)];
const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC',
});

function formatDate(value) {
  // Keep the calendar day from the API even for users in a different time zone.
  if (!value || value === 'Not available') return '—';
  const day = String(value).match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (!day) return value;
  const date = new Date(day);
  return Number.isNaN(date.getTime()) ? '—' : dateFormat.format(date);
}

function JobFilters({ filter, onFilter }) {
  function handleKeyDown(event, index) {
    const targets = {
      ArrowLeft: (index + filters.length - 1) % filters.length,
      ArrowRight: (index + 1) % filters.length,
      Home: 0,
      End: filters.length - 1,
    };
    const next = targets[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.currentTarget.parentElement.children[next].focus();
    onFilter(filters[next]);
  }

  return (
    <div className="ia-jobs-filters" role="tablist" aria-label="Filter jobs">
      {filters.map((name, index) => (
        <button type="button" key={name} role="tab" id={`jobs-filter-${index}`}
          aria-controls="jobs-results" aria-selected={filter === name}
          tabIndex={filter === name ? 0 : -1} onKeyDown={event => handleKeyDown(event, index)}
          onClick={() => onFilter(name)}>
          {name}
        </button>
      ))}
    </div>
  );
}

function JobRow({ job, onOpen }) {
  const status = job.status === 'Open' ? 'Published' : job.status || 'Unknown';
  const action = jobActions[status] || 'Details';
  return (
    <tr>
      <th scope="row">{job.title}</th>
      <td data-label="School">{job.school}</td>
      <td data-label="Location">{job.location}</td>
      <td className="ia-jobs-state">
        <span data-status={status}>
          {status === 'Pending Review' && <FiClock size={13} aria-hidden="true" />}
          {status}
        </span>
      </td>
      <td data-label="Submitted">{formatDate(job.submitted)}</td>
      <td data-label="Last updated">{formatDate(job.updated)}</td>
      <td className="ia-jobs-action">
        <button type="button" onClick={() => onOpen(job)} aria-label={`${action} ${job.title}`}>{action}</button>
      </td>
    </tr>
  );
}

function JobPages({ page, lastPage, onPage }) {
  const first = Math.max(1, Math.min(page - 1, lastPage - 2));
  const pages = Array.from({ length: Math.min(3, lastPage) }, (_, i) => first + i);

  return (
    <nav aria-label="Job pages">
      <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <FiChevronLeft size={14} />
      </button>
      {first > 1 && <button type="button" aria-label="Page 1" onClick={() => onPage(1)}>1</button>}
      {first > 2 && <span aria-hidden="true">…</span>}
      {pages.map(number => (
        <button type="button" key={number} aria-label={`Page ${number}`}
          aria-current={number === page ? 'page' : undefined} onClick={() => onPage(number)}>
          {number}
        </button>
      ))}
      {first + 2 < lastPage && <span aria-hidden="true">…</span>}
      <button type="button" aria-label="Next page" disabled={page >= lastPage} onClick={() => onPage(page + 1)}>
        <FiChevronRight size={14} />
      </button>
    </nav>
  );
}

export default function AdminJobs({
  jobs, filter, page, pageSize, pagination, loading, onFilter, onPage, onOpen, onDashboard,
}) {
  const current = Number(pagination.current_page || page);
  const perPage = Number(pagination.per_page || pageSize);
  const offset = (current - 1) * perPage;
  const total = Number(pagination.total ?? (offset + jobs.length));
  const lastPage = Math.max(1, Number(pagination.last_page || Math.ceil(total / perPage)));
  const pending = filter === 'Pending Review';

  return (
    <section className="ia-jobs" aria-labelledby="jobs-title">
      <nav className="ia-jobs-crumb" aria-label="Breadcrumb">
        {onDashboard ? <button type="button" onClick={onDashboard}>Dashboard</button> : 'Dashboard'}
        <FiChevronRight size={14} aria-hidden="true" />
        <span aria-current="page">Jobs</span>
      </nav>
      <h1 id="jobs-title">{pending ? 'Pending Review' : 'All Jobs'}</h1>
      <p>View all jobs submitted through Staffroom.</p>

      <JobFilters filter={filter} onFilter={onFilter} />
      <div className="ia-jobs-results" id="jobs-results" role="tabpanel" tabIndex={0}
        aria-labelledby={`jobs-filter-${filters.indexOf(filter)}`} aria-busy={loading}>
        <table aria-label={filter === 'All' ? 'All jobs' : filter + ' jobs'}>
          <thead>
            <tr>
              <th scope="col">Job Title</th>
              <th scope="col">School</th>
              <th scope="col">Location</th>
              <th scope="col">Status</th>
              <th scope="col">Submitted</th>
              <th scope="col">Last<br />Updated</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading || !jobs.length ? (
              <tr><td className="ia-jobs-message" colSpan={7} role="status">
                {loading ? 'Loading jobs…' : 'No jobs found for this filter.'}
              </td></tr>
            ) : jobs.map(job => <JobRow key={job.job_id} job={job} onOpen={onOpen} />)}
          </tbody>
        </table>
        {!loading && (
          <footer>
            <span aria-live="polite">
              Showing {jobs.length ? offset + 1 : 0} to {jobs.length ? offset + jobs.length : 0} of {total} {total === 1 ? 'result' : 'results'}
            </span>
            <JobPages page={current} lastPage={lastPage} onPage={onPage} />
          </footer>
        )}
      </div>
    </section>
  );
}
