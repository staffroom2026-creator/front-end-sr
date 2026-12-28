import React, { useCallback, useEffect, useState } from 'react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/authContext.js';
import { apiErrorMessage } from '../services/api';
import { internalAdminService } from '../services/internalAdminService';
import InternalAdminSettings from './InternalAdminSettings';
import SchoolMembershipPanel from '../components/SchoolMembershipPanel';
import ManagedRecruitmentPanel from '../components/ManagedRecruitmentPanel';
import InternalRoleManager from '../components/InternalRoleManager';
import { managedRecruitment } from '../services/managedRecruitmentService';
import {
  FiBell,
  FiBriefcase,
  FiCheckCircle,
  FiChevronRight,
  FiClipboard,
  FiGrid,
  FiLogOut,
  FiMessageSquare,
  FiMoreVertical,
  FiSettings,
  FiShield,
  FiUser,
  FiUsers,
  FiClock,
  FiBarChart2,
  FiChevronLeft,
  FiArrowLeft,
  FiCalendar,
  FiCheck,
  FiDownload,
  FiMapPin,
  FiMail,
  FiUserCheck,
  FiX,
  FiSearch,
  FiRefreshCw,
  FiActivity,
  FiChevronDown,
} from 'react-icons/fi';

const navItems = [
  ['overview', 'Dashboard', FiGrid],
  ['jobs', 'Jobs', FiBriefcase],
  ['managed-recruitment', 'Managed Opportunities', FiBriefcase],
  ['verification', 'Schools', FiShield],
  ['teachers', 'Teachers', FiUsers],
  ['admin-management', 'Admin Management', FiUserCheck],
  ['role-management','Roles & Permissions',FiShield],
  ['reports', 'Reports', FiClipboard],
  ['notifications', 'Notifications', FiBell],
  ['settings', 'Settings', FiSettings],
  ['audit-log', 'Audit Log', FiClipboard],
];

const jobFilters = ['All', 'Pending Review', 'Changes Requested', 'Published', 'Rejected', 'Closed', 'Reported'];
const JOBS_PER_PAGE = 5;
const schoolFilters = ['All Schools', 'Active', 'Suspended', 'Recently Joined'];
const SCHOOLS_PER_PAGE = 5;
const teacherFilters = ['All Teachers', 'Active', 'Suspended', 'Recently Joined'];
const TEACHERS_PER_PAGE = 3;
const AUDIT_LOG_PER_PAGE = 20;

const roleIcons = {
  'Super Admin': FiShield,
  'Verification Admin': FiCheckCircle,
  'Support Admin': FiUser,
  'Operations Admin': FiBriefcase,
};

const permissionModuleIcons = {
  jobs: FiBriefcase,
  schools: FiGrid,
  users: FiUsers,
  applications: FiClipboard,
  verification: FiShield,
  reports: FiBarChart2,
  admins: FiUserCheck,
  settings: FiSettings,
};

const tabScope = { overview:'users',jobs:'jobs','job-review':'jobs',verification:'schools','school-profile':'schools',teachers:'users','teacher-profile':'users','admin-management':'admins','add-admin':'admins','role-management':'admins',reports:'reports',notifications:'users',settings:'settings','audit-log':'reports','managed-recruitment':'schools' };
const adminPermissionActions = ['view', 'create', 'edit', 'approve', 'delete'];

const adminPermissionMatrix = [
  { key: 'users', module: 'Users (Teachers & Schools)', description: 'Core identity registries and credential records', permissions: { view: true, create: false, edit: true, approve: false, delete: false } },
  { key: 'schools', module: 'Schools Directory', description: 'Accredited campuses, staffing allotments, and contacts', permissions: { view: true, create: false, edit: true, approve: false, delete: false } },
  { key: 'jobs', module: 'Jobs & Postings', description: 'Open vacancies, compensation bands, and listing states', permissions: { view: true, create: true, edit: true, approve: true, delete: true } },
  { key: 'applications', module: 'Applications Pipeline', description: 'Teacher applications, interviews, and offer tracking', permissions: { view: true, create: false, edit: true, approve: false, delete: false } },
  { key: 'verification', module: 'Verification Requests', description: 'TRCN licensing and background screening checks', permissions: { view: true, create: false, edit: false, approve: true, delete: false } },
  { key: 'reports', module: 'Reports & Moderation', description: 'Aggregated platform statistics and flagged content mediation', permissions: { view: true, create: false, edit: true, approve: true, delete: false } },
  { key: 'admins', module: 'Internal Admins', description: 'Internal staff profiles and role assignments', permissions: { view: true, create: false, edit: false, approve: false, delete: false } },
  { key: 'guest_access', module: 'Guest Access', description: 'Issue or revoke secure school recruitment sessions', permissions: { view: false, create: false, edit: false, approve: false, delete: false } },
  { key: 'settings', module: 'Platform Settings', description: 'System flags, payment workflows, API configurations', permissions: { view: true, create: false, edit: true, approve: false, delete: false } },
];

const buildPermissionMatrixForRole = (role) => {
  const defaults = adminPermissionMatrix.reduce((acc, item) => ({
    ...acc,
    [item.key]: { ...item.permissions },
  }), {});

  const overrides = {
    'Super Admin': {
      users: { view: true, create: true, edit: true, approve: true, delete: true },
      schools: { view: true, create: true, edit: true, approve: true, delete: true },
      jobs: { view: true, create: true, edit: true, approve: true, delete: true },
      applications: { view: true, create: true, edit: true, approve: true, delete: true },
      verification: { view: true, create: true, edit: true, approve: true, delete: true },
      reports: { view: true, create: true, edit: true, approve: true, delete: true },
      admins: { view: true, create: true, edit: true, approve: true, delete: true },
      settings: { view: true, create: true, edit: true, approve: true, delete: true },
    },
    'Operations Admin': {
      users: { view: true, create: false, edit: true, approve: false, delete: false },
      schools: { view: true, create: false, edit: true, approve: false, delete: false },
      jobs: { view: true, create: true, edit: true, approve: true, delete: true },
      applications: { view: true, create: false, edit: true, approve: false, delete: false },
      verification: { view: true, create: false, edit: false, approve: true, delete: false },
      reports: { view: true, create: false, edit: true, approve: true, delete: false },
      admins: { view: true, create: false, edit: false, approve: false, delete: false },
      settings: { view: true, create: false, edit: true, approve: false, delete: false },
    },
    'Verification Admin': {
      users: { view: true, create: false, edit: false, approve: true, delete: false },
      schools: { view: true, create: false, edit: false, approve: true, delete: false },
      jobs: { view: true, create: false, edit: false, approve: true, delete: false },
      applications: { view: true, create: false, edit: false, approve: false, delete: false },
      verification: { view: true, create: false, edit: false, approve: true, delete: false },
      reports: { view: true, create: false, edit: false, approve: true, delete: false },
      admins: { view: true, create: false, edit: false, approve: false, delete: false },
      settings: { view: false, create: false, edit: false, approve: false, delete: false },
    },
    'Support Admin': {
      users: { view: true, create: false, edit: false, approve: false, delete: false },
      schools: { view: true, create: false, edit: true, approve: false, delete: false },
      jobs: { view: true, create: false, edit: false, approve: false, delete: false },
      applications: { view: true, create: false, edit: false, approve: false, delete: false },
      verification: { view: false, create: false, edit: false, approve: false, delete: false },
      reports: { view: true, create: false, edit: false, approve: false, delete: false },
      admins: { view: false, create: false, edit: false, approve: false, delete: false },
      settings: { view: false, create: false, edit: false, approve: false, delete: false },
    },
  };

  return Object.keys(defaults).reduce((acc, key) => ({
    ...acc,
    [key]: { ...defaults[key], ...(overrides[role]?.[key] || {}) },
  }), {});
};

const adminRoleDefaults = {
  'Super Admin': { schoolProfile: true, manageAccess: true, reviewJobs: true },
  'Operations Admin': { schoolProfile: true, manageAccess: true, reviewJobs: true },
  'Verification Admin': { schoolProfile: true, manageAccess: false, reviewJobs: true },
  'Support Admin': { schoolProfile: true, manageAccess: true, reviewJobs: false },
};


function JobReviewView({ job, onBack, onModerate }) {
  const [feedback, setFeedback] = useState(null);
  const [isFeedbackClosing, setIsFeedbackClosing] = useState(false);
  const canReview = job.status === 'Pending Review' || job.status === 'Changes Requested';

  useEffect(() => {
    if (!feedback) return undefined;
    const closeStartId = window.setTimeout(() => setIsFeedbackClosing(true), 1200);
    const removeId = window.setTimeout(() => setFeedback(null), 1500);
    return () => {
      window.clearTimeout(closeStartId);
      window.clearTimeout(removeId);
    };
  }, [feedback]);

  const showFeedback = (status) => {
    setIsFeedbackClosing(false);
    setFeedback(status);
  };

  return (
    <section className="internal-admin-job-review">
      <div className="internal-admin-review-toolbar">
        <div className="internal-admin-review-title">
          <button type="button" className="internal-admin-review-back" onClick={onBack} aria-label="Back to all jobs">
            <FiArrowLeft size={17} />
          </button>
          <div>
            <h1>{canReview ? 'Review Job Posting' : 'Job Posting Details'}</h1>
            <span className={`internal-admin-job-status ${job.status.toLowerCase().replace(' ', '-')}`}>
              {job.status}
            </span>
          </div>
        </div>

        {canReview && (
          <div className="internal-admin-review-actions">
            <button type="button" className="internal-admin-reject-button" onClick={() => onModerate(job.job_id, 'rejected', showFeedback)}>
              <FiX size={14} /> Reject
            </button>
            <button type="button" className="internal-admin-approve-button" onClick={() => onModerate(job.job_id, 'published', showFeedback)}>
              <FiCheck size={14} /> Approve &amp; Publish
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <div className="internal-admin-snack-backdrop">
          <section className={`internal-admin-snack-box ${feedback} ${isFeedbackClosing ? 'is-closing' : ''}`} role="alert" aria-live="assertive">
            <div className="internal-admin-snack-icon">
              {feedback === 'approved' ? <FiCheck size={30} /> : <FiX size={30} />}
            </div>
            <div className="internal-admin-snack-copy">
              <h2>Job {feedback} successfully</h2>
              <p>This job has been {feedback} successfully.</p>
            </div>
            <button type="button" className="internal-admin-snack-close" aria-label="Close notification" onClick={() => setFeedback(null)}>
              <FiX size={29} />
            </button>
            <button type="button" className="internal-admin-snack-confirm" onClick={() => setFeedback(null)}>Okay</button>
          </section>
        </div>
      )}

      <div className="internal-admin-review-layout">
        <div className="internal-admin-review-main-column">
          <section className="internal-admin-review-card internal-admin-job-summary-card">
            <div className="internal-admin-job-summary-heading">
              <div>
                <h2>{job.title}</h2>
                <p><FiUserCheck size={12} /> {job.school} <span>•</span> <FiMapPin size={12} /> {job.location}</p>
                <p><FiCalendar size={12} /> {job.employment_type || job.type || 'Not provided'}</p>
              </div>
              <span className="internal-admin-job-reference">ID: {job.job_id || 'Not available'}</span>
            </div>
            <div className="internal-admin-job-summary-details">
              <div><small>Salary Range</small><strong>{job.salary_range || 'Not provided'}</strong></div>
              <div><small>Experience</small><strong>{job.required_experience || 'Not provided'}</strong></div>
              <div><small>Deadline</small><strong>{job.deadline || job.application_deadline || 'Not provided'}</strong></div>
              <div><small>Subject Area</small><strong>{job.subject || job.subject_area || 'Not provided'}</strong></div>
            </div>
          </section>

          <section className="internal-admin-review-card">
            <h3>Job Description</h3>
            <p>{job.description || job.about || 'No job description provided.'}</p>
          </section>

          <div className="internal-admin-review-two-column">
            <section className="internal-admin-review-card">
              <h3>Responsibilities</h3>
              <ul>{(Array.isArray(job.responsibilities) ? job.responsibilities : []).map((item) => <li key={item}>{item}</li>)}</ul>
            </section>

            <section className="internal-admin-review-card">
              <h3>Requirements</h3>
              <ul className="internal-admin-requirement-list">{(Array.isArray(job.requirements) ? job.requirements : []).map((item) => <li key={item}>{item}</li>)}</ul>
            </section>
          </div>

          <section className="internal-admin-review-card internal-admin-application-card">
            <h3>Application Information</h3>
            <div className="internal-admin-application-details">
              <div><small>Method</small><span>Through Staffroom Platform</span></div>
              <div><small>Required Documents</small><div className="internal-admin-document-buttons"><button type="button"><FiDownload size={11} /> CV/Resume</button><button type="button"><FiDownload size={11} /> Cover Letter</button></div></div>
            </div>
          </section>
        </div>

        <aside className="internal-admin-review-side-column">
          <section className="internal-admin-review-card internal-admin-school-profile-card">
            <div className="internal-admin-school-cover" />
              <div className="internal-admin-school-profile-content">
              <div className="internal-admin-school-avatar">{String(job.school || 'S').charAt(0)}</div>
              <div className="internal-admin-school-profile-title"><h3>{job.school}</h3><span>{job.school_verification_status || 'Unknown'}</span></div>
              <p><FiMapPin size={12} /> {job.location}</p>
              <div className="internal-admin-school-tags"><span>{job.school_type || 'School'}</span><span>{job.education || 'Not specified'}</span></div>
              <button type="button" className="internal-admin-profile-button">View Full Profile</button>
            </div>
          </section>

          {canReview && (
            <section className="internal-admin-review-checklist">
              <h3><FiUserCheck size={16} /> Internal Review</h3>
              <small>Review Checklist</small>
              {['Title is clear and standard', 'Salary range is realistic', 'Description contains no discriminatory language', 'Requirements align with role', 'School profile is fully verified'].map((item) => (
                <label key={item}><input type="checkbox" /> <span>{item}</span></label>
              ))}
              <label className="internal-admin-notes-label" htmlFor="internal-review-notes">Internal Notes <span>(Not visible to school)</span></label>
              <textarea id="internal-review-notes" placeholder="Add notes about this job posting or reasons for rejection/changes..." />
            </section>
          )}
        </aside>
      </div>
    </section>
  );
}

function SchoolProfileView({ school, onBack, onStatusChange }) {
  const isSuspended = school.status === 'Suspended';

  return (
    <section className="internal-admin-school-profile-view">
      <div className="internal-admin-school-profile-breadcrumb">Schools <span>›</span> {school.name}</div>
      <section className="internal-admin-school-profile-header">
        <div className="internal-admin-school-profile-brand"><span className="internal-admin-school-profile-logo">{school.name.charAt(0)}</span><div><h2>{school.name}</h2><p>{school.type} • {school.location}</p><small>Joined {school.joined}</small></div></div>
        <div className="internal-admin-school-profile-header-actions"><span className={`internal-admin-school-status ${isSuspended ? 'suspended' : 'active'}`}>{isSuspended ? 'Suspended' : 'Active'}</span><button type="button" className="internal-admin-school-suspend-button" onClick={() => onStatusChange(school.school_id, isSuspended ? 'active' : 'suspended')}>{isSuspended ? 'Activate School' : 'Suspend School'}</button></div>
      </section>

      <div className="internal-admin-school-stat-grid">
        {[
          ['Total Teachers', school.total_teachers ?? 0],
          ['Active Jobs', school.active_jobs ?? 0],
          ['Closed Jobs', school.closed_jobs ?? 0],
          ['Applications', school.applications_count ?? 0],
        ].map(([label, value]) => <div key={label} className="internal-admin-school-stat"><small>{label}</small><strong>{value}</strong></div>)}
      </div>

      <SchoolMembershipPanel key={school.school_id} schoolId={school.school_id} />
      <section className="internal-admin-school-profile-panel internal-admin-school-timeline"><h3>Activity Timeline</h3>{(school.activity_timeline || school.activity || []).map((item) => <div className="internal-admin-timeline-item" key={item.activity_id || item.id || item.created_at}><span>✓</span><div><strong>{item.description || item.action || 'School activity'}</strong><small>{item.created_at || ''}</small></div></div>)}</section>

      <section className="internal-admin-school-profile-panel internal-admin-school-information"><h3>School Information</h3><div className="internal-admin-school-info-grid"><div><small>School Name</small><strong>{school.name}</strong><small>School Type</small><strong>{school.type}</strong><small>Location</small><strong>Nigeria, {school.location.replace('Nigeria', '').trim()}</strong></div><div><small>Contact Information</small><strong>{school.email}</strong><strong>{school.phone || 'Not provided'}</strong></div></div></section>

      <section className="internal-admin-school-profile-panel internal-admin-school-recent-jobs"><div className="internal-admin-school-panel-heading"><h3>Recent Jobs</h3><button type="button" onClick={onBack}>View All</button></div><div className="internal-admin-school-jobs-heading"><span>Role</span><span>Type</span><span>Apps</span><span>Posted</span><span>Status</span></div>{(school.recent_jobs || school.jobs || []).map((job) => <div className="internal-admin-school-job-row" key={job.job_id || job.id}><strong>{job.title || job.role}</strong><span>{job.employment_type || job.type || 'Not provided'}</span><span>{job.applications_count ?? 0}</span><span>{job.posted_at || job.created_at || ''}</span><span className="internal-admin-school-status active">{String(job.status || '').replace(/_/g, ' ')}</span></div>)}</section>
    </section>
  );
}

function TeacherProfileView({ teacher, applications = [], onBack, onStatusChange }) {
  return (
    <section className="internal-admin-teacher-profile-view">
      <div className="internal-admin-teacher-breadcrumb">Teachers <span>›</span> {teacher.name}</div>
      <section className="internal-admin-teacher-profile-header"><div className="internal-admin-teacher-avatar">{teacher.name.charAt(0)}</div><div><h2>{teacher.name}</h2><p>{teacher.title} • {teacher.subject}</p><small>{teacher.location}</small></div><span className={`internal-admin-school-status ${teacher.status.toLowerCase()}`}>{teacher.status}</span><button type="button" className="internal-admin-school-action" onClick={() => onStatusChange(teacher.user_id, teacher.status === 'Suspended' ? 'active' : 'suspended')}>{teacher.status === 'Suspended' ? 'Activate' : 'Suspend'}</button><button type="button" className="internal-admin-teacher-back" onClick={onBack}>Back to Teachers</button></section>
      <div className="internal-admin-teacher-profile-grid">
        <section className="internal-admin-school-profile-panel">
          <h3>Professional Information</h3>
          <p><strong>Primary Subject</strong>: {teacher.subject}</p>
          <p><strong>Professional Title</strong>: {teacher.title}</p>
          <p><strong>Date Joined</strong>: {teacher.joined}</p>
        </section>
        <section className="internal-admin-school-profile-panel">
          <h3>Contact Information</h3>
          <p><strong>Email</strong>: {teacher.contact}</p>
          <p><strong>Location</strong>: {teacher.location}</p>
          <p><strong>Profile Status</strong>: {teacher.status}</p>
        </section>
      </div>
      <section className="internal-admin-school-profile-panel">
        <div className="internal-admin-school-panel-heading">
          <h3>Recent Applications</h3>
          <button type="button" onClick={onBack}>Back to Teachers</button>
        </div>
        {applications.map((application) => <div className="internal-admin-teacher-application-row" key={application.application_id || application.id}><strong>{application.job_title || application.title || 'Application'}</strong><span>{application.school_name || application.school || 'Unknown school'}</span><span>{application.status || 'Unknown'}</span></div>)}
      </section>
    </section>
  );
}

