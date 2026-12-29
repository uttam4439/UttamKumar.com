import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

// Recover cleanly when a lazy route chunk hash goes stale after a fresh deploy
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const recoveryKey = 'of_asset_recovery_ts';
  try {
    const now = Date.now();
    const prev = Number(window.sessionStorage.getItem(recoveryKey) || '0');
    if (now - prev < 15000) return;
    window.sessionStorage.setItem(recoveryKey, String(now));
  } catch {
    // Ignore storage errors in restricted contexts
  }
  window
    .fetch(window.location.href, { cache: 'reload' })
    .catch(() => undefined)
    .finally(() => {
      window.location.reload();
    });
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);

// Clean up scoped pre-render fallback stylesheet once React commits to #root
window.requestAnimationFrame(() => {
  document.getElementById('of-prerender-style')?.remove();
});
