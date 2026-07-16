import { useRef, useState } from "react";
import type { Job } from "../types/job";
import { getJobPreviewUrl, getReadyJobShareUrl } from "../lib/jobLinks";
import { splitNoteLabels } from "../lib/parseJobs";
import { copyJobScreenshot } from "../lib/copyJobScreenshot";
import { shareJobLink } from "../lib/shareJobLink";

const LOCATION_COLORS = [
  "bg-blue-100 text-blue-700",
  "bg-pink-100 text-pink-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-700",
  "bg-purple-100 text-purple-700",
  "bg-cyan-100 text-cyan-700",
  "bg-rose-100 text-rose-700",
  "bg-indigo-100 text-indigo-700",
  "bg-lime-100 text-lime-700",
  "bg-orange-100 text-orange-700",
];

// Same province always gets the same color everywhere in the app (hash the
// name to a stable palette index) rather than a random/positional color.
function locationColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return LOCATION_COLORS[hash % LOCATION_COLORS.length];
}
const levelColor: Record<string, string> = {
  N2: "bg-emerald-100 text-emerald-700",
  N3: "bg-amber-100 text-amber-700",
  "N4+": "bg-sky-100 text-sky-700",
};

function statusStyle(status: string): string {
  const s = status.trim().toLowerCase();
  if (s === "stop") return "border-red-300 bg-red-50";
  if (status.trim() === "募集") return "border-green-300 bg-green-50";
  return "border-slate-200 bg-white";
}

function priorityColor(priority: string): string {
  if (priority.includes("急募")) return "text-red-600";
  if (priority.includes("おすすめ")) return "text-amber-600";
  if (priority.includes("通常")) return "text-slate-400";
  return "text-slate-400";
}

interface JobCardProps {
  job: Job;
  linksReady: boolean;
}

function CameraIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M14.5 4.5 16 7h3a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3l1.5-2.5z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

