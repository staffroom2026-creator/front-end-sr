import { api } from './api';

const body = response => response?.data?.data ?? response?.data;

export const recruitmentService = {
  async history() {
    const interviews = new Map();
    const invitations = new Map();
    for (let page = 1; ; page += 1) {
      const data = body(await api.get('/api/recruitment-history', { params: { page, limit: 100 } }));
      if (!data || !Array.isArray(data.interviews) || !Array.isArray(data.invitations)) {
        throw new Error('Recruitment history could not be loaded. Please update the API.');
      }
      data.interviews.forEach(row => interviews.set(String(row.interview_id), row));
      data.invitations.forEach(row => invitations.set(String(row.invitation_id), row));
      if (!data.has_more) break;
      if (page >= 1000) throw new Error('Recruitment history exceeded the supported page count.');
    }
    return { interviews: [...interviews.values()], invitations: [...invitations.values()] };
  },
  inviteInterview: (teacherId, payload) =>
    api.post('/api/teachers/' + encodeURIComponent(teacherId) + '/interview', payload),
  respond: (interviewId, payload) =>
    api.post('/api/interviews/' + encodeURIComponent(interviewId) + '/response', payload),
};
