import type { Job } from "../types/job";

export function getJobPreviewUrl(job: Job): string | undefined {
  return job.pdfUrl;
}

export function getReadyJobShareUrl(job: Job, linksReady: boolean): string | undefined {
  if (!linksReady) return undefined;
  return job.pdfUrl ?? job.sheetRowUrl;
}

