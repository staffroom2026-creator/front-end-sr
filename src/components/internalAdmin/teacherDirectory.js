import { API_ORIGIN } from '../../services/api';
import { internalAdminService } from '../../services/internalAdminService';
import { directoryData, displayLabel, pageSize, recentWindow } from './directory';

function subjectText(value) {
  if (typeof value === 'string' && value.trim().startsWith('[')) {
    try { return subjectText(JSON.parse(value)); } catch { return value; }
  }
  if (Array.isArray(value)) return value.map(subjectText).filter(Boolean).join(', ');
  if (typeof value === 'object') return value?.name || value?.subject || '';
  return value || '';
}

export function teacherFields(raw, previous = {}) {
  const photo = raw.avatar_url || raw.profile_photo || raw.photo_url;
  const status = raw.status || raw.user_status || previous.status || 'unknown';
  return {
    id: previous.id || raw.user_id || raw.teacher_id || raw.id,
    name: raw.full_name || raw.name || previous.name || 'Unnamed teacher',
    photo: photo ? (/^https?:\/\//i.test(photo) ? photo : API_ORIGIN + '/' + photo.replace(/^\/+/, '')) : previous.photo,
    title: raw.professional_title || raw.role_title || raw.title || previous.title || 'Teacher',
    subject: subjectText(raw.primary_subject || raw.subject || raw.subject_area || raw.skills || raw.subjects) || previous.subject,
    location: raw.location || [raw.city || raw.lga, raw.state].filter(Boolean).join(', ') || previous.location,
    email: raw.email || raw.contact || previous.email,
    phone: raw.phone || raw.phone_number || previous.phone,
    joined: raw.joined_at || previous.joined || raw.created_at,
    status: displayLabel(status.toLowerCase()),
    verification: displayLabel(raw.verification_status || raw.trcn_status) || previous.verification,
  };
}

async function fetchPage(page, size) {
  const data = directoryData(await internalAdminService.getTeachers({ page, per_page: size }));
  const teachers = Array.isArray(data) ? data : data.teachers || data.items || [];
  const total = Number(data.pagination?.total ?? data.total ?? teachers.length);
  const pages = Math.max(1, Number(data.pagination?.last_page || Math.ceil(total / size)));
  return { rows: teachers.map(row => teacherFields(row)), total, pages };
}

export async function loadTeachers({ search, filter, page }, batches, isCurrent) {
  if (!search && filter === 'All Teachers') return fetchPage(page, pageSize);

  // The teachers endpoint only implements pagination. Reuse batches while this
  // directory is open and stop as soon as we know there is another matching page.
  const recent = filter === 'Recently Joined';
  const range = recentWindow();
  const matches = [];
  const start = (page - 1) * pageSize;
  for (let index = 1; isCurrent(); index++) {
    if (!batches.has(index)) {
      batches.set(index, fetchPage(index, 100).catch(error => {
        batches.delete(index);
        throw error;
      }));
    }
    const { rows, pages } = await batches.get(index);
    for (const teacher of rows) {
      const { name, email, title, subject, location, status, joined } = teacher;
      if (recent ? !range.includes(joined) : filter !== 'All Teachers' && filter !== status) continue;
      if (search && ![name, email, title, subject, location].some(value => value?.toLowerCase().includes(search))) continue;
      matches.push(teacher);
    }
    if (index >= pages || !rows.length || (recent && range.before(rows.at(-1).joined))) break;
    if (matches.length > start + pageSize) {
      return { rows: matches.slice(start, start + pageSize), pages: Math.ceil(matches.length / pageSize), total: null };
    }
  }
  return {
    rows: matches.slice(start, start + pageSize),
    pages: Math.max(1, Math.ceil(matches.length / pageSize)),
    total: matches.length,
  };
}
