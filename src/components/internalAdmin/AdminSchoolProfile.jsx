import { createElement, useEffect, useState } from 'react';
import { ChevronRight, ClipboardList, Flag, Mail, Pencil, Phone } from 'lucide-react';
import { internalAdminService } from '../../services/internalAdminService';
import { apiErrorMessage } from '../../services/api';
import SchoolMembershipPanel from '../SchoolMembershipPanel';
import { SchoolLogo } from './AdminSchools';
import { AccountStatusAction, DirectoryPages } from './AdminDirectory';
import { directoryData, directoryDate, displayLabel } from './directory';
import { schoolFields } from './schoolDirectory';

function activityItems(profile, jobs, joined) {
  const activity = profile.activity_timeline || profile.activity;
  if (Array.isArray(activity) && activity.length) {
    return activity.map(item => ({
      title: item.description || displayLabel(item.action) || 'School activity',
      date: item.created_at || item.date,
    }));
  }

  // Older responses provide dated events on the profile and job records only.
  const items = [];
  if (joined) items.push({ title: 'School joined Staffroom', date: joined, icon: Flag });
  if (profile.updated_at && new Date(profile.updated_at) > new Date(profile.created_at || joined)) {
    items.push({ title: 'Updated school profile', date: profile.updated_at, icon: Pencil });
  }
  for (const job of jobs) {
    const date = job.posted_at || job.published_at || job.created_at;
    if (date && (job.title || job.role) && job.status !== 'draft') {
      items.push({ title: 'Posted ' + (job.title || job.role), date, icon: ClipboardList });
    }
  }
  return items.sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3);
}

