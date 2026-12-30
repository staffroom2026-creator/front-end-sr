import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AdminFrame from '../components/internalAdmin/AdminFrame';
import useDashboardHistory from '../hooks/useDashboardHistory';
import AdminOverview from '../components/internalAdmin/AdminOverview';
import AdminJobs from '../components/internalAdmin/AdminJobs';
import AdminJobDetails from '../components/internalAdmin/AdminJobDetails';
import { useAuth } from '../context/authContext.js';
import { apiErrorMessage } from '../services/api';
import { internalAdminService } from '../services/internalAdminService';
import InternalAdminSettings from './InternalAdminSettings';
import AdminSchools from '../components/internalAdmin/AdminSchools';
import AdminSchoolProfile from '../components/internalAdmin/AdminSchoolProfile';
import AdminTeachers from '../components/internalAdmin/AdminTeachers';
import AdminTeacherProfile from '../components/internalAdmin/AdminTeacherProfile';
import ManagedRecruitmentPanel from '../components/ManagedRecruitmentPanel';
import { ProcessAuditPanel, ProcessReversalPanel } from '../components/AdminProcessPanels';
import { flushObservations } from '../services/processObservations';
import { api as processApi } from '../services/api';
import InternalRoleManager from '../components/InternalRoleManager';
import { managedRecruitment } from '../services/managedRecruitmentService';
import {
  FiBell,
  FiBriefcase,
  FiCheckCircle,
  FiChevronRight,
  FiClipboard,
  FiGrid,
  FiSettings,
  FiShield,
  FiUser,
  FiUsers,
  FiBarChart2,
  FiArrowLeft,
  FiCheck,
  FiMail,
  FiUserCheck,
  FiX,
  FiSearch,
  FiRefreshCw,
  FiActivity,
  FiChevronDown,
} from 'react-icons/fi';

const auditLogNavItem = ['audit-log', 'Audit Log', FiClipboard];
const navItems = [
  ['overview', 'Dashboard', FiGrid],
  ['jobs', 'Jobs', FiBriefcase],
  ['managed-recruitment', 'Managed Opportunities', FiBriefcase],
  ['verification', 'Schools', FiShield],
  ['teachers', 'Teachers', FiUsers],
  ['admin-management', 'Admin Management', FiUserCheck],
  ['role-management', 'Roles & Permissions', FiShield],
  ['reports', 'Reports', FiClipboard],
  ['notifications', 'Notifications', FiBell],
  ['settings', 'Settings', FiSettings],
  auditLogNavItem,
  ['process-reversal', 'Process Reversal', FiRefreshCw],
];

const operationsNav = [
  ['overview', 'Overview', FiGrid],
  ['verification', 'Schools', FiShield],
  ['teachers', 'Teachers', FiUsers],
  ['reports', 'Reports', FiClipboard],
  ['notifications', 'Notifications', FiBell],
  ['settings', 'Settings', FiSettings],
  auditLogNavItem,
];
const isOperationsAdmin = (access, role = access?.admin_role) => !access?.is_super_admin && role === 'Operations Admin';
const operationsSection = { jobs: 'overview', 'managed-recruitment': 'verification' };

// "verification" is the existing Schools route. Its API requires schools.view.
const staffNav = [
  ['overview', 'Overview', FiGrid],
  ['verification', 'Schools', FiShield],
  ['teachers', 'Teachers', FiUsers],
  ['jobs', 'Jobs', FiBriefcase],
  ['reports', 'Reports', FiClipboard],
  ['notifications', 'Notifications', FiBell],
  ['settings', 'Settings', FiSettings],
];
// Support retains read-only audit history under reports.view.
const supportNav = [...staffNav, auditLogNavItem];

const JOBS_PER_PAGE = 5;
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
  { key: 'users', module: 'Users (Teachers & Schools)', description: 'Core identity registries and credential records' },
  { key: 'schools', module: 'Schools Directory', description: 'Accredited campuses, staffing allotments, and contacts' },
  { key: 'jobs', module: 'Jobs & Postings', description: 'Open vacancies, compensation bands, and listing states' },
  { key: 'applications', module: 'Applications Pipeline', description: 'Teacher applications, interviews, and offer tracking' },
  { key: 'verification', module: 'Verification Requests', description: 'TRCN licensing and background screening checks' },
  { key: 'reports', module: 'Reports & Moderation', description: 'Aggregated platform statistics and flagged content mediation' },
  { key: 'admins', module: 'Internal Admins', description: 'Internal staff profiles and role assignments' },
  { key: 'guest_access', module: 'Guest Access', description: 'Issue or revoke secure school recruitment sessions' },
  { key: 'settings', module: 'Platform Settings', description: 'System flags, payment workflows, API configurations' },
];

// Legacy invitations store a matrix, but authorization is based on these fixed
// roles. Only the newer API enforces per-invitation restrictions.
const legacyInviteRoles = [
  ['Operations Admin', ['users', 'schools', 'jobs', 'applications', 'reports']],
  ['Verification Admin', ['users', 'schools', 'jobs', 'applications', 'verification']],
  ['Support Admin', ['users', 'schools', 'applications', 'reports']],
].map(([name, modules]) => ({
  role_name: name,
  permissions: Object.fromEntries(modules.map(key => [key, { view: true, edit: true }])),
}));

const blankInvitation = { firstName: '', lastName: '', email: '', role: '', permissions: null };


// Older servers enforce each module's permission on its own GET. A rejected
// module must not discard the other authorized responses or reveal its tab.
async function readSections(requests, legacy) {
  const results = await Promise.allSettled(requests);
  let error = '';
  const responses = results.map(result => {
    if (result.status === 'fulfilled') {
      if (result.value === null) return null;
      const data = result.value?.data;
      if (data && typeof data === 'object' && data.success !== false) return result.value;
      error ||= data?.message || 'Unable to load a dashboard section.';
    } else if (!legacy || ![403, 404].includes(result.reason?.response?.status)) {
      error ||= apiErrorMessage(result.reason, 'Unable to load a dashboard section.');
    }
    return null;
  });
  return { responses, error };
}

const detailTabs = { 'job-review': 'jobs', 'school-profile': 'verification', 'teacher-profile': 'teachers' };
const defaultSections = { jobs: 'All', verification: 'All Schools', teachers: 'All Teachers', 'admin-management': 'All Statuses' };
const adminRowKey = admin => admin.invitation_id != null
  ? `invitation-${admin.invitation_id}`
  : `admin-${admin.admin_id ?? admin.email}`;

