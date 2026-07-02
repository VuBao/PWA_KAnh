import Papa from "papaparse";
import type { Job } from "../types/job";

// Japanese header text -> Job field name.
// NOTE: this maps by header LABEL, not by column letter, so it keeps working
// even if columns get reordered/inserted in the sheet.
const HEADER_MAP: Record<string, string> = {
  募集状況: "status",
  優先度: "priority",
  会社名: "companyName",
  経営形: "businessType", // NOTE: real sheet header is "経営形" (no 態), confirmed via console diagnostic
  募集人数: "positions",
  募集地方: "locations",
  技能2号: "technicalSkill2",
  給料: "salary",
  家賃補助: "housingSupport",
  日本語会話: "japaneseLevel",
  経験: "experienceRequired",
  性別: "gender",
  深夜: "nightShift",
  メモ: "note",
};

// Strips regular AND full-width spaces so headers like "経営形態　" (with a
// trailing full-width space, common when copy-pasted in Sheets) still match.
function normalizeHeader(s: string): string {
  return s.replace(/[\s\u3000]+/g, "").trim();
}

const NORMALIZED_HEADER_MAP = new Map(
  Object.entries(HEADER_MAP).map(([label, field]) => [normalizeHeader(label), field])
);

// For fields where "any non-empty value" means true (家賃補助, 国外, 深夜),
// e.g. the cell just has a checkmark, an amount, or is left blank.
function hasValue(raw: string): boolean {
  return raw.trim().length > 0;
}

// For 経験 specifically, the cell always contains an explicit word
// ("あり" / "なし"), so it must be checked against "あり" exactly rather
// than just "is this cell non-empty".
function isYes(raw: string): boolean {
  const v = raw.trim();
  return v === "あり" || v === "OK" || v === "○" || v === "有";
}

function splitLocations(raw: string): string[] {
  return raw
    .split(/[\s,、]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// 経営形 often lists multiple business categories in one cell, joined by
// "・" (nakaguro), e.g. "居酒屋・ラーメン・うなぎ料理・カフェ". Split those
// into individual tags so filtering/dropdown options work per-category
// instead of treating each unique combination as its own giant option.
function splitBusinessTypes(raw: string): string[] {
  return raw
    .split(/[・,、\/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Turns free-text メモ content into short label chips, e.g.
// "早く来れる人、Hỗ trợ nhà 3man" -> ["早く来れる人", "Hỗ trợ nhà 3man"]
export function splitNoteLabels(raw: string): string[] {
  return raw
    .split(/[、,;・\/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Parses raw CSV text (as exported from the Google Sheet) into a list of Job.
 *
 * The sheet has a messy layout: a merged title row followed by the real
 * header row (auto-detected by looking for "会社名"). Any row without a
 * company name is skipped (blank spacer rows, stray section labels, etc).
 *
 * NOTE: an earlier version tried to detect "category" section-header rows
 * (e.g. "NHÀ HÀNG") using a "row has only 1 non-empty cell" heuristic. That
 * heuristic was unreliable — a real job row with sparse data could also
 * have just 1 non-empty cell, which then mislabeled every job after it.
 * It has been removed rather than patched.
 *
 * `sheetMeta` is used only to build a fallback "jump to this row" link
 * (sheetRowUrl) for the Share button, in case the real PDF hyperlink
 * couldn't be fetched from the Sheets API.
 */
export function parseJobsCsv(
  csvText: string,
  sheetMeta: { sheetId: string; gid: string }
): Job[] {
  const result = Papa.parse<string[]>(csvText, { skipEmptyLines: false });
  const rows = result.data;

  const headerRowIndex = rows.findIndex((row) => row.includes("会社名"));
  if (headerRowIndex === -1) {
    throw new Error("Không tìm thấy dòng header (cột '会社名') trong CSV.");
  }

  const headerRow = rows[headerRowIndex];
  // columnIndex -> job field name (only for recognized headers)
  const fieldByColumn = new Map<number, string>();
  headerRow.forEach((label, colIndex) => {
    const field = NORMALIZED_HEADER_MAP.get(normalizeHeader(label));
    if (field) fieldByColumn.set(colIndex, field);
  });

  // Diagnostic: if some expected columns weren't found, log exactly what
  // was in the header row so a mismatch (typo, extra column, different
  // sheet layout...) can be spotted immediately from the browser console.
  const foundFields = new Set(fieldByColumn.values());
  const missingFields = Object.values(HEADER_MAP).filter((f) => !foundFields.has(f));
  if (missingFields.length > 0) {
    console.warn(
      "[parseJobsCsv] Không map được các field:",
      missingFields,
      "\nHeader row thực tế đọc được:",
      headerRow
    );
  }

  const jobs: Job[] = [];

  for (let i = headerRowIndex + 1; i < rows.length; i++) {
    const row = rows[i];

    const record: Record<string, string> = {};
    fieldByColumn.forEach((field, colIndex) => {
      record[field] = (row[colIndex] ?? "").trim();
    });

    if (!record.companyName) continue; // not a real job row, skip safely

    // Google Sheets rows are 1-indexed in the UI/URL, our `i` is 0-indexed.
    const sheetRowUrl = `https://docs.google.com/spreadsheets/d/${sheetMeta.sheetId}/edit#gid=${sheetMeta.gid}&range=A${i + 1}`;

    jobs.push({
      id: `${i}-${record.companyName}`,
      rowIndex: i,
      status: record.status ?? "",
      priority: record.priority ?? "",
      companyName: record.companyName,
      businessType: record.businessType ?? "",
      businessTypes: splitBusinessTypes(record.businessType ?? ""),
      positions: Number(record.positions) || 0,
      locations: splitLocations(record.locations ?? ""),
      technicalSkill2: isYes(record.technicalSkill2 ?? ""),
      salary: record.salary ?? "",
      housingSupport: hasValue(record.housingSupport ?? ""),
      japaneseLevel: record.japaneseLevel ?? "",
      experienceRequired: isYes(record.experienceRequired ?? ""),
      gender: record.gender ?? "",
      nightShift: hasValue(record.nightShift ?? ""),
      note: record.note ?? "",
      sheetRowUrl,
    });
  }

  return jobs;
}
