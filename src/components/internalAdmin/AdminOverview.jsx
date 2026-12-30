import { createElement } from 'react';
import {
  MdAccessTimeFilled, MdOutlineAssessment, MdOutlineBusiness, MdOutlineSchool,
  MdOutlineVerifiedUser, MdOutlineWorkHistory,
} from 'react-icons/md';
import { FiArrowRight, FiCheck, FiCheckCircle, FiChevronRight, FiClock, FiFilePlus, FiUserCheck, FiXCircle, FiActivity } from 'react-icons/fi';
import './AdminOverview.css';

const number = new Intl.NumberFormat('en');
const totals = [
  ['total_teachers', 'Total Teachers', 'Total teacher accounts', MdOutlineSchool],
  ['total_schools', 'Total Schools', 'Total schools registered', MdOutlineBusiness],
  ['active_jobs', 'Active Jobs', 'Jobs currently visible to teachers', MdOutlineWorkHistory],
  ['pending_reviews', 'Pending Reviews', 'Jobs waiting for review', MdAccessTimeFilled],
];
const statuses = [
  ['published', 'Published', 'Published'],
  ['pending', 'Pending', 'Pending Review'],
  ['changes_requested', 'Changes Req.', 'Changes Requested'],
  ['rejected', 'Rejected', 'Rejected'],
];

function Timestamp({ value }) {
  if (!value) return <span>Not available</span>;
  const date = new Date(String(value).replace(/^(\d{4}-\d{2}-\d{2}) /, '$1T'));
  if (Number.isNaN(date.getTime())) return <span>{value}</span>;
  const minutes = Math.floor((new Date() - date) / 60000);
  let label = 'Just now';
  if (minutes >= 10080 || minutes < -1) {
    label = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  } else if (minutes > 0) {
    const [amount, unit] = minutes >= 1440 ? [Math.floor(minutes / 1440), 'day']
      : minutes >= 60 ? [Math.floor(minutes / 60), 'hour'] : [minutes, 'min'];
    label = amount + ' ' + unit + (amount === 1 ? '' : 's') + ' ago';
  }
  return <time dateTime={date.toISOString()} title={date.toLocaleString()}>{label}</time>;
}

function activityAppearance(action) {
  if (/reject|revok|suspend|delet|cancel/i.test(action)) return [FiXCircle, 'negative'];
  if (/verif|register|invited/i.test(action)) return [FiUserCheck, 'positive'];
  if (/approv|publish|accept|activat/i.test(action)) return [FiCheckCircle, 'positive'];
  if (/submit|create|added/i.test(action)) return [FiFilePlus, 'new'];
  return [FiActivity, 'neutral'];
}

