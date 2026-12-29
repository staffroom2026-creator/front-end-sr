import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Mail, MapPin, Phone } from 'lucide-react';
import { apiErrorMessage } from '../../services/api';
import { internalAdminService } from '../../services/internalAdminService';
import { AccountStatusAction, DirectoryPages } from './AdminDirectory';
import { TeacherAvatar } from './AdminTeachers';
import { directoryData, directoryDate, displayLabel } from './directory';
import { teacherFields } from './teacherDirectory';

function TeacherInformation({ teacher }) {
  const { title, subject, joined, verification, email, phone, location } = teacher;
  return (
    <div className="ia-teacher-info">
      <section className="ia-dir-card">
        <h2>Professional Information</h2>
        <dl>
          <div><dt>Professional Title</dt><dd>{title}</dd></div>
          <div><dt>Primary Subject</dt><dd>{subject || 'Not provided'}</dd></div>
          <div><dt>Date Joined</dt><dd>{directoryDate(joined)}</dd></div>
          {verification && <div><dt>TRCN Verification</dt><dd>{verification}</dd></div>}
        </dl>
      </section>
      <section className="ia-dir-card">
        <h2>Contact Information</h2>
        <dl>
          <div>
            <dt>Email</dt>
            <dd><Mail size={16} />{email ? <a href={'mailto:' + email}>{email}</a> : 'Not provided'}</dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd><Phone size={16} />{phone ? <a href={'tel:' + phone}>{phone}</a> : 'Not provided'}</dd>
          </div>
          <div><dt>Location</dt><dd><MapPin size={16} />{location || 'Not provided'}</dd></div>
        </dl>
      </section>
    </div>
  );
}

function ApplicationRow({ application }) {
  const status = displayLabel(application.application_status || application.status) || 'Unknown';
  return (
    <tr>
      <th scope="row">{application.job_title || application.title || 'Application'}</th>
      <td data-label="School">{application.school_name || application.school || '—'}</td>
      <td data-label="Applied">{directoryDate(application.applied_at || application.created_at)}</td>
      <td data-label="Status"><span className="ia-dir-badge" data-status={status}>{status}</span></td>
    </tr>
  );
}

function TeacherApplications({ teacherId }) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const perPage = 5;
  useEffect(() => {
    let live = true;
    internalAdminService.getTeacherApplications(teacherId, { page, per_page: perPage }).then(response => {
      const data = directoryData(response);
      const rows = Array.isArray(data) ? data : data.applications || data.items || [];
      const total = Number(data.pagination?.total ?? data.total ?? rows.length);
      const pages = Number(data.pagination?.last_page || Math.ceil(total / perPage));
      if (live) setResult({ page, rows, pages });
    }).catch(err => {
      if (live) setResult({ page, denied: err.response?.status === 403, error: apiErrorMessage(err, 'Unable to load applications.') });
    });
    return () => { live = false; };
  }, [teacherId, page, attempt]);

  if (result?.denied) return null;
  const loading = result?.page !== page;
  const { rows = [], pages, error } = result || {};
  return (
    <section className="ia-dir-card ia-teacher-applications">
      <h2>Recent Applications</h2>
      <table aria-label="Teacher applications" aria-busy={loading}>
        <thead><tr>
          <th scope="col">Job Title</th><th scope="col">School</th><th scope="col">Applied</th><th scope="col">Status</th>
        </tr></thead>
        <tbody>
          {loading || error || !rows.length ? (
            <tr><td colSpan={4} className="ia-dir-message">
              {loading ? 'Loading applications…' : error ? (
                <div role="alert">{error} <button type="button" onClick={() => {
                  setResult(null);
                  setAttempt(n => n + 1);
                }}>Try again</button></div>
              ) : 'No applications yet.'}
            </td></tr>
          ) : rows.map(application => (
            <ApplicationRow application={application} key={application.application_id || application.id || application.job_id} />
          ))}
        </tbody>
      </table>
      {!error && pages > 1 && <footer><DirectoryPages page={page} pages={pages} onPage={setPage} /></footer>}
    </section>
  );
}

export default function AdminTeacherProfile({ teacher, onBack, canEdit, canViewApplications }) {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState('');
  const { id, name, title, status, location } = profile || teacher;

  useEffect(() => {
    let live = true;
    internalAdminService.getTeacher(teacher.id).then(response => {
      const data = directoryData(response);
      if (live) setProfile(teacherFields(data.teacher || data, teacher));
    }).catch(err => {
      if (live) setError(apiErrorMessage(err, 'Unable to load teacher details.'));
    });
    return () => { live = false; };
  }, [teacher, attempt]);

  function updateStatus(value) {
    setProfile(prev => ({ ...prev, status: displayLabel(value) }));
    setNotice(value === 'active' ? 'Teacher reactivated.' : 'Teacher suspended.');
  }

  return (
    <section className="ia-dir ia-dir-profile ia-teacher-profile" aria-label="Teacher profile">
      <div className="ia-dir-crumb">
        <button type="button" onClick={onBack}>Teachers</button><ChevronRight size={14} aria-hidden="true" />{name}
      </div>
      <div className="ia-dir-card ia-dir-hero">
        <TeacherAvatar teacher={profile || teacher} />
        <div>
          <div className="ia-dir-name">
            <h1>{name}</h1><span className="ia-dir-badge" data-status={status}>{status}</span>
          </div>
          <p>{title}</p>
          {location && <small>{location}</small>}
        </div>
        {profile && canEdit && ['Active', 'Suspended'].includes(status) && (
          <AccountStatusAction entity="Teacher" name={name} status={status}
            update={payload => internalAdminService.updateTeacherStatus(id, payload)} onChange={updateStatus} />
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error ? (
        <div role="alert" className="ia-dir-message">{error} <button type="button" onClick={() => {
          setError('');
          setAttempt(n => n + 1);
        }}>Try again</button></div>
      ) : profile ? <TeacherInformation teacher={profile} /> : <p role="status">Loading teacher details…</p>}
      {canViewApplications && <TeacherApplications teacherId={id} />}
      <button type="button" onClick={onBack} className="ia-teacher-back"><ArrowLeft size={16} />Back to Teachers</button>
    </section>
  );
}
