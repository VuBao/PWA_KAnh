import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.tsx'

// Checks for a newer deployed version every hour (same cadence as the data
// refresh in useJobs.ts) — needed because iOS Safari (PWA installed to Home
// Screen in particular) otherwise only checks once when the app is first
// opened, and can happily keep running an old cached build indefinitely if
// the user never fully closes it. registerType: 'autoUpdate' in
// vite.config.ts means once a newer version is found, it activates and
// reloads automatically — no prompt, no action needed from the user.
const CHECK_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

registerSW({
  immediate: true,
  onRegisteredSW(swUrl, registration) {
    if (!registration) return;
    setInterval(async () => {
      if (registration.installing || !navigator.onLine) return;
      try {
        const resp = await fetch(swUrl, {
          cache: 'no-store',
          headers: { 'cache-control': 'no-cache' },
        });
        if (resp.status === 200) await registration.update();
      } catch {
        // Offline or network hiccup — just skip this check, next interval retries.
      }
    }, CHECK_INTERVAL_MS);
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