function RecentActivity({ activities }) {
  return (
    <section className="ia-box ia-recent">
      <h2>Recent Activity</h2>
      {activities.length ? (
        <ul>
          {activities.slice(0, 4).map(activity => {
            const { action, description, actor_name, created_at } = activity;
            const [Icon, tone] = activityAppearance([action, description].join(' '));
            const text = description || action?.replaceAll('_', ' ') || 'Platform activity';
            return (
              <li key={activity.activity_id ?? activity.audit_id ?? [created_at, text, activity.entity_id].join('-')}>
                <span className={'ia-event-icon ' + tone}><Icon size={14} aria-hidden="true" /></span>
                <div>
                  <p>{actor_name && !text.includes(actor_name) ? actor_name + ' ' : ''}{text}</p>
                  <small><Timestamp value={created_at} /></small>
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="ia-empty">No recent activity.</p>}
    </section>
  );
}

function ReviewQueue({ jobs, onReview, onViewAll }) {
  return (
    <section className="ia-box ia-queue">
      <div className="ia-queue-title">
        <h2>Jobs Pending Review</h2>
        <button type="button" onClick={onViewAll}>View All <FiArrowRight size={16} /></button>
      </div>
      {jobs.length ? (
        <table aria-label="Jobs pending review">
          <thead>
            <tr><th>Job Title / School</th><th>Submitted</th><th>Status</th><th>Action</th></tr>
          </thead>
          <tbody>
            {jobs.slice(0, 3).map(job => {
              const title = job.title || job.job_title || 'Untitled job';
              const school = job.school_name || job.school || 'Unknown school';
              const changes = job.status === 'changes_requested';
              return (
                <tr key={job.job_id ?? job.id}>
                  <td><strong>{title}</strong><small>{school}</small></td>
                  <td><Timestamp value={job.submitted_at || job.created_at} /></td>
                  <td><span className="ia-pending"><FiClock size={13} />{changes ? 'Changes req.' : 'Pending'}</span></td>
                  <td>
                    <button type="button" aria-label={'Review ' + title + ' at ' + school}
                      onClick={() => onReview(job)}>Review</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <div className="ia-queue-empty">
          <FiCheckCircle size={28} />
          <p>No jobs are waiting for review.</p>
        </div>
      )}
    </section>
  );
}

export default function AdminOverview({ overview, canViewJobs, canViewSchools, canViewReports, canViewVerification, canViewActivity, onJobs, onReview, welcomeUser, welcomeRole }) {
  const { stats, job_summary, quick_stats, pending_jobs, recent_activity } = overview;
  const firstName = welcomeUser?.first_name || welcomeUser?.full_name?.trim().split(/\s+/)[0];
  const hasMetric = (data,key) => data?.[key] != null && Number.isFinite(Number(data[key]));
  const allowedTotals=totals.filter(([key])=>hasMetric(stats,key)&&(key==='total_teachers'||(key==='total_schools'?canViewSchools:canViewJobs)));
  const allowedStatuses=canViewJobs ? statuses.filter(([key])=>hasMetric(job_summary,key)) : [];
  const verification=canViewVerification&&canViewSchools&&hasMetric(quick_stats,'verification_requests');
  const reports=canViewReports&&hasMetric(quick_stats,'new_reports');
  const hasQueue=canViewJobs&&Array.isArray(pending_jobs);
  const hasActivity=canViewActivity&&Array.isArray(recent_activity);
  const hasPrimary=allowedStatuses.length>0||hasQueue;
  const hasSecondary=verification||reports||hasActivity;
  return (
    <div className="ia-overview">
      {welcomeUser ? (
        <div className="ia-activation-welcome" role="status">
          <FiCheck size={44} aria-hidden="true" />
          <div>
            <strong>Welcome to Staffroom{firstName && `, ${firstName}`}!</strong>
            <p>Your account has been activated successfully.{welcomeRole && ` Your role is ${welcomeRole}.`}</p>
          </div>
        </div>
      ) : <div className="ia-crumb">Dashboard <FiChevronRight size={14} aria-hidden="true" /></div>}
      <h1>Overview</h1>
      <p className="ia-subtitle">Monitor Staffroom activity within your assigned permissions.</p>
      {stats && <>
        {allowedTotals.length>0&&<section className="ia-totals" style={{'--ia-total-columns':allowedTotals.length}} aria-label="Platform totals">
          {allowedTotals.map(([key, label, hint, Icon]) => (
            <div key={key} className={'ia-box ia-total ' + key}>
              <h2>{label}{createElement(Icon, { size: 24, 'aria-hidden': true })}</h2>
              <strong>{number.format(stats[key])}</strong>
              <small>{hint}</small>
            </div>
          ))}
        </section>}
        {(hasPrimary||hasSecondary)&&<div className={'ia-overview-columns'+(!hasPrimary||!hasSecondary?' is-single':'')}>
          {hasPrimary&&<div className="ia-primary-column">
            {allowedStatuses.length>0&&<section className="ia-box ia-job-summary">
              <h2>Job Status Summary</h2>
              <div className="ia-status-grid">
                {allowedStatuses.map(([key, label, filter]) => (
                  <button type="button" className={key} key={key}
                    disabled={!canViewJobs} onClick={() => onJobs(filter)}>
                    <strong>{number.format(job_summary[key])}</strong>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </section>}
            {hasQueue && <ReviewQueue jobs={pending_jobs} onReview={onReview} onViewAll={() => onJobs('Pending Review')} />}
          </div>}
          {hasSecondary&&<div className="ia-secondary-column">
            {(verification||reports)&&<section className={'ia-quick-stats'+(!(verification&&reports)?' is-single':'')} aria-label="Verification and reports">
              {verification&&<div className="ia-box">
                <MdOutlineVerifiedUser size={18} aria-hidden="true" />
                <strong>{number.format(quick_stats.verification_requests)}</strong>
                <span>Verification req.</span>
              </div>}
              {reports&&<div className="ia-box">
                <MdOutlineAssessment size={18} aria-hidden="true" />
                <strong>{number.format(quick_stats.new_reports)}</strong>
                <span>New reports</span>
              </div>}
            </section>}
            {hasActivity&&<RecentActivity activities={recent_activity} />}
          </div>}
        </div>}
      </>}
    </div>
  );
}
