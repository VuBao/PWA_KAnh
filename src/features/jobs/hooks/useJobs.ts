import { useEffect, useRef, useState } from "react";
import type { Job } from "../types/job";
import { parseJobsCsv } from "../lib/parseJobs";
import { fetchCompanyHyperlinks } from "../lib/fetchHyperlinks";

// Sheet ID + gid taken from the Google Sheet URL you shared.
// Sheet must be shared as "Anyone with the link can view" for this to work
// without authentication.
const SHEET_ID =
  import.meta.env.VITE_SHEET_ID ?? "1VP3TINk_jwojPJMoG1G6-kPGW0NrFPMc6LAVUJtP5fk";
const SHEET_GID = import.meta.env.VITE_SHEET_GID ?? "1315453280";
// Optional: only needed for the Share button to return the real PDF link.
// Without it, jobs still load fine, Share just falls back to a sheet-row link.
const GOOGLE_API_KEY = import.meta.env.VITE_GOOGLE_API_KEY ?? "";
const DISABLE_JOBS_CACHE = import.meta.env.VITE_DISABLE_JOBS_CACHE === "true";
const parsedPollIntervalMs = Number.parseInt(import.meta.env.VITE_JOBS_POLL_INTERVAL_MS ?? "", 10);
const JOBS_POLL_INTERVAL_MS =
  Number.isFinite(parsedPollIntervalMs) && parsedPollIntervalMs > 0 ? parsedPollIntervalMs : 0;

const CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${SHEET_GID}`;

// Data only ever refreshes from Google once per hour, right at :00 — not on
// a rolling timer. Any page load/reload within the same hour reuses the
// cached snapshot from localStorage instead of hitting the network again.
// A tab that's already open never auto-refreshes itself mid-session; it
// only picks up the new hour's data the next time it's reloaded.
// v2 adds orderCode; changing the key prevents old cached jobs from hiding
// the new badge until the next hourly refresh after a deployment.
const CACHE_KEY = "job-dashboard-cache-v2";

interface CachedPayload {
  hourKey: string;
  jobs: Job[];
}

// e.g. "2026-07-02T14" — local wall-clock hour, so it matches what the user
// actually sees on their clock, not UTC.
function currentHourKey(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}`;
}

function readCache(): CachedPayload | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedPayload;
    if (!parsed?.hourKey || !Array.isArray(parsed.jobs)) return null;
    return parsed;
  } catch {
    return null; // corrupted cache is treated the same as no cache
  }
}

function writeCache(hourKey: string, jobs: Job[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ hourKey, jobs }));
  } catch (e) {
    console.warn("[Job Dashboard] Không lưu được cache vào localStorage:", e);
  }
}

interface UseJobsResult {
  jobs: Job[];
  loading: boolean;
  error: string | null;
  linksReady: boolean; // true once real PDF hyperlinks have been merged in
  refetch: () => void; // forces a real fetch, bypassing the hourly cache
}

export function useJobs(): UseJobsResult {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [linksReady, setLinksReady] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const hasLoadedOnceRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const hourKey = currentHourKey();
    const forceRefetch = reloadKey > 0 || DISABLE_JOBS_CACHE;

    async function mergePdfLinks(parsed: Job[]): Promise<Job[]> {
      if (GOOGLE_API_KEY) {
        try {
          const linkMap = await fetchCompanyHyperlinks(SHEET_ID, SHEET_GID, GOOGLE_API_KEY);
          if (cancelled) return parsed;
          const linkedJobs = parsed.map((job) => ({ ...job, pdfUrl: linkMap.get(job.rowIndex) }));
          setJobs(linkedJobs);
          return linkedJobs;
        } catch (linkErr) {
          console.warn("Không lấy được hyperlink PDF, Share sẽ dùng link dự phòng:", linkErr);
          return parsed;
        } finally {
          if (!cancelled) setLinksReady(true);
        }
      }

      console.warn(
        "[Job Dashboard] VITE_GOOGLE_API_KEY chưa được cấu hình -> nút Share sẽ dùng link dự phòng (link tới dòng trong sheet) thay vì link PDF thật. Xem README để cấu hình."
      );
      setLinksReady(true);
      return parsed;
    }

    async function loadFromNetwork() {
      if (!hasLoadedOnceRef.current) setLoading(true);
      setError(null);
      setLinksReady(false);
      try {
        // cache: 'no-store' bypasses the browser's HTTP cache; the extra
        // _t= query param makes each request a distinct URL, which also
        // defeats any caching at Google's edge/CDN layer keyed on the exact
        // URL. Both matter — without them, "Làm mới dữ liệu" could still
        // silently serve a stale response even though our own hourly
        // localStorage cache was correctly bypassed.
        const res = await fetch(`${CSV_URL}&_t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) {
          throw new Error(
            `Không tải được sheet (HTTP ${res.status}). Kiểm tra sheet đã share "Anyone with link" chưa.`
          );
        }
        const csvText = await res.text();
        let parsed = parseJobsCsv(csvText, { sheetId: SHEET_ID, gid: SHEET_GID });
        if (cancelled) return;
        hasLoadedOnceRef.current = true;
        setJobs(parsed);
        setLoading(false);

        // Hyperlinks are fetched separately and merged in afterwards, so a
        // failure here (e.g. missing/invalid API key) never blocks the main
        // dashboard from showing data.
        parsed = await mergePdfLinks(parsed);

        if (!cancelled && !DISABLE_JOBS_CACHE) writeCache(hourKey, parsed);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Lỗi không xác định khi tải dữ liệu.");
          setLoading(false);
        }
      }
    }

    if (!forceRefetch) {
      const cached = readCache();
      if (cached && cached.hourKey === hourKey) {
        // Same hour as last fetch -> reuse cached snapshot, no network call.
        hasLoadedOnceRef.current = true;
        setJobs(cached.jobs);
        setLoading(false);
        if (!GOOGLE_API_KEY || cached.jobs.some((job) => job.pdfUrl)) {
          setLinksReady(true);
        } else {
          setLinksReady(false);
          void mergePdfLinks(cached.jobs).then((linkedJobs) => {
            if (!cancelled) writeCache(hourKey, linkedJobs);
          });
        }
        return () => {
          cancelled = true;
        };
      }
    }

    loadFromNetwork();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!JOBS_POLL_INTERVAL_MS) return;

    const intervalId = window.setInterval(() => {
      setReloadKey((k) => k + 1);
    }, JOBS_POLL_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, []);

  return { jobs, loading, error, linksReady, refetch: () => setReloadKey((k) => k + 1) };
}
