import { API_ORIGIN } from '../../services/api';
import { internalAdminService } from '../../services/internalAdminService';
import { directoryData, displayLabel, pageSize, recentWindow } from './directory';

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
  const data = directoryData(await internalAdminService.getSchools(params));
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
  const range = recentWindow();
  const recent = [];
  for (let index = 1; isCurrent(); index++) {
    const { rows, pages } = await loadPage({ ...params, page: index, per_page: 100 });
    recent.push(...rows.filter(school => range.includes(school.joined_at || school.created_at)));
    if (index >= pages || !rows.length || range.before(rows.at(-1).created_at)) break;
  }
  recent.sort((a, b) => new Date(b.joined_at || b.created_at) - new Date(a.joined_at || a.created_at));
  return { rows: recent, total: recent.length, pages: Math.max(1, Math.ceil(recent.length / pageSize)) };
}
