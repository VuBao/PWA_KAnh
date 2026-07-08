// Plain CSV export never includes hyperlinks (Google strips them), so to get
// the real PDF link attached to each company name we need the Sheets API
// instead.
//
// Google Sheets has THREE different ways a cell can hold a link, and the
// API exposes each one differently:
//   1. Manually inserted link (Insert > Link)      -> cell.hyperlink
//   2. =HYPERLINK("url", "label") formula           -> cell.userEnteredValue.formulaValue
//   3. Smart Chip (inserted via @-mention or drag-  -> cell.chipRuns[].chip
//      dropping a Drive file directly into the cell)   .richLinkProperties.uri
// This checks all three so it works regardless of which one the sheet uses.
//
// Returns a map of rowIndex -> url. rowIndex matches Job.rowIndex from
// parseJobsCsv (both walk the same sheet, so the row numbers line up).
export async function fetchCompanyHyperlinks(
  sheetId: string,
  gid: string,
  apiKey: string
): Promise<Map<number, string>> {
  const fields =
    "sheets(properties(sheetId),data(rowData(values(hyperlink,userEnteredValue,chipRuns,formattedValue))))";
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?key=${apiKey}&includeGridData=true&fields=${encodeURIComponent(
    fields
  )}`;

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Sheets API lỗi (HTTP ${res.status}). Kiểm tra API key / quyền truy cập.`);
  }

  const data = await res.json();
  const sheets: any[] = data.sheets ?? [];
  const targetSheet = sheets.find((s) => String(s.properties?.sheetId) === String(gid));
  if (!targetSheet) return new Map();

  const rowData: any[] = targetSheet.data?.[0]?.rowData ?? [];
  const map = new Map<number, string>();
  const unresolvedCells: any[] = [];
  const HYPERLINK_FORMULA_RE = /=HYPERLINK\(\s*"([^"]+)"/i;

  function extractLink(cell: any): string | undefined {
    if (cell?.hyperlink) return cell.hyperlink as string;

    const formula: string | undefined = cell?.userEnteredValue?.formulaValue;
    const formulaMatch = formula?.match(HYPERLINK_FORMULA_RE);
    if (formulaMatch) return formulaMatch[1];

    const chipRuns: any[] = cell?.chipRuns ?? [];
    for (const run of chipRuns) {
      const uri = run?.chip?.richLinkProperties?.uri;
      if (uri) return uri as string;
    }
    return undefined;
  }

  rowData.forEach((row, rowIndex) => {
    const values: any[] = row.values ?? [];
    let found = false;
    for (const cell of values) {
      const link = extractLink(cell);
      if (link) {
        map.set(rowIndex, link);
        found = true;
        break; // company name is the only linked cell in a job row
      }
    }
    // Track rows that have text content but no link found on any cell, so
    // we can print a one-time diagnostic sample below (helps pinpoint any
    // further link formats the sheet might use later).
    if (!found && values.some((c) => c?.formattedValue)) {
      const rowText = values
        .map((c) => c?.formattedValue)
        .filter(Boolean)
        .slice(0, 6)
        .join(" | ");
      unresolvedCells.push({ rowIndex, rowText });
    }
  });

  if (unresolvedCells.length > 0) {
    console.warn(
      `[fetchCompanyHyperlinks] ${unresolvedCells.length} dòng không tìm thấy link (có thể hợp lệ nếu job đó thật sự chưa gắn PDF):`,
      unresolvedCells
    );
  }

  return map;
}