export default function InternalAdminDashboard() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [access,setAccess] = useState(null);
  const [accessError,setAccessError] = useState('');
  const [roles,setRoles] = useState([]);
  const [createSchoolFirst,setCreateSchoolFirst] = useState(false);
  const can = useCallback((module,action='view') => !!access?.permissions?.[module]?.[action], [access]);
  const canTab = useCallback(key => !!access && (['overview','admin-management','add-admin','role-management'].includes(key) ? !!access.is_super_admin : can(tabScope[key])), [access,can]);
  const roleMatrix = (name) => roles.find(role=>role.role_name===name)?.permissions || {};
  const allowedRoleNames=roles.filter(role=>role.role_name!=='Super Admin').map(role=>role.role_name);
  useEffect(()=>{
    let live=true;
    const refresh=async()=>{try{
      const res=await managedRecruitment.me();
      const next=res?.data?.data??res?.data??{};
      if(!next.permissions||!next.admin_role)throw Error('Invalid permissions response');
      if(live){setAccess(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);setAccessError('');}
    }catch(e){if(live){setAccess(null);setAccessError(apiErrorMessage(e,'Could not verify administrator access.'));}}};
    refresh(); const timer=setInterval(refresh,30000);window.addEventListener('focus',refresh);
    return()=>{live=false;clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[]);
  useEffect(()=>{
    if(!access)return;
    if(!canTab(activeTab))setActiveTab(navItems.find(([key])=>canTab(key))?.[0]||'no-access');
  },[access,activeTab,canTab]);
  useEffect(()=>{
    if(!access?.is_super_admin)return;
    let live=true;managedRecruitment.roles().then(res=>{if(live)setRoles((res?.data?.data??res?.data??{}).roles||[]);}).catch(e=>{if(live)setAccessError(apiErrorMessage(e,'Could not load admin roles.'));});
    return()=>{live=false;};
  },[access?.is_super_admin]);
  const visibleNav = navItems.filter(([key])=>canTab(key));
  const [activeJobFilter, setActiveJobFilter] = useState('All');
  const [activeJobPage, setActiveJobPage] = useState(1);
  const [selectedJob, setSelectedJob] = useState(null);
  const [activeSchoolFilter, setActiveSchoolFilter] = useState('All Schools');
  const [activeSchoolPage, setActiveSchoolPage] = useState(1);
  const [selectedSchool, setSelectedSchool] = useState(null);
  const [activeTeacherFilter, setActiveTeacherFilter] = useState('All Teachers');
  const [activeTeacherPage, setActiveTeacherPage] = useState(1);
  const [teacherSearch, setTeacherSearch] = useState('');
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [adminRows, setAdminRows] = useState([]);
  const [invitationRows, setInvitationRows] = useState([]);
  const [adminSearch, setAdminSearch] = useState('');
  const [adminRoleFilter, setAdminRoleFilter] = useState('All Roles');
  const [adminStatusFilter, setAdminStatusFilter] = useState('All Statuses');
  const [adminTimeFilter, setAdminTimeFilter] = useState('Any time');
  const [adminPage, setAdminPage] = useState(1);
  const [selectedAdmin, setSelectedAdmin] = useState(null);
  const [adminInviteSuccess, setAdminInviteSuccess] = useState(null);
  const [isSendingAdminInvite, setIsSendingAdminInvite] = useState(false);
  const [expandedPermissionModules, setExpandedPermissionModules] = useState({ jobs: true });
  const [inviteSuccess, setInviteSuccess] = useState(null);
  const [isInviteSuccessClosing, setIsInviteSuccessClosing] = useState(false);
  const [addAdminStep, setAddAdminStep] = useState(1);
  const [addAdminForm, setAddAdminForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    role: 'Operations Admin',
    permissions: {
      ...adminRoleDefaults['Operations Admin'],
      matrix: buildPermissionMatrixForRole('Operations Admin'),
    },
  });
  const [overview, setOverview] = useState({ stats: {}, job_summary: {}, quick_stats: {}, pending_jobs: [], recent_activity: [] });
  const [jobs, setJobs] = useState([]);
  const [schools, setSchools] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [reports, setReports] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [settings, setSettings] = useState([]);
  const [auditLog, setAuditLog] = useState([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPagination, setAuditPagination] = useState({});
  const [auditLoading, setAuditLoading] = useState(true);
  const [auditError, setAuditError] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const [expandedAuditId, setExpandedAuditId] = useState(null);
  const [auditRefreshKey, setAuditRefreshKey] = useState(0);
  const [pagination, setPagination] = useState({ jobs: {}, schools: {}, teachers: {}, admins: {} });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');

  const unwrap = (response) => response?.data?.data ?? response?.data ?? {};
  const collection = (payload, keys) => {
    if (Array.isArray(payload)) return payload;
    for (const key of keys) if (Array.isArray(payload?.[key])) return payload[key];
    return [];
  };
  const pageData = (payload) => payload?.pagination || {};
  const displayStatus = useCallback((value = '') => String(value).replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()), []);
  const normalizeJob = useCallback((job = {}) => ({
    ...job,
    job_id: job.job_id || job.id,
    title: job.title || job.role || 'Untitled job',
    school: job.school_name || job.school || 'Unknown school',
    location: job.location || [job.city, job.state].filter(Boolean).join(', ') || 'Not provided',
    status: displayStatus(job.status),
    submitted: job.submitted_at || job.created_at || 'Not available',
    updated: job.updated_at || 'Not available',
    action: displayStatus(job.status) === 'Pending Review' || displayStatus(job.status) === 'Changes Requested' ? 'Review' : 'View',
  }), [displayStatus]);
  const normalizeSchool = useCallback((school = {}) => ({
    ...school,
    school_id: school.school_id || school.id,
    name: school.school_name || school.name || 'Unnamed school',
    type: school.school_type || school.type || 'Not provided',
    location: school.location || [school.city, school.state].filter(Boolean).join(', ') || 'Not provided',
    email: school.email || school.contact_email || 'Not provided',
    joined: school.joined_at || school.created_at || 'Not available',
    status: displayStatus(school.status || school.verification_status),
  }), [displayStatus]);
  const normalizeTeacher = useCallback((teacher = {}) => ({
    ...teacher,
    user_id: teacher.user_id || teacher.id,
    name: teacher.full_name || teacher.name || 'Unnamed teacher',
    title: teacher.professional_title || teacher.role_title || teacher.title || 'Teacher',
    subject: teacher.primary_subject || teacher.subject || teacher.subject_area || 'Not provided',
    location: teacher.location || [teacher.city, teacher.state].filter(Boolean).join(', ') || 'Not provided',
    contact: teacher.email || teacher.contact || 'Not provided',
    joined: teacher.joined_at || teacher.created_at || 'Not available',
    status: displayStatus(teacher.status),
  }), [displayStatus]);
  const normalizeAdmin = useCallback((admin = {}) => ({
    ...admin,
    admin_id: admin.admin_id || admin.user_id || admin.id,
    name: admin.full_name || admin.name || 'Unnamed admin',
    role: admin.admin_role || admin.role || 'Support Admin',
    email: admin.email || 'Not provided',
    access: admin.access_scope || admin.access || 'Not specified',
    lastActive: admin.last_active_at || admin.lastActive || 'Never',
    status: displayStatus(admin.status),
    created: admin.created_at || admin.created || 'Not available',
  }), [displayStatus]);
  const normalizeInvitation = (invitation = {}) => ({
    ...invitation,
    admin_id: invitation.invitation_id || invitation.id,
    name: invitation.full_name || [invitation.first_name, invitation.last_name].filter(Boolean).join(' ') || invitation.email || 'Pending administrator',
    role: invitation.admin_role || invitation.role || 'Pending role',
    email: invitation.email || 'Not provided',
    access: invitation.access_scope || 'Pending invitation',
    lastActive: 'Never',
    status: 'Pending',
    created: invitation.created_at || 'Not available',
    invitation_id: invitation.invitation_id || invitation.id,
  });

  const loadDashboardData = useCallback(async () => {
    if (!access) return;
    setIsLoading(true);
    setLoadError('');
    const skip = () => Promise.resolve({data:{data:{}}});
    try {
      const [overviewResponse, jobsResponse, schoolsResponse, teachersResponse, adminsResponse, invitationsResponse] = await Promise.all([
        access.is_super_admin ? internalAdminService.getOverview() : skip(),
        can('jobs') ? internalAdminService.getJobs({ status: activeJobFilter === 'All' ? undefined : activeJobFilter.toLowerCase().replace(/ /g, '_'), page: activeJobPage, per_page: JOBS_PER_PAGE }) : skip(),
        can('schools') ? internalAdminService.getSchools({ status: activeSchoolFilter === 'All Schools' ? undefined : activeSchoolFilter.toLowerCase().replace(/ /g, '_'), page: activeSchoolPage, per_page: SCHOOLS_PER_PAGE }) : skip(),
        can('users') ? internalAdminService.getTeachers({ status: activeTeacherFilter === 'All Teachers' ? undefined : activeTeacherFilter.toLowerCase().replace(/ /g, '_'), search: teacherSearch || undefined, page: activeTeacherPage, per_page: TEACHERS_PER_PAGE }) : skip(),
        access.is_super_admin ? internalAdminService.getAdmins({ search: adminSearch || undefined, role: adminRoleFilter === 'All Roles' ? undefined : adminRoleFilter, status: adminStatusFilter === 'All Statuses' ? undefined : adminStatusFilter, page: adminPage, per_page: 10 }) : skip(),
        access.is_super_admin ? internalAdminService.getInvitations({ page: adminPage, per_page: 10 }) : skip(),
      ]);
      const overviewPayload = unwrap(overviewResponse);
      const jobsPayload = unwrap(jobsResponse);
      const schoolsPayload = unwrap(schoolsResponse);
      const teachersPayload = unwrap(teachersResponse);
      const adminsPayload = unwrap(adminsResponse);
      const invitationsPayload = unwrap(invitationsResponse);
      setOverview(overviewPayload);
      setJobs(collection(jobsPayload, ['jobs', 'items']).map(normalizeJob));
      setSchools(collection(schoolsPayload, ['schools', 'items']).map(normalizeSchool));
      setTeachers(collection(teachersPayload, ['teachers', 'items']).map(normalizeTeacher));
      const nextAdmins = collection(adminsPayload, ['admins', 'items']).map(normalizeAdmin);
      const nextInvitations = collection(invitationsPayload, ['invitations', 'items']).map(normalizeInvitation);
      setInvitationRows(nextInvitations);
      setAdminRows([...nextInvitations, ...nextAdmins]);
      setPagination({ jobs: pageData(jobsPayload), schools: pageData(schoolsPayload), teachers: pageData(teachersPayload), admins: pageData(adminsPayload) });
    } catch (error) {
      setLoadError(apiErrorMessage(error, 'Unable to load internal admin data.'));
    } finally {
      setIsLoading(false);
    }
  }, [access, can, activeJobFilter, activeJobPage, activeSchoolFilter, activeSchoolPage, activeTeacherFilter, activeTeacherPage, teacherSearch, adminSearch, adminRoleFilter, adminStatusFilter, adminPage, normalizeJob, normalizeSchool, normalizeTeacher, normalizeAdmin]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    if(!access)return;
    const skip=()=>Promise.resolve({data:{data:{}}});
    const loadSecondaryData = async () => {
      try {
        const [reportsResponse, notificationsResponse, settingsResponse] = await Promise.all([
          can('reports') ? internalAdminService.getReports({ page: 1, per_page: 20 }) : skip(),
          can('users') ? internalAdminService.getNotifications({ page: 1, per_page: 20 }) : skip(),
          can('settings') ? internalAdminService.getSettings() : skip(),
        ]);
        setReports(collection(unwrap(reportsResponse), ['reports', 'items']));
        setNotifications(collection(unwrap(notificationsResponse), ['notifications', 'items']));
        setSettings(collection(unwrap(settingsResponse), ['settings', 'items']));
      } catch (error) {
        setActionError(apiErrorMessage(error, 'Some internal admin modules could not be loaded.'));
      }
    };
    loadSecondaryData();
  }, [access,can]);

  useEffect(() => {
    if(!can('reports')){setAuditLog([]);setAuditLoading(false);return;}
    let isCurrentRequest = true;
    const loadAuditLog = async () => {
      setAuditLoading(true);
      setAuditError('');
      try {
        const response = await internalAdminService.getAuditLog({ page: auditPage, per_page: AUDIT_LOG_PER_PAGE });
        const payload = unwrap(response);
        if (isCurrentRequest) {
          setAuditLog(collection(payload, ['audit_log', 'audit', 'items']));
          setAuditPagination(pageData(payload));
        }
      } catch (error) {
        if (isCurrentRequest) setAuditError(apiErrorMessage(error, 'Unable to load audit records.'));
      } finally {
        if (isCurrentRequest) setAuditLoading(false);
      }
    };
    loadAuditLog();
    return () => { isCurrentRequest = false; };
  }, [auditPage, auditRefreshKey,can]);

  const runAction = async (action, successMessage) => {
    setActionError('');
    try {
      await action();
      setInviteSuccess({ title: 'Action completed', message: successMessage });
      await loadDashboardData();
    } catch (error) {
      setActionError(apiErrorMessage(error, 'The action could not be completed.'));
    }
  };

  const moderateJob = (jobId, status, showFeedback) => runAction(
    () => internalAdminService.updateJobStatus(jobId, { status, internal_note: `Job ${status} by internal admin.` }),
    `Job ${displayStatus(status).toLowerCase()} successfully.`,
  ).then(() => showFeedback(status === 'published' ? 'approved' : status));

  const updateSchoolStatus = (schoolId, status) => runAction(
    () => internalAdminService.updateSchoolStatus(schoolId, { status, reason: `Status changed to ${status} by internal admin.` }),
    `School ${status === 'active' ? 'activated' : 'suspended'} successfully.`,
  );

  const updateTeacherStatus = (userId, status) => runAction(
    () => internalAdminService.updateTeacherStatus(userId, { status, reason: `Status changed to ${status} by internal admin.` }),
    `Teacher ${status === 'active' ? 'reactivated' : 'suspended'} successfully.`,
  );

  const savePlatformSetting = async (key, value) => {
    setActionError('');
    try {
      await internalAdminService.updateSettings({ key, value });
      setSettings((current) => {
        const index = current.findIndex((setting) => (setting.key || setting.setting_key) === key);
        if (index === -1) return [...current, { key, value }];
        return current.map((setting, settingIndex) => settingIndex === index ? { ...setting, value } : setting);
      });
      return true;
    } catch (error) {
      setActionError(apiErrorMessage(error, 'Unable to save platform setting.'));
      return false;
    }
  };

  const sendAdminInvitation = async () => {
    if (isSendingAdminInvite) return;
    setActionError('');
    setIsSendingAdminInvite(true);
    try {
      const response = await internalAdminService.createInvitation({
        first_name: addAdminForm.firstName.trim(),
        last_name: addAdminForm.lastName.trim(),
        email: addAdminForm.email.trim(),
        admin_role: addAdminForm.role,
        permissions: addAdminForm.permissions?.matrix || {},
      });
      const delivery=(response?.data?.data??response?.data??{}).delivery;
      if(delivery!=='sent'){setActionError('Invitation created, but email delivery failed. Use Pending Invitations to resend.');void loadDashboardData();return;}
      setAdminInviteSuccess({
        name: `${addAdminForm.firstName} ${addAdminForm.lastName}`.trim(),
        email: addAdminForm.email.trim(),
        role: addAdminForm.role,
      });
      void loadDashboardData();
    } catch (error) {
      setActionError(apiErrorMessage(error, 'The administrator invitation could not be sent.'));
    } finally {
      setIsSendingAdminInvite(false);
    }
  };

  const activeTabLabel = visibleNav.find(([key]) => key === activeTab)?.[1] || 'Dashboard';
  const visibleJobs = jobs;
  const filteredJobs = jobs;
  const totalJobPages = Number(pagination.jobs.last_page || 1);
  const resultStart = filteredJobs.length ? ((Number(pagination.jobs.current_page || activeJobPage) - 1) * JOBS_PER_PAGE) + 1 : 0;
  const resultEnd = resultStart ? resultStart + filteredJobs.length - 1 : 0;
  const filteredSchools = schools;
  const schoolTotalPages = Number(pagination.schools.last_page || 1);
  const visibleSchools = schools;
  const schoolPaginationPages = activeSchoolPage <= 3
    ? [1, 2, 3].filter((page) => page <= schoolTotalPages)
    : [...new Set([1, activeSchoolPage - 1, activeSchoolPage, Math.min(activeSchoolPage + 1, schoolTotalPages)])].sort((a, b) => a - b);
  const schoolPaginationItems = schoolPaginationPages.reduce((items, page, index) => {
    if (index > 0 && page - schoolPaginationPages[index - 1] > 1) items.push(`ellipsis-${page}`);
    items.push(page);
    return items;
  }, []);
  if (schoolPaginationPages[schoolPaginationPages.length - 1] < schoolTotalPages) schoolPaginationItems.push('ellipsis-end');
  const filteredTeachers = teachers;
  const teacherTotalPages = Number(pagination.teachers.last_page || 1);
  const visibleTeachers = teachers;
  const teacherPaginationPages = activeTeacherPage <= 3
    ? [1, 2, 3].filter((page) => page <= teacherTotalPages)
    : [...new Set([1, activeTeacherPage - 1, activeTeacherPage, Math.min(activeTeacherPage + 1, teacherTotalPages)])].sort((a, b) => a - b);
  const teacherPaginationItems = teacherPaginationPages.reduce((items, page, index) => {
    if (index > 0 && page - teacherPaginationPages[index - 1] > 1) items.push(`ellipsis-${page}`);
    items.push(page);
    return items;
  }, []);
  if (teacherPaginationPages[teacherPaginationPages.length - 1] < teacherTotalPages) teacherPaginationItems.push('ellipsis-end');
  const paginationPages = activeJobPage <= 3
    ? [1, 2, 3].filter((page) => page <= totalJobPages)
    : [...new Set([1, activeJobPage - 1, activeJobPage, Math.min(activeJobPage + 1, totalJobPages)])].sort((a, b) => a - b);
  const paginationItems = paginationPages.reduce((items, page, index) => {
    if (index > 0 && page - paginationPages[index - 1] > 1) items.push(`ellipsis-${page}`);
    items.push(page);
    return items;
  }, []);
  if (paginationPages[paginationPages.length - 1] < totalJobPages) paginationItems.push('ellipsis-end');

  const adminPageSize = 10;
  const filteredAdmins = adminRows;
  const pendingInvitationCount = invitationRows.length;
  const isStepOneValid = addAdminForm.firstName.trim() && addAdminForm.lastName.trim() && /\S+@\S+\.\S+/.test(addAdminForm.email);
  const resetAddAdminFlow = () => {
    setAddAdminStep(1);
    setAdminInviteSuccess(null);
    setIsSendingAdminInvite(false);
    setActionError('');
    setExpandedPermissionModules({ jobs: true });
    setAddAdminForm({
      firstName: '',
      lastName: '',
      email: '',
      role: 'Operations Admin',
      permissions: {
        ...adminRoleDefaults['Operations Admin'],
        matrix: roleMatrix('Operations Admin'),
      },
    });
  };
  const updateAdminPermission = (moduleKey, permissionKey, enabled) => {
    const module = adminPermissionMatrix.find((item) => item.key === moduleKey);
    if (!module) return;
    setAddAdminForm((current) => ({
      ...current,
      permissions: {
        ...(current.permissions || {}),
        matrix: {
          ...roleMatrix(current.role),
          ...(current.permissions?.matrix || {}),
          [moduleKey]: {
            ...(current.permissions?.matrix?.[moduleKey] || module.permissions),
            [permissionKey]: enabled && !!roleMatrix(current.role)[moduleKey]?.[permissionKey],
          },
        },
      },
    }));
  };
  const updateAdminModulePermissions = (moduleKey, enabled) => {
    const module = adminPermissionMatrix.find((item) => item.key === moduleKey);
    if (!module) return;
    setAddAdminForm((current) => ({
      ...current,
      permissions: {
        ...(current.permissions || {}),
        matrix: {
          ...roleMatrix(current.role),
          ...(current.permissions?.matrix || {}),
          [moduleKey]: Object.fromEntries(adminPermissionActions.map((action) => [action, enabled && !!roleMatrix(current.role)[moduleKey]?.[action]])),
        },
      },
    }));
  };
  const updateAllAdminPermissions = (enabled) => {
    setAddAdminForm((current) => ({
      ...current,
      permissions: {
        ...(current.permissions || {}),
        matrix: Object.fromEntries(adminPermissionMatrix.map((module) => [
          module.key,
          Object.fromEntries(adminPermissionActions.map((action) => [action, enabled && !!roleMatrix(current.role)[module.key]?.[action]])),
        ])),
      },
    }));
  };
  const selectedRoleMatrix = addAdminForm.permissions?.matrix || buildPermissionMatrixForRole(addAdminForm.role);
  const selectedAdminPermissionCount = Object.values(selectedRoleMatrix).flatMap((permissions) => Object.values(permissions)).filter(Boolean).length;
  const totalAdminPermissionCount = Object.values(roleMatrix(addAdminForm.role)).flatMap(Object.values).filter(Boolean).length;
  const adminTotalPages = Number(pagination.admins.last_page || 1);
  const auditTotalPages = Math.max(1, Number(auditPagination.last_page || 1));
  const auditTotal = Number(auditPagination.total ?? auditLog.length);
  const normalizedAuditLabel = (value) => String(value || '').replace(/[._-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  const auditQuery = auditSearch.trim().toLowerCase();
  const visibleAuditLog = auditLog.filter((entry) => {
    if (!auditQuery) return true;
    const searchable = [
      entry.action,
      entry.event,
      entry.description,
      entry.entity_type,
      entry.entity_id,
      entry.actor_name,
      entry.admin_name,
      entry.user_name,
      entry.actor?.name,
      entry.actor?.email,
    ].filter(Boolean).join(' ').toLowerCase();
    return searchable.includes(auditQuery);
  });
  const formatAuditTimestamp = (value) => {
    if (!value) return 'Date not provided';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  };
  const visibleAdmins = adminRows;
  const overviewStats = [
    { label: 'Total Teachers', value: overview.stats?.total_teachers ?? 0, note: 'Total teacher accounts', tone: 'neutral', icon: FiUsers },
    { label: 'Total Schools', value: overview.stats?.total_schools ?? 0, note: 'Total schools registered', tone: 'neutral', icon: FiGrid },
    { label: 'Active Jobs', value: overview.stats?.active_jobs ?? 0, note: 'Jobs currently visible to teachers', tone: 'neutral', icon: FiBriefcase },
    { label: 'Pending Reviews', value: overview.stats?.pending_reviews ?? 0, note: 'Jobs waiting for review', tone: 'warning', icon: FiClock },
  ];
  const summaryCards = [
    { label: 'Published', value: overview.job_summary?.published ?? 0, accent: 'green' },
    { label: 'Pending', value: overview.job_summary?.pending ?? 0, accent: 'amber' },
    { label: 'Changes Req.', value: overview.job_summary?.changes_requested ?? 0, accent: 'gray' },
    { label: 'Rejected', value: overview.job_summary?.rejected ?? 0, accent: 'red' },
  ];
  const quickStats = [
    { value: overview.quick_stats?.verification_requests ?? 0, label: 'Verification req.', icon: FiShield },
    { value: overview.quick_stats?.new_reports ?? 0, label: 'New reports', icon: FiBarChart2 },
  ];
  const reviewRows = (overview.pending_jobs || []).map((job) => ({
    jobId: job.job_id,
    school: job.title || job.job_title || 'Untitled job',
    schoolSub: job.school_name || 'Unknown school',
    hours: job.submitted_at || job.created_at || 'Not available',
    status: displayStatus(job.status || 'pending_review'),
    action: 'Review',
  }));
  const recentActivity = (overview.recent_activity || []).map((activity) => ({
    type: 'info',
    icon: FiClipboard,
    text: activity.description || activity.action || 'Platform activity',
    subtext: activity.actor_name || activity.entity_type || '',
    time: activity.created_at || '',
  }));
  const pageStartIndex = ((Number(pagination.jobs.current_page || activeJobPage) - 1) * JOBS_PER_PAGE);

  useEffect(() => {
    if (!inviteSuccess) return undefined;

    const fadeOutTimer = setTimeout(() => {
      setIsInviteSuccessClosing(true);
    }, 2200);

    const removeTimer = setTimeout(() => {
      setInviteSuccess(null);
      setIsInviteSuccessClosing(false);
    }, 2800);

    return () => {
      clearTimeout(fadeOutTimer);
      clearTimeout(removeTimer);
    };
  }, [inviteSuccess]);

  const openJobReview = async (job) => {
    try {
      const response = await internalAdminService.getJob(job.job_id);
      setSelectedJob({ ...job, ...unwrap(response) });
    } catch (error) {
      setActionError(apiErrorMessage(error, 'Unable to load job details.'));
      setSelectedJob(job);
    }
    setActiveTab('job-review');
  };

  const openSchoolProfile = async (school) => {
    try {
      const response = await internalAdminService.getSchool(school.school_id);
      setSelectedSchool({ ...school, ...unwrap(response) });
    } catch (error) {
      setActionError(apiErrorMessage(error, 'Unable to load school details.'));
      setSelectedSchool(school);
    }
    setActiveTab('school-profile');
  };

  const openTeacherProfile = async (teacher) => {
    try {
      const [teacherResponse, applicationsResponse] = await Promise.all([
        internalAdminService.getTeacher(teacher.user_id),
        internalAdminService.getTeacherApplications(teacher.user_id, { page: 1, per_page: 10 }),
      ]);
      const detail = unwrap(teacherResponse);
      const applicationsPayload = unwrap(applicationsResponse);
      setSelectedTeacher({ ...teacher, ...normalizeTeacher(detail), applications: collection(applicationsPayload, ['applications', 'items']) });
    } catch (error) {
      setActionError(apiErrorMessage(error, 'Unable to load teacher details.'));
      setSelectedTeacher(teacher);
    }
    setActiveTab('teacher-profile');
  };

  return (
    <div className="internal-admin-shell">
      <div className="internal-admin-frame">
        <aside className="internal-admin-sidebar">
          <div className="internal-admin-sidebar-inner">
            <div className="internal-admin-brand">
              <BrandLogo />
            </div>

            <nav className="internal-admin-nav">
              {visibleNav.map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  className={`internal-admin-nav-item ${key === activeTab ? 'is-active' : ''}`}
                  onClick={() => setActiveTab(key)}
                  aria-current={key === activeTab ? 'page' : undefined}
                >
                  {React.createElement(Icon, { size: 18 })}
                  <span>{label}</span>
                  {key === 'reports' && <i className="internal-admin-dot" />}
                </button>
              ))}
            </nav>

            <button type="button" className="internal-admin-logout" onClick={logout}>
              <FiLogOut size={17} />
              Log out
            </button>
          </div>
        </aside>

        <div className="internal-admin-main">
          <header className="internal-admin-header">
            <div className="internal-admin-header-tools">
              <button type="button" className="internal-admin-bell" aria-label="Notifications">
                <FiBell size={17} />
              </button>

              <div className="internal-admin-user-divider" />
              <div className="internal-admin-user-meta">
                <strong>{user?.full_name || user?.email || 'Internal Admin'}</strong>
                <span>{access?.admin_role || 'Internal Administration'}</span>
              </div>
              <div className="internal-admin-user-avatar" aria-label="Admin User" title="Admin User">
                A
              </div>
            </div>
          </header>

          <main className="internal-admin-content">
            {isLoading && <div className="internal-admin-loading" role="status">Loading dashboard data...</div>}
            {(loadError || actionError) && <div className="internal-admin-error" role="alert">{loadError || actionError}</div>}
            {!access ? <div className="internal-admin-error" role="status">{accessError || 'Verifying your permissions…'}</div> : !canTab(activeTab) ? <div className="internal-admin-error">No access to this module.</div> : activeTab==='managed-recruitment' ? (
              <ManagedRecruitmentPanel key={String(createSchoolFirst)} permissions={access.permissions} initialCreate={createSchoolFirst} onPublished={loadDashboardData}/>
            ) : activeTab==='role-management' ? (
              <InternalRoleManager onRolesChanged={setRoles}/>
            ) : activeTab === 'job-review' && selectedJob ? (
              <JobReviewView job={selectedJob} onBack={() => { setSelectedJob(null); setActiveTab('jobs'); }} onModerate={moderateJob} />
            ) : activeTab === 'school-profile' && selectedSchool ? (
              <SchoolProfileView school={selectedSchool} onBack={() => { setSelectedSchool(null); setActiveTab('verification'); }} onStatusChange={updateSchoolStatus} />
            ) : activeTab === 'teacher-profile' && selectedTeacher ? (
              <TeacherProfileView teacher={selectedTeacher} applications={selectedTeacher.applications} onBack={() => { setSelectedTeacher(null); setActiveTab('teachers'); }} onStatusChange={updateTeacherStatus} />
            ) : activeTab === 'overview' ? <>
            <section className="internal-admin-stat-grid">
              {overviewStats.map((item) => (
                <div key={item.label} className={`internal-admin-stat-card ${item.tone}`}>
                  <div className="internal-admin-stat-label">
                    <span>{item.label}</span>
                    {React.createElement(item.icon, { size: 19 })}
                  </div>
                  <strong>{item.value}</strong>
                  <small>{item.note}</small>
                </div>
              ))}
            </section>

            <div className="internal-admin-summary-row">
              <section className="internal-admin-summary-panel">
                <div className="internal-admin-panel-header">
                  <h3>Job Status Summary</h3>
                  <div className="internal-admin-meta-icons">
                    <button type="button" aria-label="summary actions">
                      <FiMoreVertical size={14} />
                    </button>
                  </div>
                </div>

                <div className="internal-admin-summary-grid">
                  {summaryCards.map((item) => (
                    <div key={item.label} className={`internal-admin-summary-card ${item.accent}`}>
                      <strong>{item.value}</strong>
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>
              </section>

              <div className="internal-admin-quick-stats">
                {quickStats.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="internal-admin-quick-stat">
                      {React.createElement(Icon, { size: 14 })}
                      <strong>{item.value}</strong>
                      <span>{item.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="internal-admin-lower-grid">
              <section className="internal-admin-panel left-panel">
                <div className="internal-admin-panel-header">
                  <h3>Jobs Pending Review</h3>
                  <button type="button" className="internal-admin-link-button">
                    View All <FiChevronRight size={14} />
                  </button>
                </div>

                <div className="internal-admin-table-head">
                  <span>Job Title / School</span>
                  <span>Submitted</span>
                  <span>Status</span>
                  <span>Action</span>
                </div>

                {reviewRows.map((row) => (
                  <div key={row.school} className="internal-admin-table-row">
                    <div className="internal-admin-school-cell">
                      <strong>{row.school}</strong>
                      <small>{row.schoolSub}</small>
                    </div>
                    <span className="internal-admin-timespan">{row.hours}</span>
                    <span className="internal-admin-status-pill pending">{row.status}</span>
                    <button type="button" className="internal-admin-review-btn">
                      {row.action}
                    </button>
                  </div>
                ))}
              </section>

              <aside className="internal-admin-side-column">
                <section className="internal-admin-panel right-panel">
                  <div className="internal-admin-panel-header">
                    <h3>Recent Activity</h3>
                  </div>

                  <div className="internal-admin-activity-list">
                    {recentActivity.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div key={`${item.text}-${item.time}`} className={`internal-admin-activity-item ${item.type}`}>
                          <span className="internal-admin-activity-icon">
                            {React.createElement(Icon, { size: 14 })}
                          </span>
                          <div>
                            <strong>{item.text}</strong>
                            <small>{item.subtext}</small>
                            <time>{item.time}</time>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </aside>
            </div>
            </> : activeTab === 'jobs' ? (
              <section className="internal-admin-jobs-view">
                <div className="internal-admin-job-filters" role="tablist" aria-label="Filter jobs">
                  {jobFilters.map((filter) => (
                    <button
                      key={filter}
                      type="button"
                      role="tab"
                      aria-selected={activeJobFilter === filter}
                      className={activeJobFilter === filter ? 'is-active' : ''}
                      onClick={() => {
                        setActiveJobFilter(filter);
                        setActiveJobPage(1);
                      }}
                    >
                      {filter}
                    </button>
                  ))}
                </div>

                <div className="internal-admin-jobs-table-wrap">
                  <div className="internal-admin-jobs-table" role="table" aria-label="All jobs">
                    <div className="internal-admin-jobs-table-row internal-admin-jobs-table-heading" role="row">
                      <span role="columnheader">Job Title</span>
                      <span role="columnheader">School</span>
                      <span role="columnheader">Location</span>
                      <span role="columnheader">Status</span>
                      <span role="columnheader">Submitted</span>
                      <span role="columnheader">Last Updated</span>
                      <span role="columnheader">Action</span>
                    </div>

                    {visibleJobs.length > 0 ? visibleJobs.map((job, index) => (
                        <div className="internal-admin-jobs-table-row" role="row" key={`${job.title}-${pageStartIndex + index}`}>
                          <strong role="cell">{job.title}</strong>
                          <span role="cell">{job.school}</span>
                          <span role="cell">{job.location}</span>
                          <span role="cell">
                            <span className={`internal-admin-job-status ${job.status.toLowerCase().replace(' ', '-')}`}>
                              {job.status}
                            </span>
                          </span>
                          <span role="cell">{job.submitted}</span>
                          <span role="cell">{job.updated}</span>
                          <button type="button" className="internal-admin-job-action" onClick={() => openJobReview(job)}>{job.action}</button>
                        </div>
                      )) : (
                        <div className="internal-admin-jobs-empty" role="row">No jobs found for this filter.</div>
                      )}
                  </div>

                  <footer className="internal-admin-jobs-footer">
                    <span>Showing {resultStart} to {resultEnd} of {filteredJobs.length} results</span>
                    <div className="internal-admin-job-pagination" aria-label="Job pages">
                      <button
                        type="button"
                        aria-label="Previous page"
                        disabled={activeJobPage === 1}
                        onClick={() => setActiveJobPage((page) => Math.max(1, page - 1))}
                      >
                        <FiChevronLeft size={14} />
                      </button>
                      {paginationItems.map((item) => item.toString().startsWith('ellipsis') ? (
                        <span key={item}>...</span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          className={activeJobPage === item ? 'is-active' : ''}
                          onClick={() => setActiveJobPage(item)}
                        >
                          {item}
                        </button>
                      ))}
                      <button
                        type="button"
                        aria-label="Next page"
                        disabled={activeJobPage >= totalJobPages}
                        onClick={() => setActiveJobPage((page) => Math.min(totalJobPages, page + 1))}
                      >
                        <FiChevronRight size={14} />
                      </button>
                    </div>
                  </footer>
                </div>
              </section>
            ) : activeTab === 'verification' ? (
              <section className="internal-admin-schools-view">
                {can('schools','create')&&<button type="button" className="internal-admin-add-admin-button" onClick={()=>{setCreateSchoolFirst(true);setActiveTab('managed-recruitment');}}>Create School</button>}
                <div className="internal-admin-school-toolbar">
                  <div className="internal-admin-school-filters" role="tablist" aria-label="Filter schools">
                    {schoolFilters.map((filter) => (
                      <button key={filter} type="button" role="tab" aria-selected={activeSchoolFilter === filter} className={activeSchoolFilter === filter ? 'is-active' : ''} onClick={() => { setActiveSchoolFilter(filter); setActiveSchoolPage(1); }}>
                        {filter}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="internal-admin-school-filter-button" aria-label="Filter schools">≡</button>
                </div>

                <div className="internal-admin-schools-table-wrap">
                  <div className="internal-admin-schools-table" role="table" aria-label="Schools">
                    <div className="internal-admin-schools-row internal-admin-schools-heading" role="row">
                      <span role="columnheader">School</span><span role="columnheader">Type</span><span role="columnheader">Location</span><span role="columnheader">Contact Email</span><span role="columnheader">Date Joined</span><span role="columnheader">Status</span><span role="columnheader">Action</span>
                    </div>
                    {visibleSchools.length > 0 ? visibleSchools.map((school) => (
                      <div className="internal-admin-schools-row" role="row" key={school.school_id}>
                        <strong role="cell"><span className="internal-admin-school-logo">{school.name.charAt(0)}</span>{school.name}</strong>
                        <span role="cell">{school.type}</span><span role="cell">{school.location}</span><span role="cell">{school.email}</span><span role="cell">{school.joined}</span>
                        <span role="cell"><span className={`internal-admin-school-status ${school.status.toLowerCase()}`}>{school.status}</span></span>
                        <button type="button" className="internal-admin-school-action" onClick={() => openSchoolProfile(school)}>View<br />Profile</button>
                      </div>
                    )) : <div className="internal-admin-schools-empty">No schools found for this filter.</div>}
                  </div>
                  <footer className="internal-admin-schools-footer">
                    <span>Showing {filteredSchools.length ? (activeSchoolPage - 1) * SCHOOLS_PER_PAGE + 1 : 0} to {((activeSchoolPage - 1) * SCHOOLS_PER_PAGE + filteredSchools.length)} of {pagination.schools.total ?? filteredSchools.length} entries</span>
                    <div className="internal-admin-school-pagination" aria-label="School pages">
                      <button type="button" disabled={activeSchoolPage === 1} onClick={() => setActiveSchoolPage((page) => Math.max(1, page - 1))}>‹</button>
                      {schoolPaginationItems.map((item) => item.toString().startsWith('ellipsis') ? <span key={item}>...</span> : <button key={item} type="button" className={activeSchoolPage === item ? 'is-active' : ''} onClick={() => setActiveSchoolPage(item)}>{item}</button>)}
                      <button type="button" disabled={activeSchoolPage >= schoolTotalPages} onClick={() => setActiveSchoolPage((page) => Math.min(schoolTotalPages, page + 1))}>›</button>
                    </div>
                  </footer>
                </div>
              </section>
            ) : activeTab === 'teachers' ? (
              <section className="internal-admin-teachers-view">
                <div className="internal-admin-teachers-toolbar"><label className="internal-admin-teacher-search"><FiUsers size={17} /><input value={teacherSearch} onChange={(event) => { setTeacherSearch(event.target.value); setActiveTeacherPage(1); }} placeholder="Search by name, email, subject or location..." aria-label="Search teachers" /></label><div className="internal-admin-school-filters" role="tablist" aria-label="Filter teachers">{teacherFilters.map((filter) => <button key={filter} type="button" role="tab" aria-selected={activeTeacherFilter === filter} className={activeTeacherFilter === filter ? 'is-active' : ''} onClick={() => { setActiveTeacherFilter(filter); setActiveTeacherPage(1); }}>{filter}</button>)}</div></div>
                <div className="internal-admin-schools-table-wrap internal-admin-teachers-table-wrap"><div className="internal-admin-teachers-table"><div className="internal-admin-teachers-row internal-admin-schools-heading"><span>Teacher</span><span>Professional Title</span><span>Primary Subject</span><span>Location</span><span>Contact</span><span>Date Joined</span><span>Status</span><span>Action</span></div>{visibleTeachers.length > 0 ? visibleTeachers.map((teacher) => <div className="internal-admin-teachers-row" key={teacher.name}><strong><span className="internal-admin-teacher-mini-avatar">{teacher.name.charAt(0)}</span>{teacher.name}</strong><span>{teacher.title}</span><span>{teacher.subject}</span><span>{teacher.location}</span><span>{teacher.contact}</span><span>{teacher.joined}</span><span><span className={`internal-admin-school-status ${teacher.status.toLowerCase()}`}>{teacher.status}</span></span><button type="button" className="internal-admin-school-action" onClick={() => openTeacherProfile(teacher)}>View<br />Profile ›</button></div>) : <div className="internal-admin-schools-empty">No teachers found for this search or filter.</div>}</div><footer className="internal-admin-schools-footer"><span>Showing {filteredTeachers.length ? (activeTeacherPage - 1) * TEACHERS_PER_PAGE + 1 : 0} to {Math.min(activeTeacherPage * TEACHERS_PER_PAGE, filteredTeachers.length)} of {filteredTeachers.length} entries</span><div className="internal-admin-school-pagination" aria-label="Teacher pages"><button type="button" aria-label="Previous teacher page" disabled={activeTeacherPage === 1} onClick={() => setActiveTeacherPage((page) => Math.max(1, page - 1))}>‹</button>{teacherPaginationItems.map((item) => item.toString().startsWith('ellipsis') ? <span key={item}>...</span> : <button key={item} type="button" className={activeTeacherPage === item ? 'is-active' : ''} onClick={() => setActiveTeacherPage(item)}>{item}</button>)}<button type="button" aria-label="Next teacher page" disabled={activeTeacherPage >= teacherTotalPages} onClick={() => setActiveTeacherPage((page) => Math.min(teacherTotalPages, page + 1))}>›</button></div></footer></div>
              </section>
            ) : activeTab === 'add-admin' ? (
              <section className="internal-admin-add-admin-flow">
                <div className="internal-admin-add-admin-breadcrumb">Admin Management <span>›</span> Add New Administrator</div>

                <div className="internal-admin-add-admin-header-row">
                  <h1>Add New Administrator</h1>
                  <div className="internal-admin-add-admin-status-pill">
                    <span className="internal-admin-add-admin-status-dot" aria-hidden="true" />
                    STEP {String(addAdminStep).padStart(2, '0')} OF 03
                  </div>
                </div>

                <p className="internal-admin-add-admin-subtitle">
                  Create an internal administrator, assign a role and set access permissions.
                </p>

                <div className="internal-admin-add-admin-steps">
                  {[1, 2, 3].map((step) => (
                    <div key={step} className={`internal-admin-add-admin-step ${addAdminStep === step ? 'is-active' : ''} ${addAdminStep > step ? 'is-done' : ''}`}>
                      <span className="internal-admin-add-admin-step-number">{addAdminStep > step ? <FiCheck size={15} /> : step}</span>
                      <div className="internal-admin-add-admin-step-copy">
                        <strong>{step === 1 ? 'Admin Details' : step === 2 ? 'Role & Permissions' : 'Review & Send'}</strong>
                        <small>{addAdminStep > step ? 'Completed' : addAdminStep === step ? (step === 3 ? 'Confirm details and invite' : 'In progress') : 'Upcoming'}</small>
                      </div>
                      {step < 3 && <span className="internal-admin-add-admin-step-line" aria-hidden="true" />}
                    </div>
                  ))}
                </div>

                <div className="internal-admin-add-admin-card">
                  {addAdminStep === 1 ? (
                    <>
                      <div className="internal-admin-add-admin-card-label">STEP 01 OF 03</div>
                      <h2>Admin Details</h2>
                      <p className="internal-admin-add-admin-card-description">Enter the administrator’s basic information. They will receive an email invitation to activate their account.</p>

                      <div className="internal-admin-add-admin-field-group">
                        <label className="internal-admin-add-admin-field">
                          <span>First Name <b>*</b></span>
                          <div className={`internal-admin-add-admin-input-shell ${addAdminForm.firstName.trim() ? 'has-value' : ''}`}>
                            <input
                              placeholder="Enter first name"
                              autoComplete="given-name"
                              value={addAdminForm.firstName}
                              onChange={(event) => setAddAdminForm((current) => ({ ...current, firstName: event.target.value }))}
                            />
                          </div>
                        </label>

                        <label className="internal-admin-add-admin-field">
                          <span>Last Name <b>*</b></span>
                          <div className={`internal-admin-add-admin-input-shell ${addAdminForm.lastName.trim() ? 'has-value' : ''}`}>
                            <input
                              placeholder="Enter last name"
                              autoComplete="family-name"
                              value={addAdminForm.lastName}
                              onChange={(event) => setAddAdminForm((current) => ({ ...current, lastName: event.target.value }))}
                            />
                          </div>
                        </label>

                        <label className="internal-admin-add-admin-field">
                          <span>Work Email Address <b>*</b></span>
                          <div className={`internal-admin-add-admin-input-shell ${/\S+@\S+\.\S+/.test(addAdminForm.email) ? 'has-value' : ''}`}>
                            <span className="internal-admin-add-admin-input-icon" aria-hidden="true"><FiMail size={16} /></span>
                            <input
                              type="email"
                              placeholder="Enter work email address"
                              autoComplete="email"
                              value={addAdminForm.email}
                              onChange={(event) => setAddAdminForm((current) => ({ ...current, email: event.target.value }))}
                            />
                          </div>
                        </label>
                      </div>
                    </>
                  ) : addAdminStep === 2 ? (
                    <>
                      <div className="internal-admin-add-admin-card-label">STEP 02 OF 03</div>
                      <h2>Role &amp; Permissions</h2>
                      <p className="internal-admin-add-admin-card-description">Define the administrator’s responsibility and choose which modules and actions they can access.</p>

                      <label className="internal-admin-add-admin-field internal-admin-role-name-field">
                        <span>Role name <b>*</b></span>
                        <select
                          value={addAdminForm.role}
                          onChange={(event) => setAddAdminForm((current) => ({
                            ...current,
                            role: event.target.value,
                            permissions: {
                              ...(adminRoleDefaults[event.target.value] || {}),
                              matrix: roleMatrix(event.target.value),
                            },
                          }))}
                        >
                          {allowedRoleNames.map((role) => <option value={role} key={role}>{role}</option>)}
                        </select>
                        <small>Choose a supported Staffroom administrator role. You can adjust its module access below.</small>
                      </label>

                      <div className="internal-admin-module-permissions-heading">
                        <div><h3>Module Permissions</h3><p>Choose modules and actions this administrator can access.</p></div>
                        <label className="internal-admin-permission-select-all">
                          <input type="checkbox" checked={selectedAdminPermissionCount === totalAdminPermissionCount} onChange={(event) => updateAllAdminPermissions(event.target.checked)} />
                          Select all
                        </label>
                      </div>

                      <div className="internal-admin-module-permission-list">
                        {adminPermissionMatrix.map((module) => {
                          const permissionState = selectedRoleMatrix[module.key] || module.permissions;
                          const selectedCount = adminPermissionActions.filter((action) => permissionState[action]).length;
                          const expanded = Boolean(expandedPermissionModules[module.key]);
                          const moduleIcon = permissionModuleIcons[module.key] || FiGrid;
                          return (
                            <section key={module.key} className={`internal-admin-module-permission-card ${selectedCount ? 'has-permissions' : ''}`}>
                              <div className="internal-admin-module-permission-header">
                                <label className="internal-admin-module-permission-select" aria-label={`Toggle all ${module.module} permissions`}>
                                  <input type="checkbox" checked={selectedCount === adminPermissionActions.length} onChange={(event) => updateAdminModulePermissions(module.key, event.target.checked)} />
                                </label>
                                <span className="internal-admin-module-permission-icon">{React.createElement(moduleIcon, { size: 17 })}</span>
                                <div className="internal-admin-module-permission-title"><strong>{module.module}</strong><small>{module.description}</small></div>
                                <span className="internal-admin-module-permission-count">{selectedCount} of {adminPermissionActions.length} selected</span>
                                <button type="button" className="internal-admin-module-permission-toggle" aria-expanded={expanded} aria-label={`${expanded ? 'Collapse' : 'Expand'} ${module.module} permissions`} onClick={() => setExpandedPermissionModules((current) => ({ ...current, [module.key]: !current[module.key] }))}><FiChevronDown size={17} /></button>
                              </div>
                              {expanded && (
                                <div className="internal-admin-module-permission-actions">
                                  {adminPermissionActions.map((action) => {
                                    const actionLabel = action.charAt(0).toUpperCase() + action.slice(1);
                                    const actionDescription = {
                                      view: `Access and browse ${module.module.toLowerCase()}.`,
                                      create: `Create new ${module.module.toLowerCase()} records.`,
                                      edit: `Update existing ${module.module.toLowerCase()} records.`,
                                      approve: `Review and approve ${module.module.toLowerCase()} changes.`,
                                      delete: `Remove ${module.module.toLowerCase()} records.`,
                                    }[action];
                                    return (
                                      <label className="internal-admin-module-permission-action" key={action}>
                                        <input type="checkbox" disabled={!roleMatrix(addAdminForm.role)[module.key]?.[action]} checked={Boolean(permissionState[action])} onChange={(event) => updateAdminPermission(module.key, action, event.target.checked)} />
                                        <span><strong>{actionLabel} {module.module}</strong><small>{actionDescription}</small></span>
                                      </label>
                                    );
                                  })}
                                </div>
                              )}
                            </section>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="internal-admin-add-admin-card-label">STEP 03 OF 03</div>
                      <h2>Review &amp; Send Invitation</h2>
                      <p className="internal-admin-add-admin-card-description">Review the administrator’s details, role and access before sending the invitation.</p>

                      <div className="internal-admin-review-summary-card">
                        <div className="internal-admin-review-summary-heading">
                          <h3>Administrator Details</h3>
                          <button type="button" className="internal-admin-review-edit-button" onClick={() => setAddAdminStep(1)}>Edit</button>
                        </div>
                        <div className="internal-admin-review-admin-identity">
                          <div className="internal-admin-review-profile-avatar">{`${addAdminForm.firstName.charAt(0)}${addAdminForm.lastName.charAt(0)}`.toUpperCase()}</div>
                          <div><strong>{`${addAdminForm.firstName} ${addAdminForm.lastName}`.trim()}</strong><span><FiMail size={13} /> {addAdminForm.email}</span></div>
                        </div>
                      </div>

                      <div className="internal-admin-review-summary-card">
                        <div className="internal-admin-review-summary-heading">
                          <h3>Role</h3>
                          <button type="button" className="internal-admin-review-edit-button" onClick={() => setAddAdminStep(2)}>Edit</button>
                        </div>
                        <div className="internal-admin-review-role-line"><FiBriefcase size={18} /><strong>{addAdminForm.role}</strong></div>
                      </div>

                      <div className="internal-admin-review-summary-card">
                        <div className="internal-admin-review-summary-heading">
                          <h3>Access Permissions</h3>
                          <button type="button" className="internal-admin-review-edit-button" onClick={() => setAddAdminStep(2)}>Edit</button>
                        </div>
                        <div className="internal-admin-review-module-list">
                          {adminPermissionMatrix.map((module) => {
                            const selectedActions = adminPermissionActions.filter((action) => selectedRoleMatrix[module.key]?.[action]);
                            if (!selectedActions.length) return null;
                            return <div className="internal-admin-review-module-row" key={`${module.key}-summary`}><strong>{module.module} ({selectedActions.length} of {adminPermissionActions.length})</strong><span>{selectedActions.map((action) => action.charAt(0).toUpperCase() + action.slice(1)).join(', ')}</span></div>;
                          })}
                          {!selectedAdminPermissionCount && <p className="internal-admin-review-no-permissions">No module actions are selected.</p>}
                        </div>
                      </div>

                      <div className="internal-admin-review-invitation-note">
                        <FiShield size={17} />
                        <p><strong>Invitation process</strong> The administrator will receive an email with a secure link to activate their account and create a password. The link expires after 72 hours.</p>
                      </div>
                    </>
                  )}

                  <div className="internal-admin-add-admin-footer-actions">
                    <button type="button" className="internal-admin-add-admin-cancel" onClick={() => {
                      if (addAdminStep > 1) setAddAdminStep((step) => step - 1);
                      else { resetAddAdminFlow(); setActiveTab('admin-management'); }
                    }}>
                      <FiArrowLeft size={16} /> {addAdminStep > 1 ? 'Back' : 'Cancel'}
                    </button>

                    <div className="internal-admin-add-admin-footer-right">
                      <button type="button" className="internal-admin-add-admin-secondary" onClick={() => { resetAddAdminFlow(); setActiveTab('admin-management'); }}>Cancel</button>
                      <button
                        type="button"
                        className="internal-admin-add-admin-continue"
                        disabled={(addAdminStep === 1 && !isStepOneValid) || (addAdminStep === 2 && !allowedRoleNames.includes(addAdminForm.role)) || isSendingAdminInvite}
                        onClick={() => {
                          if (addAdminStep === 1 && !isStepOneValid) return;
                          if (addAdminStep < 3) {
                            setAddAdminStep((step) => step + 1);
                            return;
                          }
                          sendAdminInvitation();
                        }}
                      >
                        {isSendingAdminInvite ? 'Sending…' : addAdminStep === 3 ? <><FiMail size={15} /> Send Invitation</> : <>Continue to {addAdminStep === 1 ? 'Role & Permissions' : 'Review'} <FiChevronRight size={18} /></>}
                      </button>
                    </div>
                  </div>

                  {actionError && <div className="internal-admin-add-admin-error" role="alert">{actionError}</div>}

                  {adminInviteSuccess && (
                    <div className="internal-admin-admin-success-backdrop" onClick={() => setAdminInviteSuccess(null)}>
                      <div className="internal-admin-admin-success-modal" role="dialog" aria-modal="true" aria-labelledby="internal-admin-admin-success-title" onClick={(event) => event.stopPropagation()}>
                        <button type="button" className="internal-admin-admin-success-close" aria-label="Close invitation confirmation" onClick={() => setAdminInviteSuccess(null)}><FiX size={20} /></button>
                        <span className="internal-admin-admin-success-icon"><FiMail size={25} /><FiCheck size={13} /></span>
                        <h2 id="internal-admin-admin-success-title">Invitation Sent Successfully</h2>
                        <p className="internal-admin-admin-success-copy">An invitation has been sent to <strong>{adminInviteSuccess.name}</strong> at {adminInviteSuccess.email} to activate their Staffroom administrator account.</p>
                        <div className="internal-admin-admin-success-summary">
                          <div><span>Administrator</span><strong>{adminInviteSuccess.name}</strong></div>
                          <div><span>Assigned role</span><strong>{adminInviteSuccess.role}</strong></div>
                          <div><span>Status</span><strong className="internal-admin-admin-pending-badge">Pending Invitation</strong></div>
                        </div>
                        <p className="internal-admin-admin-success-footnote">They can access the administrator workspace after accepting the invitation and creating a password.</p>
                        <button type="button" className="internal-admin-admin-success-primary" onClick={() => { resetAddAdminFlow(); setActiveTab('admin-management'); }}>Back to Admin Management</button>
                        <button type="button" className="internal-admin-admin-success-another" onClick={resetAddAdminFlow}>Add Another Admin</button>
                      </div>
                    </div>
                  )}

                  {inviteSuccess && (
                    <div className={`internal-admin-invite-success-snack ${isInviteSuccessClosing ? 'is-closing' : 'is-visible'}`} role="status">
                      <div className="internal-admin-invite-success-pill">
                        <FiCheck size={18} />
                      </div>
                      <div className="internal-admin-invite-success-copy">
                        <strong>{inviteSuccess.title}</strong>
                        <p>{inviteSuccess.message}</p>
                      </div>
                      <button
                        type="button"
                        className="internal-admin-invite-success-close"
                        aria-label="Dismiss notification"
                        onClick={() => {
                          setIsInviteSuccessClosing(true);
                          window.setTimeout(() => {
                            setInviteSuccess(null);
                            setIsInviteSuccessClosing(false);
                          }, 180);
                        }}
                      >
                        <FiX size={20} />
                      </button>
                      <button type="button" className="internal-admin-invite-success-ok" onClick={() => {
                        setIsInviteSuccessClosing(true);
                        window.setTimeout(() => {
                          setInviteSuccess(null);
                          setIsInviteSuccessClosing(false);
                        }, 180);
                      }}>Okay</button>
                    </div>
                  )}
                </div>
              </section>
            ) : activeTab === 'admin-management' ? (
              <section className="internal-admin-admin-management-view">
                <div className="internal-admin-admin-breadcrumb">Admin management</div>

                <div className="internal-admin-admin-header-row">
                  <h1>Admin Management</h1>
                  <button
                    type="button"
                    className="internal-admin-add-admin-button"
                    onClick={() => {
                      resetAddAdminFlow();
                      setActiveTab('add-admin');
                    }}
                  >
                    <FiUserCheck size={14} /> Add Admin
                  </button>
                </div>

                <p className="internal-admin-admin-subtitle">
                  Manage Staffroom administrators, access roles, and granular security permissions across institutional nodes.
                </p>

                <div className="internal-admin-admin-stat-grid">
                  <div className="internal-admin-admin-stat-card">
                    <div className="internal-admin-admin-stat-header">
                      <span>Total Admins</span>
                      <span className="internal-admin-admin-stat-icon"><FiUsers size={17} /></span>
                    </div>
                    <div className="internal-admin-admin-stat-main">
                      <strong>8</strong>
                      <small>10% active role-bound</small>
                    </div>
                    <div className="internal-admin-admin-progress"><span style={{ width: '65%' }} /></div>
                  </div>

                  <div className="internal-admin-admin-stat-card active">
                    <div className="internal-admin-admin-stat-header">
                      <span>Active Admins</span>
                      <span className="internal-admin-admin-stat-icon"><FiCheckCircle size={17} /></span>
                    </div>
                    <div className="internal-admin-admin-stat-main">
                      <strong>6</strong>
                      <small>75% of cohort</small>
                    </div>
                    <div className="internal-admin-admin-progress"><span style={{ width: '75%' }} /></div>
                  </div>

                  <div className="internal-admin-admin-stat-card suspended">
                    <div className="internal-admin-admin-stat-header">
                      <span>Suspended Admins</span>
                      <span className="internal-admin-admin-stat-icon"><FiX size={17} /></span>
                    </div>
                    <div className="internal-admin-admin-stat-main">
                      <strong>1</strong>
                      <small>Revoked session</small>
                    </div>
                    <div className="internal-admin-admin-progress"><span style={{ width: '15%' }} /></div>
                  </div>
                </div>

                <div className="internal-admin-admin-chip-row">
                  {['All Admins', 'Pending Invitations', 'Roles & Permissions', 'Audit Log'].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      className={`internal-admin-admin-chip ${chip === 'All Admins' ? 'selected' : ''}`}
                      onClick={() => {
                        if (chip === 'Pending Invitations') {
                          setAdminStatusFilter('Pending');
                        } else if (chip === 'All Admins') {
                          setAdminStatusFilter('All Statuses');
                        } else if (chip==='Roles & Permissions') {setActiveTab('role-management');} else if (chip==='Audit Log') {setActiveTab('audit-log');}
                      }}
                    >
                      {chip}{chip === 'Pending Invitations' && ` (${pendingInvitationCount})`}
                    </button>
                  ))}
                </div>

                <div className="internal-admin-admin-controls">
                  <label className="internal-admin-admin-search">
                    <FiUser size={14} />
                    <input
                      value={adminSearch}
                      onChange={(event) => {
                        setAdminSearch(event.target.value);
                        setAdminPage(1);
                      }}
                      placeholder="Filter by admin name, email, or role..."
                      aria-label="Filter admins"
                    />
                  </label>

                  <select value={adminRoleFilter} onChange={(event) => {
                    setAdminRoleFilter(event.target.value);
                    setAdminPage(1);
                  }}>
                    <option>All Roles</option>
                    <option>Super Admin</option>
                    <option>Verification Admin</option>
                    <option>Support Admin</option>
                    <option>Operations Admin</option>
                  </select>

                  <select value={adminStatusFilter} onChange={(event) => {
                    setAdminStatusFilter(event.target.value);
                    setAdminPage(1);
                  }}>
                    <option>All Statuses</option>
                    <option>Active</option>
                    <option>Suspended</option>
                    <option>Pending</option>
                  </select>

                  <select value={adminTimeFilter} onChange={(event) => {
                    setAdminTimeFilter(event.target.value);
                    setAdminPage(1);
                  }}>
                    <option>Any time</option>
                    <option>Recent</option>
                    <option>All time</option>
                  </select>

                  <button type="button" className="internal-admin-admin-clear" onClick={() => {
                    setAdminSearch('');
                    setAdminRoleFilter('All Roles');
                    setAdminStatusFilter('All Statuses');
                    setAdminTimeFilter('Any time');
                    setAdminPage(1);
                  }}>
                    Clear
                  </button>
                </div>

                <div className="internal-admin-admin-table-wrap">
                  <div className="internal-admin-admin-table" role="table" aria-label="Admin management table">
                    <div className="internal-admin-admin-row internal-admin-admin-header-row-table" role="row">
                      <span className="internal-admin-admin-check"><input type="checkbox" aria-label="Select all admins" /></span>
                      <span role="columnheader">Admin</span>
                      <span role="columnheader">Role</span>
                      <span role="columnheader">Assigned role</span>
                      <span role="columnheader">Status</span>
                      <span role="columnheader">Last active</span>
                      <span role="columnheader">Created</span>
                      <span role="columnheader">Actions</span>
                    </div>

                    {visibleAdmins.length > 0 ? visibleAdmins.map((admin) => (
                      <div className="internal-admin-admin-row" role="row" key={`${admin.email}-${admin.name}`}>
                        <span className="internal-admin-admin-check"><input type="checkbox" aria-label={`Select ${admin.name}`} /></span>

                        <div className="internal-admin-admin-user" role="cell">
                          <div className="internal-admin-admin-avatar">{admin.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</div>
                          <div className="internal-admin-admin-user-meta">
                            <strong className={admin.status === 'Suspended' ? 'internal-admin-admin-name-suspended' : ''}>{admin.name}</strong>
                            <small>{admin.email}</small>
                          </div>
                        </div>

                        <span className="internal-admin-admin-role-badge" role="cell">
                          {React.createElement(roleIcons[admin.role] || FiUser, { size: 11 })}
                          {admin.role}
                        </span>
                        <span role="cell">{admin.access}</span>
                        <span role="cell">
                          {admin.status === 'Pending' ? (
                            <span className="internal-admin-admin-status pending internal-admin-admin-status-invitation" aria-label="Pending invitation status">
                              <span className="internal-admin-admin-status-icon" aria-hidden="true"><FiMail size={10} /></span>
                              <span className="internal-admin-admin-status-copy">
                                <span>Pending</span>
                                <span>Invitation</span>
                              </span>
                            </span>
                          ) : (
                            <span className={`internal-admin-admin-status ${admin.status.toLowerCase()}`} aria-label={`${admin.status} status`}>
                              <span className="internal-admin-admin-status-dot" aria-hidden="true" />
                              {admin.status}
                            </span>
                          )}
                        </span>
                        <span role="cell">{admin.lastActive}</span>
                        <span role="cell">{admin.created}</span>
                        <div className="internal-admin-admin-actions" role="cell">
                          {admin.status === 'Pending' ? (
                            <>
                              <button type="button" onClick={() => runAction(() => internalAdminService.resendInvitation(admin.invitation_id).then(r=>{if((r?.data?.data??r?.data??{}).delivery!=='sent')throw Error('Email could not be delivered. Retry later.');return r;}), 'Invitation resent successfully.')}>Resend</button>
                              <button type="button" onClick={() => runAction(() => internalAdminService.revokeInvitation(admin.invitation_id), 'Invitation revoked successfully.')}>Revoke</button>
                            </>
                          ) : admin.status === 'Suspended' ? (
                            <>
                              <button type="button" className="internal-admin-admin-reactivate" onClick={() => runAction(() => internalAdminService.updateAdminStatus(admin.admin_id, { status: 'active', reason: 'Reactivated by internal admin.' }), 'Administrator reactivated successfully.')}>Reactivate</button>
                              <button type="button" className="internal-admin-admin-more" aria-label={`More actions for ${admin.name}`}>⋮</button>
                            </>
                          ) : (
                            <>
                              <button type="button" onClick={() => setSelectedAdmin(admin)}>View</button>
                              <button type="button" onClick={() => setSelectedAdmin(admin)}>Edit Role</button>
                              <button type="button" className="internal-admin-admin-more" aria-label={`More actions for ${admin.name}`}>⋮</button>
                            </>
                          )}
                        </div>
                      </div>
                    )) : (
                      <div className="internal-admin-admin-empty">No admins found for this filter.</div>
                    )}
                  </div>
                </div>

                <div className="internal-admin-admin-footer">
                  <span>Showing {filteredAdmins.length ? (adminPage - 1) * adminPageSize + 1 : 0}–{Math.min(adminPage * adminPageSize, filteredAdmins.length)} of {filteredAdmins.length} administrators</span>
                  <div className="internal-admin-admin-pagination">
                    <button type="button" disabled={adminPage === 1} onClick={() => setAdminPage((page) => Math.max(1, page - 1))}>Prev</button>
                    <button type="button" className="is-active">{adminPage}</button>
                    <button type="button" disabled={adminPage >= adminTotalPages} onClick={() => setAdminPage((page) => Math.min(adminTotalPages, page + 1))}>Next</button>
                  </div>
                </div>

                {selectedAdmin && (
                  <div className="internal-admin-admin-detail-panel" role="dialog" aria-live="polite">
                    <div className="internal-admin-admin-detail-header">
                      <div>
                        <strong>{selectedAdmin.name}</strong>
                        <small>{selectedAdmin.role}</small>
                      </div>
                      <button type="button" onClick={() => setSelectedAdmin(null)} aria-label="Close admin details">×</button>
                    </div>
                    <div className="internal-admin-admin-detail-grid">
                      <div><span>Email</span><strong>{selectedAdmin.email}</strong></div>
                      <div><span>Access</span><strong>{selectedAdmin.access}</strong></div>
                      <div><span>Last active</span><strong>{selectedAdmin.lastActive}</strong></div>
                      <div><span>Status</span><strong>{selectedAdmin.status}</strong></div>
                    </div>
                  </div>
                )}
              </section>
            ) : activeTab === 'reports' ? (
              <section className="internal-admin-panel" style={{ padding: '24px' }}>
                <div className="internal-admin-panel-header"><h3>Reports &amp; Moderation</h3></div>
                {reports.length ? reports.map((report) => <div className="internal-admin-table-row" key={report.report_id || report.id}><strong>{report.reason || report.type || 'Report'}</strong><span>{report.reporter_name || report.reporter || 'Unknown reporter'}</span><span>{displayStatus(report.status)}</span><span>{report.created_at || 'Not available'}</span></div>) : <p>No reports found.</p>}
              </section>
            ) : activeTab === 'notifications' ? (
              <section className="internal-admin-panel" style={{ padding: '24px' }}>
                <div className="internal-admin-panel-header"><h3>Notifications</h3><button type="button" className="internal-admin-link-button" onClick={() => runAction(() => internalAdminService.markAllNotificationsRead(), 'All notifications marked as read.')}>Mark all read</button></div>
                {notifications.length ? notifications.map((notification) => <div className="internal-admin-table-row" key={notification.notification_id || notification.id}><strong>{notification.title || notification.message || 'Notification'}</strong><span>{notification.created_at || 'Not available'}</span><button type="button" className="internal-admin-review-btn" onClick={() => runAction(() => internalAdminService.markNotificationRead(notification.notification_id || notification.id), 'Notification marked as read.')}>Mark read</button></div>) : <p>No notifications found.</p>}
              </section>
            ) : activeTab === 'settings' ? (
              <InternalAdminSettings user={user} platformSettings={settings} onSavePlatformSetting={savePlatformSetting} onLogout={logout} />
            ) : activeTab === 'audit-log' ? (
              <section className="internal-admin-audit" aria-labelledby="internal-admin-audit-title">
                <div className="internal-admin-audit-heading">
                  <div>
                    <div className="internal-admin-breadcrumb">Internal Admin <FiChevronRight size={12} /> Audit Log</div>
                    <h2 id="internal-admin-audit-title">Audit Log</h2>
                    <p>Review recorded actions across the Staffroom admin workspace.</p>
                  </div>
                  <button type="button" className="internal-admin-audit-refresh" onClick={() => setAuditRefreshKey((key) => key + 1)} disabled={auditLoading}>
                    <FiRefreshCw size={15} className={auditLoading ? 'is-spinning' : ''} /> Refresh
                  </button>
                </div>

                <div className="internal-admin-audit-summary" aria-label="Audit log summary">
                  <div><span>Total recorded events</span><strong>{auditTotal.toLocaleString()}</strong></div>
                  <div><span>Showing</span><strong>{visibleAuditLog.length} <small>of {auditLog.length} on this page</small></strong></div>
                  <div className="internal-admin-audit-read-only"><FiShield size={17} /><span>Audit records are read only</span></div>
                </div>

                <div className="internal-admin-audit-panel">
                  <div className="internal-admin-audit-toolbar">
                    <label className="internal-admin-audit-search">
                      <FiSearch size={16} />
                      <input
                        value={auditSearch}
                        onChange={(event) => { setAuditSearch(event.target.value); setAuditPage(1); }}
                        placeholder="Search this page by admin, action or record…"
                        aria-label="Search audit records on this page"
                      />
                    </label>
                    <span className="internal-admin-audit-page-label">{auditLoading ? 'Updating records…' : `Page ${Number(auditPagination.current_page || auditPage)} of ${auditTotalPages}`}</span>
                  </div>

                  {auditError ? (
                    <div className="internal-admin-audit-state is-error" role="alert">
                      <FiActivity size={20} />
                      <div><strong>Audit records could not be loaded</strong><span>{auditError}</span></div>
                      <button type="button" onClick={() => setAuditRefreshKey((key) => key + 1)}>Try again</button>
                    </div>
                  ) : auditLoading && !auditLog.length ? (
                    <div className="internal-admin-audit-state" role="status"><FiRefreshCw size={19} className="is-spinning" /><span>Loading audit records…</span></div>
                  ) : visibleAuditLog.length ? (
                    <>
                      <div className="internal-admin-audit-table" role="table" aria-label="Audit records">
                        <div className="internal-admin-audit-table-head" role="row">
                          <span role="columnheader">Date &amp; time</span>
                          <span role="columnheader">Administrator</span>
                          <span role="columnheader">Action</span>
                          <span role="columnheader">Record</span>
                          <span role="columnheader">Details</span>
                        </div>
                        {visibleAuditLog.map((entry, index) => {
                          const rowKey = entry.audit_id || entry.id || `${entry.created_at || 'event'}-${index}`;
                          const actor = entry.actor_name || entry.admin_name || entry.user_name || entry.actor?.name || entry.actor?.email || 'System';
                          const action = entry.action || entry.event || 'Recorded activity';
                          const entityType = entry.entity_type || entry.resource_type || entry.target_type || 'Platform';
                          const entityId = entry.entity_id || entry.record_id || entry.target_id;
                          const isExpanded = expandedAuditId === rowKey;
                          const detailsText = entry.description || entry.message || entry.reason || entry.details;
                          const oldValues = entry.old_values || entry.before || entry.changes?.before;
                          const newValues = entry.new_values || entry.after || entry.changes?.after;
                          const metadata = entry.metadata || entry.context;
                          return (
                            <div className={`internal-admin-audit-record ${isExpanded ? 'is-expanded' : ''}`} key={rowKey}>
                              <div className="internal-admin-audit-table-row" role="row">
                                <time role="cell" dateTime={entry.created_at || entry.timestamp || undefined}>{formatAuditTimestamp(entry.created_at || entry.timestamp)}</time>
                                <span role="cell" className="internal-admin-audit-actor"><strong>{actor}</strong>{entry.actor_email && entry.actor_email !== actor && <small>{entry.actor_email}</small>}</span>
                                <span role="cell"><span className="internal-admin-audit-action">{normalizedAuditLabel(action)}</span></span>
                                <span role="cell" className="internal-admin-audit-resource"><strong>{normalizedAuditLabel(entityType)}</strong>{entityId && <small>ID: {entityId}</small>}</span>
                                <span role="cell"><button type="button" className="internal-admin-audit-expand" aria-expanded={isExpanded} onClick={() => setExpandedAuditId(isExpanded ? null : rowKey)}>{isExpanded ? 'Hide' : 'View'} <FiChevronDown size={14} /></button></span>
                              </div>
                              {isExpanded && (
                                <div className="internal-admin-audit-details">
                                  {detailsText && <div className="internal-admin-audit-detail-item is-description"><span>Summary</span><p>{typeof detailsText === 'string' ? detailsText : JSON.stringify(detailsText, null, 2)}</p></div>}
                                  {entry.actor_id && <div className="internal-admin-audit-detail-item"><span>Administrator ID</span><strong>{entry.actor_id}</strong></div>}
                                  {entry.ip_address && <div className="internal-admin-audit-detail-item"><span>IP address</span><strong>{entry.ip_address}</strong></div>}
                                  {entry.user_agent && <div className="internal-admin-audit-detail-item is-description"><span>Device / user agent</span><p>{entry.user_agent}</p></div>}
                                  {oldValues && <div className="internal-admin-audit-detail-item is-json"><span>Previous values</span><pre>{JSON.stringify(oldValues, null, 2)}</pre></div>}
                                  {newValues && <div className="internal-admin-audit-detail-item is-json"><span>New values</span><pre>{JSON.stringify(newValues, null, 2)}</pre></div>}
                                  {metadata && <div className="internal-admin-audit-detail-item is-json"><span>Metadata</span><pre>{JSON.stringify(metadata, null, 2)}</pre></div>}
                                  {!detailsText && !entry.actor_id && !entry.ip_address && !oldValues && !newValues && !metadata && <p className="internal-admin-audit-no-details">No additional details were included with this record.</p>}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      <div className="internal-admin-audit-footer">
                        <span>Showing page {Number(auditPagination.current_page || auditPage)} of {auditTotalPages} · {auditTotal.toLocaleString()} total events</span>
                        <div>
                          <button type="button" disabled={auditLoading || auditPage <= 1} onClick={() => { setExpandedAuditId(null); setAuditPage((page) => Math.max(1, page - 1)); }}>Previous</button>
                          <button type="button" disabled={auditLoading || auditPage >= auditTotalPages} onClick={() => { setExpandedAuditId(null); setAuditPage((page) => Math.min(auditTotalPages, page + 1)); }}>Next</button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="internal-admin-audit-state">
                      <FiClipboard size={22} />
                      <div><strong>{auditSearch ? 'No matching records' : 'No audit records yet'}</strong><span>{auditSearch ? 'Try another search term or clear the search.' : 'Admin actions will appear here as they are recorded.'}</span></div>
                      {auditSearch && <button type="button" onClick={() => setAuditSearch('')}>Clear search</button>}
                    </div>
                  )}
                </div>
              </section>
            ) : (
              <section className="internal-admin-tab-placeholder">
                <div className="internal-admin-placeholder-icon">
                  {React.createElement(navItems.find(([key]) => key === activeTab)?.[2] || FiGrid, { size: 22 })}
                </div>
                <h2>{activeTabLabel}</h2>
                <p>No {activeTabLabel.toLowerCase()} data found.</p>
              </section>
            )}
          </main>
        </div>
      </div>

      <style>{`
        :root {
          --ia-bg: #f5f5f4;
          --ia-panel: #ffffff;
          --ia-sidebar: #ffffff;
          --ia-line: #dfe2df;
          --ia-text: #20221f;
          --ia-muted: #68706c;
          --ia-soft: #edf5ef;
          --ia-green: #17853d;
          --ia-green-soft: #e2f5e7;
          --ia-orange: #f5eaa8;
          --ia-red: #ff684e;
          --ia-gray: #e7e9e8;
        }

        * { box-sizing: border-box; }

        .internal-admin-shell {
          min-height: 100vh;
          background: var(--ia-bg);
          color: var(--ia-text);
          font-family: 'DM Sans', 'Segoe UI', sans-serif;
        }

        .internal-admin-frame {
          display: flex;
          max-width: 1440px;
          margin: 0 auto;
          min-height: 100vh;
          background: var(--ia-bg);
          border-left: 1px solid var(--ia-line);
          border-right: 1px solid var(--ia-line);
        }

        .internal-admin-sidebar {
          position: fixed;
          inset: 0 auto 0 0;
          z-index: 20;
          width: 236px;
          height: 100vh;
          background: var(--ia-sidebar);
          border-right: 1px solid var(--ia-line);
          overflow-y: auto;
        }

        .internal-admin-sidebar-inner {
          height: 100%;
          display: flex;
          flex-direction: column;
          padding: 18px 14px 18px;
        }

        .internal-admin-brand {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          padding: 4px 8px 18px;
        }

        .internal-admin-nav {
          display: flex;
          flex-direction: column;
          gap: 4px;
          margin-top: 12px;
        }

        .internal-admin-nav-item {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          border: none;
          background: transparent;
          color: #2f3f35;
          padding: 10px 12px;
          border-radius: 10px;
          text-align: left;
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
          position: relative;
          transition: all 0.2s ease;
        }

        .internal-admin-nav-item svg {
          flex-shrink: 0;
          color: #4d5a52;
        }

        .internal-admin-nav-item.is-active {
          background: #dff3e5;
          color: #075b2b;
          box-shadow: inset 3px 0 0 #168642;
        }

        .internal-admin-nav-item.is-active svg {
          color: #075b2b;
        }

        .internal-admin-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #fe5c5c;
          margin-left: auto;
          box-shadow: 0 0 0 3px rgba(254, 92, 92, 0.15);
        }

        .internal-admin-logout {
          margin-top: auto;
          border: none;
          background: #ff684e;
          color: white;
          font-weight: 700;
          border-radius: 18px;
          padding: 13px 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          cursor: pointer;
          box-shadow: none;
        }

        .internal-admin-main {
          flex: 1;
          display: flex;
          flex-direction: column;
          min-width: 0;
          margin-left: 236px;
        }

        .internal-admin-header {
          position: fixed;
          top: 0;
          right: 0;
          left: 236px;
          z-index: 15;
          height: 72px;
          border-bottom: 1px solid var(--ia-line);
          background: rgba(255, 255, 255, 0.78);
          display: flex;
          align-items: center;
          justify-content: flex-end;
          padding: 0 28px 0 24px;
          backdrop-filter: blur(10px);
        }

        .internal-admin-header-tools {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-left: auto;
        }

        .internal-admin-bell {
          width: 42px;
          height: 42px;
          border: none;
          background: transparent;
          border-radius: 11px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          color: #35443d;
          cursor: pointer;
        }

        .internal-admin-user-divider {
          width: 1px;
          height: 40px;
          background: #d5dbd6;
          margin: 0 2px;
        }

        .internal-admin-user-meta {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          line-height: 1.15;
        }

        .internal-admin-user-avatar {
          width: 38px;
          height: 38px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #d8f1dd 0%, #a9e2b8 100%);
          color: #19492a;
          font-size: 12px;
          font-weight: 800;
          border: 2px solid #17853d;
        }

        .internal-admin-user-meta strong {
          font-size: 12px;
          color: #1e2d26;
        }

        .internal-admin-user-meta span {
          font-size: 10px;
          color: #6e7c73;
        }

        .internal-admin-content {
          padding: 98px 32px 36px;
          overflow: auto;
          animation: internal-admin-content-enter 500ms ease-out both;
        }

        @keyframes internal-admin-content-enter {
          from {
            opacity: 0;
            transform: translateY(14px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .internal-admin-content {
            animation: none;
          }
        }

        .internal-admin-breadcrumb {
          color: #68706c;
          font-size: 12px;
          margin-bottom: 12px;
        }

        .internal-admin-tab-placeholder {
          min-height: 260px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          border: 1px solid var(--ia-line);
          border-radius: 14px;
          background: #ffffff;
          color: var(--ia-muted);
          text-align: center;
        }

        .internal-admin-placeholder-icon {
          width: 48px;
          height: 48px;
          display: grid;
          place-items: center;
          border-radius: 12px;
          background: var(--ia-soft);
          color: var(--ia-green);
        }

        .internal-admin-tab-placeholder h2 {
          margin: 0;
          color: var(--ia-text);
          font-size: 20px;
        }

        .internal-admin-tab-placeholder p {
          margin: 0;
          font-size: 13px;
        }

        .internal-admin-audit {
          display: flex;
          flex-direction: column;
          gap: 18px;
          min-width: 0;
        }

        .internal-admin-audit-heading {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 18px;
        }

        .internal-admin-audit-heading .internal-admin-breadcrumb {
          display: flex;
          align-items: center;
          gap: 5px;
          margin-bottom: 8px;
        }

        .internal-admin-audit-heading h2 {
          margin: 0;
          font-size: 26px;
          letter-spacing: -0.035em;
        }

        .internal-admin-audit-heading p {
          margin: 6px 0 0;
          color: var(--ia-muted);
          font-size: 13px;
        }

        .internal-admin-audit-refresh,
        .internal-admin-audit-footer button,
        .internal-admin-audit-state button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 38px;
          padding: 0 13px;
          border: 1px solid #d8dfdb;
          border-radius: 9px;
          background: #ffffff;
          color: #283630;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .internal-admin-audit-refresh:disabled,
        .internal-admin-audit-footer button:disabled {
          color: #9aa39e;
          cursor: not-allowed;
        }

        .internal-admin-audit-summary {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }

        .internal-admin-audit-summary > div {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 6px;
          min-height: 78px;
          padding: 14px 16px;
          border: 1px solid var(--ia-line);
          border-radius: 12px;
          background: #ffffff;
        }

        .internal-admin-audit-summary span {
          color: var(--ia-muted);
          font-size: 12px;
        }

        .internal-admin-audit-summary strong {
          color: var(--ia-text);
          font-size: 21px;
          letter-spacing: -0.03em;
        }

        .internal-admin-audit-summary strong small {
          color: var(--ia-muted);
          font-size: 11px;
          font-weight: 500;
          letter-spacing: 0;
        }

        .internal-admin-audit-summary .internal-admin-audit-read-only {
          flex-direction: row;
          align-items: center;
          gap: 10px;
          color: var(--ia-green);
          background: #f0faf3;
          border-color: #cdebd5;
        }

        .internal-admin-audit-read-only span {
          color: #267345;
          font-weight: 700;
        }

        .internal-admin-audit-panel {
          min-width: 0;
          padding: 16px;
          border: 1px solid var(--ia-line);
          border-radius: 14px;
          background: #ffffff;
          box-shadow: 0 1px 3px rgba(19, 31, 25, 0.04);
        }

        .internal-admin-audit-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 14px;
        }

        .internal-admin-audit-search {
          display: flex;
          align-items: center;
          gap: 9px;
          width: min(100%, 440px);
          min-height: 40px;
          padding: 0 12px;
          border: 1px solid #d8dfdb;
          border-radius: 9px;
          color: #69766f;
        }

        .internal-admin-audit-search:focus-within {
          border-color: #62ae7c;
          box-shadow: 0 0 0 3px rgba(23, 133, 61, 0.09);
        }

        .internal-admin-audit-search input {
          width: 100%;
          border: 0;
          outline: 0;
          background: transparent;
          color: var(--ia-text);
          font-size: 12px;
        }

        .internal-admin-audit-search input::placeholder { color: #89938d; }

        .internal-admin-audit-page-label {
          color: var(--ia-muted);
          font-size: 12px;
          white-space: nowrap;
        }

        .internal-admin-audit-table {
          overflow-x: auto;
          border: 1px solid #e2e8e3;
          border-radius: 11px;
        }

        .internal-admin-audit-table-head,
        .internal-admin-audit-table-row {
          display: grid;
          grid-template-columns: minmax(150px, 1.1fr) minmax(155px, 1fr) minmax(160px, 1.1fr) minmax(130px, 0.9fr) 76px;
          align-items: center;
          gap: 14px;
          min-width: 780px;
        }

        .internal-admin-audit-table-head {
          padding: 11px 14px;
          border-bottom: 1px solid #e2e8e3;
          background: #f7f9f7;
          color: #78837d;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-audit-record + .internal-admin-audit-record { border-top: 1px solid #edf0ed; }

        .internal-admin-audit-table-row {
          padding: 13px 14px;
          color: #28312c;
          font-size: 12px;
        }

        .internal-admin-audit-table-row time { color: #52615a; line-height: 1.45; }

        .internal-admin-audit-actor,
        .internal-admin-audit-resource {
          display: flex;
          flex-direction: column;
          gap: 3px;
          min-width: 0;
        }

        .internal-admin-audit-actor strong,
        .internal-admin-audit-resource strong {
          overflow: hidden;
          color: #29332e;
          font-size: 12px;
          font-weight: 700;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .internal-admin-audit-actor small,
        .internal-admin-audit-resource small { color: #7a8580; font-size: 10px; }

        .internal-admin-audit-action {
          display: inline-flex;
          max-width: 100%;
          padding: 5px 8px;
          border: 1px solid #d5ebdb;
          border-radius: 6px;
          background: #f0faf3;
          color: #277445;
          font-size: 11px;
          font-weight: 700;
          overflow-wrap: anywhere;
        }

        .internal-admin-audit-expand {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          padding: 5px 0;
          border: 0;
          background: transparent;
          color: #187a3d;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        }

        .internal-admin-audit-expand svg { transition: transform 160ms ease; }
        .internal-admin-audit-record.is-expanded .internal-admin-audit-expand svg { transform: rotate(180deg); }

        .internal-admin-audit-details {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          padding: 2px 14px 14px;
          background: #fbfcfb;
        }

        .internal-admin-audit-detail-item {
          min-width: 0;
          padding: 11px 12px;
          border: 1px solid #e5ebe6;
          border-radius: 8px;
          background: #ffffff;
        }

        .internal-admin-audit-detail-item > span {
          display: block;
          margin-bottom: 6px;
          color: #7a8580;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-transform: uppercase;
        }

        .internal-admin-audit-detail-item strong,
        .internal-admin-audit-detail-item p { margin: 0; color: #35413a; font-size: 12px; line-height: 1.55; }

        .internal-admin-audit-detail-item.is-description,
        .internal-admin-audit-detail-item.is-json { grid-column: 1 / -1; }

        .internal-admin-audit-detail-item pre {
          max-height: 220px;
          margin: 0;
          overflow: auto;
          color: #34433a;
          font-size: 11px;
          line-height: 1.5;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .internal-admin-audit-no-details {
          grid-column: 1 / -1;
          margin: 0;
          color: var(--ia-muted);
          font-size: 12px;
        }

        .internal-admin-audit-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding-top: 14px;
          color: var(--ia-muted);
          font-size: 11px;
        }

        .internal-admin-audit-footer > div { display: flex; gap: 8px; }
        .internal-admin-audit-footer button { min-height: 34px; padding: 0 11px; }

        .internal-admin-audit-state {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          min-height: 180px;
          padding: 20px;
          color: #718078;
          text-align: left;
        }

        .internal-admin-audit-state > div { display: flex; flex-direction: column; gap: 4px; }
        .internal-admin-audit-state strong { color: #303d35; font-size: 13px; }
        .internal-admin-audit-state span { color: #78847e; font-size: 12px; }
        .internal-admin-audit-state.is-error { color: #b4473d; }
        .internal-admin-audit-state.is-error strong { color: #9c392f; }
        .internal-admin-audit-state.is-error button { margin-left: 8px; }

        .is-spinning { animation: internal-admin-spin 900ms linear infinite; }

        @keyframes internal-admin-spin { to { transform: rotate(360deg); } }

        .internal-admin-add-admin-flow {
          display: flex;
          flex-direction: column;
          gap: 18px;
          min-width: 0;
          max-width: 100%;
          padding: 16px 0 0;
          color: #1e2d2a;
        }

        .internal-admin-add-admin-breadcrumb {
          color: #6f7b74;
          font-size: 12px;
          font-weight: 500;
        }

        .internal-admin-add-admin-breadcrumb span {
          margin: 0 6px;
          color: #8a9390;
        }

        .internal-admin-add-admin-header-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }

        .internal-admin-add-admin-header-row h1 {
          margin: 0;
          color: #111917;
          font-size: 28px;
          line-height: 1.1;
          letter-spacing: -0.03em;
        }

        .internal-admin-add-admin-status-pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 12px;
          border-radius: 999px;
          background: #edf3ee;
          color: #1d4533;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-add-admin-status-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #1d4533;
        }

        .internal-admin-add-admin-subtitle {
          margin: 0;
          color: #5a665f;
          font-size: 14px;
          line-height: 1.5;
        }

        .internal-admin-add-admin-steps {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0;
          width: 100%;
          padding: 18px 18px 12px;
          border: 1px solid #dfe5e0;
          border-radius: 12px;
          background: #ffffff;
        }

        .internal-admin-add-admin-step {
          position: relative;
          display: flex;
          align-items: center;
          gap: 10px;
          min-height: 68px;
          padding: 10px 14px 10px 8px;
          color: #6d7a75;
        }

        .internal-admin-add-admin-step.is-active {
          color: #143d2d;
        }

        .internal-admin-add-admin-step.is-done .internal-admin-add-admin-step-number {
          background: #0d7d47;
          color: #ffffff;
        }

        .internal-admin-add-admin-step-number {
          display: grid;
          place-items: center;
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: #edf2ee;
          color: #4b5d57;
          font-size: 12px;
          font-weight: 700;
          flex-shrink: 0;
        }

        .internal-admin-add-admin-step-copy {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }

        .internal-admin-add-admin-step-copy strong {
          font-size: 15px;
          font-weight: 700;
          color: inherit;
          line-height: 1.2;
        }

        .internal-admin-add-admin-step-copy small {
          font-size: 11px;
          color: inherit;
          opacity: 0.8;
          letter-spacing: 0.02em;
        }

        .internal-admin-add-admin-step-line {
          position: absolute;
          right: -10px;
          top: 50%;
          width: calc(100% - 10px);
          height: 2px;
          background: linear-gradient(90deg, #dfe5e0 0%, #dfe5e0 100%);
          transform: translateY(-50%);
        }

        .internal-admin-add-admin-step:last-child .internal-admin-add-admin-step-line {
          display: none;
        }

        .internal-admin-add-admin-step.is-active .internal-admin-add-admin-step-number {
          background: #0d7d47;
          color: #ffffff;
          box-shadow: 0 0 0 4px rgba(13, 125, 71, 0.1);
        }

        .internal-admin-add-admin-step.is-active .internal-admin-add-admin-step-copy strong {
          color: #123d2f;
        }

        .internal-admin-add-admin-card {
          display: flex;
          flex-direction: column;
          gap: 18px;
          padding: 24px 20px 18px;
          border: 1px solid #dfe5e0;
          border-radius: 12px;
          background: #ffffff;
        }

        .internal-admin-invite-confirm-backdrop {
          position: fixed;
          inset: 0;
          display: grid;
          place-items: center;
          background: rgba(22, 31, 28, 0.3);
          z-index: 30;
        }

        .internal-admin-invite-confirm-modal {
          width: min(560px, calc(100vw - 32px));
          padding: 22px 22px 18px;
          border: 1px solid #dfe5e0;
          border-radius: 16px;
          background: #ffffff;
          box-shadow: 0 28px 50px rgba(18, 25, 22, 0.17);
        }

        .internal-admin-invite-confirm-header {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin-bottom: 18px;
          color: #1e2d2a;
        }

        .internal-admin-invite-confirm-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          border-radius: 8px;
          background: #eaf3ed;
          color: #0d7d47;
        }

        .internal-admin-invite-confirm-header h3 {
          margin: 0;
          font-size: 22px;
          line-height: 1.2;
        }

        .internal-admin-invite-confirm-user {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px 12px;
          border: 1px solid #e7ece9;
          border-radius: 12px;
          background: #f7f9f8;
        }

        .internal-admin-invite-confirm-avatar {
          display: grid;
          place-items: center;
          width: 34px;
          height: 34px;
          border-radius: 10px;
          background: #1c2b29;
          color: #ffffff;
          font-size: 11px;
          font-weight: 700;
        }

        .internal-admin-invite-confirm-user-copy {
          display: flex;
          flex: 1;
          flex-direction: column;
          min-width: 0;
        }

        .internal-admin-invite-confirm-user-copy strong {
          color: #1a2c29;
          font-size: 15px;
        }

        .internal-admin-invite-confirm-user-copy span {
          color: #5c6a66;
          font-size: 12px;
        }

        .internal-admin-invite-confirm-role-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 24px;
          padding: 4px 10px;
          border-radius: 999px;
          background: #f4eec3;
          color: #735d1a;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-invite-confirm-message {
          margin: 18px 0 0;
          color: #2a3835;
          font-size: 14px;
          line-height: 1.7;
        }

        .internal-admin-invite-confirm-note {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-top: 18px;
          padding: 12px 14px;
          border: 1px solid #e7ece8;
          border-radius: 10px;
          background: #f7f9f8;
          color: #495d58;
          font-size: 13px;
        }

        .internal-admin-invite-confirm-note-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: #e0e7eb;
          color: #4d5c59;
          font-size: 11px;
          font-weight: 700;
        }

        .internal-admin-invite-confirm-actions {
          display: flex;
          justify-content: flex-end;
          gap: 12px;
          margin-top: 22px;
        }

        .internal-admin-invite-cancel,
        .internal-admin-invite-submit {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 38px;
          padding: 0 18px;
          border-radius: 8px;
          font-size: 15px;
          font-weight: 600;
          cursor: pointer;
        }

        .internal-admin-invite-cancel {
          border: 1px solid #dfe5e0;
          background: #f3f5f4;
          color: #2a3835;
        }

        .internal-admin-invite-submit {
          border: none;
          background: #0d7d47;
          color: #ffffff;
          box-shadow: 0 8px 18px rgba(13, 125, 71, 0.2);
        }

        .internal-admin-invite-success-snack {
          position: fixed;
          top: 42px;
          left: 50%;
          z-index: 1200;
          display: grid;
          grid-template-columns: 34px minmax(0, 1fr) 24px;
          align-items: start;
          gap: 10px;
          width: min(318px, calc(100vw - 32px));
          padding: 12px 12px 10px;
          border: 1px solid #cbd2d4;
          border-radius: 14px;
          background: #f8f9fa;
          box-shadow: 0 14px 32px rgba(15, 23, 42, 0.14);
          opacity: 0;
          transform: translate(-50%, -12px) scale(0.98);
          transition: opacity 220ms ease-in-out, transform 220ms ease-in-out;
        }

        .internal-admin-invite-success-snack.is-visible {
          opacity: 1;
          transform: translate(-50%, 0) scale(1);
        }

        .internal-admin-invite-success-snack.is-closing {
          opacity: 0;
          transform: translate(-50%, -12px) scale(0.98);
        }

        .internal-admin-invite-success-pill {
          display: grid;
          place-items: center;
          width: 34px;
          height: 34px;
          border-radius: 50%;
          background: #138a35;
          color: #ffffff;
        }

        .internal-admin-invite-success-copy {
          padding-top: 2px;
        }

        .internal-admin-invite-success-copy strong {
          display: block;
          color: #111827;
          font-size: 13px;
          line-height: 1.3;
        }

        .internal-admin-invite-success-copy p {
          margin: 7px 0 0;
          color: #111827;
          font-size: 11px;
          line-height: 1.4;
        }

        .internal-admin-invite-success-close {
          display: grid;
          place-items: center;
          width: 24px;
          height: 24px;
          border: 0;
          background: transparent;
          color: #111;
          cursor: pointer;
        }

        .internal-admin-invite-success-ok {
          grid-column: 2 / 4;
          justify-self: end;
          min-width: 90px;
          min-height: 40px;
          margin-top: 8px;
          border: 0;
          border-radius: 999px;
          background: #2ae156;
          color: #000;
          font-size: 12px;
          cursor: pointer;
        }

        .internal-admin-review-admin-flow {
          display: flex;
          flex-direction: column;
          gap: 16px;
          width: 100%;
          color: #1b2d2a;
        }

        .internal-admin-review-header-row {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
        }

        .internal-admin-review-header-copy {
          display: flex;
          flex-direction: column;
          gap: 10px;
          width: 100%;
        }

        .internal-admin-review-breadcrumb {
          color: #697a73;
          font-size: 11px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-review-security {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          width: fit-content;
          padding: 6px 8px;
          border-radius: 999px;
          background: #edf4ef;
          color: #1a5c42;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-review-header-copy h1 {
          margin: 0;
          color: #1a2a29;
          font-size: 32px;
          line-height: 1.1;
          letter-spacing: -0.04em;
        }

        .internal-admin-review-header-copy p {
          margin: 0;
          max-width: 720px;
          color: #576762;
          font-size: 14px;
          line-height: 1.5;
        }

        .internal-admin-review-profile-card,
        .internal-admin-review-permissions-card,
        .internal-admin-review-lifecycle-card {
          display: flex;
          flex-direction: column;
          gap: 18px;
          padding: 18px 18px 16px;
          border: 1px solid #dfe5e0;
          border-radius: 12px;
          background: #ffffff;
        }

        .internal-admin-review-profile-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
        }

        .internal-admin-review-profile-team {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .internal-admin-review-profile-avatar {
          display: grid;
          place-items: center;
          width: 40px;
          height: 40px;
          border-radius: 12px;
          background: linear-gradient(135deg, #dfe6e1, #c7d5ce);
          color: #1a2a28;
          font-size: 15px;
          font-weight: 700;
        }

        .internal-admin-review-profile-meta {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .internal-admin-review-profile-meta strong {
          color: #1a2a29;
          font-size: 18px;
          line-height: 1.2;
        }

        .internal-admin-review-role-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 22px;
          padding: 4px 8px;
          border-radius: 999px;
          background: #f4ebc6;
          color: #6a5a18;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
        }

        .internal-admin-review-edit-button {
          min-height: 32px;
          padding: 0 12px;
          border: 1px solid #dfe5e0;
          border-radius: 8px;
          background: #f6f7f6;
          color: #30413d;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }

        .internal-admin-review-profile-meta-row {
          color: #4d5d59;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-review-profile-field-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
          padding-top: 8px;
          border-top: 1px solid #edf1ee;
        }

        .internal-admin-review-profile-field {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .internal-admin-review-profile-field span {
          color: #677974;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-review-profile-field strong {
          color: #1c2c2a;
          font-size: 14px;
          line-height: 1.5;
        }

        .internal-admin-review-section-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .internal-admin-review-section-title {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .internal-admin-review-section-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 22px;
          height: 22px;
          border-radius: 8px;
          background: #edf3ef;
          color: #1b5d46;
          font-size: 13px;
          font-weight: 700;
        }

        .internal-admin-review-section-title h3 {
          margin: 0;
          color: #1a2c2a;
          font-size: 18px;
        }

        .internal-admin-review-module-count {
          color: #6b7b76;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-review-permissions-table {
          display: flex;
          flex-direction: column;
          border: 1px solid #e3e7e4;
          border-radius: 12px;
          overflow: hidden;
          background: #f7f9f8;
        }

        .internal-admin-review-permissions-head,
        .internal-admin-review-permissions-row {
          display: grid;
          grid-template-columns: 1.2fr 1fr 1.5fr 0.8fr;
          gap: 12px;
          align-items: center;
          width: 100%;
        }

        .internal-admin-review-permissions-head {
          min-height: 42px;
          padding: 0 14px;
          background: #edf1ef;
          color: #5d6d69;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-review-permissions-row {
          min-height: 58px;
          padding: 12px 14px;
          border-top: 1px solid #e9eeeb;
          background: #ffffff;
          color: #243632;
          font-size: 12px;
        }

        .internal-admin-review-domain-label {
          color: #1e2f2a;
          font-weight: 700;
        }

        .internal-admin-review-operations {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 6px;
        }

        .internal-admin-review-operation-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 22px;
          padding: 4px 8px;
          border-radius: 999px;
          background: #eaf7ef;
          color: #1e6d4d;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-transform: uppercase;
        }

        .internal-admin-review-operation-pill.muted {
          background: #f1f3f2;
          color: #5e6c69;
        }

        .internal-admin-review-clearance {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 24px;
          padding: 4px 8px;
          border-radius: 999px;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-review-clearance.full {
          background: #dff4e7;
          color: #1d734e;
        }

        .internal-admin-review-clearance.restricted {
          background: #f2f0d7;
          color: #7a5e18;
        }

        .internal-admin-review-clearance.audit {
          background: #e8eeef;
          color: #49615d;
        }

        .internal-admin-review-lifecycle-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .internal-admin-review-lifecycle-item {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 14px 14px 12px;
          border: 1px solid #e2e7e4;
          border-radius: 10px;
          background: #f9faf9;
        }

        .internal-admin-review-lifecycle-label {
          color: #6a7d78;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-review-lifecycle-person {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .internal-admin-review-lifecycle-avatar {
          display: grid;
          place-items: center;
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: #dfe9e4;
          color: #1b2d2a;
          font-size: 12px;
          font-weight: 700;
        }

        .internal-admin-review-lifecycle-person strong,
        .internal-admin-review-lifecycle-date strong {
          display: block;
          color: #1b2d2a;
          font-size: 14px;
          line-height: 1.3;
        }

        .internal-admin-review-lifecycle-person small,
        .internal-admin-review-lifecycle-date small {
          color: #5a6a64;
          font-size: 11px;
          line-height: 1.4;
        }

        .internal-admin-review-lifecycle-date {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .internal-admin-add-admin-card-label {
          color: #68766f;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
        }

        .internal-admin-add-admin-card h2 {
          margin: 0;
          color: #13231d;
          font-size: 20px;
          font-weight: 700;
        }

        .internal-admin-add-admin-field-group {
          display: flex;
          flex-direction: column;
          gap: 20px;
          max-width: 620px;
        }

        .internal-admin-add-admin-field {
          display: flex;
          flex-direction: column;
          gap: 10px;
          color: #23342f;
          font-size: 13px;
          font-weight: 500;
        }

        .internal-admin-add-admin-input-shell {
          position: relative;
          display: flex;
          align-items: center;
          min-height: 46px;
          padding: 0 42px 0 14px;
          border: 1px solid #dfe5e0;
          border-radius: 8px;
          background: #f6f7f6;
          transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
        }

        .internal-admin-add-admin-input-shell.has-value {
          border-color: #cfe6d8;
          background: #f4faf7;
        }

        .internal-admin-add-admin-input-icon {
          position: absolute;
          left: 12px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          color: #5b6663;
        }

        .internal-admin-add-admin-input-shell input {
          width: 100%;
          border: 0;
          background: transparent;
          color: #1f2d2a;
          font-size: 15px;
          outline: none;
          padding-left: 0;
        }

        .internal-admin-add-admin-input-shell .internal-admin-add-admin-input-icon + input {
          padding-left: 22px;
        }

        .internal-admin-add-admin-valid-mark {
          position: absolute;
          right: 12px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: #dff2e5;
          color: #0a7e49;
        }

        .internal-admin-add-admin-role-summary {
          display: flex;
          align-items: center;
          gap: 14px;
          min-height: 78px;
          padding: 12px 14px;
          border: 1px solid #dfe5e0;
          border-radius: 10px;
          background: #f8faf8;
          max-width: 620px;
        }

        .internal-admin-add-admin-role-avatar {
          display: grid;
          place-items: center;
          width: 42px;
          height: 42px;
          border-radius: 12px;
          background: linear-gradient(135deg, #dfe9e3, #c6d6cd);
          color: #1a2a27;
          font-size: 15px;
          font-weight: 700;
          flex-shrink: 0;
        }

        .internal-admin-add-admin-role-summary-copy {
          display: flex;
          flex: 1;
          flex-direction: column;
          gap: 6px;
          min-width: 0;
        }

        .internal-admin-add-admin-role-summary-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          width: 100%;
        }

        .internal-admin-add-admin-role-summary-header strong {
          color: #1a2a28;
          font-size: 15px;
          font-weight: 700;
        }

        .internal-admin-add-admin-role-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 4px 8px;
          border-radius: 999px;
          background: #edf5ee;
          color: #234f3d;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.08em;
        }

        .internal-admin-add-admin-role-contact {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px 18px;
          color: #5c6763;
          font-size: 12px;
        }

        .internal-admin-add-admin-role-contact span {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
        }

        .internal-admin-add-admin-role-contact em {
          color: #20322d;
          font-style: normal;
          font-weight: 500;
        }

        .internal-admin-role-picker-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          max-width: 620px;
          margin-top: 4px;
          color: #182927;
          font-size: 14px;
          font-weight: 700;
        }

        .internal-admin-role-picker-header small {
          color: #6d7b75;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-role-options {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
          max-width: 760px;
        }

        .internal-admin-role-option {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 10px;
          min-height: 180px;
          padding: 12px 14px 10px;
          border: 1px solid #dfe5e0;
          border-radius: 10px;
          background: #f7faf8;
          color: #1f2d2a;
          text-align: left;
          cursor: pointer;
          transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
        }

        .internal-admin-role-option:hover {
          transform: translateY(-1px);
        }

        .internal-admin-role-option.is-selected {
          border-color: #7cb79c;
          background: #ebf8f0;
          box-shadow: 0 0 0 3px rgba(9, 125, 71, 0.07);
        }

        .internal-admin-role-option-top-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
        }

        .internal-admin-role-option-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 26px;
          height: 26px;
          border-radius: 8px;
          background: #eaf1ec;
          color: #285a43;
        }

        .internal-admin-role-option-check {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: #0d7d47;
          color: #ffffff;
        }

        .internal-admin-role-option strong {
          color: #1b2b28;
          font-size: 16px;
          line-height: 1.2;
        }

        .internal-admin-role-option p {
          margin: 0;
          color: #4d5c57;
          font-size: 12px;
          line-height: 1.5;
        }

        .internal-admin-role-option-meta {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          margin-top: auto;
          gap: 8px;
          color: #677972;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }

        .internal-admin-role-option-tag {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 18px;
          padding: 2px 6px;
          border: 1px solid #dfe5e0;
          border-radius: 999px;
          background: #f0f3f1;
          color: #495d56;
        }

        .internal-admin-permission-box {
          display: flex;
          flex-direction: column;
          gap: 12px;
          max-width: 760px;
          padding: 0;
        }

        .internal-admin-permission-box-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 18px 0;
        }

        .internal-admin-permission-box h3 {
          margin: 0;
          color: #1f2e2b;
          font-size: 15px;
          font-weight: 700;
        }

        .internal-admin-permission-reset {
          min-height: 30px;
          padding: 0 12px;
          border: 1px solid #dfe5e0;
          border-radius: 999px;
          background: #f5f7f6;
          color: #465956;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
        }

        .internal-admin-permission-table {
          display: flex;
          flex-direction: column;
          border: 1px solid #dfe5e0;
          border-radius: 12px;
          overflow: hidden;
          background: #f8faf8;
        }

        .internal-admin-permission-table-head,
        .internal-admin-permission-table-row {
          display: grid;
          grid-template-columns: minmax(0, 2.4fr) repeat(5, minmax(48px, 0.6fr));
          gap: 6px;
          align-items: center;
          width: 100%;
        }

        .internal-admin-permission-table-head {
          min-height: 42px;
          padding: 0 14px;
          background: #eff3f1;
          color: #586a63;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-permission-table-row {
          min-height: 62px;
          padding: 10px 14px;
          border-top: 1px solid #e9eeeb;
          background: #ffffff;
        }

        .internal-admin-permission-module {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
          padding-right: 8px;
        }

        .internal-admin-permission-module-name {
          color: #1b2c29;
          font-size: 13px;
          font-weight: 700;
        }

        .internal-admin-permission-module small {
          color: #687673;
          font-size: 11px;
          line-height: 1.4;
        }

        .internal-admin-permission-cell {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 22px;
          height: 22px;
          margin: 0 auto;
          border-radius: 6px;
          color: #2d7b4d;
          font-size: 12px;
          font-weight: 700;
        }

        .internal-admin-permission-cell.is-enabled {
          background: rgba(13, 125, 71, 0.1);
        }

        .internal-admin-permission-cell.is-disabled {
          color: rgba(45, 57, 54, 0.4);
        }

        .internal-admin-permission-list {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px 18px;
        }

        .internal-admin-permission-item {
          display: flex;
          align-items: center;
          gap: 10px;
          color: #32413d;
          font-size: 13px;
          cursor: pointer;
        }

        .internal-admin-permission-item input {
          accent-color: #0d7d47;
          width: 15px;
          height: 15px;
          margin: 0;
        }

        .internal-admin-review-summary {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
          max-width: 620px;
        }

        .internal-admin-review-item {
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding: 14px 16px;
          border: 1px solid #e3e8e5;
          border-radius: 10px;
          background: #fafcfb;
        }

        .internal-admin-review-item span {
          color: #697875;
          font-size: 11px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-review-item strong {
          color: #1a2a26;
          font-size: 15px;
          line-height: 1.4;
          word-break: break-word;
        }

        .internal-admin-add-admin-footer-actions {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          padding-top: 8px;
        }

        .internal-admin-add-admin-cancel {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 0;
          border: none;
          background: transparent;
          color: #1f2d2b;
          font-size: 15px;
          cursor: pointer;
        }

        .internal-admin-add-admin-continue {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-width: 146px;
          min-height: 42px;
          padding: 0 18px;
          border: none;
          border-radius: 8px;
          background: #0d7d47;
          color: #ffffff;
          font-size: 16px;
          font-weight: 600;
          cursor: pointer;
          box-shadow: 0 8px 18px rgba(13, 125, 71, 0.2);
        }

        .internal-admin-add-admin-continue:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          box-shadow: none;
        }

        .internal-admin-add-admin-flow {
          gap: 14px;
          padding-top: 4px;
          color: #202522;
        }

        .internal-admin-add-admin-breadcrumb {
          color: #68706c;
          font-size: 12px;
        }

        .internal-admin-add-admin-header-row { align-items: flex-end; }
        .internal-admin-add-admin-header-row h1 { font-size: 28px; }

        .internal-admin-add-admin-status-pill {
          padding: 6px 10px;
          border: 1px solid #ccebd5;
          border-radius: 7px;
          background: #f0faf3;
          color: #188747;
          letter-spacing: 0.03em;
        }

        .internal-admin-add-admin-status-dot { background: #19a251; }
        .internal-admin-add-admin-subtitle { margin-top: -6px; color: #5d6661; font-size: 13px; }

        .internal-admin-add-admin-steps {
          align-items: center;
          min-height: 76px;
          padding: 10px 14px;
          border-radius: 12px;
          box-shadow: 0 1px 3px rgba(19, 31, 25, 0.04);
        }

        .internal-admin-add-admin-step {
          min-height: 50px;
          border-radius: 9px;
          padding: 9px 12px;
          z-index: 1;
        }

        .internal-admin-add-admin-step.is-active { background: #f0fbf2; }
        .internal-admin-add-admin-step.is-done { color: #278348; }
        .internal-admin-add-admin-step.is-done .internal-admin-add-admin-step-number { background: #13863d; }
        .internal-admin-add-admin-step-number { width: 30px; height: 30px; background: #f0f2f1; }
        .internal-admin-add-admin-step-copy strong { font-size: 13px; }
        .internal-admin-add-admin-step-copy small { font-size: 11px; }
        .internal-admin-add-admin-step-line { right: -4px; width: calc(100% - 2px); z-index: -1; }

        .internal-admin-add-admin-card {
          gap: 10px;
          padding: 24px;
          border-radius: 12px;
          box-shadow: 0 1px 3px rgba(19, 31, 25, 0.04);
        }

        .internal-admin-add-admin-card-label { color: #69736e; font-size: 10px; letter-spacing: 0.08em; }
        .internal-admin-add-admin-card h2 { color: #202522; font-size: 20px; }

        .internal-admin-add-admin-card-description {
          margin: -4px 0 8px;
          color: #5d6661;
          font-size: 13px;
          line-height: 1.5;
        }

        .internal-admin-add-admin-field-group {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px 20px;
          max-width: none;
          padding: 4px 0 12px;
        }

        .internal-admin-add-admin-field { gap: 8px; color: #3b4540; font-size: 12px; }
        .internal-admin-add-admin-field > span b { color: #d34e46; }
        .internal-admin-add-admin-field-group .internal-admin-add-admin-field:last-child { grid-column: 1 / -1; }

        .internal-admin-add-admin-input-shell,
        .internal-admin-role-name-field select {
          min-height: 44px;
          border: 1px solid #e0e5e2;
          border-radius: 8px;
          background: #ffffff;
          padding: 0 13px;
        }

        .internal-admin-add-admin-input-shell.has-value { border-color: #d4ddd7; background: #ffffff; }
        .internal-admin-add-admin-input-shell input { color: #202522; font-size: 13px; }
        .internal-admin-add-admin-input-shell input::placeholder { color: #89918d; }
        .internal-admin-add-admin-input-shell .internal-admin-add-admin-input-icon { left: 13px; }
        .internal-admin-add-admin-input-shell .internal-admin-add-admin-input-icon + input { padding-left: 24px; }

        .internal-admin-role-name-field {
          width: 100%;
          max-width: none;
          margin: 8px 0 12px;
        }

        .internal-admin-role-name-field select {
          width: 100%;
          color: #29332e;
          font: inherit;
          font-size: 13px;
          outline: none;
        }

        .internal-admin-role-name-field select:focus,
        .internal-admin-add-admin-input-shell:focus-within {
          border-color: #68b682;
          box-shadow: 0 0 0 3px rgba(24, 135, 71, 0.08);
        }

        .internal-admin-role-name-field > small { color: #77817b; font-size: 11px; font-weight: 400; }

        .internal-admin-module-permissions-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          margin-top: 2px;
        }

        .internal-admin-module-permissions-heading h3 { margin: 0; color: #252c28; font-size: 14px; }
        .internal-admin-module-permissions-heading p { margin: 4px 0 0; color: #69736e; font-size: 11px; }

        .internal-admin-permission-select-all {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          color: #505b55;
          font-size: 11px;
          white-space: nowrap;
          cursor: pointer;
        }

        .internal-admin-permission-select-all input,
        .internal-admin-module-permission-select input,
        .internal-admin-module-permission-action input {
          width: 16px;
          height: 16px;
          margin: 0;
          accent-color: #15843c;
          cursor: pointer;
        }

        .internal-admin-module-permission-list { display: flex; flex-direction: column; gap: 10px; }

        .internal-admin-module-permission-card {
          overflow: hidden;
          border: 1px solid #e2e6e3;
          border-radius: 10px;
          background: #ffffff;
        }

        .internal-admin-module-permission-card.has-permissions { border-color: #9de4b2; background: #f6fff6; }

        .internal-admin-module-permission-header {
          display: grid;
          grid-template-columns: 20px 30px minmax(160px, 1fr) auto 24px;
          align-items: center;
          gap: 12px;
          min-height: 62px;
          padding: 10px 14px;
        }

        .internal-admin-module-permission-select { display: grid; place-items: center; cursor: pointer; }
        .internal-admin-module-permission-icon { display: grid; place-items: center; color: #15843c; }
        .internal-admin-module-permission-title { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
        .internal-admin-module-permission-title strong { color: #29332e; font-size: 13px; }
        .internal-admin-module-permission-title small { color: #727c76; font-size: 10px; }
        .internal-admin-module-permission-count { color: #66716b; font-size: 11px; white-space: nowrap; }

        .internal-admin-module-permission-toggle {
          display: grid;
          place-items: center;
          width: 26px;
          height: 26px;
          border: 0;
          border-radius: 6px;
          background: transparent;
          color: #65726b;
          cursor: pointer;
        }

        .internal-admin-module-permission-toggle svg { transition: transform 160ms ease; }
        .internal-admin-module-permission-toggle[aria-expanded="true"] svg { transform: rotate(180deg); }

        .internal-admin-module-permission-actions {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px 20px;
          padding: 14px 16px 16px 46px;
          border-top: 1px solid rgba(69, 135, 84, 0.12);
        }

        .internal-admin-module-permission-action { display: flex; align-items: flex-start; gap: 10px; min-width: 0; cursor: pointer; }
        .internal-admin-module-permission-action input { flex: 0 0 auto; margin-top: 2px; }
        .internal-admin-module-permission-action span { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
        .internal-admin-module-permission-action strong { color: #303a34; font-size: 11px; font-weight: 700; }
        .internal-admin-module-permission-action small { color: #69756e; font-size: 10px; line-height: 1.4; }

        .internal-admin-review-summary-card {
          display: flex;
          flex-direction: column;
          gap: 14px;
          padding: 15px 16px;
          border: 1px solid #e3e7e4;
          border-radius: 10px;
          background: #ffffff;
        }

        .internal-admin-review-summary-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .internal-admin-review-summary-heading h3 { margin: 0; color: #3d4741; font-size: 13px; }
        .internal-admin-review-edit-button { min-height: 30px; padding: 0 10px; background: #ffffff; }

        .internal-admin-review-admin-identity { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 8px; background: #f7f8f7; }
        .internal-admin-review-admin-identity > div:last-child { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
        .internal-admin-review-admin-identity strong { color: #303833; font-size: 13px; }
        .internal-admin-review-admin-identity span { display: inline-flex; align-items: center; gap: 6px; color: #68736d; font-size: 11px; }
        .internal-admin-review-role-line { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 8px; background: #f7f8f7; color: #16823d; }
        .internal-admin-review-role-line strong { color: #35413a; font-size: 13px; }

        .internal-admin-review-module-list { overflow: hidden; border-radius: 8px; background: #f7f8f7; }
        .internal-admin-review-module-row { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border-bottom: 1px solid #e8ebe9; }
        .internal-admin-review-module-row:last-child { border-bottom: 0; }
        .internal-admin-review-module-row strong { color: #39433e; font-size: 12px; }
        .internal-admin-review-module-row span { color: #6a746e; font-size: 10px; }
        .internal-admin-review-no-permissions { margin: 0; padding: 12px; color: #6a746e; font-size: 12px; }

        .internal-admin-review-invitation-note {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 12px 14px;
          border-radius: 8px;
          background: #f0f2f1;
          color: #52605a;
        }

        .internal-admin-review-invitation-note svg { flex: 0 0 auto; margin-top: 2px; }
        .internal-admin-review-invitation-note p { margin: 0; font-size: 11px; line-height: 1.5; }
        .internal-admin-review-invitation-note strong { color: #37423c; }

        .internal-admin-add-admin-footer-actions { align-items: center; padding-top: 14px; border-top: 1px solid #e7ebe8; }
        .internal-admin-add-admin-cancel { color: #4d5852; font-size: 13px; font-weight: 600; }
        .internal-admin-add-admin-footer-right { display: flex; align-items: center; gap: 10px; }

        .internal-admin-add-admin-secondary {
          min-height: 40px;
          padding: 0 16px;
          border: 1px solid #e0e5e2;
          border-radius: 8px;
          background: #ffffff;
          color: #4d5852;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }

        .internal-admin-add-admin-continue {
          min-height: 40px;
          border-radius: 8px;
          background: #20d64e;
          color: #102319;
          font-size: 12px;
          font-weight: 700;
          box-shadow: none;
        }

        .internal-admin-add-admin-error { padding: 10px 12px; border: 1px solid #f1c8c4; border-radius: 8px; background: #fff5f4; color: #9e3d34; font-size: 12px; }

        .internal-admin-admin-success-backdrop {
          position: fixed;
          inset: 0;
          z-index: 80;
          display: grid;
          place-items: center;
          padding: 20px;
          background: rgba(24, 30, 27, 0.43);
          backdrop-filter: blur(7px);
          -webkit-backdrop-filter: blur(7px);
        }

        .internal-admin-admin-success-modal {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          width: min(480px, 100%);
          max-height: calc(100vh - 40px);
          overflow: auto;
          padding: 32px 30px 26px;
          border: 1px solid #eef0ee;
          border-radius: 16px;
          background: #ffffff;
          box-shadow: 0 24px 65px rgba(15, 23, 18, 0.2);
          text-align: center;
        }

        .internal-admin-admin-success-close { position: absolute; top: 15px; right: 15px; display: grid; place-items: center; width: 30px; height: 30px; border: 0; border-radius: 7px; background: transparent; color: #5c655f; cursor: pointer; }

        .internal-admin-admin-success-icon {
          position: relative;
          display: grid;
          place-items: center;
          width: 58px;
          height: 58px;
          margin-bottom: 16px;
          border-radius: 50%;
          background: #effbef;
          color: #16843d;
        }

        .internal-admin-admin-success-icon > svg:last-child { position: absolute; right: 5px; bottom: 8px; display: grid; place-items: center; padding: 2px; border-radius: 50%; background: #16843d; color: #ffffff; }
        .internal-admin-admin-success-modal h2 { margin: 0; color: #303632; font-size: 21px; letter-spacing: -0.02em; }
        .internal-admin-admin-success-copy { max-width: 380px; margin: 10px 0 18px; color: #606a64; font-size: 12px; line-height: 1.6; }
        .internal-admin-admin-success-copy strong { color: #29332d; }

        .internal-admin-admin-success-summary { width: 100%; overflow: hidden; border: 1px solid #e4e8e5; border-radius: 9px; text-align: left; }
        .internal-admin-admin-success-summary > div { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 42px; padding: 8px 12px; border-bottom: 1px solid #e8ebe9; color: #606a64; font-size: 11px; }
        .internal-admin-admin-success-summary > div:last-child { border-bottom: 0; }
        .internal-admin-admin-success-summary strong { color: #414a44; font-size: 11px; text-align: right; }
        .internal-admin-admin-pending-badge { padding: 5px 8px; border-radius: 6px; background: #fff3c3; color: #9a5b00 !important; }
        .internal-admin-admin-success-footnote { max-width: 370px; margin: 16px 0 18px; color: #68726c; font-size: 10px; line-height: 1.6; }
        .internal-admin-admin-success-primary { width: 100%; min-height: 42px; border: 0; border-radius: 8px; background: #20d64e; color: #13251a; font-size: 12px; font-weight: 700; cursor: pointer; }
        .internal-admin-admin-success-another { min-height: 38px; margin-top: 5px; border: 0; background: transparent; color: #14823b; font-size: 12px; font-weight: 700; cursor: pointer; }

        .internal-admin-admin-management-view {
          display: flex;
          flex-direction: column;
          gap: 18px;
          min-width: 0;
          max-width: 100%;
          padding: 16px 0 0;
          color: #1e2d2a;
        }

        .internal-admin-admin-breadcrumb {
          color: #6f7b74;
          font-size: 11px;
          font-weight: 500;
          letter-spacing: 0.02em;
        }

        .internal-admin-admin-header-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }

        .internal-admin-admin-header-row h1 {
          margin: 0;
          color: #111917;
          font-size: 28px;
          line-height: 1.1;
          letter-spacing: -0.03em;
        }

        .internal-admin-add-admin-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 38px;
          padding: 0 18px;
          border: none;
          border-radius: 10px;
          background: #0e7d46;
          color: #ffffff;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
        }

        .internal-admin-admin-subtitle {
          margin: 0;
          color: #5a665f;
          font-size: 14px;
          line-height: 1.5;
        }

        .internal-admin-admin-stat-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(180px, 1fr));
          gap: 16px;
          max-width: 100%;
        }

        .internal-admin-admin-stat-card {
          display: flex;
          flex-direction: column;
          gap: 12px;
          min-height: 124px;
          padding: 16px 14px 12px;
          border: 1px solid #dfe5e0;
          border-radius: 12px;
          background: #ffffff;
          box-shadow: 0 1px 2px rgba(23, 30, 27, 0.04);
        }

        .internal-admin-admin-stat-card.active {
          border-color: #b7d8c1;
        }

        .internal-admin-admin-stat-card.suspended {
          border-color: #f0c2bf;
        }

        .internal-admin-admin-stat-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          color: #505c57;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-admin-stat-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 22px;
          height: 22px;
          border-radius: 6px;
          background: #f1f5f2;
          color: #214d39;
        }

        .internal-admin-admin-stat-main {
          display: flex;
          align-items: end;
          justify-content: space-between;
          gap: 10px;
        }

        .internal-admin-admin-stat-main strong {
          color: #101915;
          font-size: 31px;
          line-height: 1;
        }

        .internal-admin-admin-stat-main small {
          color: #69766f;
          font-size: 11px;
        }

        .internal-admin-admin-progress {
          height: 5px;
          border-radius: 999px;
          background: #ecf1ee;
          overflow: hidden;
        }

        .internal-admin-admin-progress span {
          display: block;
          height: 100%;
          border-radius: inherit;
          background: linear-gradient(90deg, #1a7a47, #59b777);
        }

        .internal-admin-admin-stat-card.suspended .internal-admin-admin-progress span {
          background: linear-gradient(90deg, #d8574f, #f09186);
        }

        .internal-admin-admin-chip-row {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
        }

        .internal-admin-admin-chip {
          min-height: 30px;
          padding: 6px 14px;
          border: 1px solid #dfe5e0;
          border-radius: 999px;
          background: #f6f7f6;
          color: #4f5f5a;
          font-size: 12px;
          cursor: pointer;
        }

        .internal-admin-admin-chip.selected {
          border-color: #dfe5e0;
          background: #e8efe9;
          color: #1b4034;
        }

        .internal-admin-admin-controls {
          display: grid;
          grid-template-columns: minmax(0, 2fr) repeat(3, minmax(120px, 0.8fr)) auto;
          align-items: center;
          gap: 10px;
          width: 100%;
        }

        .internal-admin-admin-search {
          display: flex;
          align-items: center;
          gap: 8px;
          min-height: 40px;
          padding: 0 12px;
          border: 1px solid #d8dfdb;
          border-radius: 8px;
          background: #ffffff;
          color: #5e6b64;
        }

        .internal-admin-admin-search input {
          width: 100%;
          border: 0;
          background: transparent;
          color: #27342e;
          font-size: 13px;
          outline: none;
        }

        .internal-admin-admin-search input::placeholder {
          color: #7d8b87;
        }

        .internal-admin-admin-controls select,
        .internal-admin-admin-clear {
          min-height: 40px;
          padding: 0 12px;
          border: 1px solid #d8dfdb;
          border-radius: 8px;
          background: #ffffff;
          color: #2c3532;
          font-size: 12px;
          cursor: pointer;
        }

        .internal-admin-admin-clear {
          background: #f5f6f5;
        }

        .internal-admin-admin-table-wrap {
          overflow: hidden;
          border: 1px solid #dfe5e0;
          border-radius: 12px;
          background: #ffffff;
        }

        .internal-admin-admin-table {
          width: 100%;
          overflow: hidden;
        }

        .internal-admin-admin-row {
          display: grid;
          grid-template-columns: 34px minmax(0, 1.8fr) minmax(110px, .9fr) minmax(120px, .8fr) minmax(90px, .7fr) minmax(120px, .8fr) minmax(95px, .7fr) minmax(145px, .9fr);
          gap: 12px;
          align-items: center;
          min-width: 0;
          width: 100%;
          padding: 14px 18px;
          border-bottom: 1px solid #edf0ee;
          color: #3d4f49;
          font-size: 12px;
        }

        .internal-admin-admin-header-row-table {
          min-height: 52px;
          background: #f5f7f6;
          color: #56615d;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .internal-admin-admin-check {
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .internal-admin-admin-check input {
          width: 14px;
          height: 14px;
          accent-color: #0d7d47;
        }

        .internal-admin-admin-user {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
        }

        .internal-admin-admin-avatar {
          display: grid;
          place-items: center;
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background: linear-gradient(135deg, #d7e5df, #b0c9b9);
          color: #18372b;
          font-size: 10px;
          font-weight: 700;
          flex-shrink: 0;
        }

        .internal-admin-admin-user-meta {
          min-width: 0;
          overflow: hidden;
        }

        .internal-admin-admin-user-meta strong {
          display: block;
          color: #172b29;
          font-size: 13px;
          line-height: 1.2;
        }

        .internal-admin-admin-name-suspended {
          text-decoration: line-through;
          text-decoration-thickness: 2px;
          text-decoration-color: rgba(18, 28, 27, 0.8);
        }

        .internal-admin-admin-user-meta small {
          display: block;
          color: #69756f;
          font-size: 11px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .internal-admin-admin-role-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          width: fit-content;
          min-height: 24px;
          padding: 4px 8px;
          border-radius: 999px;
          background: #eaeef1;
          color: #4e5960;
          font-size: 11px;
          font-weight: 600;
        }

        .internal-admin-admin-role-badge svg {
          display: inline-block;
          flex-shrink: 0;
        }

        .internal-admin-admin-status {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          min-height: 24px;
          padding: 4px 10px 4px 8px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 600;
          line-height: 1;
        }

        .internal-admin-admin-status-dot {
          display: inline-block;
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: currentColor;
          flex-shrink: 0;
        }

        .internal-admin-admin-status.active {
          background: #dff3e5;
          color: #1d8a4d;
        }

        .internal-admin-admin-status.suspended {
          background: #ffe1df;
          color: #d4564d;
        }

        .internal-admin-admin-status.pending {
          background: #f1f2f0;
          color: #6b7270;
        }

        .internal-admin-admin-status.pending .internal-admin-admin-status-dot {
          width: 8px;
          height: 8px;
          background: #8a8f8d;
          box-shadow: 0 0 0 2px rgba(138, 143, 141, 0.14);
        }

        .internal-admin-admin-status-invitation {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          min-height: 32px;
          padding: 6px 10px 6px 8px;
          background: #f2f3f0;
          color: #5d6563;
          border-radius: 999px;
        }

        .internal-admin-admin-status-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: rgba(93, 101, 99, 0.08);
          color: #5d6563;
          flex-shrink: 0;
        }

        .internal-admin-admin-status-copy {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          line-height: 1.1;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.01em;
        }

        .internal-admin-admin-status-copy span:last-child {
          font-size: 10px;
          font-weight: 500;
          opacity: 0.9;
        }

        .internal-admin-admin-actions {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: nowrap;
          white-space: nowrap;
        }

        .internal-admin-admin-actions button {
          min-height: 28px;
          padding: 5px 8px;
          border: 1px solid transparent;
          border-radius: 6px;
          background: #ffffff;
          color: #1d6f4d;
          font-size: 11px;
          cursor: pointer;
          line-height: 1.2;
          white-space: nowrap;
        }

        .internal-admin-admin-reactivate {
          border-color: #bfe8ca !important;
          background: #eafaf0 !important;
          color: #1b7b49 !important;
          font-weight: 600;
        }

        .internal-admin-admin-more {
          width: 30px;
          min-width: 30px;
          padding: 5px !important;
          font-size: 16px !important;
          line-height: 1;
        }

        .internal-admin-admin-empty {
          padding: 24px 18px;
          color: #5c6964;
          font-size: 13px;
          text-align: center;
        }

        .internal-admin-admin-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 16px 10px 0;
          color: #586461;
          font-size: 12px;
        }

        .internal-admin-admin-pagination {
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }

        .internal-admin-admin-pagination button {
          min-width: 38px;
          min-height: 30px;
          padding: 0 10px;
          border: 1px solid #dfe5e0;
          border-radius: 8px;
          background: #ffffff;
          color: #2a3431;
          font-size: 12px;
          cursor: pointer;
        }

        .internal-admin-admin-pagination button.is-active {
          border-color: #0e7d46;
          background: #0e7d46;
          color: #ffffff;
        }

        .internal-admin-admin-pagination button:disabled {
          opacity: 0.45;
          cursor: default;
        }

        .internal-admin-admin-detail-panel {
          position: fixed;
          right: 28px;
          bottom: 24px;
          z-index: 20;
          width: min(320px, calc(100vw - 28px));
          padding: 16px;
          border: 1px solid #dfe5e0;
          border-radius: 12px;
          background: #ffffff;
          box-shadow: 0 18px 35px rgba(11, 22, 18, 0.15);
        }

        .internal-admin-admin-detail-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 14px;
        }

        .internal-admin-admin-detail-header strong {
          display: block;
          color: #121d1b;
          font-size: 16px;
        }

        .internal-admin-admin-detail-header small {
          color: #5f6d68;
          font-size: 11px;
        }

        .internal-admin-admin-detail-header button {
          width: 28px;
          height: 28px;
          border: 1px solid #e2e6e3;
          border-radius: 50%;
          background: #f7f8f7;
          color: #162522;
          font-size: 20px;
          cursor: pointer;
        }

        .internal-admin-admin-detail-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .internal-admin-admin-detail-grid div {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .internal-admin-admin-detail-grid span {
          color: #69766f;
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.06em;
        }

        .internal-admin-admin-detail-grid strong {
          color: #20352e;
          font-size: 12px;
        }

        .internal-admin-job-review {
          color: #27342e;
        }

        .internal-admin-review-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          padding: 0 0 13px;
          border-bottom: 1px solid #d5dad6;
        }

        .internal-admin-review-title,
        .internal-admin-review-actions,
        .internal-admin-job-summary-heading,
        .internal-admin-school-profile-title {
          display: flex;
          align-items: center;
        }

        .internal-admin-review-title {
          gap: 10px;
        }

        .internal-admin-review-title h1 {
          margin: 0 0 4px;
          font-size: 17px;
          line-height: 1.1;
        }

        .internal-admin-review-title .internal-admin-job-status {
          min-height: 17px;
          padding: 2px 7px;
          font-size: 9px;
        }

        .internal-admin-review-back,
        .internal-admin-review-actions button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        .internal-admin-review-back {
          width: 28px;
          height: 28px;
          border: none;
          background: transparent;
          color: #56645c;
        }

        .internal-admin-review-actions {
          gap: 10px;
        }

        .internal-admin-review-actions button {
          min-height: 34px;
          gap: 6px;
          padding: 7px 18px;
          border-radius: 8px;
          font-size: 10px;
          font-weight: 700;
        }

        .internal-admin-reject-button {
          border: 1px solid #f1c4c0;
          background: #ffffff;
          color: #d95b51;
        }

        .internal-admin-approve-button {
          border: 1px solid #075b2b;
          background: #075b2b;
          color: #ffffff;
        }

        .internal-admin-review-notice {
          margin: 12px 0 0;
          padding: 9px 12px;
          border: 1px solid #b9ddc1;
          border-radius: 5px;
          background: #effaf1;
          color: #26713b;
          font-size: 12px;
        }

        .internal-admin-snack-backdrop {
          position: fixed;
          top: 18px;
          left: 50%;
          z-index: 50;
          width: min(420px, calc(100% - 32px));
          transform: translateX(-50%);
        }

        .internal-admin-snack-box {
          position: relative;
          display: grid;
          grid-template-columns: 42px 1fr;
          gap: 16px;
          width: 100%;
          min-height: 172px;
          padding: 18px 18px 16px 18px;
          border: 1px solid #d5d7da;
          border-radius: 16px;
          background: #ffffff;
          box-shadow: 0 4px 15px rgba(24, 31, 26, 0.16);
        }

        .internal-admin-snack-box.is-closing {
          animation: internal-admin-snack-exit 300ms ease-in-out forwards;
        }

        @keyframes internal-admin-snack-exit {
          from {
            opacity: 1;
            transform: translateY(0);
          }
          to {
            opacity: 0;
            transform: translateY(-14px);
          }
        }

        .internal-admin-snack-icon {
          display: grid;
          width: 42px;
          height: 42px;
          place-items: center;
          border-radius: 50%;
          background: #128332;
          color: #ffffff;
        }

        .internal-admin-snack-box.rejected .internal-admin-snack-icon {
          background: #d85d52;
        }

        .internal-admin-snack-copy {
          padding: 5px 30px 0 0;
        }

        .internal-admin-snack-copy h2 {
          margin: 0;
          color: #080908;
          font-size: 16px;
          line-height: 1.15;
        }

        .internal-admin-snack-copy p {
          margin: 25px 0 0;
          color: #111312;
          font-size: 14px;
          line-height: 1.2;
        }

        .internal-admin-snack-close {
          position: absolute;
          top: 14px;
          right: 14px;
          display: grid;
          width: 24px;
          height: 24px;
          place-items: center;
          border: none;
          background: transparent;
          color: #080908;
          cursor: pointer;
        }

        .internal-admin-snack-confirm {
          position: absolute;
          right: 18px;
          bottom: 16px;
          min-width: 105px;
          min-height: 40px;
          padding: 8px 19px;
          border: none;
          border-radius: 22px;
          background: #26dc55;
          color: #07120a;
          font-size: 14px;
          cursor: pointer;
        }

        .internal-admin-snack-confirm:hover {
          background: #19c947;
        }

        .internal-admin-review-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 204px;
          gap: 14px;
          margin-top: 18px;
        }

        .internal-admin-review-main-column,
        .internal-admin-review-side-column {
          display: flex;
          flex-direction: column;
          gap: 10px;
          min-width: 0;
        }

        .internal-admin-review-card {
          padding: 14px;
          border: 1px solid #d4dbd6;
          border-radius: 6px;
          background: #ffffff;
        }

        .internal-admin-review-card h2,
        .internal-admin-review-card h3,
        .internal-admin-review-card p {
          margin: 0;
        }

        .internal-admin-review-card h3 {
          padding-bottom: 8px;
          border-bottom: 1px solid #dce2dd;
          color: #33423a;
          font-size: 13px;
          font-weight: 600;
        }

        .internal-admin-job-summary-heading {
          justify-content: space-between;
          align-items: flex-start;
          gap: 14px;
        }

        .internal-admin-job-summary-heading h2 {
          color: #273746;
          font-size: 17px;
          font-weight: 500;
        }

        .internal-admin-job-summary-heading p {
          display: flex;
          align-items: center;
          gap: 4px;
          margin-top: 5px;
          color: #58665f;
          font-size: 10px;
        }

        .internal-admin-job-summary-heading p span {
          margin: 0 3px;
          color: #9ca6a0;
        }

        .internal-admin-job-reference {
          padding: 4px 7px;
          background: #edf4fb;
          color: #5d7e9c;
          font-size: 9px;
          white-space: nowrap;
        }

        .internal-admin-job-summary-details {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin-top: 15px;
          padding-top: 12px;
          border-top: 1px solid #dce2dd;
        }

        .internal-admin-job-summary-details div,
        .internal-admin-application-details div {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }

        .internal-admin-job-summary-details small,
        .internal-admin-application-details small,
        .internal-admin-review-checklist > small {
          color: #6f7b74;
          font-size: 9px;
        }

        .internal-admin-job-summary-details strong {
          color: #435149;
          font-size: 10px;
          font-weight: 500;
        }

        .internal-admin-review-card > p {
          margin-top: 10px;
          color: #58645e;
          font-size: 10px;
          line-height: 1.55;
        }

        .internal-admin-review-two-column {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }

        .internal-admin-review-card ul {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin: 11px 0 0;
          padding-left: 17px;
          color: #58645e;
          font-size: 10px;
          line-height: 1.45;
        }

        .internal-admin-requirement-list {
          list-style: none;
          padding-left: 0 !important;
        }

        .internal-admin-requirement-list li::before {
          content: '✥';
          margin-right: 5px;
          color: #318060;
        }

        .internal-admin-application-details {
          display: grid;
          grid-template-columns: 1fr 2fr;
          gap: 28px;
          margin-top: 11px;
          color: #46554d;
          font-size: 10px;
        }

        .internal-admin-document-buttons {
          display: flex;
          flex-direction: row !important;
          gap: 5px !important;
        }

        .internal-admin-document-buttons button {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 3px 5px;
          border: 1px solid #bccbd8;
          border-radius: 2px;
          background: #eaf2fa;
          color: #405568;
          font-size: 9px;
          cursor: pointer;
        }

        .internal-admin-school-profile-card {
          padding: 0;
          overflow: hidden;
        }

        .internal-admin-school-cover {
          height: 47px;
          border-bottom: 1px solid #cbd8df;
          background: linear-gradient(135deg, #dbe9f6 0%, #f1f5f7 48%, #c5d9eb 100%);
        }

        .internal-admin-school-profile-content {
          position: relative;
          padding: 23px 10px 10px;
        }

        .internal-admin-school-avatar {
          position: absolute;
          top: -16px;
          left: 10px;
          display: grid;
          width: 32px;
          height: 32px;
          place-items: center;
          border: 3px solid #ffffff;
          border-radius: 7px;
          background: #eff4e8;
          color: #638057;
          font-size: 14px;
          font-weight: 700;
        }

        .internal-admin-school-profile-title {
          justify-content: space-between;
          gap: 6px;
        }

        .internal-admin-school-profile-title h3 {
          border: none;
          padding: 0;
          font-size: 13px;
        }

        .internal-admin-school-profile-title span {
          padding: 3px 5px;
          border-radius: 2px;
          background: #dff3df;
          color: #4d9a5c;
          font-size: 8px;
        }

        .internal-admin-school-profile-content p {
          display: flex;
          align-items: center;
          gap: 4px;
          margin-top: 6px;
          color: #5c6962;
          font-size: 9px;
        }

        .internal-admin-school-tags {
          display: flex;
          gap: 4px;
          margin-top: 9px;
        }

        .internal-admin-school-tags span {
          padding: 3px 5px;
          background: #e6effd;
          color: #4c6d91;
          font-size: 8px;
        }

        .internal-admin-profile-button {
          width: 100%;
          margin-top: 10px;
          padding: 5px;
          border: 1px solid #cbd8ce;
          border-radius: 3px;
          background: #ffffff;
          color: #4c8060;
          font-size: 9px;
          cursor: pointer;
        }

        .internal-admin-review-checklist {
          display: flex;
          flex-direction: column;
          gap: 7px;
          padding: 12px 10px 13px;
          border: 1px solid #b8cce7;
          border-radius: 6px;
          background: #dceaff;
        }

        .internal-admin-review-checklist h3 {
          display: flex;
          align-items: center;
          gap: 6px;
          margin: 0 0 3px;
          color: #334e6b;
          font-size: 13px;
          font-weight: 500;
        }

        .internal-admin-review-checklist label {
          display: flex;
          align-items: flex-start;
          gap: 5px;
          color: #52667d;
          font-size: 9px;
          line-height: 1.25;
        }

        .internal-admin-review-checklist input {
          accent-color: #2c7b57;
          margin: 0;
        }

        .internal-admin-review-checklist .internal-admin-notes-label {
          display: block;
          margin-top: 4px;
          color: #4d6178;
          font-size: 8px;
          font-weight: 600;
        }

        .internal-admin-notes-label span {
          font-weight: 400;
        }

        .internal-admin-review-checklist textarea {
          width: 100%;
          min-height: 65px;
          resize: vertical;
          padding: 7px;
          border: 1px solid #bdcfe4;
          border-radius: 3px;
          background: #ffffff;
          color: #4f5e6e;
          font: inherit;
          font-size: 9px;
        }

        .internal-admin-jobs-view {
          min-width: 0;
        }

        .internal-admin-schools-view {
          position: relative;
          min-width: 0;
        }

        .internal-admin-school-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding-bottom: 15px;
          border-bottom: 1px solid #d7dbd8;
        }

        .internal-admin-school-filters {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .internal-admin-school-filters button,
        .internal-admin-school-filter-button {
          min-height: 31px;
          padding: 6px 15px;
          border: 1px solid #cbd4ce;
          border-radius: 16px;
          background: #ffffff;
          color: #536058;
          font-size: 11px;
          cursor: pointer;
        }

        .internal-admin-school-filters button.is-active {
          border-color: #075b2b;
          background: #006044;
          color: #ffffff;
        }

        .internal-admin-school-filter-button {
          display: grid;
          width: 28px;
          min-height: 28px;
          padding: 0;
          place-items: center;
          border-radius: 7px;
          font-size: 15px;
          transform: rotate(90deg);
        }

        .internal-admin-schools-table-wrap {
          margin-top: 22px;
          overflow: hidden;
          border: 1px solid #d2d8d4;
          border-radius: 10px;
          background: #ffffff;
          box-shadow: 0 2px 5px rgba(34, 49, 39, 0.05);
        }

        .internal-admin-schools-table {
          overflow-x: auto;
        }

        .internal-admin-schools-row {
          display: grid;
          grid-template-columns: minmax(175px, 1.3fr) minmax(105px, .8fr) minmax(105px, .8fr) minmax(190px, 1.35fr) 92px 90px 82px;
          min-width: 950px;
          align-items: center;
          gap: 17px;
          padding: 15px 22px;
          color: #536058;
          font-size: 12px;
          line-height: 1.45;
        }

        .internal-admin-schools-heading {
          min-height: 58px;
          background: #f4f4f3;
          border-bottom: 1px solid #d2d8d4;
          color: #435047;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .04em;
          text-transform: uppercase;
        }

        .internal-admin-schools-row:not(.internal-admin-schools-heading) {
          min-height: 91px;
          border-bottom: 1px solid #d2d8d4;
        }

        .internal-admin-schools-row:last-child {
          border-bottom: none;
        }

        .internal-admin-schools-row strong {
          display: flex;
          align-items: center;
          gap: 12px;
          color: #182c40;
          font-size: 13px;
          line-height: 1.2;
        }

        .internal-admin-school-logo {
          display: grid;
          width: 38px;
          height: 38px;
          flex: 0 0 auto;
          place-items: center;
          border: 1px solid #ccd8d0;
          border-radius: 8px;
          background: #f4faf5;
          color: #4b9b64;
          font-size: 16px;
        }

        .internal-admin-school-status {
          display: inline-flex;
          padding: 4px 10px;
          border-radius: 12px;
          font-size: 11px;
        }

        .internal-admin-school-status.active {
          background: #d5f2d3;
          color: #2b9b4b;
        }

        .internal-admin-school-status.suspended {
          background: #ffdcd8;
          color: #ef675d;
        }

        .internal-admin-school-action {
          border: none;
          background: transparent;
          color: #006044;
          font-size: 12px;
          line-height: 1.2;
          cursor: pointer;
        }

        .internal-admin-schools-empty {
          padding: 30px;
          color: #68706c;
          text-align: center;
        }

        .internal-admin-schools-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          min-height: 54px;
          padding: 9px 22px;
          color: #536058;
          font-size: 12px;
        }

        .internal-admin-school-pagination {
          display: flex;
          align-items: center;
          gap: 7px;
        }

        .internal-admin-school-pagination button {
          display: grid;
          width: 27px;
          height: 27px;
          place-items: center;
          border: none;
          border-radius: 5px;
          background: transparent;
          color: #526158;
          cursor: pointer;
        }

        .internal-admin-school-pagination button.is-active {
          background: #e5efea;
          color: #006044;
        }

        .internal-admin-school-pagination button:disabled {
          cursor: default;
          opacity: .4;
        }

        .internal-admin-school-profile-popover {
          position: fixed;
          top: 50%;
          left: 50%;
          z-index: 40;
          width: min(330px, calc(100% - 32px));
          padding: 22px;
          transform: translate(-50%, -50%);
          border: 1px solid #d2d8d4;
          border-radius: 12px;
          background: #ffffff;
          box-shadow: 0 12px 35px rgba(24, 31, 26, .18);
        }

        .internal-admin-school-profile-popover button {
          float: right;
          border: none;
          background: transparent;
          font-size: 22px;
          cursor: pointer;
        }

        .internal-admin-school-profile-popover h2 {
          margin: 0 0 14px;
          color: #182c40;
          font-size: 20px;
        }

        .internal-admin-school-profile-popover p {
          margin: 7px 0;
          color: #536058;
          font-size: 12px;
        }

        .internal-admin-school-profile-view { min-width: 0; color: #4d5c54; }
        .internal-admin-school-profile-breadcrumb { margin-bottom: 16px; color: #66736b; font-size: 11px; }
        .internal-admin-school-profile-breadcrumb span { margin: 0 5px; color: #9ca69f; }
        .internal-admin-school-profile-header,
        .internal-admin-school-profile-brand,
        .internal-admin-school-profile-header-actions,
        .internal-admin-school-panel-heading { display: flex; align-items: center; }
        .internal-admin-school-profile-header { justify-content: space-between; gap: 18px; padding: 15px; border: 1px solid #d5ddd8; border-radius: 8px; background: #fff; }
        .internal-admin-school-profile-brand { gap: 14px; }
        .internal-admin-school-profile-logo { display: grid; width: 62px; height: 62px; place-items: center; border: 1px solid #cbd8d0; border-radius: 6px; background: #edf4fb; color: #526f66; font-size: 25px; font-weight: 700; }
        .internal-admin-school-profile-brand h2 { margin: 0; color: #182c40; font-size: 22px; }
        .internal-admin-school-profile-brand p { margin: 4px 0; font-size: 11px; }
        .internal-admin-school-profile-brand small { color: #86918b; font-size: 10px; }
        .internal-admin-school-profile-header-actions { gap: 18px; }
        .internal-admin-school-suspend-button { padding: 9px 17px; border: 1px solid #ee827a; border-radius: 4px; background: #fff; color: #d7584f; font-size: 11px; font-weight: 700; cursor: pointer; }
        .internal-admin-school-stat-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 130px)); justify-content: center; gap: 12px; margin: 16px 0; }
        .internal-admin-school-stat { display: flex; min-height: 98px; flex-direction: column; justify-content: space-between; padding: 13px 11px; border: 1px solid #dce1de; border-radius: 6px; background: #fff; box-shadow: 0 1px 3px rgba(38, 50, 42, .04); }
        .internal-admin-school-stat small { color: #68736d; font-size: 9px; }
        .internal-admin-school-stat strong { color: #26364a; font-size: 19px; }
        .internal-admin-school-profile-panel { margin-bottom: 16px; padding: 16px; border: 1px solid #d5ddd8; border-radius: 8px; background: #fff; }
        .internal-admin-school-profile-panel h3 { margin: 0 0 14px; padding-bottom: 10px; border-bottom: 1px solid #dce2dd; color: #33423a; font-size: 14px; }
        .internal-admin-school-timeline { min-height: 168px; }
        .internal-admin-timeline-item { display: flex; gap: 9px; margin: 11px 0; }
        .internal-admin-timeline-item > span { display: grid; width: 18px; height: 18px; place-items: center; border: 2px solid #59a681; border-radius: 50%; color: #318060; font-size: 10px; }
        .internal-admin-timeline-item strong, .internal-admin-timeline-item small { display: block; }
        .internal-admin-timeline-item strong { color: #51615a; font-size: 11px; }
        .internal-admin-timeline-item small { color: #7f8983; font-size: 9px; }
        .internal-admin-school-info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 70px; }
        .internal-admin-school-info-grid div { display: flex; flex-direction: column; gap: 5px; }
        .internal-admin-school-info-grid small { margin-top: 4px; color: #66736b; font-size: 9px; font-weight: 700; }
        .internal-admin-school-info-grid strong { color: #405047; font-size: 11px; font-weight: 500; }
        .internal-admin-school-panel-heading { justify-content: space-between; }
        .internal-admin-school-panel-heading h3 { flex: 1; }
        .internal-admin-school-panel-heading button { border: none; background: transparent; color: #006044; font-size: 11px; font-weight: 700; cursor: pointer; }
        .internal-admin-school-jobs-heading, .internal-admin-school-job-row { display: grid; grid-template-columns: 2fr 1fr .7fr 1.2fr 1fr; gap: 12px; align-items: center; padding: 9px 0; font-size: 10px; }
        .internal-admin-school-jobs-heading { background: #edf3ff; color: #68736d; text-align: center; }
        .internal-admin-school-job-row { border-bottom: 1px solid #e0e4e1; color: #59665f; text-align: center; }
        .internal-admin-school-job-row strong { color: #425149; font-size: 10px; font-weight: 500; }
        .internal-admin-school-job-row .internal-admin-school-status { justify-self: center; padding: 3px 8px; font-size: 9px; }

        .internal-admin-teachers-view { min-width: 0; }
        .internal-admin-teachers-toolbar { display: flex; align-items: center; gap: 14px; padding: 15px; border: 1px solid #d1dbd4; border-radius: 9px; background: #fff; }
        .internal-admin-teacher-search { display: flex; align-items: center; gap: 9px; flex: 1; min-width: 230px; height: 43px; padding: 0 11px; border: 1px solid #c8d3cc; border-radius: 7px; color: #52635a; }
        .internal-admin-teacher-search input { width: 100%; border: 0; outline: 0; background: transparent; color: #52635a; font: inherit; font-size: 13px; }
        .internal-admin-teacher-search input::placeholder { color: #84918a; }
        .internal-admin-teachers-toolbar .internal-admin-school-filters { flex-wrap: nowrap; }
        .internal-admin-teachers-table-wrap { margin-top: 22px; }
        .internal-admin-teachers-table { overflow: visible; }
        .internal-admin-teachers-row { display: grid; grid-template-columns: 1.15fr 1fr 1fr .9fr 1.25fr .75fr .72fr .7fr; min-width: 0; align-items: center; gap: 10px; padding: 14px 20px; color: #536058; font-size: 12px; line-height: 1.35; }
        .internal-admin-teachers-row:not(.internal-admin-schools-heading) { min-height: 78px; border-bottom: 1px solid #d2d8d4; }
        .internal-admin-teachers-row > * { min-width: 0; overflow-wrap: anywhere; }
        .internal-admin-teachers-row strong { display: flex; align-items: center; gap: 9px; color: #182c40; font-size: 13px; }
        .internal-admin-teacher-mini-avatar { display: grid; width: 38px; height: 38px; place-items: center; border: 1px solid #c4d1d0; border-radius: 50%; background: #e4f0f4; color: #3e7182; font-size: 14px; }
        .internal-admin-teacher-profile-view { min-width: 0; color: #4d5c54; }
        .internal-admin-teacher-breadcrumb { margin-bottom: 16px; color: #66736b; font-size: 11px; }
        .internal-admin-teacher-breadcrumb span { margin: 0 5px; color: #9ca69f; }
        .internal-admin-teacher-profile-header { display: flex; align-items: center; gap: 14px; padding: 17px; border: 1px solid #d5ddd8; border-radius: 8px; background: #fff; }
        .internal-admin-teacher-avatar { display: grid; width: 64px; height: 64px; place-items: center; border-radius: 50%; background: #e5f0f5; color: #3e7182; font-size: 24px; font-weight: 700; }
        .internal-admin-teacher-profile-header h2 { margin: 0; color: #182c40; font-size: 22px; }
        .internal-admin-teacher-profile-header p { margin: 4px 0; font-size: 11px; }
        .internal-admin-teacher-profile-header small { color: #7b8780; font-size: 10px; }
        .internal-admin-teacher-profile-header .internal-admin-school-status { margin-left: auto; }
        .internal-admin-teacher-back { padding: 8px 12px; border: 1px solid #cbd8d0; border-radius: 5px; background: #fff; color: #006044; font-size: 11px; cursor: pointer; }
        .internal-admin-teacher-profile-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 16px; }
        .internal-admin-teacher-profile-grid p { display: flex; flex-direction: column; gap: 5px; margin: 13px 0; color: #59665f; font-size: 11px; }
        .internal-admin-teacher-profile-grid p strong { color: #69756e; font-size: 9px; }
        .internal-admin-teacher-application-row { display: grid; grid-template-columns: 1fr 1fr 90px; gap: 12px; padding: 11px 0; border-bottom: 1px solid #e0e4e1; color: #59665f; font-size: 11px; }
        .internal-admin-teacher-application-row strong { color: #425149; font-weight: 600; }

        .internal-admin-job-filters {
          display: flex;
          align-items: center;
          gap: 7px;
          flex-wrap: wrap;
          padding-bottom: 14px;
          border-bottom: 1px solid #d7dbd8;
        }

        .internal-admin-job-filters button {
          min-height: 31px;
          padding: 6px 14px;
          border: 1px solid #d5dad6;
          border-radius: 10px;
          background: transparent;
          color: #4e5953;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.02em;
          text-transform: uppercase;
          cursor: pointer;
          transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
        }

        .internal-admin-job-filters button:hover,
        .internal-admin-job-filters button.is-active {
          border-color: #075b2b;
          background: #064c2d;
          color: #ffffff;
        }

        .internal-admin-jobs-table-wrap {
          margin-top: 20px;
          border: 1px solid #cfd5d1;
          border-radius: 4px;
          background: #ffffff;
          overflow: hidden;
        }

        .internal-admin-jobs-table {
          overflow-x: auto;
        }

        .internal-admin-jobs-table-row {
          display: grid;
          grid-template-columns: minmax(155px, 1.25fr) minmax(125px, 1fr) minmax(125px, 1fr) minmax(112px, 0.9fr) minmax(110px, 0.95fr) minmax(110px, 0.95fr) 80px;
          min-width: 920px;
          align-items: center;
          column-gap: 18px;
          padding: 15px 14px;
        }

        .internal-admin-jobs-table-heading {
          min-height: 49px;
          padding-top: 13px;
          padding-bottom: 13px;
          background: #fafafa;
          border-bottom: 1px solid #cfd5d1;
          color: #68706c;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }

        .internal-admin-jobs-table-row:not(.internal-admin-jobs-table-heading) {
          min-height: 85px;
          border-bottom: 1px solid #d9ddda;
          color: #4e5953;
          font-size: 12px;
          line-height: 1.35;
        }

        .internal-admin-jobs-table-row:last-child {
          border-bottom: none;
        }

        .internal-admin-jobs-table-row strong {
          color: #2d3330;
          font-weight: 500;
        }

        .internal-admin-jobs-table-row > span,
        .internal-admin-jobs-table-row > strong {
          min-width: 0;
        }

        .internal-admin-job-status {
          display: inline-flex;
          align-items: center;
          min-height: 22px;
          padding: 4px 9px;
          border-radius: 12px;
          font-size: 11px;
          white-space: nowrap;
        }

        .internal-admin-job-status::before {
          content: '';
          width: 9px;
          height: 9px;
          margin-right: 4px;
          border: 1px solid currentColor;
          border-radius: 50%;
        }

        .internal-admin-job-status.pending-review {
          background: #fff1c4;
          color: #9a7625;
        }

        .internal-admin-job-status.published {
          background: #cff9bc;
          color: #3c9843;
        }

        .internal-admin-job-status.rejected {
          background: #ffe0dc;
          color: #ee7666;
        }

        .internal-admin-job-status.changes-requested {
          background: #dbeafe;
          color: #3478bd;
        }

        .internal-admin-job-status.reported {
          background: #ffedd5;
          color: #c56b1a;
        }

        .internal-admin-job-status.closed {
          background: #eeeeee;
          color: #68706c;
        }

        .internal-admin-job-action {
          width: fit-content;
          border: none;
          background: transparent;
          color: #386957;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
        }

        .internal-admin-job-action:hover {
          color: #075b2b;
          text-decoration: underline;
        }

        .internal-admin-jobs-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          min-height: 48px;
          padding: 8px 13px;
          background: #fafafa;
          color: #5e6962;
          font-size: 11px;
        }

        .internal-admin-job-pagination {
          display: flex;
          align-items: center;
          gap: 5px;
        }

        .internal-admin-job-pagination button {
          display: inline-grid;
          place-items: center;
          min-width: 27px;
          height: 28px;
          border: none;
          border-radius: 7px;
          background: transparent;
          color: #53605a;
          font-size: 12px;
          cursor: pointer;
        }

        .internal-admin-job-pagination button.is-active {
          background: #087d3d;
          color: #ffffff;
        }

        .internal-admin-job-pagination button:disabled {
          cursor: default;
          opacity: 0.45;
        }

        .internal-admin-stat-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 24px;
        }

        .internal-admin-stat-card {
          background: #ffffff;
          border: 1px solid var(--ia-line);
          border-radius: 12px;
          padding: 16px 16px 14px;
          min-height: 118px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          box-shadow: 0 1px 3px rgba(27, 38, 18, 0.04);
        }

        .internal-admin-stat-label {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }

        .internal-admin-stat-label span {
          color: #222824;
          font-size: 14px;
          font-weight: 500;
        }

        .internal-admin-stat-label svg { color: #4e5b53; }

        .internal-admin-stat-card strong {
          font-size: 28px;
          letter-spacing: -0.04em;
          color: #191f1d;
          line-height: 1;
        }

        .internal-admin-stat-card small {
          color: #56605a;
          font-size: 12px;
          line-height: 1.35;
          max-width: 170px;
        }

        .internal-admin-stat-card.accent {
          background: #ffffff;
        }

        .internal-admin-stat-card.warning {
          background: #fff2a9;
          border-color: #e0ca62;
        }

        .internal-admin-summary-panel,
        .internal-admin-panel {
          background: #ffffff;
          border: 1px solid var(--ia-line);
            border-radius: 14px;
          box-shadow: 0 1px 3px rgba(19, 31, 25, 0.04);
        }

        .internal-admin-summary-panel {
           padding: 0 14px 14px;
          margin-bottom: 0;
        }

        .internal-admin-summary-row {
          display: grid;
          grid-template-columns: minmax(0, 2fr) minmax(250px, 1fr);
          align-items: start;
          gap: 18px;
          margin-bottom: 18px;
        }

        .internal-admin-panel-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
            padding: 14px 0 12px;
          gap: 12px;
        }

        .internal-admin-panel-header h3 {
          margin: 0;
          font-size: 16px;
          letter-spacing: -0.02em;
        }

        .internal-admin-meta-icons button {
          border: 1px solid var(--ia-line);
          width: 30px;
          height: 30px;
          border-radius: 9px;
          background: transparent;
          color: #5e6b63;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .internal-admin-summary-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
        }

        .internal-admin-summary-card {
          border: 1px solid var(--ia-line);
          background: #f6f7f6;
          border-radius: 14px;
          min-height: 78px;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          text-align: center;
             min-height: 86px;
        }

        .internal-admin-summary-card strong {
          font-size: 27px;
          letter-spacing: -0.06em;
          margin-bottom: 8px;
          line-height: 1;
        }

        .internal-admin-summary-card span {
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: #5d6a61;
          font-weight: 700;
        }

        .internal-admin-summary-card.green {
          background: #edf9f0;
          border-color: #cde5d3;
        }

        .internal-admin-summary-card.green strong { color: #1e8c3c; }

        .internal-admin-summary-card.amber {
          background: #fff4b6;
          border-color: #e8d57c;
        }

        .internal-admin-summary-card.amber strong { color: #b57a00; }

        .internal-admin-summary-card.gray {
          background: #ffffff;
          border-color: #cfd5d1;
        }

        .internal-admin-summary-card.gray strong { color: #4c5d5b; }

        .internal-admin-summary-card.red {
          background: #ffffff;
          border-color: #cfd5d1;
        }

        .internal-admin-summary-card.red strong { color: #d84a4a; }

        .internal-admin-lower-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.8fr) minmax(270px, 0.9fr);
          gap: 18px;
        }

        .internal-admin-panel {
          padding: 0 16px 12px;
        }

        .left-panel {
          align-self: start;
          min-height: 340px;
        }

        .internal-admin-link-button {
          border: none;
          background: transparent;
          color: #1f2343;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-weight: 700;
          cursor: pointer;
          font-size: 13px;
        }

        .internal-admin-table-head,
        .internal-admin-table-row {
          display: grid;
          grid-template-columns: minmax(0, 1.8fr) 112px 104px 92px;
          align-items: center;
          gap: 12px;
        }

        .internal-admin-table-head {
          padding: 10px 0 11px;
          font-size: 10px;
          color: #7c857f;
          text-transform: uppercase;
          letter-spacing: 0.12em;
          border-bottom: 1px solid var(--ia-line);
        }

        .internal-admin-table-row {
          padding: 16px 0;
          border-bottom: 1px solid rgba(227, 231, 224, 0.8);
        }

        .internal-admin-table-row:last-child {
          border-bottom: none;
        }

        .internal-admin-school-cell {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }

        .internal-admin-school-cell strong {
          font-size: 14px;
          color: #1d2322;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .internal-admin-school-cell small,
        .internal-admin-timespan {
          color: #56605a;
          font-size: 12px;
        }

        .internal-admin-status-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 10px;
          font-size: 11px;
          padding: 7px 10px;
          font-weight: 700;
          width: fit-content;
          border: 1px solid transparent;
          text-transform: uppercase;
          letter-spacing: 0.06em;
        }

        .internal-admin-status-pill.pending {
          background: #f1faf2;
          color: #24372b;
          border-color: transparent;
          border-radius: 0;
          padding: 5px 8px;
        }

        .internal-admin-review-btn {
          border: 1px solid #1f2343;
          background: #ffffff;
          color: #1f2343;
          padding: 8px 15px;
          border-radius: 8px;
          font-weight: 500;
          width: fit-content;
          cursor: pointer;
        }

        .internal-admin-side-column {
          display: flex;
          flex-direction: column;
          gap: 18px;
          min-width: 0;
          width: 100%;
        }

        .internal-admin-quick-stats {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }

        .internal-admin-quick-stat {
          min-height: 94px;
          border: 1px solid #cfd5d1;
          border-radius: 12px;
          background: #ffffff;
          padding: 12px 14px;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 5px;
          color: #a6ada8;
        }

        .internal-admin-quick-stat strong {
          color: #252a27;
          font-size: 24px;
          font-weight: 500;
          margin-top: 1px;
        }

        .internal-admin-quick-stat span {
          color: #a6ada8;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
        }

        .right-panel {
          padding-bottom: 14px;
          min-height: 0;
          align-self: start;
          width: 100%;
          position: relative;
          top: -38px;
        }

        .internal-admin-activity-list {
          display: flex;
          flex-direction: column;
          gap: 0;
          padding-top: 2px;
        }

        .internal-admin-activity-item {
          display: grid;
          grid-template-columns: 28px minmax(0, 1fr);
          gap: 10px;
          align-items: flex-start;
          border-radius: 0;
          padding: 10px 4px;
          border: none;
          border-top: 1px solid var(--ia-line);
          background: #ffffff;
        }

        .internal-admin-activity-item strong {
          display: block;
          font-size: 12px;
          color: #1d2322;
          line-height: 1.35;
          margin-top: 2px;
        }

        .internal-admin-activity-item small {
          display: block;
          font-size: 11px;
          color: #252a27;
          margin-top: 2px;
        }

        .internal-admin-activity-item time {
          display: block;
          font-size: 10px;
          color: #b1b7b3;
          padding-top: 4px;
        }

        .internal-admin-activity-icon {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: #eaf3ef;
          color: #2d7d4a;
          margin-top: 1px;
        }

        .internal-admin-activity-item.notice .internal-admin-activity-icon {
          background: #fef1d6;
          color: #b77d00;
        }

        .internal-admin-activity-item.info .internal-admin-activity-icon {
          background: #e9f0ff;
          color: #3756c3;
        }

        .internal-admin-activity-item.muted .internal-admin-activity-icon {
          background: #eef1f0;
          color: #586662;
        }

        @media (max-width: 1120px) {
          .internal-admin-stat-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .internal-admin-summary-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .internal-admin-lower-grid {
            grid-template-columns: 1fr;
          }

          .internal-admin-summary-row {
            grid-template-columns: minmax(0, 1fr) minmax(230px, 0.7fr);
          }
        }

        @media (max-width: 860px) {
          .internal-admin-frame {
            display: block;
          }

          .internal-admin-sidebar {
            display: none;
          }

          .internal-admin-main {
            margin-left: 0;
          }

          .internal-admin-content {
            padding: 20px 16px 28px;
          }

          .internal-admin-header {
            left: 0;
            padding: 0 16px;
            height: 74px;
          }

          .internal-admin-header-tools {
            width: 100%;
            justify-content: flex-end;
            gap: 10px;
          }

          .internal-admin-content {
            padding-top: 101px;
          }

          .internal-admin-audit-heading { align-items: flex-start; flex-direction: column; }
          .internal-admin-audit-summary { grid-template-columns: 1fr; }
          .internal-admin-audit-toolbar { align-items: stretch; flex-direction: column; }
          .internal-admin-audit-search { width: 100%; }
          .internal-admin-audit-page-label { align-self: flex-end; }
          .internal-admin-audit-details { grid-template-columns: 1fr; }
          .internal-admin-audit-detail-item.is-description,
          .internal-admin-audit-detail-item.is-json { grid-column: auto; }
          .internal-admin-audit-footer { align-items: flex-start; flex-direction: column; }

          .internal-admin-stat-grid,
          .internal-admin-summary-grid,
          .internal-admin-summary-row {
            grid-template-columns: 1fr;
          }

          .internal-admin-table-head {
            display: none;
          }

          .internal-admin-table-row {
            grid-template-columns: 1fr;
            gap: 10px;
            padding: 14px 0 18px;
          }

          .internal-admin-jobs-table-wrap {
            margin-top: 14px;
          }

          .internal-admin-school-toolbar {
            align-items: flex-start;
            flex-direction: column;
          }

          .internal-admin-school-filters {
            width: 100%;
            overflow-x: auto;
            flex-wrap: nowrap;
            padding-bottom: 2px;
          }

          .internal-admin-school-filters button {
            flex: 0 0 auto;
          }

          .internal-admin-school-filter-button {
            align-self: flex-end;
          }

          .internal-admin-school-profile-header,
          .internal-admin-school-profile-header-actions { align-items: flex-start; }
          .internal-admin-school-profile-header { flex-direction: column; }
          .internal-admin-school-profile-header-actions { width: 100%; justify-content: space-between; }
          .internal-admin-school-stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .internal-admin-school-info-grid { grid-template-columns: 1fr; gap: 16px; }
          .internal-admin-school-jobs-heading, .internal-admin-school-job-row { min-width: 520px; }
          .internal-admin-teachers-toolbar { align-items: stretch; flex-direction: column; }
          .internal-admin-teachers-toolbar .internal-admin-school-filters { overflow-x: auto; }
          .internal-admin-teacher-profile-header { align-items: flex-start; flex-wrap: wrap; }
          .internal-admin-teacher-profile-header .internal-admin-school-status { margin-left: 0; }
          .internal-admin-teacher-profile-grid { grid-template-columns: 1fr; }

          .internal-admin-schools-footer {
            align-items: flex-start;
            flex-direction: column;
            gap: 8px;
          }

          .internal-admin-jobs-footer {
            align-items: flex-start;
            flex-direction: column;
            gap: 8px;
          }

          .internal-admin-review-toolbar,
          .internal-admin-review-title {
            align-items: flex-start;
          }

          .internal-admin-review-toolbar {
            flex-direction: column;
          }

          .internal-admin-review-actions {
            width: 100%;
          }

          .internal-admin-review-actions button {
            flex: 1;
          }

          .internal-admin-review-layout,
          .internal-admin-review-two-column {
            grid-template-columns: 1fr;
          }

          .internal-admin-job-summary-details,
          .internal-admin-application-details {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .internal-admin-review-btn,
          .internal-admin-status-pill {
            width: fit-content;
          }

          .internal-admin-add-admin-header-row { align-items: flex-start; flex-direction: column; }
          .internal-admin-add-admin-steps { grid-template-columns: 1fr; padding: 10px; }
          .internal-admin-add-admin-step { min-height: 48px; }
          .internal-admin-add-admin-step-line { display: none; }
          .internal-admin-add-admin-card { padding: 18px 16px; }
          .internal-admin-add-admin-field-group { grid-template-columns: 1fr; }
          .internal-admin-add-admin-field-group .internal-admin-add-admin-field:last-child { grid-column: auto; }
          .internal-admin-module-permissions-heading { align-items: flex-start; flex-direction: column; }
          .internal-admin-module-permission-header { grid-template-columns: 20px 26px minmax(0, 1fr) 24px; gap: 8px; padding: 10px; }
          .internal-admin-module-permission-count { grid-column: 3; grid-row: 2; }
          .internal-admin-module-permission-toggle { grid-column: 4; grid-row: 1 / span 2; }
          .internal-admin-module-permission-title small { line-height: 1.35; }
          .internal-admin-module-permission-actions { grid-template-columns: 1fr; padding: 12px; }
          .internal-admin-add-admin-footer-actions { align-items: flex-start; flex-wrap: wrap; }
          .internal-admin-add-admin-footer-right { width: 100%; justify-content: flex-end; flex-wrap: wrap; }
          .internal-admin-add-admin-secondary,
          .internal-admin-add-admin-continue { flex: 1; }
          .internal-admin-admin-success-modal { padding: 30px 18px 20px; }
        }
      `}</style>
    </div>
  );
}