function ActivityTimeline({ items }) {
  const yesterday = new Date();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayLabel = directoryDate(yesterday);
  return (
    <section className="ia-dir-card ia-sch-timeline">
      <h2>Activity Timeline</h2>
      {!items.length ? <p>No activity recorded yet.</p> : (
        <ol>
          {items.map(({ title, date, icon: Icon = Pencil }, i) => (
            <li key={i}>
              <span>{createElement(Icon, { size: 13, 'aria-hidden': true })}</span>
              <div>{title}<small>{directoryDate(date) === yesterdayLabel ? 'Yesterday' : directoryDate(date)}</small></div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function SchoolInformation({ school }) {
  return (
    <section className="ia-dir-card ia-sch-info">
      <h2>School Information</h2>
      <div>
        <dl>
          <dt>School Name</dt><dd>{school.name}</dd>
          <dt>School Type</dt><dd>{school.type}</dd>
          <dt>Location</dt><dd>{school.address}</dd>
        </dl>
        <div>
          <h3>Contact Information</h3>
          {school.email && <a href={'mailto:' + school.email}><Mail size={16} />{school.email}</a>}
          {school.phone && <a href={'tel:' + school.phone}><Phone size={16} />{school.phone}</a>}
          {!school.email && !school.phone && <p>Contact details unavailable.</p>}
        </div>
      </div>
    </section>
  );
}

function JobRow({ job }) {
  const status = ['open', 'published'].includes(job.status) ? 'Active' : displayLabel(job.status);
  const type = displayLabel(job.employment_type || job.type).replace(/^(Full|Part)[ -]Time$/, '$1-time');
  return (
    <tr>
      <th scope="row">{job.title || job.role || '—'}</th>
      <td data-label="Type">{type || '—'}</td>
      <td data-label="Apps">{job.applications_count ?? job.application_count ?? '—'}</td>
      <td data-label="Posted">{directoryDate(job.posted_at || job.published_at || job.created_at || job.submitted_at)}</td>
      <td><span className="ia-dir-badge" data-status={status}>{status || '—'}</span></td>
    </tr>
  );
}

function SchoolJobs({ id, jobs, jobCount, canViewJobs }) {
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  // The profile endpoint includes up to 20 jobs. Only fetch beyond that preview when needed.
  const fetchAll = canViewJobs && (jobs.length >= 20 || jobCount > jobs.length);
  const expanded = page > 0;
  const loading = fetchAll && expanded && result?.page !== page;

  useEffect(() => {
    if (!fetchAll || !page) return;
    let live = true;
    internalAdminService.getJobs({ school_id: id, page, per_page: 10 }).then(response => {
      const data = directoryData(response);
      const rows = Array.isArray(data) ? data : data.jobs || data.items || [];
      if (live) setResult({
        page, pages: Number(data.pagination?.last_page || 1),
        rows: rows.filter(job => !job.school_id || String(job.school_id) === String(id)),
      });
    }).catch(err => {
      if (live) setResult({ page, error: apiErrorMessage(err, 'Unable to load jobs for this school.') });
    });
    return () => { live = false; };
  }, [id, page, fetchAll]);

  const visible = !expanded ? jobs.slice(0, 2) : fetchAll ? result?.rows : jobs;
  const error = expanded && result?.error;
  return (
    <section className="ia-dir-card ia-sch-jobs">
      <div>
        <h2>{expanded ? 'All Jobs' : 'Recent Jobs'}</h2>
        {(jobs.length > 2 || fetchAll) && (
          <button type="button" aria-expanded={expanded} onClick={() => setPage(expanded ? 0 : 1)}>
            {expanded ? 'Show Less' : 'View All'}
          </button>
        )}
      </div>
      <table aria-label="School jobs" aria-busy={loading}>
        <thead><tr>
          <th scope="col">Role</th><th scope="col">Type</th><th scope="col">Apps</th>
          <th scope="col">Posted</th><th scope="col">Status</th>
        </tr></thead>
        <tbody>
          {loading || error || !visible?.length ? (
            <tr><td className="ia-dir-message" colSpan={5}>{loading ? 'Loading jobs…' : error || 'No jobs to show.'}</td></tr>
          ) : visible.map(job => <JobRow job={job} key={job.job_id || job.id} />)}
        </tbody>
      </table>
      {expanded && !loading && result?.pages > 1 && (
        <footer><DirectoryPages page={page} pages={result.pages} onPage={setPage} /></footer>
      )}
    </section>
  );
}

export default function AdminSchoolProfile({ school, onBack, canEdit, canViewJobs, canViewApplications, canViewTeachers, showMembership }) {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState('');
  const info = schoolFields(profile || school);
  const { id, joined, status } = info;

  useEffect(() => {
    let live = true;
    internalAdminService.getSchool(id).then(response => {
      const data = directoryData(response);
      if (live) setProfile({ ...school, ...data, ...data.school });
    }).catch(err => {
      if (live) setError(apiErrorMessage(err, 'Unable to load this school.'));
    });
    return () => { live = false; };
  }, [id, school, attempt]);

  function updateStatus(value) {
    setProfile(prev => ({ ...prev, admin_status: value, status: value }));
    setNotice(value === 'active' ? 'School activated.' : 'School suspended.');
  }

  const stats = { ...profile, ...profile?.stats };
  const jobs = profile?.recent_jobs || profile?.jobs || [];
  return (
    <section className="ia-dir ia-dir-profile" aria-label="School profile">
      <div className="ia-dir-crumb">
        <button type="button" onClick={onBack}>Schools</button><ChevronRight size={14} aria-hidden="true" />{info.name}
      </div>
      <div className="ia-dir-card ia-dir-hero">
        <SchoolLogo src={info.logo} />
        <div>
          <div className="ia-dir-name"><h1>{info.name}</h1><span className="ia-dir-badge" data-status={status}>{status}</span></div>
          <p>{info.type} • {info.location}</p>
          <small>Joined {directoryDate(joined)}</small>
        </div>
        {profile && canEdit && ['Active', 'Suspended'].includes(status) && (
          <AccountStatusAction entity="School" name={info.name} status={status}
            update={payload => internalAdminService.updateSchoolStatus(id, payload)} onChange={updateStatus} />
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error ? (
        <div className="ia-dir-message" role="alert">{error} <button type="button" onClick={() => {
          setError('');
          setAttempt(n => n + 1);
        }}>Try again</button></div>
      ) : !profile ? <p role="status">Loading school details…</p> : (
        <>
          <dl className="ia-sch-stats">
            {[
              ...(canViewTeachers ? [['Total Teachers', stats.total_teachers ?? stats.teacher_count]] : []),
              ...(canViewJobs ? [['Active Jobs', stats.active_jobs], ['Closed Jobs', stats.closed_jobs]] : []),
              ...(canViewApplications ? [['Applications', stats.applications_count ?? stats.total_applications]] : []),
            ].map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{count ?? '—'}</dd></div>)}
          </dl>
          <ActivityTimeline items={activityItems(profile, jobs, joined)} />
          <SchoolInformation school={info} />
          {canViewJobs&&<SchoolJobs id={id} jobs={jobs} jobCount={Number(stats.active_jobs || 0) + Number(stats.closed_jobs || 0)} canViewJobs={canViewJobs} />}
          {showMembership && <SchoolMembershipPanel schoolId={id} />}
        </>
      )}
    </section>
  );
}
