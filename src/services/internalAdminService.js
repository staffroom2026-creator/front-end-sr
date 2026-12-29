import { api, getApiData } from './api';

const internalAdminBase = '/api/internal-admin';

const resourcePath = (resource, id = '') => `${internalAdminBase}/${resource}${id ? `/${encodeURIComponent(id)}` : ''}`;

export const internalAdminService = {
  async getAccess() {
    let response;
    try {
      response = await api.get(`${internalAdminBase}/me`);
    } catch (error) {
      // The original API checks an active admin profile and users.view on /overview.
      // Never substitute that check for a denial, expired session or server failure.
      const { status, data } = error.response ?? {};
      if (status !== 404 || !/^Endpoint not found(?:\s*:\s*internal-admin)?\s*$/i.test(data?.message ?? '')) {
        throw error;
      }
      const result = await internalAdminService.getOverview();
      const overview = getApiData(result);
      if (result.data?.success === false || !overview.stats || typeof overview.stats !== 'object' || Array.isArray(overview.stats)) {
        throw new Error('Unable to verify dashboard access.');
      }
      return { legacy: true, overview };
    }

    const { admin_role, permissions, is_super_admin } = getApiData(response);
    if (response.data?.success === false || !admin_role || !permissions || typeof permissions !== 'object') {
      throw new Error('Unable to verify administrator permissions.');
    }
    return { admin_role, permissions, is_super_admin: is_super_admin === true };
  },
  getOverview: () => api.get(`${internalAdminBase}/overview`),

  getJobs: (params = {}) => api.get(resourcePath('jobs'), { params }),
  getJob: (jobId) => api.get(resourcePath('jobs', jobId)),
  updateJobStatus: (jobId, payload) => api.patch(`${resourcePath('jobs', jobId)}/status`, payload),

  getSchoolMembership: (schoolId) => api.get(`${resourcePath('schools', schoolId)}/membership`),
  assignSchoolMembership: (schoolId, payload) => api.post(`${resourcePath('schools', schoolId)}/membership`, payload),
  revokeSchoolMembership: (schoolId, userId) => api.delete(`${resourcePath('schools', schoolId)}/membership`, { data: { user_id: userId } }),
  getSchools: (params = {}) => api.get(resourcePath('schools'), { params }),
  getSchool: (schoolId) => api.get(resourcePath('schools', schoolId)),
  updateSchoolStatus: (schoolId, payload) => api.patch(`${resourcePath('schools', schoolId)}/status`, payload),

  getTeachers: (params = {}) => api.get(resourcePath('teachers'), { params }),
  getTeacher: (userId) => api.get(resourcePath('teachers', userId)),
  getTeacherApplications: (userId, params = {}) => api.get(`${resourcePath('teachers', userId)}/applications`, { params }),
  updateTeacherStatus: (userId, payload) => api.patch(`${resourcePath('teachers', userId)}/status`, payload),

  getAdmins: (params = {}) => api.get(resourcePath('admins'), { params }),
  // The older API has no /me. Verify the signed-in admin against the directory,
  // independently of the visible page. The invitation POST still checks admins.create.
  async canInviteOnLegacyApi(userId, directory) {
    if (!userId || !directory) return false;
    const findSelf = data => {
      const admins = Array.isArray(data) ? data : data?.admins ?? data?.items;
      return Array.isArray(admins) && admins.find(admin =>
        String(admin.admin_id ?? admin.user_id) === String(userId)
      );
    };
    let profile = findSelf(directory);
    if (!profile && directory.pagination?.last_page > 1) {
      let page = 1;
      let more;
      do {
        const response = await internalAdminService.getAdmins({ page, per_page: 100 });
        if (response.data?.success === false) return false;
        const data = getApiData(response);
        profile = findSelf(data);
        more = page < data.pagination?.last_page;
        page++;
      } while (!profile && more);
    }
    return profile?.status === 'active' && profile.admin_role === 'Super Admin';
  },
  getInvitations: (params = {}) => api.get(`${resourcePath('admins')}/invitations`, { params }),
  createInvitation: (payload) => api.post(`${resourcePath('admins')}/invitations`, payload),
  resendInvitation: (invitationId) => api.post(`${resourcePath('admins')}/invitations/${encodeURIComponent(invitationId)}/resend`),
  revokeInvitation: (invitationId) => api.post(`${resourcePath('admins')}/invitations/${encodeURIComponent(invitationId)}/revoke`),
  updateAdminStatus: (adminId, payload) => api.patch(`${resourcePath('admins', adminId)}/status`, payload),
  updateAdminRole: (adminId, payload) => api.patch(`${resourcePath('admins', adminId)}/role`, payload),

  getReports: (params = {}) => api.get(resourcePath('reports'), { params }),
  getReport: (reportId) => api.get(resourcePath('reports', reportId)),
  updateReport: (reportId, payload) => api.patch(resourcePath('reports', reportId), payload),

  getNotifications: (params = {}) => api.get(resourcePath('notifications'), { params }),
  markNotificationRead: (notificationId) => api.patch(`${resourcePath('notifications', notificationId)}/read`),
  markAllNotificationsRead: () => api.patch(`${resourcePath('notifications')}/read-all`),

  getSettings: () => api.get(resourcePath('settings')),
  updateSettings: (payload) => api.patch(resourcePath('settings'), payload),

  getAuditLog: (params = {}) => api.get(`${resourcePath('audit-log')}`, { params }),
};
