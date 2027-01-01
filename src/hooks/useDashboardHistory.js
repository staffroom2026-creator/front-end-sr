import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';

// One router entry per visible tab or subview, even when a click changes several
// React states. Store tab names and opaque references only. Records stay in memory.
export default function useDashboardHistory({ tab, initialTab, detailKey, details, restore, ready = true }) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  const entries = useRef(new Map());
  const current = useRef(null);
  const signature = JSON.stringify([tab, detailKey]);

  useLayoutEffect(() => {
    if (!ready) return;
    const previous = current.current;
    const { pathname, search, hash, state } = location;
    // A quick Back can return to the same key before the PUSH render commits.
    const sameEntry = previous?.location === location;
    if (!sameEntry && navigationType === 'POP') {
      const saved = entries.current.get(state?.dashboardDetail);
      const target = state?.dashboardTab ?? initialTab;
      const targetSignature = saved?.signature ?? JSON.stringify([target, null]);
      if (targetSignature !== signature) {
        // Restoring an entry must leave the forward stack intact.
        current.current = { location, signature: targetSignature, restoringFrom: signature };
        restore(target, saved?.details);
        return;
      }
    }
    // StrictMode can run the layout effect again before the restoration renders.
    if (sameEntry && previous.restoringFrom === signature) return;
    if (sameEntry && previous.signature !== signature) {
      const nextState = { dashboardTab: tab };
      if (detailKey != null) {
        // Save before navigating so Forward works even after an immediate Back.
        nextState.dashboardDetail = Math.random().toString(36).slice(2);
        entries.current.set(nextState.dashboardDetail, { details, signature });
      }
      current.current = { location, signature, pending: true };
      navigate({ pathname, search, hash }, { state: nextState });
      return;
    }
    if (sameEntry && previous.pending) return;
    current.current = { location, signature };
    if (detailKey != null && state?.dashboardDetail) {
      entries.current.set(state.dashboardDetail, { details, signature });
    }
  });
}
