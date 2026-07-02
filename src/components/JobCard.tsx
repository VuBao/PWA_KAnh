import { useState } from "react";
import type { Job } from "../types/job";
import { splitNoteLabels } from "../lib/parseJobs";

const levelColor: Record<string, string> = {
  N2: "bg-emerald-100 text-emerald-700",
  N3: "bg-amber-100 text-amber-700",
  "N4+": "bg-sky-100 text-sky-700",
};

function statusStyle(status: string): { card: string; badge: string } {
  const s = status.trim().toLowerCase();
  if (s === "stop") {
    return {
      card: "border-red-300 bg-red-50",
      badge: "bg-red-100 text-red-700",
    };
  }
  if (status.trim() === "募集") {
    return {
      card: "border-green-300 bg-green-50",
      badge: "bg-green-100 text-green-700",
    };
  }
  return { card: "border-slate-200 bg-white", badge: "bg-slate-100 text-slate-500" };
}

function priorityColor(priority: string): string {
  if (priority.includes("急募")) return "text-red-600";
  if (priority.includes("おすすめ")) return "text-amber-600";
  if (priority.includes("通常")) return "text-slate-400";
  return "text-slate-400";
}

export function JobCard({ job }: { job: Job }) {
  const isStop = job.status.trim().toLowerCase() === "stop";
  // Stop jobs start collapsed (just a thin summary row) to keep the closed
  // jobs from taking up as much visual space as active listings; expanding
  // is an explicit click, not automatic.
  const [expanded, setExpanded] = useState(!isStop);
  const [copied, setCopied] = useState(false);
  const { card, badge } = statusStyle(job.status);
  const usingRealPdfLink = Boolean(job.pdfUrl);
  const noteLabels = splitNoteLabels(job.note);

  async function handleShare() {
    // Prefer the real PDF hyperlink attached to the company name in the
    // sheet; fall back to a link that jumps straight to that row.
    const link = job.pdfUrl ?? job.sheetRowUrl;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      window.open(link, "_blank");
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (isStop && !expanded) {
    // self-start: without this, CSS grid stretches every item in the row
    // to match the tallest card, which would make this compact row look
    // like a huge mostly-empty box next to full-height active job cards.
    return (
      <div className={`flex min-w-0 items-center justify-between gap-2 self-start rounded-xl border p-3 ${card}`}>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-500">
            {job.businessType || "Chưa rõ loại hình"}
          </p>
          <span className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${badge}`}>
            {job.status}
          </span>
        </div>
        <button
          onClick={() => setExpanded(true)}
          className="shrink-0 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-500 hover:bg-slate-50"
        >
          Xem job đã đóng
        </button>
      </div>
    );
  }

  return (
    // flex flex-col + h-full: CSS grid stretches all cards in the same row
    // to equal height by default, so wrapping the body in flex-1 pushes the
    // Share button to the same visual bottom edge on every card regardless
    // of how much content is above it.
    // min-w-0 on the card + every text block below is what actually stops
    // long unbroken strings (long salary text, long business type, etc.)
    // from overflowing and breaking the grid layout.
    <div className={`flex h-full min-w-0 flex-col rounded-xl border p-4 shadow-sm hover:shadow-md transition-shadow ${card}`}>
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
              <h3 className="break-words font-semibold text-slate-900 leading-snug">
                {job.businessType || "Chưa rõ loại hình"}
              </h3>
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
              {isStop && (
                <button
                  onClick={() => setExpanded(false)}
                  className="text-[11px] text-slate-400 underline hover:text-slate-600"
                >
                  Thu gọn
                </button>
              )}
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
                  className="max-w-full break-words rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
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
              ["Kinh nghiệm", job.experienceRequired ? "Có yêu cầu" : "Không yêu cầu"],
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
        </div>

        {/* Block: Badges */}
        <div className="min-w-0 py-3">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {job.housingSupport && (
              <span className="rounded bg-violet-50 px-2 py-0.5 text-violet-600">Hỗ trợ nhà ở</span>
            )}
            {job.technicalSkill2 && (
              <span className="rounded bg-teal-50 px-2 py-0.5 text-teal-600">技能2号</span>
            )}
            {job.nightShift && (
              <span className="rounded bg-rose-50 px-2 py-0.5 text-rose-600">Ca đêm</span>
            )}
            {job.status && (
              <span className={`rounded px-2 py-0.5 font-medium ${badge}`}>{job.status}</span>
            )}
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

      <button
        onClick={handleShare}
        title={usingRealPdfLink ? "Copy link PDF" : "Chưa có link PDF, copy link tới dòng trong sheet"}
        className="mt-3 w-1/5 self-start rounded-md border border-slate-200 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 transition-colors whitespace-nowrap"
      >
        {copied ? "OK" : "Share"}
      </button>
    </div>
  );
}
