import { useState } from 'react';
import {
  ArrowLeft, Award, BookOpenCheck, Brain, Building2, ChevronRight, Clock, FileText,
  GraduationCap, History, MapPin, ShieldUser,
} from 'lucide-react';
import { apiErrorMessage } from '../../services/api';
import JobSchoolCard from './JobSchoolCard';
import './AdminJobDetails.css';

const checks = [
  'Title is clear and standard',
  'Salary range is realistic',
  'Description contains no discriminatory language',
  'Requirements align with role',
  'School profile is fully verified',
];

function list(value) {
  if (Array.isArray(value)) return value.flatMap(list);
  if (typeof value !== 'string') return [];
  const text = value.trim();
  if (text.startsWith('[')) {
    try {
      return list(JSON.parse(text));
    } catch {
      // Older jobs can contain ordinary text beginning with a bracket.
    }
  }
  return text.split(/[;|\n•]+/).map(item => item.trim().replace(/^[-*]\s+/, '')).filter(Boolean);
}

function requirementIcon(text) {
  if (/experience|years?/i.test(text)) return History;
  if (/certific|licen[cs]|trcn/i.test(text)) return Award;
  if (/skill|proficien/i.test(text)) return Brain;
  if (/education|degree|qualification|b\.ed|bsc/i.test(text)) return GraduationCap;
  return BookOpenCheck;
}

function formatDate(value, includeTime = false) {
  if (!value || value === 'Not available') return 'Not provided';
  const raw = String(value);
  const date = new Date(raw.replace(/^(\d{4}-\d{2}-\d{2})[ T]/, '$1T'));
  if (Number.isNaN(date.getTime())) return raw;
  const showTime = includeTime && /\d:\d/.test(raw);
  const day = date.toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    ...(raw.length === 10 && { timeZone: 'UTC' }),
  });
  if (!showTime) return day;
  return day + ' at ' + date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function formatSalary(value) {
  if (!value) return 'Not provided';
  const match = String(value).match(/^(?:₦|NGN)?\s*([\d,]+)(k?)\s*[-–]\s*(?:₦|NGN)?\s*([\d,]+)(k?)$/i);
  if (!match) return value;
  const amount = (number, suffix) => '₦' + (Number(number.replaceAll(',', '')) * (suffix ? 1000 : 1)).toLocaleString('en-NG');
  return amount(match[1], match[2]) + ' – ' + amount(match[3], match[4]);
}

function JobSummary({ job }) {
  const employment = (job.employment_type || job.type || '').replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  return (
    <section className="ia-jd-card">
      <div className="ia-jd-heading">
        <div>
          <h2>{job.title}</h2>
          <div className="ia-jd-meta">
            <span><Building2 />{job.school}</span>
            <span><MapPin />{job.location}</span>
            {employment && <span><Clock />{employment}</span>}
          </div>
        </div>
        <div className="ia-jd-submission">
          <span>Submitted: {formatDate(job.submitted, true)}</span>
          <span className="ia-jd-tag">ID: {job.job_id}</span>
        </div>
      </div>
      <dl className="ia-jd-facts">
        <div><dt>Salary Range</dt><dd>{formatSalary(job.salary_range)}</dd></div>
        <div><dt>Experience</dt><dd>{job.required_experience || 'Not provided'}</dd></div>
        <div><dt>Deadline</dt><dd>{formatDate(job.application_deadline || job.deadline)}</dd></div>
        <div><dt>Subject Area</dt><dd>{job.subject || job.subject_area || job.role_type || 'Not provided'}</dd></div>
      </dl>
    </section>
  );
}

