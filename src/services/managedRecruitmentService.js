import { api, API_BASE_URL } from './api';
const base = '/api/internal-admin';
export const payload = (res) => res?.data?.data ?? res?.data ?? {};
export const managedRecruitment = {
  roles: () => api.get(base + '/roles'),
  createRole: (body) => api.post(base + '/roles', body),
  editRole: (name, body) => api.patch(base + '/roles/' + encodeURIComponent(name), body),
  schools: (search, page = 1) => api.get(base + '/managed-schools', { params: { search, page } }),
  createSchool: (body) => api.post(base + '/managed-schools', body),
  claims: (id) => api.get(base + '/managed-schools/' + encodeURIComponent(id) + '/claims'),
  approveClaim: (id,email) => api.post(base + '/schools/' + encodeURIComponent(id) + '/membership',{email}),
  publish: (body) => api.post(base + '/job-batches', body),
  issue: (schoolId, body) => api.post(base + '/managed-schools/' + encodeURIComponent(schoolId) + '/guest-access', body),
  revoke: (schoolId) => api.delete(base + '/managed-schools/' + encodeURIComponent(schoolId) + '/guest-access'),
};
// Named team previews use their configured same-origin APIV1 proxy. Do not send
// guest requests through the production rewrite on unrelated preview hosts.
const apiOrigin = typeof window !== 'undefined' && window.location.hostname === 'front-end-sr.vercel.app' ? '' : API_BASE_URL;
async function publicRequest(path, method = 'GET', body, binary = false) {
  const response = await fetch(apiOrigin + path, {
    method, credentials: 'include', cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (binary && response.ok) return response.blob();
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) {
    const error = new Error(data.message || 'Unable to complete the secure request.');
    error.status = response.status;
    throw error;
  }
  return data.data ?? data;
}
const guest = '/api/guest-school';
export const schoolGuest = {
  challenge: (token) => publicRequest(guest + '/challenge', 'POST', { token }),
  verify: (body) => publicRequest(guest + '/verify', 'POST', body),
  reissue: (token) => publicRequest(guest + '/reissue', 'POST', { token }),
  vacancies: (page = 1) => publicRequest(guest + '/vacancies?page=' + page),
  applicants: (job, page = 1) => publicRequest(guest + '/vacancies/' + encodeURIComponent(job) + '/applicants?page=' + page),
  cv: (job, application) => publicRequest(guest + '/vacancies/' + encodeURIComponent(job) + '/applicants/' + encodeURIComponent(application) + '/cv', 'GET', null, true),
  logout: () => publicRequest(guest + '/logout', 'POST', {}),
};
export const adminActivation = {
  inspect: (token) => publicRequest(base + '/invitations/inspect', 'POST', { token }),
  activate: (body) => publicRequest(base + '/invitations/accept', 'POST', body),
};