export function JobCard({ job, linksReady }: JobCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const screenshotBusyRef = useRef(false);
  const [copied, setCopied] = useState(false);
  const [screenshotCopied, setScreenshotCopied] = useState(false);
  const card = statusStyle(job.status);
  const previewUrl = getJobPreviewUrl(job);
  const shareUrl = getReadyJobShareUrl(job, linksReady);
  const usingRealPdfLink = Boolean(previewUrl);
  const noteLabels = splitNoteLabels(job.note);

  async function handleShare() {
    if (!shareUrl) return;
    const result = await shareJobLink(shareUrl);
    if (result === "cancelled") return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleScreenshot() {
    if (!cardRef.current || screenshotBusyRef.current) return;

    screenshotBusyRef.current = true;
    try {
      const cardRect = cardRef.current.getBoundingClientRect();
      await copyJobScreenshot(job, cardRect.width);
      setScreenshotCopied(true);
      setTimeout(() => setScreenshotCopied(false), 1500);
    } catch (error) {
      console.error("[JobCard] Không copy được screenshot:", error);
      window.alert("Không copy được ảnh screenshot. Hãy thử lại trên Chrome/Edge bằng HTTPS hoặc localhost.");
    } finally {
      screenshotBusyRef.current = false;
    }
  }

  return (
    // flex flex-col + h-full: CSS grid stretches all cards in the same row
    // to equal height by default, so wrapping the body in flex-1 pushes the
    // Share button to the same visual bottom edge on every card regardless
    // of how much content is above it.
    // min-w-0 on the card + every text block below is what actually stops
    // long unbroken strings (long salary text, long business type, etc.)
    // from overflowing and breaking the grid layout.
    <div
      ref={cardRef}
      className={`flex h-full min-w-0 flex-col rounded-xl border p-4 shadow-sm hover:shadow-md transition-shadow ${card}`}
    >
      {/* divide-y draws a clean separator between each content "block", so
          a block with unusually long content (e.g. many メモ labels) stays
          visually contained instead of bleeding into neighboring blocks. */}
      <div className="flex-1 divide-y divide-slate-100 overflow-hidden">
        {/* Block: Title */}
        <div className="min-w-0 pb-3">
          <div className="flex items-start justify-between gap-2">
            {/* Company name is intentionally NOT shown here — businessType is
                used as the public-facing job title instead (see feature #5). */}
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                {job.orderCode && (
                  <span
                    className="order-code-badge shrink-0 rounded-full bg-[#EF4444] px-2 py-0.5 text-xs font-bold leading-snug text-white shadow-sm"
                    aria-label={`Mã đơn hàng: ${job.orderCode}`}
                    title={`Mã: ${job.orderCode}`}
                  >
                    <span className="relative z-10" aria-hidden="true">
                      {job.orderCode.split(/(\d+)/).map((part, index) =>
                        /^\d+$/.test(part) ? (
                          <span key={index} className="font-black text-yellow-300">
                            {part}
                          </span>
                        ) : (
                          part
                        )
                      )}
                    </span>
                  </span>
                )}
                <h3
                  className="min-w-0 truncate font-semibold leading-snug text-slate-900"
                  title={job.businessType || undefined}
                >
                  {job.businessType || "Chưa rõ loại hình"}
                </h3>
              </div>
              {job.priority && (
                <p className={`text-xs font-medium mt-0.5 ${priorityColor(job.priority)}`}>
                  {job.priority}
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  levelColor[job.japaneseLevel] ?? "bg-slate-100 text-slate-600"
                }`}
              >
                {job.japaneseLevel || "—"}
              </span>
            </div>
          </div>
        </div>

        {/* Block: Locations */}
        {job.locations.length > 0 && (
          <div className="min-w-0 py-3">
            <div className="flex flex-wrap gap-1.5">
              {job.locations.map((loc) => (
                <span
                  key={loc}
                  className={`max-w-full break-words rounded-full px-2 py-0.5 text-xs font-medium ${locationColor(loc)}`}
                >
                  {loc}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Block: Job info */}
        {/* Fixed-width label column keeps every row (and every card) aligned
            on the same left edge; the value sits right after the label
            instead of being stretched to the far right, so leftover space
            naturally collects at the end of the row instead of as a gap
            between label and value. */}
        <div className="min-w-0 space-y-1.5 py-3 text-sm">
          {(
            [
              ["Lương", job.salary || "—"],
              ["Số lượng", job.positions || "—"],
              ["Giới tính", job.gender || "—"],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex items-baseline gap-2">
              <span className="w-20 shrink-0 text-slate-400">{label}</span>
              <span
                className="min-w-0 truncate font-medium text-slate-800"
                title={typeof value === "string" ? value : undefined}
              >
                {value}
              </span>
            </div>
          ))}
          {/* 概要 (was 経験) now holds a free-text description (can be long), not a
              short あり/なし value, so it gets its own wrapping row instead
              of sharing the truncated single-line style above — full text
              stays visible without breaking the card width. */}
          <div className="flex items-baseline gap-2">
            <span className="w-20 shrink-0 text-slate-400">Tổng quan</span>
            <span className="min-w-0 break-words font-medium text-slate-800">
              {job.experience || "—"}
            </span>
          </div>
        </div>

        {/* Block: Badges */}
        <div className="min-w-0 py-3">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {job.benefits.map((benefit, idx) => (
              <span
                key={`${benefit}-${idx}`}
                className="rounded bg-violet-50 px-2 py-0.5 text-violet-600"
              >
                {benefit}
              </span>
            ))}
            <span
              className={`rounded px-2 py-0.5 ${
                job.technicalSkill2 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
              }`}
            >
              特定技能2号 応募：{job.technicalSkill2 ? "可" : "不"}
            </span>
          </div>
        </div>

        {/* Block: Note labels */}
        {noteLabels.length > 0 && (
          <div className="min-w-0 pt-3">
            <div className="flex flex-wrap gap-1.5">
              {noteLabels.map((label, idx) => (
                <span
                  key={`${label}-${idx}`}
                  className="max-w-full break-words rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs text-amber-700"
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 flex gap-2 self-start">
        <a
          href={previewUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!previewUrl}
          onClick={(event) => {
            if (!previewUrl) event.preventDefault();
          }}
          title={usingRealPdfLink ? "Mở file PDF" : "Chưa lấy được link PDF thật cho job này"}
          className={`rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-600 whitespace-nowrap transition-all duration-150 hover:scale-95 hover:bg-slate-200 hover:shadow-inner active:scale-90 ${
            previewUrl
              ? ""
              : "pointer-events-none cursor-not-allowed opacity-40 hover:scale-100 hover:bg-slate-50"
          }`}
        >
          Preview
        </a>
        <button
          onClick={handleShare}
          disabled={!shareUrl}
          title={
            !linksReady
              ? "Đang lấy link PDF thật cho job này"
              : usingRealPdfLink
                ? "Share link PDF"
                : "Chưa có link PDF, share link tới dòng trong sheet"
          }
          className="rounded-md border border-orange-200 bg-orange-50 px-3 py-1.5 text-[11px] font-medium text-orange-700 whitespace-nowrap transition-all duration-150 hover:scale-95 hover:bg-orange-200 hover:shadow-inner active:scale-90 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100 disabled:hover:bg-orange-50"
        >
          {copied ? "OK" : "Share"}
        </button>
        <button
          onClick={handleScreenshot}
          title="Screenshoot"
          aria-label="Screenshoot"
          className={`inline-flex items-center justify-center rounded-md border border-orange-200 bg-orange-50 px-3 py-1.5 text-orange-700 whitespace-nowrap transition-all duration-150 hover:scale-95 hover:bg-orange-200 hover:shadow-inner active:scale-90 ${
            screenshotCopied ? "ring-2 ring-orange-300" : ""
          }`}
        >
          <CameraIcon className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
