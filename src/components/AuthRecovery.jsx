import { useState } from 'react';
import { reloadLatestApp } from '../services/networkDiagnostics';

export default function AuthRecovery({ outdated, interrupted, busy }) {
  const [reloading, setReloading] = useState(false);
  const [offline, setOffline] = useState(false);
  if (!outdated && !interrupted) return null;
  const reload = async () => {
    if (busy || reloading) return;
    if (navigator.onLine === false) {
      setOffline(true);
      return;
    }
    setReloading(true);
    // Explicit only. Do not persist form values or replay an interrupted POST.
    let cacheStorage;
    try { cacheStorage = window.caches; } catch { /* Private browsing. */ }
    await reloadLatestApp({ serviceWorker: navigator.serviceWorker, cacheStorage, location: window.location });
  };
  return (
    <div role="status" style={{ padding: '12px', borderRadius: '10px', background: '#ecf8ef', color: '#164b34', fontSize: '14px', marginBottom: '12px' }}>
      {outdated && <strong>A newer version of Staffroom is ready. Reload to continue. </strong>}
      Reloading clears what you typed on this form.
      {offline && <div>Reconnect to the internet before reloading.</div>}
      <div><button type="button" disabled={busy || reloading} onClick={reload}
        style={{ marginTop: 6, color: '#006044', textDecoration: 'underline', fontWeight: 600, background: 'transparent', border: 0, cursor: 'pointer' }}>
        {reloading ? 'Reloading…' : 'Reload latest app'}
      </button></div>
    </div>
  );
}
