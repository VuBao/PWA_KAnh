import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // We register the service worker ourselves in main.tsx instead of
      // letting the plugin auto-inject a script tag — needed so we can add
      // a periodic "check for a new version" timer (see main.tsx). Without
      // this, updates are only checked once per fresh page load, which is
      // exactly what let iOS Safari (PWA installed to Home Screen) get
      // stuck on an old build indefinitely.
      injectRegister: false,
      includeAssets: ['favicon-32.png', 'favicon-64.png'],
      // Without this, the manifest link + service worker only get injected
      // into a production build (npm run build && npm run preview) — the
      // dev server (npm run dev) shows nothing in DevTools > Application
      // by default. Enabling it here lets PWA behavior be checked while
      // iterating, no build step needed.
      devOptions: {
        enabled: true,
        type: 'module',
      },
      manifest: {
        name: 'K-Anh Jobs',
        short_name: 'K-Anh Jobs',
        description: 'Dashboard tuyển dụng lấy dữ liệu trực tiếp từ Google Sheet',
        theme_color: '#1e293b',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/pwa/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/pwa/maskable-icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache the built app shell; data itself still comes from the
        // live Google Sheet fetch (not cached by the service worker) so
        // the hourly-refresh logic in useJobs.ts keeps working as-is.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        // iOS Safari in particular is known to keep serving an old cached
        // service worker/app-shell indefinitely unless the new one is
        // forced to activate immediately. These three together make a
        // fresh deploy take over on next visit instead of waiting for all
        // tabs to fully close (which iOS often never triggers on its own).
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
