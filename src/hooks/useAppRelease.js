import { useEffect, useState } from 'react';
import { checkAppRelease } from '../services/networkDiagnostics';

export default function useAppRelease() {
  const [outdated, setOutdated] = useState(false);
  useEffect(() => {
    let disposed = false;
    let checking = false;
    const check = async () => {
      if (checking || document.hidden || navigator.onLine === false) return;
      checking = true;
      const changed = await checkAppRelease(import.meta.env.VITE_STAFFROOM_RELEASE);
      checking = false;
      if (!disposed && changed !== null) setOutdated(changed);
    };
    void check();
    window.addEventListener('focus', check);
    window.addEventListener('online', check);
    window.addEventListener('pageshow', check);
    navigator.serviceWorker?.addEventListener('controllerchange', check);
    return () => {
      disposed = true;
      window.removeEventListener('focus', check);
      window.removeEventListener('online', check);
      window.removeEventListener('pageshow', check);
      navigator.serviceWorker?.removeEventListener('controllerchange', check);
    };
  }, []);
  return outdated;
}
