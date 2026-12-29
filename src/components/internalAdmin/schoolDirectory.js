import { API_ORIGIN, getApiData } from '../../services/api';
import { internalAdminService } from '../../services/internalAdminService';

export const pageSize = 3;
const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC',
});

// Use the date recorded by the API without shifting it across time zones.
function calendarDate(value) {
  return new Date(String(value).match(/^\d{4}-\d{2}-\d{2}/)?.[0] || value);
}

export function schoolDate(value) {
  if (!value) return '—';
  const date = calendarDate(value);
  return Number.isNaN(date.getTime()) ? String(value) : dateFormatter.format(date);
}

export function schoolData(response) {
  if (response.data?.success === false) throw new Error(response.data.message || 'Unable to load school data.');
  return getApiData(response);
}

export function displayLabel(value) {
  return String(value || '').replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export function schoolFields(school) {
  const { state, country, address } = school;
  const city = school.lga || school.city;
  const logo = school.logo_url || school.school_logo || school.logo;
  const type = displayLabel(school.school_type || school.type);
  const level = displayLabel(school.education_level || school.school_level).replace(/ School$/, '');
  return {
    id: school.school_id || school.user_id || school.id,
    name: school.school_name || school.name || 'Unnamed school',
    logo: logo && (/^https?:\/\//i.test(logo) ? logo : API_ORIGIN + '/' + logo.replace(/^\/+/, '')),
    type: ['Private', 'Public'].includes(type) ? [type, level, 'School'].filter(Boolean).join(' ') : type || '—',
    status: displayLabel(String(school.admin_status || school.status || school.user_status || 'unknown').toLowerCase()),
    email: school.contact_email || school.email,
    phone: school.contact_phone || school.phone,
    location: school.location || [...new Set([city, state, country].filter(Boolean))].slice(0, 2).join(', ') || '—',
    address: [country, state, city || (!state && school.location), address].filter(Boolean).join(', ') || school.location || '—',
    joined: school.joined_at || school.created_at || school.joined,
  };
}

async function loadPage(params) {
  const data = schoolData(await internalAdminService.getSchools(params));
  const rows = Array.isArray(data) ? data : data.schools || data.items || [];
  const total = Number(data.pagination?.total ?? data.total ?? rows.length);
  const pages = Math.max(1, Number(data.pagination?.last_page || Math.ceil(total / params.per_page)));
  return { rows, total, pages };
}

export async function loadDirectory({ filter, search, location, page }, isCurrent) {
  const params = { search: search || undefined, location: location || undefined };
  if (filter !== 'Recently Joined') {
    return loadPage({ ...params, status: filter === 'All Schools' ? undefined : filter.toLowerCase(), page, per_page: pageSize });
  }

  // Both school endpoints return newest profiles first and only filter by account status.
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const cutoff = new Date(today);
  cutoff.setUTCDate(today.getUTCDate() - 29);
  const joinedAt = school => calendarDate(school.joined_at || school.created_at);
  const recent = [];
  for (let index = 1; isCurrent(); index++) {
    const { rows, pages } = await loadPage({ ...params, page: index, per_page: 100 });
    recent.push(...rows.filter(school => {
      const joined = joinedAt(school);
      return joined >= cutoff && joined <= today;
    }));
    const lastCreated = rows.at(-1)?.created_at;
    if (index >= pages || !rows.length || (lastCreated && calendarDate(lastCreated) < cutoff)) break;
  }
  recent.sort((a, b) => new Date(b.joined_at || b.created_at) - new Date(a.joined_at || a.created_at));
  return { rows: recent, total: recent.length, pages: Math.max(1, Math.ceil(recent.length / pageSize)) };
}
