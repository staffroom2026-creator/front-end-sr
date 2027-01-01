// A browser's XHR error cannot by itself distinguish CORS, DNS, TLS, and devices going offline.
export function isNetworkFailure(error) {
  return Boolean(error && !error.response && (
    ['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT'].includes(error.code) ||
    /network error|failed to fetch|load failed|timeout/i.test(String(error.message || ''))
  ));
}

export function connectionMessage(state) {
  if (state === 'offline') return 'Your device appears to be offline. Connect to the internet and try again.';
  if (state === 'reachable') return 'Staffroom is reachable, but the sign-in request was interrupted. Try again, or reload the latest app.';
  return 'This browser could not reach Staffroom. Check your connection, or reload the latest app and try again.';
}

export async function diagnoseConnection(error, { online, probe } = {}) {
  if (!isNetworkFailure(error)) return null;
  if (online === false) return { state: 'offline', message: connectionMessage('offline') };
  let state = 'unreachable';
  try {
    if (await probe?.()) state = 'reachable';
  } catch {
    // A browser connection failure has no HTTP response; don't claim a cause we can't prove.
  }
  return { state, message: connectionMessage(state) };
}

// Only this site's PWA caches/service workers are reset. User session/storage and
// unrelated browser data are not removed.
export async function reloadLatestApp({ serviceWorker, cacheStorage, location } = {}) {
  try {
    if (serviceWorker?.getRegistrations) {
      const registrations = await serviceWorker.getRegistrations();
      await Promise.all(registrations.map(registration => registration.unregister().catch(() => false)));
    }
  } catch { /* Unsupported or unavailable browser storage is not fatal. */ }
  try {
    if (cacheStorage?.keys) {
      const keys = await cacheStorage.keys();
      await Promise.all(keys.filter(key => /^(workbox-|staffroom)/i.test(key)).map(key => cacheStorage.delete(key).catch(() => false)));
    }
  } catch { /* Unsupported or unavailable browser storage is not fatal. */ }
  if (location) {
    try {
      const url = new URL(location.href);
      url.searchParams.set('_sr_refresh', String(Date.now()));
      location.replace(url.toString());
    } catch {
      location.reload();
    }
  }
}

// A network failure, HTML fallback, or missing marker is not proof of an old app.
export async function checkAppRelease(current, request = fetch) {
  if (!current) return null;
  let timer;
  try {
    const controller = new AbortController();
    timer = setTimeout(() => controller.abort(), 20000);
    const response = await request('/staffroom-release.json', {
      cache: 'no-store', credentials: 'omit', redirect: 'error', signal: controller.signal,
    });
    if (!response.ok) return null;
    const { release } = await response.json();
    return typeof release === 'string' && /^[a-zA-Z0-9_-]{6,80}$/.test(release)
      ? release !== current : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
