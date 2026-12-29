// This runs before React, including while the main chunk is being downloaded.
(() => {
  const launch = document.getElementById('staffroom-launch');
  const installed = navigator.standalone === true ||
    matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay)').matches;
  const internalNavigation = document.referrer.startsWith(location.origin + '/') &&
    performance.getEntriesByType('navigation')[0]?.type === 'navigate';
  if (!installed || internalNavigation) {
    launch.remove();
    return;
  }

  const root = document.getElementById('root');
  const retry = launch.querySelector('.launch-retry');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.dataset.launching = '';
  root.inert = true;
  launch.hidden = false;

  // Never strand someone behind the artwork if the bundle or a route cannot load.
  const slow = setTimeout(() => {
    launch.querySelector('.launch-track').hidden = true;
    retry.hidden = false;
  }, 10000);
  retry.querySelector('button').addEventListener('click', () => location.reload());

  let minimumElapsed = reducedMotion;
  function revealWhenReady() {
    // Redirects temporarily empty the root. Guards and Suspense mark their placeholders.
    if (!minimumElapsed || !root.firstElementChild || root.querySelector('[data-launch-pending]')) return;
    observer.disconnect();
    clearTimeout(slow);
    root.inert = false;
    document.documentElement.removeAttribute('data-launching');
    launch.classList.add('leaving');
    setTimeout(() => launch.remove(), reducedMotion ? 0 : 260);
  }

  const observer = new MutationObserver(revealWhenReady);
  observer.observe(root, { childList: true, subtree: true, attributeFilter: ['data-launch-pending'] });
  if (!reducedMotion) {
    setTimeout(() => {
      minimumElapsed = true;
      revealWhenReady();
    }, 780);
  }
})();
