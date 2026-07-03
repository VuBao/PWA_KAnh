import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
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
      },
    }),
  ],
})