export default function InternalAdminDashboard() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [justActivated] = useState(() => location.state?.justActivated === true);
  useEffect(() => {
    if (location.state?.justActivated) navigate(location.pathname, { replace: true });
  }, [location, navigate]);

  const [chosenTab, setActiveTab] = useState(null);
  const [overview, setOverview] = useState({});
  const [access, setAccess] = useState(null);
  const [accessError, setAccessError] = useState('');
  const [accessAttempt, setAccessAttempt] = useState(0);
  const [legacyViews, setLegacyViews] = useState({});
  const dashboardRequest = useRef(0);
  const [roles, setRoles] = useState([]);
  const [createSchoolFirst, setCreateSchoolFirst] = useState(false);
  const [reversalId,setReversalId]=useState('');
  const adminRole = access?.legacy ? overview.admin_role || user?.admin_role : access?.admin_role;
  const isVerification = !access?.is_super_admin && adminRole === 'Verification Admin';
  const isSupport = !access?.is_super_admin && (adminRole === 'Support Admin' || adminRole === 'Customer Support Admin');
  const roleNav = isVerification ? staffNav : isSupport ? supportNav : null;
  const can = useCallback((module, action = 'view') => !!access?.permissions?.[module]?.[action], [access]);
  const canTab = useCallback(key => {
    if (!access) return false;
    if (roleNav) {
      // Apply the same rules to restored history entries and nested profiles.
      if (key === 'managed-recruitment') return can('schools') && can('schools', 'create');
      const parent = detailTabs[key] ?? key;
      if (!roleNav.some(([tab]) => tab === parent)) return false;
      if (access.legacy && parent === 'audit-log') return !!legacyViews.reports && !!legacyViews['audit-log'];
      return access.legacy ? parent === 'overview' || !!legacyViews[parent] : can(tabScope[parent]);
    }
    if (!access.legacy && key === 'overview') return can('users');
    if (access.legacy) return key === 'overview' || !!legacyViews[detailTabs[key] ?? key];
    if (['admin-management', 'add-admin', 'role-management', 'process-reversal'].includes(key)) return access.is_super_admin;
    return can(tabScope[key]);
  }, [access, can, roleNav, legacyViews]);
  useEffect(()=>{
    if(!access||access.legacy)return;
    const flush=()=>flushObservations(processApi);
    flush();
    window.addEventListener('online',flush);
    const interval=setInterval(flush,15000);
    return()=>{window.removeEventListener('online',flush);clearInterval(interval);};
  },[access]);
  const inviteRoles = access?.legacy ? legacyInviteRoles : roles.filter(role => role.role_name !== 'Super Admin');

  useEffect(() => {
    let live = true;
    let checking = false;
    const refresh = async () => {
      if (checking) return;
      checking = true;
      try {
        const { overview: legacyOverview, ...next } = await internalAdminService.getAccess();
        if (!live) return;
        if (legacyOverview) setOverview(legacyOverview);
        setAccess(old => JSON.stringify(old) === JSON.stringify(next) ? old : next);
        setAccessError('');
      } catch (error) {
        if (!live) return;
        setAccess(null);
        setOverview({});
        setLegacyViews({});
        setAccessError(error.response?.status === 403
          ? 'This account does not have access to the internal admin dashboard.'
          : 'Unable to verify administrator access. Please try again.');
      } finally {
        checking = false;
      }
    };
    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [accessAttempt]);

  useEffect(() => {
    if (!access?.is_super_admin) return;
    let live = true;
    managedRecruitment.roles().then(response => {
      if (live) setRoles((response.data?.data ?? response.data)?.roles || []);
    }).catch(() => {
      if (live) setRoles([]);
    });
    return () => { live = false; };
  }, [access?.is_super_admin]);
  const isOperations = isOperationsAdmin(access, adminRole);
  const canReadOverview = !access?.legacy && canTab('overview');
  const canReadAdmins = access?.legacy ? !roleNav : access?.is_super_admin === true;
  // Overview links to Jobs. Keep direct navigation for restricted accounts
  // that can view jobs but cannot open Overview.
  const useOperationsNav = isOperations && canTab('overview');
  const sidebar = roleNav ?? (useOperationsNav ? operationsNav : navItems);
  const visibleNav = sidebar.filter(([key]) => canTab(key));
  // Permission discovery (including the legacy API) must not add history entries.
  const firstTab = visibleNav[0]?.[0] || 'no-access';
  const requestedTab = chosenTab ?? firstTab;
  const activeTab = canTab(requestedTab) ? requestedTab : firstTab;
  const sectionTab = detailTabs[activeTab] || (activeTab === 'add-admin' ? 'admin-management' : activeTab);
  const currentSection = useOperationsNav ? operationsSection[sectionTab] || sectionTab
    : roleNav && sectionTab === 'managed-recruitment' ? 'verification' : sectionTab;
  const [activeJobFilter, setActiveJobFilter] = useState(defaultSections.jobs);
  const [activeJobPage, setActiveJobPage] = useState(1);
  const [selectedJob, setSelectedJob] = useState(null);
  const [jobOrigin, setJobOrigin] = useState('jobs');
  const [schoolQuery, setSchoolQuery] = useState({ filter: defaultSections.verification, search: '', location: '', page: 1 });
  const [selectedSchool, setSelectedSchool] = useState(null);
  const [teacherQuery, setTeacherQuery] = useState({ filter: defaultSections.teachers, search: '', page: 1 });
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [adminRows, setAdminRows] = useState([]);
  const [adminSummaryState,setAdminSummaryState]=useState({status:'loading',data:null});
  const [adminSearch, setAdminSearch] = useState('');
  const [adminRoleFilter, setAdminRoleFilter] = useState('All Roles');
  const [adminStatusFilter, setAdminStatusFilter] = useState(defaultSections['admin-management']);
  const [adminTimeFilter, setAdminTimeFilter] = useState('Any time');
  const [adminPage, setAdminPage] = useState(1);
  const [checkedAdmins, setCheckedAdmins] = useState([]);
  const [selectedAdmin, setSelectedAdmin] = useState(null);
  const [adminInviteSuccess, setAdminInviteSuccess] = useState(null);
  const [isSendingAdminInvite, setIsSendingAdminInvite] = useState(false);
  const [expandedPermissionModules, setExpandedPermissionModules] = useState({ jobs: true });
  const [inviteSuccess, setInviteSuccess] = useState(null);
  const [isInviteSuccessClosing, setIsInviteSuccessClosing] = useState(false);
  const [addAdminStep, setAddAdminStep] = useState(1);
  const [addAdminForm, setAddAdminForm] = useState(blankInvitation);
  const addAdminHeading = useRef(null);

  useEffect(() => {
    if (activeTab === 'add-admin') {
      window.scrollTo(0, 0);
      addAdminHeading.current?.focus({ preventScroll: true });
    }
  }, [activeTab, addAdminStep]);

  const [jobs, setJobs] = useState([]);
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
  const [pagination, setPagination] = useState({ jobs: {}, admins: {} });
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');

  const parentTab = detailTabs[requestedTab] ?? requestedTab;
  const section = {
    jobs: activeJobFilter,
    teachers: teacherQuery.filter,
    verification: schoolQuery.filter,
    'admin-management': adminStatusFilter,
  }[parentTab];
  const record = {
    'job-review': selectedJob,
    'teacher-profile': selectedTeacher,
    'school-profile': selectedSchool,
  }[requestedTab];
  useDashboardHistory({
    ready: Boolean(access),
    initialTab: { activeTab: firstTab, section: defaultSections[firstTab] },
    tab: { activeTab: parentTab, section },
    detailKey: record ? [requestedTab, record.job_id ?? record.teacher_id ?? record.user_id ?? record.school_id ?? record.id]
      : requestedTab === 'managed-recruitment' && createSchoolFirst ? 'create-school' : null,
    details: { requestedTab, record, jobOrigin, createSchoolFirst },
    restore(tab, saved) {
      const next = saved?.record ? saved.requestedTab : tab.activeTab;
      setActiveTab(next);
      setSelectedJob(next === 'job-review' ? saved?.record : null);
      setSelectedTeacher(next === 'teacher-profile' ? saved?.record : null);
      setSelectedSchool(next === 'school-profile' ? saved?.record : null);
      setJobOrigin(saved?.jobOrigin || 'jobs');
      setCreateSchoolFirst(Boolean(saved?.createSchoolFirst));
      setSelectedAdmin(null);
      if (tab.activeTab === 'jobs' && tab.section !== activeJobFilter) {
        setActiveJobFilter(tab.section);
        setActiveJobPage(1);
      } else if (tab.activeTab === 'teachers' && tab.section !== teacherQuery.filter) {
        setTeacherQuery(current => ({ ...current, filter: tab.section, page: 1 }));
      } else if (tab.activeTab === 'verification' && tab.section !== schoolQuery.filter) {
        setSchoolQuery(current => ({ ...current, filter: tab.section, page: 1 }));
      } else if (tab.activeTab === 'admin-management' && tab.section !== adminStatusFilter) {
        setAdminStatusFilter(tab.section);
        setAdminPage(1);
      }
    },
  });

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
    title: job.title || job.job_title || job.role || 'Untitled job',
    school: job.school_name || job.school || 'Unknown school',
    location: job.location || [job.city, job.state].filter(Boolean).join(', ') || 'Not provided',
    status: job.status === 'draft' ? 'Pending Review' : displayStatus(job.status),
    submitted: job.submitted_at || job.created_at || 'Not available',
    updated: job.updated_at || 'Not available',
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
    const request = ++dashboardRequest.current;
    if (!access) return;
    setIsLoading(true);
    setLoadError('');
    if(canReadAdmins)setAdminSummaryState({status:'loading',data:null});
    else setAdminSummaryState({status:'unavailable',data:null});
    try {
      const { responses, error } = await readSections([
        canReadOverview ? internalAdminService.getOverview() : null,
        access.legacy || can('jobs') ? internalAdminService.getJobs({ status: activeJobFilter === 'All' ? undefined : activeJobFilter.toLowerCase().replace(/ /g, '_'), page: activeJobPage, per_page: JOBS_PER_PAGE }) : null,
        access.legacy ? internalAdminService.getSchools({ page: 1, per_page: 1 }) : null,
        access.legacy ? internalAdminService.getTeachers({ page: 1, per_page: 1 }) : null,
        canReadAdmins ? internalAdminService.getAdmins({ search: adminSearch || undefined, role: adminRoleFilter === 'All Roles' ? undefined : adminRoleFilter, status: adminStatusFilter === 'All Statuses' ? undefined : adminStatusFilter, time: adminTimeFilter==='Recent'?'recent':undefined, include_invitations: !access.legacy, page: adminPage, per_page: 10 }) : null,
        canReadAdmins && access.legacy ? internalAdminService.getInvitations({ page: adminPage, per_page: 10 }) : null,
      ], access.legacy);
      if (request !== dashboardRequest.current) return;
      const [overviewResponse, jobsResponse, schoolsResponse, teachersResponse, adminsResponse, invitationsResponse] = responses;
      setLoadError(error);
      const adminsPayload = unwrap(adminsResponse);
      if (access.legacy) {
        const canInvite = adminsResponse && await internalAdminService
          .canInviteOnLegacyApi(user?.user_id, adminsPayload).catch(() => false);
        if (request !== dashboardRequest.current) return;
        setLegacyViews(previous => ({
          ...previous, jobs: !!jobsResponse, verification: !!schoolsResponse,
          teachers: !!teachersResponse, 'admin-management': !!adminsResponse, 'add-admin': !!canInvite,
        }));
      }
      const jobsPayload = unwrap(jobsResponse);
      let invitationsPayload = unwrap(invitationsResponse);
      if(canReadAdmins&&!access.legacy&&!Array.isArray(adminsPayload.roster)&&adminsResponse){
        // An older API can still render its directory; totals are never inferred from a page.
        try{invitationsPayload=unwrap(await internalAdminService.getInvitations());}catch{invitationsPayload={};}
        if(request!==dashboardRequest.current)return;
      }
      if (overviewResponse) setOverview(unwrap(overviewResponse));
      else if (!access.legacy) setOverview({});
      setJobs(collection(jobsPayload, ['jobs', 'items']).map(normalizeJob));
      const summary=adminsPayload.summary;
      const summaryKeys=['total_admins','active_admins','pending_invitations','suspended_admins'];
      const validSummary=!!summary&&summaryKeys.every(key=>Number.isSafeInteger(summary[key])&&summary[key]>=0)
        && summary.total_admins===summary.active_admins+summary.pending_invitations+summary.suspended_admins;
      setAdminSummaryState({status:validSummary?'ready':canReadAdmins&&!adminsResponse?'error':'unavailable',data:validSummary?summary:null});
      const combined=Array.isArray(adminsPayload.roster);
      if(combined)setAdminRows(adminsPayload.roster.map(row=>row.record_type==='invitation'?normalizeInvitation(row):normalizeAdmin(row)));
      else {
        const nextAdmins=collection(adminsPayload,['admins','items']).map(normalizeAdmin);
        const nextInvitations=collection(invitationsPayload,['invitations','items'])
          .filter(invitation=>{
            if(invitation.status!=='pending')return false;
            if(!invitation.expires_at)return true;
            const expiration=String(invitation.expires_at).replace(' ','T');
            return Date.parse(/(?:Z|[+-]\d\d:\d\d)$/.test(expiration)?expiration:expiration+'Z')>Date.now();
          })
          .map(normalizeInvitation);
        setAdminRows([...nextInvitations,...nextAdmins]);
      }
      const adminPagination=pageData(adminsPayload);
      setPagination({jobs:pageData(jobsPayload),admins:{...adminPagination,combined}});
      if(combined&&Number(adminPagination.current_page)>0&&Number(adminPagination.current_page)!==adminPage)setAdminPage(Number(adminPagination.current_page));
    } catch (error) {
      if (request === dashboardRequest.current) {setLoadError(apiErrorMessage(error, 'Unable to load internal admin data.'));if(canReadAdmins)setAdminSummaryState({status:'error',data:null});}
    } finally {
      if (request === dashboardRequest.current) setIsLoading(false);
    }
  }, [access, can, canReadAdmins, canReadOverview, user?.user_id, activeJobFilter, activeJobPage, adminSearch, adminRoleFilter, adminStatusFilter, adminTimeFilter, adminPage, normalizeJob, normalizeAdmin]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);
  useEffect(()=>{
    if(activeTab!=='admin-management'||!canReadAdmins)return;
    const refresh=()=>{if(document.visibilityState==='visible')void loadDashboardData();};
    window.addEventListener('focus',refresh);
    const timer=setInterval(refresh,30000);
    return()=>{window.removeEventListener('focus',refresh);clearInterval(timer);};
  },[activeTab,canReadAdmins,loadDashboardData]);

  useEffect(() => {
    if (!access) return;
    let live = true;
    readSections([
      access.legacy || can('reports') ? internalAdminService.getReports({ page: 1, per_page: 20 }) : null,
      access.legacy || can('users') ? internalAdminService.getNotifications({ page: 1, per_page: 20 }) : null,
      access.legacy || can('settings') ? internalAdminService.getSettings() : null,
    ], access.legacy).then(({ responses, error }) => {
      if (!live) return;
      const [reportsResponse, notificationsResponse, settingsResponse] = responses;
      if (error) setActionError(error);
      if (access.legacy) {
        setLegacyViews(previous => ({
          ...previous, reports: !!reportsResponse, notifications: !!notificationsResponse, settings: !!settingsResponse,
        }));
      }
      setReports(collection(unwrap(reportsResponse), ['reports', 'items']));
      setNotifications(collection(unwrap(notificationsResponse), ['notifications', 'items']));
      setSettings(collection(unwrap(settingsResponse), ['settings', 'items']));
    });
    return () => { live = false; };
  }, [access, can]);

  const canReadAudit = !isVerification && (access?.legacy ? legacyViews.reports : can('reports'));
  useEffect(() => {
    if (!canReadAudit) {
      setAuditLog([]);
      setAuditLoading(false);
      return;
    }
    let isCurrentRequest = true;
    const loadAuditLog = async () => {
      setAuditLoading(true);
      setAuditError('');
      try {
        const response = await internalAdminService.getAuditLog({ page: auditPage, per_page: AUDIT_LOG_PER_PAGE });
        const payload = unwrap(response);
        if (isCurrentRequest && access.legacy) {
          setLegacyViews(previous => ({ ...previous, 'audit-log': response.data?.success !== false }));
        }
        if (isCurrentRequest) {
          setAuditLog(collection(payload, ['audit_log', 'audit', 'items']));
          setAuditPagination(pageData(payload));
        }
      } catch (error) {
        if (!isCurrentRequest) return;
        if (access.legacy && [403, 404].includes(error.response?.status)) {
          setLegacyViews(previous => ({ ...previous, 'audit-log': false }));
          setAuditLog([]);
        }
        setAuditError(apiErrorMessage(error, 'Unable to load audit records.'));
      } finally {
        if (isCurrentRequest) setAuditLoading(false);
      }
    };
    loadAuditLog();
    return () => { isCurrentRequest = false; };
  }, [access, auditPage, auditRefreshKey, canReadAudit]);

  const runAction = async (action, successMessage) => {
    setActionError('');
    try {
      await action();
      setInviteSuccess({ title: 'Action completed', message: successMessage });
      await loadDashboardData();
      return true;
    } catch (error) {
      setActionError(apiErrorMessage(error, 'The action could not be completed.'));
      return false;
    }
  };

  const markRead = async (id) => {
    const saved = await runAction(
      () => id == null ? internalAdminService.markAllNotificationsRead() : internalAdminService.markNotificationRead(id),
      'Notifications marked as read.',
    );
    if (saved) {
      setNotifications(items => items.map(item =>
        id == null || (item.notification_id || item.id) === id ? { ...item, is_read: 1 } : item
      ));
    }
  };

  const moderateJob = async (jobId, status, notes) => {
    const response = await internalAdminService.updateJobStatus(jobId, {
      status,
      internal_note: notes || `Job ${status} by internal admin.`,
    });
    if (response.data?.success === false) throw new Error(response.data.message || 'Unable to update this job.');
    setSelectedJob(current => current?.job_id === jobId
      ? { ...current, status: displayStatus(status), internal_review_note: notes }
      : current);
    void loadDashboardData();
    if (access.legacy) {
      internalAdminService.getOverview().then(response => setOverview(unwrap(response)))
        .catch(error => setLoadError(apiErrorMessage(error, 'Unable to refresh the dashboard.')));
    }
  };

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
    if (!canTab('add-admin') || !isStepOneValid || !selectedRole || isSendingAdminInvite || adminInviteSuccess) return;
    setActionError('');
    setIsSendingAdminInvite(true);
    try {
      const response = await internalAdminService.createInvitation({
        first_name: addAdminForm.firstName.trim(),
        last_name: addAdminForm.lastName.trim(),
        email: addAdminForm.email.trim(),
        admin_role: selectedRole.role_name,
        permissions: selectedRoleMatrix,
      });
      const result = unwrap(response);
      if (response.data?.success === false || !result.invitation_id) {
        throw new Error(response.data?.message || 'Unable to confirm the invitation was created.');
      }
      setAdminInviteSuccess({
        name: `${addAdminForm.firstName} ${addAdminForm.lastName}`.trim(),
        email: addAdminForm.email.trim(),
        role: selectedRole.role_name,
        delivery: result.delivery,
      });
      void loadDashboardData();
    } catch (error) {
      setActionError(apiErrorMessage(error, 'The administrator invitation could not be sent.'));
    } finally {
      setIsSendingAdminInvite(false);
    }
  };

  const activeTabLabel = visibleNav.find(([key]) => key === activeTab)?.[1] || 'Dashboard';
  const adminPageSize = Number(pagination.admins.per_page||10);
  const filteredAdmins = adminRows;
  const adminSummary=adminSummaryState.data;
  const pendingInvitationCount=adminSummary?.pending_invitations;
  const adminCards=[
    ['Total Admins','total_admins','',FiUsers,'Current roster, including invitations'],
    ['Active Admins','active_admins','active',FiCheckCircle,'Active accounts and admin roles'],
    ['Pending Invitations','pending_invitations','pending',FiMail,'Awaiting activation'],
    ['Suspended Admins','suspended_admins','suspended',FiX,'Suspended access'],
  ];
  const rosterStart=filteredAdmins.length?(Number(pagination.admins.current_page||adminPage)-1)*adminPageSize+1:0;
  const rosterEnd=filteredAdmins.length?rosterStart+filteredAdmins.length-1:0;
  const isStepOneValid = addAdminForm.firstName.trim() && addAdminForm.lastName.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addAdminForm.email.trim());
  const resetAddAdminFlow = () => {
    setAddAdminStep(1);
    setAdminInviteSuccess(null);
    setActionError('');
    setExpandedPermissionModules({ jobs: true });
    setAddAdminForm(blankInvitation);
  };
  const returnToAdmins = () => {
    resetAddAdminFlow();
    setAdminPage(1);
    setAdminStatusFilter('All Statuses');
    setAdminRoleFilter('All Roles');
    setAdminSearch('');
    setActiveTab('admin-management');
  };
  const selectedRole = addAdminForm.role
    ? inviteRoles.find(role => role.role_name === addAdminForm.role)
    : inviteRoles.find(role => role.role_name === 'Operations Admin') || inviteRoles[0];
  const rolePermissions = selectedRole?.permissions || {};
  const inviteModules = adminPermissionMatrix.filter(module =>
    module.key !== 'admins' && adminPermissionActions.some(action => rolePermissions[module.key]?.[action] === true)
  );
  const selectedRoleMatrix = Object.fromEntries(inviteModules.map(({ key }) => [
    key, Object.fromEntries(adminPermissionActions.map(action => [
      action, rolePermissions[key]?.[action] === true && (access?.legacy || (addAdminForm.permissions?.[key]?.[action] ?? true)),
    ])),
  ]));
  const updatePermissions = (enabled, moduleKey, actionKey) => {
    if (access.legacy) return;
    const matrix = Object.fromEntries(inviteModules.map(({ key }) => [
      key, Object.fromEntries(adminPermissionActions.map(action => {
        const matches = (!moduleKey || key === moduleKey) && (!actionKey || action === actionKey);
        return [action, matches ? enabled && !!rolePermissions[key][action] : selectedRoleMatrix[key][action]];
      })),
    ]));
    setAddAdminForm(current => ({ ...current, permissions: matrix }));
  };
  const selectedAdminPermissionCount = Object.values(selectedRoleMatrix).flatMap(Object.values).filter(Boolean).length;
  const totalAdminPermissionCount = inviteModules.reduce((sum, { key }) =>
    sum + adminPermissionActions.filter(action => rolePermissions[key][action] === true).length, 0);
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
  const checkedCount = visibleAdmins.filter(admin => checkedAdmins.includes(adminRowKey(admin))).length;
  const hasUnread = notifications.some(item => !Number(item.is_read) && !item.read_at);
  const hasReports = Number(overview.quick_stats?.new_reports) > 0 || reports.some(report => report.status === 'new');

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

  const showJobs = (filter) => {
    setActiveJobFilter(filter);
    setActiveJobPage(1);
    setActiveTab('jobs');
  };


  const openJobReview = async (job) => {
    setActionError('');
    try {
      const response = await internalAdminService.getJob(job.job_id || job.id);
      if (response.data?.success === false) throw new Error(response.data.message || 'Unable to load job details.');
      const payload = unwrap(response);
      const details = payload.job || payload;
      const school = payload.school_profile || (typeof payload.school === 'object' && payload.school);
      setSelectedJob(normalizeJob({
        ...job, ...details,
        school_name: details.school_name || school?.school_name || school?.name || job.school_name,
        school_id: details.school_id || school?.school_id || job.school_id,
        school_profile: school || details.school_profile,
      }));
      setJobOrigin(activeTab);
      setActiveTab('job-review');
    } catch (error) {
      setActionError(apiErrorMessage(error, 'Unable to load job details.'));
    }
  };

  return (
    <div className="internal-admin-shell">
      <AdminFrame
        user={user}
        role={adminRole}
        navItems={visibleNav}
        activeTab={activeTab}
        currentSection={currentSection}
        onNavigate={key => { if (key !== activeTab) setActiveTab(key); }}
        onLogout={logout}
        hasUnread={hasUnread}
        hasReports={hasReports}
      >
            {access && isLoading && activeTab !== 'jobs' && activeTab !== 'job-review' && !(access.legacy && activeTab === 'overview') && <div className="internal-admin-loading" role="status">Loading dashboard data...</div>}
            {access && (loadError || actionError) && <div className="internal-admin-error" role="alert">{loadError || actionError}</div>}
            {!access ? (
              accessError ? (
                <div className="internal-admin-panel internal-admin-access-error" role="alert">
                  <p>{accessError}</p>
                  <button type="button" className="internal-admin-link-button" onClick={() => {
                    setAccessError('');
                    setAccessAttempt(attempt => attempt + 1);
                  }}><FiRefreshCw size={15} /> Try again</button>
                </div>
              ) : <div className="internal-admin-loading" role="status">Verifying your permissions…</div>
            ) : !canTab(activeTab) ? <div className="internal-admin-error">No access to this module.</div> : activeTab==='managed-recruitment' ? (
              <ManagedRecruitmentPanel key={String(createSchoolFirst)} permissions={access.permissions} initialCreate={createSchoolFirst} onPublished={loadDashboardData}/>
            ) : activeTab==='role-management' ? (
              <InternalRoleManager onRolesChanged={setRoles}/>
            ) : activeTab === 'job-review' && selectedJob ? (
              <AdminJobDetails
                key={selectedJob.job_id}
                job={selectedJob}
                onBack={() => { setSelectedJob(null); setActiveTab(jobOrigin); }}
                onDashboard={canTab('overview') ? () => { setSelectedJob(null); setActiveTab('overview'); } : undefined}
                onModerate={moderateJob}
                canApprove={access.legacy || can('jobs', 'approve')}
                canViewSchool={canTab('school-profile')}
              />
            ) : activeTab === 'school-profile' && selectedSchool ? (
              <AdminSchoolProfile
                key={selectedSchool.school_id || selectedSchool.user_id || selectedSchool.id}
                school={selectedSchool}
                onBack={() => { setSelectedSchool(null); setActiveTab('verification'); }}
                canEdit={access.legacy || can('schools', 'edit')}
                canViewJobs={canTab('jobs')}
                canViewApplications={access.legacy || can('applications')}
                canViewTeachers={access.legacy || can('users')}
                showMembership={!access.legacy && can('schools', 'edit')}
              />
            ) : activeTab === 'teacher-profile' && selectedTeacher ? (
              <AdminTeacherProfile
                key={selectedTeacher.id}
                teacher={selectedTeacher}
                onBack={() => { setSelectedTeacher(null); setActiveTab('teachers'); }}
                canEdit={access.legacy || can('users', 'edit')}
                canViewApplications={access.legacy || can('applications')}
              />
            ) : activeTab === 'overview' ? (
              <AdminOverview overview={overview} canViewJobs={canTab('jobs')} onJobs={showJobs} onReview={openJobReview}
                canViewSchools={access.legacy || can('schools')} canViewReports={access.legacy || can('reports')}
                canViewVerification={access.legacy || can('verification')} canViewActivity={access.legacy || access.is_super_admin}
                welcomeUser={justActivated && !chosenTab ? user : null} welcomeRole={adminRole} />
            ) : activeTab === 'jobs' ? (
              <AdminJobs
                jobs={jobs}
                filter={activeJobFilter}
                page={activeJobPage}
                pageSize={JOBS_PER_PAGE}
                pagination={pagination.jobs}
                loading={isLoading}
                onFilter={showJobs}
                onPage={setActiveJobPage}
                onOpen={openJobReview}
                onDashboard={canTab('overview') ? () => setActiveTab('overview') : undefined}
              />
            ) : activeTab === 'verification' ? (
              <AdminSchools
                query={schoolQuery}
                setQuery={setSchoolQuery}
                onOpen={school => { setSelectedSchool(school); setActiveTab('school-profile'); }}
                onCreate={can('schools', 'create') ? () => { setCreateSchoolFirst(true); setActiveTab('managed-recruitment'); } : undefined}
                onDashboard={canTab('overview') ? () => setActiveTab('overview') : undefined}
              />
            ) : activeTab === 'teachers' ? (
              <AdminTeachers
                query={teacherQuery}
                setQuery={setTeacherQuery}
                onOpen={teacher => { setSelectedTeacher(teacher); setActiveTab('teacher-profile'); }}
                onDashboard={canTab('overview') ? () => setActiveTab('overview') : undefined}
              />
            ) : activeTab === 'add-admin' ? (
              <section className="internal-admin-add-admin-flow" data-step={addAdminStep}>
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
                    <div key={step} aria-current={addAdminStep === step ? 'step' : undefined} className={`internal-admin-add-admin-step ${addAdminStep === step ? 'is-active' : ''} ${addAdminStep > step ? 'is-done' : ''}`}>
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
                      <h2 ref={addAdminHeading} tabIndex={-1}>Admin Details</h2>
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
                      <h2 ref={addAdminHeading} tabIndex={-1}>Role &amp; Permissions</h2>
                      <p className="internal-admin-add-admin-card-description">
                        {access.legacy ? 'Choose a role and review its fixed permissions.' : 'Choose a role and the actions this administrator can access.'}
                      </p>

                      <label className="internal-admin-add-admin-field internal-admin-role-name-field">
                        <span>Role name <b>*</b></span>
                        <select
                          value={selectedRole?.role_name || ''}
                          onChange={event => {
                            const role = event.target.value;
                            setAddAdminForm(current => ({ ...current, role, permissions: null }));
                          }}
                        >
                          {!selectedRole && <option value="">Choose a role</option>}
                          {inviteRoles.map(({ role_name }) => <option key={role_name}>{role_name}</option>)}
                        </select>
                        <small>{access.legacy
                          ? 'Each role has a fixed set of actions on this server. Select a different role to change access.'
                          : 'You can limit this role’s module access below.'}</small>
                      </label>

                      <div className="internal-admin-module-permissions-heading">
                        <h3>Module Permissions</h3>
                        {!access.legacy && <label className="internal-admin-permission-select-all">
                          <input type="checkbox" checked={totalAdminPermissionCount > 0 && selectedAdminPermissionCount === totalAdminPermissionCount} onChange={event => updatePermissions(event.target.checked)} />
                          Select all
                        </label>}
                      </div>

                      <div className="internal-admin-module-permission-list">
                        {!inviteRoles.length && <p role="status">No assignable roles are available. Check Roles &amp; Permissions before continuing.</p>}
                        {inviteModules.map((module) => {
                          const permissionState = selectedRoleMatrix[module.key];
                          const selectedCount = adminPermissionActions.filter(action => permissionState[action]).length;
                          const allowedCount = adminPermissionActions.filter(action => rolePermissions[module.key][action]).length;
                          const expanded = Boolean(expandedPermissionModules[module.key]);
                          const moduleIcon = permissionModuleIcons[module.key] || FiGrid;
                          return (
                            <section key={module.key} className={`internal-admin-module-permission-card ${selectedCount ? 'has-permissions' : ''}`}>
                              <div className="internal-admin-module-permission-header">
                                <label className="internal-admin-module-permission-select" aria-label={`Toggle all ${module.module} permissions`}>
                                  <input type="checkbox" disabled={access.legacy} checked={selectedCount === allowedCount} onChange={event => updatePermissions(event.target.checked, module.key)} />
                                </label>
                                <span className="internal-admin-module-permission-icon">{React.createElement(moduleIcon, { size: 17 })}</span>
                                <div className="internal-admin-module-permission-title"><strong>{module.module}</strong><small>{module.description}</small></div>
                                <span className="internal-admin-module-permission-count">{selectedCount} of {allowedCount} selected</span>
                                <button type="button" className="internal-admin-module-permission-toggle" aria-expanded={expanded} aria-label={`${expanded ? 'Collapse' : 'Expand'} ${module.module} permissions`} onClick={() => setExpandedPermissionModules((current) => ({ ...current, [module.key]: !current[module.key] }))}><FiChevronDown size={17} /></button>
                              </div>
                              {expanded && (
                                <div className="internal-admin-module-permission-actions">
                                  {adminPermissionActions.filter(action => rolePermissions[module.key][action]).map((action) => {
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
                                        <input type="checkbox" disabled={access.legacy} checked={permissionState[action]} onChange={event => updatePermissions(event.target.checked, module.key, action)} />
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
                      <h2 ref={addAdminHeading} tabIndex={-1}>Review &amp; Send Invitation</h2>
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
                        <div className="internal-admin-review-role-line"><FiBriefcase size={18} /><strong>{selectedRole?.role_name}</strong></div>
                      </div>

                      <div className="internal-admin-review-summary-card">
                        <div className="internal-admin-review-summary-heading">
                          <h3>Access Permissions</h3>
                          <button type="button" className="internal-admin-review-edit-button" onClick={() => setAddAdminStep(2)}>Edit</button>
                        </div>
                        <div className="internal-admin-review-module-list">
                          {inviteModules.map((module) => {
                            const selectedActions = adminPermissionActions.filter((action) => selectedRoleMatrix[module.key]?.[action]);
                            if (!selectedActions.length) return null;
                            return <div className="internal-admin-review-module-row" key={`${module.key}-summary`}><strong>{module.module} ({selectedActions.length} of {adminPermissionActions.filter(action => rolePermissions[module.key][action]).length})</strong><span>{selectedActions.map((action) => action.charAt(0).toUpperCase() + action.slice(1)).join(', ')}</span></div>;
                          })}
                          {!selectedAdminPermissionCount && <p className="internal-admin-review-no-permissions">No module actions are selected.</p>}
                        </div>
                      </div>

                      <div className="internal-admin-review-invitation-note">
                        <FiShield size={17} />
                        <p><strong>Invitation process</strong> The administrator will receive activation instructions by email. The invitation expires after 72 hours.</p>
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
                        disabled={!isStepOneValid || (addAdminStep > 1 && !selectedRole) || isSendingAdminInvite || !!adminInviteSuccess}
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
                    <div className="internal-admin-admin-success-backdrop" onClick={returnToAdmins}>
                      <div className="internal-admin-admin-success-modal" role="dialog" aria-modal="true" aria-labelledby="internal-admin-admin-success-title" onClick={(event) => event.stopPropagation()}>
                        <button type="button" className="internal-admin-admin-success-close" aria-label="Close invitation confirmation" onClick={returnToAdmins}><FiX size={20} /></button>
                        <span className="internal-admin-admin-success-icon"><FiMail size={25} /><FiCheck size={13} /></span>
                        <h2 id="internal-admin-admin-success-title">{adminInviteSuccess.delivery === 'sent' ? 'Invitation Sent Successfully' : 'Invitation Created'}</h2>
                        <p className="internal-admin-admin-success-copy">
                          {adminInviteSuccess.delivery === 'sent' ? 'An invitation has been sent to ' : 'An invitation has been created for '}
                          <strong>{adminInviteSuccess.name}</strong> at {adminInviteSuccess.email}.
                        </p>
                        <div className="internal-admin-admin-success-summary">
                          <div><span>Administrator</span><strong>{adminInviteSuccess.name}</strong></div>
                          <div><span>Assigned role</span><strong>{adminInviteSuccess.role}</strong></div>
                          <div><span>Status</span><strong className="internal-admin-admin-pending-badge">Pending Invitation</strong></div>
                        </div>
                        <p className="internal-admin-admin-success-footnote">
                          {adminInviteSuccess.delivery === 'sent' ? 'They can sign in after accepting the invitation and creating a password.'
                            : adminInviteSuccess.delivery === 'failed' ? 'Email delivery failed. Resend the invitation from Pending Invitations.'
                            : 'The invitation is pending. The server has not confirmed email delivery.'}
                        </p>
                        <button type="button" className="internal-admin-admin-success-primary" onClick={returnToAdmins}>Back to Admin Management</button>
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
                  {canTab('add-admin') && <button
                    type="button"
                    className="internal-admin-add-admin-button"
                    onClick={() => {
                      resetAddAdminFlow();
                      setActiveTab('add-admin');
                    }}
                  >
                    <FiUserCheck size={14} /> Add Admin
                  </button>}
                </div>

                <p className="internal-admin-admin-subtitle">
                  {canTab('add-admin')
                    ? 'Invite administrators and review their roles and access.'
                    : 'View administrators and pending invitations.'}
                </p>

                <div className="internal-admin-admin-stat-grid" aria-label="Current administrator totals" aria-busy={adminSummaryState.status==='loading'}>
                  {adminCards.map(([label,key,tone,Icon,hint])=>{
                    const count=adminSummary?.[key];
                    const percent=adminSummary?.total_admins>0?Math.round(count/adminSummary.total_admins*100):null;
                    return <div key={key} className={'internal-admin-admin-stat-card '+tone}>
                      <div className="internal-admin-admin-stat-header"><span>{label}</span><span className="internal-admin-admin-stat-icon">{React.createElement(Icon,{size:17})}</span></div>
                      <div className="internal-admin-admin-stat-main"><strong>{count==null?'—':count.toLocaleString()}</strong><small>{percent!=null&&key!=='total_admins'?percent+'% of roster':hint}</small></div>
                      {percent!=null&&key!=='total_admins'&&<div className="internal-admin-admin-progress" aria-hidden="true"><span style={{width:percent+'%'}}/></div>}
                    </div>;
                  })}
                </div>
                {adminSummaryState.status==='loading'&&<p role="status" className="internal-admin-admin-subtitle">Loading current administrator totals…</p>}
                {['error','unavailable'].includes(adminSummaryState.status)&&<p role="status" className="internal-admin-admin-subtitle">Administrator totals unavailable. <button type="button" onClick={loadDashboardData}>Refresh</button></p>}

                <div className="internal-admin-admin-chip-row">
                  {['All Admins', 'Pending Invitations', ...(canTab('role-management') ? ['Roles & Permissions'] : []), ...(canTab('audit-log') ? ['Audit Log'] : [])].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      aria-pressed={chip === 'All Admins' ? adminStatusFilter !== 'Pending'
                        : chip === 'Pending Invitations' ? adminStatusFilter === 'Pending' : undefined}
                      className="internal-admin-admin-chip"
                      onClick={() => {
                        if (chip === 'Pending Invitations') {
                          setAdminStatusFilter('Pending');
                          setAdminPage(1);
                        } else if (chip === 'All Admins') {
                          setAdminStatusFilter('All Statuses');
                          setAdminPage(1);
                        } else if (chip==='Roles & Permissions') {setActiveTab('role-management');} else if (chip==='Audit Log') {setActiveTab('audit-log');}
                      }}
                    >
                      {chip}{chip === 'Pending Invitations' && pendingInvitationCount!=null && ` (${pendingInvitationCount})`}
                    </button>
                  ))}
                </div>

                <div className="internal-admin-admin-controls">
                  <label className="internal-admin-admin-search">
                    <FiSearch size={16} />
                    <input
                      value={adminSearch}
                      onChange={(event) => {
                        setAdminSearch(event.target.value);
                        setAdminPage(1);
                      }}
                      placeholder="Search name, email or role"
                      aria-label="Filter admins"
                    />
                  </label>

                  <select aria-label="Filter by role" value={adminRoleFilter} onChange={(event) => {
                    setAdminRoleFilter(event.target.value);
                    setAdminPage(1);
                  }}>
                    <option>All Roles</option>
                    <option>Super Admin</option>
                    <option>Verification Admin</option>
                    <option>Support Admin</option>
                    <option>Operations Admin</option>
                  </select>

                  <select aria-label="Filter by status" value={adminStatusFilter} onChange={(event) => {
                    setAdminStatusFilter(event.target.value);
                    setAdminPage(1);
                  }}>
                    <option>All Statuses</option>
                    <option>Active</option>
                    <option>Suspended</option>
                    <option>Pending</option>
                  </select>

                  <select aria-label="Filter by time" value={adminTimeFilter} onChange={(event) => {
                    setAdminTimeFilter(event.target.value);
                    setAdminPage(1);
                  }}>
                    <option>Any time</option>
                    <option value="Recent">Recent (30 days)</option>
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
                      <span role="columnheader" className="internal-admin-admin-check">
                        <label>
                          <input type="checkbox" aria-label="Select all admins on this page"
                            disabled={!visibleAdmins.length}
                            ref={input => { if (input) input.indeterminate = checkedCount > 0 && checkedCount < visibleAdmins.length; }}
                            checked={checkedCount > 0 && checkedCount === visibleAdmins.length}
                            onChange={event => setCheckedAdmins(event.target.checked ? visibleAdmins.map(adminRowKey) : [])}
                          />
                          <span className="internal-admin-admin-mobile-label">Select all on this page</span>
                        </label>
                      </span>
                      <span role="columnheader">Admin</span>
                      <span role="columnheader">Role</span>
                      <span role="columnheader">Assigned role</span>
                      <span role="columnheader">Status</span>
                      <span role="columnheader">Last active</span>
                      <span role="columnheader">Created</span>
                      <span role="columnheader">Actions</span>
                    </div>

                    {visibleAdmins.length > 0 ? visibleAdmins.map((admin) => (
                      <div className="internal-admin-admin-row" role="row" key={adminRowKey(admin)}>
                        <span className="internal-admin-admin-check" role="cell">
                          <label>
                            <input type="checkbox" aria-label={`Select ${admin.name}`}
                              checked={checkedAdmins.includes(adminRowKey(admin))}
                              onChange={event => {
                                const key = adminRowKey(admin);
                                const checked = event.target.checked;
                                setCheckedAdmins(current => checked ? [...current, key] : current.filter(id => id !== key));
                              }}
                            />
                          </label>
                        </span>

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
                        <span className="internal-admin-admin-assigned" role="cell">
                          <span className="internal-admin-admin-mobile-label" aria-hidden="true">Assigned role</span>
                          {admin.access}
                        </span>
                        <span className="internal-admin-admin-status-cell" role="cell">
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
                        <span role="cell">
                          <span className="internal-admin-admin-mobile-label" aria-hidden="true">Last active</span>
                          {admin.lastActive}
                        </span>
                        <span role="cell">
                          <span className="internal-admin-admin-mobile-label" aria-hidden="true">Created</span>
                          {admin.created}
                        </span>
                        <div className="internal-admin-admin-actions" role="cell">
                          {access.legacy || !access.is_super_admin ? (
                            <button type="button" onClick={() => setSelectedAdmin(admin)}>View</button>
                          ) : admin.status === 'Pending' ? (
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
                      <div className="internal-admin-admin-empty">{adminSummaryState.status==='loading'?'Loading administrators…':adminSummaryState.status==='error'?'Administrator directory unavailable.':'No admins found for this filter.'}</div>
                    )}
                  </div>
                </div>

                <div className="internal-admin-admin-footer">
                  <span>{adminSummaryState.status==='loading'?'Loading administrators…':adminSummaryState.status==='error'?'Directory unavailable':pagination.admins.combined?'Showing '+rosterStart+'–'+rosterEnd+' of '+pagination.admins.total+' administrators':'Showing '+filteredAdmins.length+' records on this page'}</span>
                  <div className="internal-admin-admin-pagination">
                    <button type="button" disabled={adminPage === 1} onClick={() => setAdminPage((page) => Math.max(1, page - 1))}>Prev</button>
                    <button type="button" className="is-active">{adminPage}</button>
                    <button type="button" disabled={adminPage >= adminTotalPages} onClick={() => setAdminPage((page) => Math.min(adminTotalPages, page + 1))}>Next</button>
                  </div>
                </div>

                {selectedAdmin && (
                  <div className="internal-admin-admin-detail-panel" role="dialog" aria-label="Administrator details" aria-live="polite">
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
                <div className="internal-admin-panel-header">
                  <h3>Notifications</h3>
                  {hasUnread && <button type="button" className="internal-admin-link-button" onClick={() => markRead()}>Mark all read</button>}
                </div>
                {notifications.length ? notifications.map(notification => {
                  const id = notification.notification_id || notification.id;
                  return (
                    <div className="internal-admin-table-row" key={id}>
                      <strong>{notification.title || notification.message || 'Notification'}</strong>
                      <span>{notification.created_at || 'Not available'}</span>
                      {Number(notification.is_read) || notification.read_at ? <span>Read</span>
                        : <button type="button" className="internal-admin-review-btn" onClick={() => markRead(id)}>Mark read</button>}
                    </div>
                  );
                }) : <p>No notifications found.</p>}
              </section>
            ) : activeTab === 'settings' ? (
              <InternalAdminSettings user={user} platformSettings={settings} onSavePlatformSetting={savePlatformSetting} onLogout={logout} />
            ) : activeTab === 'process-reversal' ? (
              <ProcessReversalPanel key={reversalId} initialId={reversalId}/>
            ) : activeTab === 'audit-log' ? (
              <section className="internal-admin-audit" aria-labelledby="internal-admin-audit-title">
                {!access?.legacy&&<ProcessAuditPanel canReverse={access?.is_super_admin} onReverse={id=>{setReversalId(id);setActiveTab('process-reversal');}}/>}
                <div className="internal-admin-audit-heading">
                  <div>
                    <div className="internal-admin-breadcrumb">Internal Admin <FiChevronRight size={12} /> Audit Log</div>
                    <h2 id="internal-admin-audit-title">Audit Log</h2>
                    <p>Historical audit records from before process lifecycle tracking.</p>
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
      </AdminFrame>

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
        .internal-admin-add-admin-step-line { right: 0; width: calc(100% - 2px); z-index: -1; }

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
          max-height: calc(100dvh - 40px);
          overflow: auto;
          overflow-wrap: anywhere;
          overscroll-behavior: contain;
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
        .internal-admin-admin-success-modal > * { flex-shrink: 0; }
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

        .internal-admin-admin-management-view,
        .internal-admin-add-admin-flow {
          container: admin-panel / inline-size;
        }

        .internal-admin-admin-mobile-label { display: none; }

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
          grid-template-columns: repeat(4, minmax(0, 1fr));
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
        .internal-admin-admin-stat-card.pending { border-color: #ead2a0; }
        .internal-admin-admin-stat-card.pending .internal-admin-admin-progress span { background: #c59439; }
        @media (max-width: 1050px) { .internal-admin-admin-stat-grid { grid-template-columns: repeat(2,minmax(0,1fr)); } }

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

        .internal-admin-admin-chip[aria-pressed="true"] {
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
          min-width: 0;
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
          overflow-wrap: anywhere;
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

        .internal-admin-admin-check label {
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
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
          max-height: calc(100dvh - var(--ia-top) - 48px);
          overflow-y: auto;
          overflow-wrap: anywhere;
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
          flex: none;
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

        /* Respond to the space left by the sidebar, including small laptops. */
        @container admin-panel (max-width: 1000px) {
          .internal-admin-admin-table-wrap {
            overflow: visible;
            border: 0;
            background: transparent;
          }
          .internal-admin-admin-table {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
            gap: 12px;
            overflow: visible;
          }
          .internal-admin-admin-header-row-table,
          .internal-admin-admin-empty { grid-column: 1 / -1; }
          .internal-admin-admin-header-row-table {
            display: flex;
            min-height: 0;
            padding: 0;
            margin-bottom: -8px;
            border: none;
            background: transparent;
            text-transform: none;
            letter-spacing: normal;
          }
          .internal-admin-admin-header-row-table > [role="columnheader"]:not(.internal-admin-admin-check) {
            position: absolute;
            width: 1px;
            height: 1px;
            overflow: hidden;
            clip-path: inset(50%);
          }
          .internal-admin-admin-mobile-label {
            display: block;
            font-size: 12px;
            font-weight: 600;
            color: #586861;
            line-height: 1.6;
          }
          .internal-admin-admin-check label { gap: 10px; min-height: 44px; }
          .internal-admin-admin-check input { width: 18px; height: 18px; }
          .internal-admin-admin-row:not(.internal-admin-admin-header-row-table) {
            position: relative;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            align-items: start;
            padding: 16px;
            border: 1px solid #dfe5e0;
            border-radius: 12px;
            background: #fff;
            font-size: 13px;
          }
          .internal-admin-admin-row > [role="cell"].internal-admin-admin-check {
            position: absolute;
            top: 12px;
            right: 4px;
            width: 44px;
            height: 44px;
          }
          .internal-admin-admin-user { grid-column: 1 / -1; padding-right: 34px; gap: 10px; }
          .internal-admin-admin-avatar { width: 38px; height: 38px; font-size: 13px; }
          .internal-admin-admin-user-meta strong { font-size: 15px; }
          .internal-admin-admin-user-meta small { margin-top: 3px; font-size: 12px; white-space: normal; }
          .internal-admin-admin-role-badge { max-width: 100%; align-self: center; }
          .internal-admin-admin-status-cell { grid-area: 2 / 2; align-self: center; justify-self: end; }
          .internal-admin-admin-assigned { grid-column: 1 / -1; }
          .internal-admin-admin-actions {
            grid-column: 1 / -1;
            align-self: end;
            flex-wrap: wrap;
            gap: 8px;
            padding-top: 12px;
            border-top: 1px solid #e8eeea;
          }
          .internal-admin-admin-actions button,
          .internal-admin-admin-pagination button {
            min-height: 44px;
            min-width: 44px;
            border-radius: 8px;
            font-size: 13px;
          }
          .internal-admin-admin-actions button { border-color: #d6e5db; font-weight: 600; }
          .internal-admin-admin-actions button:not(.internal-admin-admin-more) { flex: 1; }
          .internal-admin-admin-actions button:first-child { background: #eef8f1; }
          .internal-admin-admin-actions button:hover { background: #dff3e5; }
          .internal-admin-admin-detail-header button { width: 40px; height: 40px; }
          .internal-admin-admin-detail-grid > div:first-child { grid-column: 1 / -1; }
          .internal-admin-admin-controls { grid-template-columns: repeat(3, minmax(0, 1fr)) auto; }
          .internal-admin-admin-search { grid-column: 1 / -1; }
          .internal-admin-admin-controls > * { min-width: 0; }
          .internal-admin-admin-controls :is(select, .internal-admin-admin-clear, .internal-admin-admin-search) { min-height: 44px; }
          .internal-admin-admin-search input { font-size: 16px; }
          .internal-admin-admin-search:focus-within { border-color: #15843c; box-shadow: 0 0 0 2px #15843c20; }
          .internal-admin-admin-chip-row { gap: 8px; }
          .internal-admin-admin-chip { min-height: 42px; }
          .internal-admin-admin-chip[aria-pressed="true"] { background: #0e7043; color: #fff; border-color: #0e7043; }
        }

        @container admin-panel (max-width: 600px) {
          .internal-admin-admin-breadcrumb { display: none; }
          .internal-admin-admin-header-row { flex-wrap: wrap; gap: 10px; }
          .internal-admin-admin-header-row h1 { font-size: clamp(20px, 6cqi, 26px); }
          .internal-admin-add-admin-button { min-height: 44px; padding: 0 12px; font-size: 13px; gap: 6px; }
          .internal-admin-admin-subtitle { margin-top: -10px; font-size: 13px; }
          .internal-admin-admin-stat-grid { gap: 8px; }
          .internal-admin-admin-stat-card { min-height: 0; gap: 9px; padding: 12px 9px; }
          .internal-admin-admin-stat-header {
            min-height: 2.5em;
            font-size: 12px;
            line-height: 1.25;
            text-transform: none;
            letter-spacing: normal;
            text-wrap: balance;
          }
          .internal-admin-admin-stat-main strong { font-size: 25px; }
          .internal-admin-admin-stat-icon,
          .internal-admin-admin-stat-main small { display: none; }
          .internal-admin-admin-chip-row,
          .internal-admin-admin-controls {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
            align-items: stretch;
          }
          .internal-admin-admin-chip { padding: 6px; border-radius: 10px; line-height: 1.3; }
          .internal-admin-admin-controls select { padding: 0 8px; font-size: 14px; text-overflow: ellipsis; }
          .internal-admin-admin-clear { font-size: 14px; }
          .internal-admin-admin-footer { flex-direction: column; padding: 0; }
          .internal-admin-admin-pagination { width: 100%; }
          .internal-admin-admin-pagination button:not(.is-active) { flex: 1; }
          .internal-admin-admin-detail-panel { right: 16px; bottom: 16px; width: min(360px, calc(100% - 32px)); }
        }

        @container admin-panel (max-width: 325px) {
          .internal-admin-add-admin-button { width: 100%; }
          .internal-admin-admin-stat-card { padding-inline: 6px; }
        }

        .internal-admin-school-suspend-button { padding: 9px 17px; border: 1px solid #ee827a; border-radius: 4px; background: #fff; color: #d7584f; font-size: 11px; font-weight: 700; cursor: pointer; }
        .internal-admin-school-profile-panel { margin-bottom: 16px; padding: 16px; border: 1px solid #d5ddd8; border-radius: 8px; background: #fff; }
        .internal-admin-school-profile-panel h3 { margin: 0 0 14px; padding-bottom: 10px; border-bottom: 1px solid #dce2dd; color: #33423a; font-size: 14px; }
        .internal-admin-panel {
          padding: 0 16px 12px;
          background: #ffffff;
          border: 1px solid var(--ia-line);
          border-radius: 14px;
          box-shadow: 0 1px 3px rgba(19, 31, 25, 0.04);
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

        .internal-admin-access-error {
          padding: 24px;
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          align-items: center;
          justify-content: space-between;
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

        .internal-admin-table-row {
          display: grid;
          grid-template-columns: minmax(0, 1.8fr) 112px 104px 92px;
          align-items: center;
          gap: 12px;
          padding: 16px 0;
          border-bottom: 1px solid rgba(227, 231, 224, 0.8);
        }

        .internal-admin-table-row:last-child {
          border-bottom: none;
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

        @media (max-width: 860px) {
          .internal-admin-audit-heading { align-items: flex-start; flex-direction: column; }
          .internal-admin-audit-summary { grid-template-columns: 1fr; }
          .internal-admin-audit-toolbar { align-items: stretch; flex-direction: column; }
          .internal-admin-audit-search { width: 100%; }
          .internal-admin-audit-page-label { align-self: flex-end; }
          .internal-admin-audit-details { grid-template-columns: 1fr; }
          .internal-admin-audit-detail-item.is-description,
          .internal-admin-audit-detail-item.is-json { grid-column: auto; }
          .internal-admin-audit-footer { align-items: flex-start; flex-direction: column; }

          .internal-admin-table-row {
            grid-template-columns: 1fr;
            gap: 10px;
            padding: 14px 0 18px;
          }
        }

        @container admin-panel (max-width: 740px) {
          .internal-admin-add-admin-header-row h1 { font-size: 24px; }
          .internal-admin-add-admin-status-pill { display: none; }
          .internal-admin-add-admin-steps { padding: 6px; align-items: stretch; }
          .internal-admin-add-admin-step {
            min-width: 0;
            flex-direction: column;
            gap: 6px;
            padding: 8px 3px;
            text-align: center;
          }
          .internal-admin-add-admin-step-copy strong { font-size: 12px; text-wrap: balance; }
          .internal-admin-add-admin-step-copy small,
          .internal-admin-add-admin-step-line { display: none; }
          .internal-admin-add-admin-card { padding: 18px 16px; overflow-wrap: anywhere; }
          .internal-admin-add-admin-field-group { grid-template-columns: minmax(0, 1fr); }
          .internal-admin-add-admin-field-group .internal-admin-add-admin-field:last-child { grid-column: auto; }
          .internal-admin-add-admin-input-shell input,
          .internal-admin-role-name-field select { min-width: 0; font-size: 16px; }
          .internal-admin-module-permissions-heading { flex-wrap: wrap; gap: 4px; }
          .internal-admin-permission-select-all { min-height: 40px; font-size: 13px; }
          .internal-admin-module-permission-header {
            grid-template-columns: 40px minmax(0, 1fr) 40px;
            gap: 6px;
            padding: 12px 4px;
          }
          .internal-admin-module-permission-icon { display: none; }
          .internal-admin-module-permission-select { grid-row: 1 / span 2; min-height: 44px; }
          .internal-admin-module-permission-count { grid-column: 2; grid-row: 2; }
          .internal-admin-module-permission-toggle { grid-column: 3; grid-row: 1 / span 2; width: 40px; height: 44px; }
          .internal-admin-module-permission-title small,
          .internal-admin-module-permission-action small { font-size: 12px; line-height: 1.4; }
          .internal-admin-module-permission-actions { grid-template-columns: minmax(0, 1fr); padding: 12px; }
          .internal-admin-module-permission-action strong { font-size: 13px; }
          .internal-admin-module-permission-action { min-height: 44px; }
          .internal-admin-review-summary-card { padding: 12px; gap: 10px; }
          .internal-admin-review-profile-avatar,
          .internal-admin-review-admin-identity svg,
          .internal-admin-review-role-line svg { flex: none; }
          .internal-admin-review-edit-button { min-height: 40px; }
          .internal-admin-review-module-row span,
          .internal-admin-review-invitation-note p { font-size: 12px; }
          .internal-admin-admin-success-backdrop { padding: 12px; grid-template-columns: minmax(0, 1fr); }
          .internal-admin-admin-success-modal { padding: 30px 16px 16px; max-height: calc(100dvh - 24px); }
          .internal-admin-admin-success-modal > * { max-width: 100%; }
          .internal-admin-admin-success-close { top: 6px; right: 6px; width: 44px; height: 44px; }
        }

        @container admin-panel (max-width: 520px) {
          .internal-admin-add-admin-footer-actions {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
          }
          .internal-admin-add-admin-footer-right { display: contents; }
          .internal-admin-add-admin-footer-actions button { min-height: 44px; font-size: 13px; justify-content: center; }
          .internal-admin-add-admin-continue { grid-column: 1 / -1; grid-row: 1; padding: 6px 8px; }
          [data-step="1"] .internal-admin-add-admin-cancel { display: none; }
          [data-step="1"] .internal-admin-add-admin-secondary { grid-column: 1 / -1; }
          .internal-admin-admin-success-summary > div { flex-wrap: wrap; gap: 4px 8px; }
          .internal-admin-admin-success-summary strong { text-align: left; }
          .internal-admin-admin-success-footnote { font-size: 12px; }
        }
      `}</style>
    </div>
  );
}