function PostingContent({ job }) {
  const responsibilities = list(job.responsibilities);
  const requirements = [...new Set(list([job.required_qualification, job.requirements, job.required_skills]))];
  const documents = list(job.required_documents ?? ['CV/Resume', 'Cover Letter']);
  return (
    <div className="ia-jd-column">
      <JobSummary job={job} />
      <section className="ia-jd-card">
        <h3>Job Description</h3>
        <div className="ia-jd-description">
          {(job.description || job.about || 'No job description provided.').split(/\n\s*\n/).map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
      </section>
      <div className="ia-jd-lists">
        <section className="ia-jd-card">
          <h3>Responsibilities</h3>
          {responsibilities.length ? (
            <ul className="ia-jd-duties">
              {responsibilities.map((item, i) => <li key={i}>{item}</li>)}
            </ul>
          ) : <p>Not provided</p>}
        </section>
        <section className="ia-jd-card">
          <h3>Requirements</h3>
          {requirements.length ? (
            <ul className="ia-jd-requirements">
              {requirements.map(item => {
                const Icon = requirementIcon(item);
                return <li key={item}><Icon size={16} aria-hidden="true" />{item}</li>;
              })}
            </ul>
          ) : <p>Not provided</p>}
        </section>
      </div>
      <section className="ia-jd-card ia-jd-application">
        <h3>Application Information</h3>
        <dl>
          <div><dt>Method</dt><dd>{job.application_method || 'Through Staffroom Platform'}</dd></div>
          <div>
            <dt>Required Documents</dt>
            <dd>{documents.length ? documents.map(doc => (
              <span key={doc}><FileText size={13} aria-hidden="true" />{doc}</span>
            )) : 'None'}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

function InternalReview({ pending, readOnly, notes, setNotes }) {
  return (
    <section className="ia-jd-card ia-jd-review">
      <h3><ShieldUser size={21} aria-hidden="true" />Internal Review</h3>
      {pending && (
        <fieldset disabled={readOnly}>
          <legend>Review Checklist</legend>
          {checks.map(item => (
            <label key={item}><input type="checkbox" />{item}</label>
          ))}
        </fieldset>
      )}
      <label className="ia-jd-notes">
        Internal Notes (Not visible to school)
        <textarea readOnly={readOnly} maxLength={5000} value={notes} onChange={event => setNotes(event.target.value)}
          placeholder={readOnly ? 'No internal notes.' : 'Add notes about this job posting or reasons for rejection/changes...'} />
      </label>
    </section>
  );
}

export default function AdminJobDetails({ job, onBack, onDashboard, onModerate, canApprove, canViewSchool }) {
  const [notes, setNotes] = useState(job.internal_review_note || '');
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const [outcome, setOutcome] = useState('');
  const [denied, setDenied] = useState(false);
  const status = job.status === 'Open' ? 'Published' : job.status;
  const pending = status === 'Pending Review' || status === 'Changes Requested';
  const allowed = canApprove && !denied;
  const readOnly = !pending || !allowed || !!saving;

  async function decide(decision) {
    if (readOnly) return;
    setSaving(decision);
    setError('');
    try {
      await onModerate(job.job_id, decision, notes.trim());
      setOutcome(decision === 'published' ? 'Job approved and published.' : 'Job rejected.');
    } catch (err) {
      if (err.response?.status === 403) setDenied(true);
      setError(apiErrorMessage(err, 'Unable to update this job. Please try again.'));
    } finally {
      setSaving('');
    }
  }

  return (
    <section className="internal-admin-job-review ia-jd" aria-labelledby="job-details-title">
      <div className="ia-jd-crumb">
        {onDashboard ? <button type="button" onClick={onDashboard}>Dashboard</button> : 'Jobs'}
        <ChevronRight size={14} aria-hidden="true" />
      </div>

      <div className="ia-jd-toolbar">
        <div className="ia-jd-title">
          <button type="button" className="internal-admin-review-back" onClick={onBack} aria-label="Back from job details">
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 id="job-details-title">{pending ? 'Review Job Posting' : 'Job Posting Details'}</h1>
            <span className="ia-jd-status" data-status={status}>{status || 'Unknown'}</span>
          </div>
        </div>
        {pending && (
          <div className="ia-jd-actions" aria-busy={!!saving}>
            {allowed ? (
              <button type="button" disabled={readOnly} onClick={() => decide('rejected')}>
                {saving === 'rejected' ? 'Rejecting…' : 'Reject'}
              </button>
            ) : (
              <button type="button" disabled aria-describedby="job-review-access">Delete</button>
            )}
            <button type="button" className="ia-jd-publish" disabled={readOnly} onClick={() => decide('published')}>
              {saving === 'published' ? 'Publishing…' : 'Approve & Publish'}
            </button>
          </div>
        )}
      </div>
      {pending && !allowed && (
        <p id="job-review-access" className="ia-jd-notice">You have view-only access to this review. Only the school owner can delete this job.</p>
      )}
      {error && <p className="ia-jd-notice" role="alert">{error}</p>}
      {outcome && <p className="ia-jd-notice" role="status">{outcome}</p>}

      <div className="ia-jd-layout">
        <PostingContent job={job} />
        <aside className="ia-jd-column">
          <JobSchoolCard job={job} canViewSchool={canViewSchool} />
          {(pending || notes.trim()) && (
            <InternalReview pending={pending} readOnly={readOnly} notes={notes} setNotes={setNotes} />
          )}
        </aside>
      </div>
    </section>
  );
}
