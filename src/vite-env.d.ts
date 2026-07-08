/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_SHEET_ID?: string;
  readonly VITE_SHEET_GID?: string;
  readonly VITE_GOOGLE_API_KEY?: string;
  readonly VITE_DISABLE_JOBS_CACHE?: string;
  readonly VITE_JOBS_POLL_INTERVAL_MS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
