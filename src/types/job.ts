// Job data structure, mapped from the "【募集会社】" Google Sheet columns.
export interface Job {
  id: string;
  rowIndex: number; // 0-based row index in the raw sheet grid (internal use: matching hyperlinks)
  status: string; // 募集状況 (recruiting status, e.g. "募集" / "Stop")
  priority: string; // 優先度 — one of 🔴急募 / ⭐おすすめ / ⚪通常
  companyName: string; // 会社名 — kept for internal use only (Share link), never rendered in UI
  businessType: string; // 経営形 — raw text, kept as-is for display (e.g. "居酒屋・ラーメン")
  businessTypes: string[]; // same field, split into individual tags for filtering (e.g. ["居酒屋", "ラーメン"])
  positions: number; // 募集人数
  locations: string[]; // 募集地方, split into individual area tags
  technicalSkill2: boolean; // 技能2号 (was 国外) — あり = true, なし = false
  salary: string; // 給料 (kept as raw text, format is inconsistent in the sheet)
  housingSupport: boolean; // 家賃補助
  japaneseLevel: string; // 日本語会話 (N2 / N3 / N4+ ...)
  experienceRequired: boolean; // 経験 (あり = true)
  gender: string; // 性別 (男 / 女 / 男女)
  nightShift: boolean; // 深夜
  note: string; // メモ
  pdfUrl?: string; // hyperlink attached to the company name cell (PDF), if resolved via Sheets API
  sheetRowUrl: string; // always-available fallback link: jumps straight to this row in the sheet
}

