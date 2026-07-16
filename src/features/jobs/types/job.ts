// Job data structure, mapped from the "【募集会社】" Google Sheet columns.
export interface Job {
  id: string;
  rowIndex: number; // 0-based row index in the raw sheet grid (internal use: matching hyperlinks)
  status: string; // 募集状況 (recruiting status, e.g. "募集" / "Stop")
  priority: string; // 優先度 — one of 🔴急募 / ⭐おすすめ / ⚪通常
  orderCode: string; // Mã — public order/job code from column C (e.g. "JP 64")
  companyName: string; // 会社名 — kept for internal use only (Share link), never rendered in UI
  businessType: string; // 経営形 — raw text, kept as-is for display (e.g. "居酒屋・ラーメン")
  businessTypes: string[]; // same field, split into individual tags for filtering (e.g. ["居酒屋", "ラーメン"])
  positions: string; // 募集人数 — raw text, kept exact to whatever's in the sheet (no numeric parsing)
  locations: string[]; // 募集地方, split into individual area tags
  technicalSkill2: boolean; // 特定技能2号 応募 — 可/OK/あり = true, 不/blank = false
  salary: string; // 給料 (kept as raw text, format is inconsistent in the sheet)
  benefits: string[]; // 利点 (was 家賃補助) — comma-separated perks, e.g. "Hỗ trợ nhà, về sớm, nghỉ CN"
  japaneseLevel: string; // 日本語会話 (N2 / N3 / N4+ ...)
  experience: string; // 概要 (was 経験 — renamed in the sheet) — free-text description, used to be あり/なし boolean
  gender: string; // 性別 (男 / 女 / 男女)
  note: string; // メモ
  pdfUrl?: string; // hyperlink attached to the company name cell (PDF), if resolved via Sheets API
  sheetRowUrl: string; // always-available fallback link: jumps straight to this row in the sheet
}
