export const LIVE_API_ORIGIN = 'https://api.staffroomng.com';
export const TEST_API_ORIGIN = 'https://apiv1.staffroomng.com';

export const TEAM_PREVIEW_HOSTS = [
  'front-end-sr-git-sammie-dev-staffroom2026-creators-projects.vercel.app',
  'front-end-sr-git-godwin-dev-staffroom2026-creators-projects.vercel.app',
  'front-end-sr-git-dev-staffroom2026-creators-projects.vercel.app',
];

export const isTeamPreviewHost = (hostname = '') => TEAM_PREVIEW_HOSTS.includes(hostname.toLowerCase());

export function resolveApiOrigin({ hostname = '', development = false, configured = '', vercelEnvironment = '' } = {}) {
  // The team branch aliases and Vercel Preview builds must never fall back to production.
  if (isTeamPreviewHost(hostname) || vercelEnvironment === 'preview') return TEST_API_ORIGIN;
  if (vercelEnvironment === 'production') return LIVE_API_ORIGIN;
  return (configured || (development ? TEST_API_ORIGIN : LIVE_API_ORIGIN)).replace(/\/$/, '');
}
