import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './app/App.tsx'

// Keep the installed PWA/app shell fresh, especially on iOS Safari where the
// browser can otherwise keep serving an old service worker for a long time.
// Only sw.js is checked on this cadence; Google Sheet data still follows the
// cache rules in useJobs.ts.
const SW_CHECK_INTERVAL_MS = 60 * 1000;
const SW_RELOAD_KEY = 'job-dashboard-sw-reloaded';

async function unregisterServiceWorkers() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
  } catch {
    // Best-effort cleanup for local test mode only.
  }
}

async function registerProductionServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    const alreadyReloaded = sessionStorage.getItem(SW_RELOAD_KEY) === 'true';
    if (!alreadyReloaded) {
      sessionStorage.setItem(SW_RELOAD_KEY, 'true');
      window.location.reload();
    }
  });

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      updateViaCache: 'none',
    });

    sessionStorage.removeItem(SW_RELOAD_KEY);
    await registration.update();

    window.setInterval(() => {
      if (!registration.installing && navigator.onLine) {
        void registration.update();
      }
    }, SW_CHECK_INTERVAL_MS);
  } catch {
    // PWA support is progressive enhancement; the dashboard still works online.
  }
}

if (import.meta.env.MODE === 'test') {
  void unregisterServiceWorkers();
} else {
  void registerProductionServiceWorker();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
