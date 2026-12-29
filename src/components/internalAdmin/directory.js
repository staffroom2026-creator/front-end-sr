import { getApiData } from '../../services/api';

export const pageSize = 3;
const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC',
});

// Use the date recorded by the API without shifting it across time zones.
function calendarDate(value) {
  return new Date(String(value).match(/^\d{4}-\d{2}-\d{2}/)?.[0] || value);
}

export function directoryDate(value) {
  if (!value) return '—';
  const date = calendarDate(value);
  return Number.isNaN(date.getTime()) ? String(value) : dateFormatter.format(date);
}

export function directoryData(response) {
  if (response.data?.success === false) throw new Error(response.data.message || 'Unable to load directory data.');
  return getApiData(response);
}

export function displayLabel(value) {
  return String(value || '').replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export function recentWindow() {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const cutoff = new Date(today);
  cutoff.setUTCDate(today.getUTCDate() - 29);
  return {
    includes: value => {
      const date = calendarDate(value);
      return date >= cutoff && date <= today;
    },
    before: value => value && calendarDate(value) < cutoff,
  };
}
