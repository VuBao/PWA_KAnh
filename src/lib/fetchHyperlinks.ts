// Plain CSV export never includes hyperlinks (Google strips them), so to get
// the real PDF link attached to each company name we need the Sheets API
// instead.
//
// Google Sheets has TWO different ways a cell can hold a link, and the API
// exposes them differently:
//   1. Manually inserted link (Insert > Link) -> cell.hyperlink
//   2. =HYPERLINK("url", "label") formula      -> cell.userEnteredValue.formulaValue
// This checks both so it works regardless of which one the sheet uses.
//
// Returns a map of rowIndex -> url. rowIndex matches Job.rowIndex from
// parseJobsCsv (both walk the same sheet, so the row numbers line up).
export async function fetchCompanyHyperlinks(
  sheetId: string,
  gid: string,
  apiKey: string
): Promise<Map<number, string>> {
  const fields = "sheets(properties(sheetId),data(rowData(values(hyperlink,userEnteredValue))))";
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?key=${apiKey}&includeGridData=true&fields=${encodeURIComponent(
    fields
  )}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Sheets API lỗi (HTTP ${res.status}). Kiểm tra API key / quyền truy cập.`);
  }

  const data = await res.json();
  const sheets: any[] = data.sheets ?? [];
  const targetSheet = sheets.find((s) => String(s.properties?.sheetId) === String(gid));
  if (!targetSheet) return new Map();

  const rowData: any[] = targetSheet.data?.[0]?.rowData ?? [];
  const map = new Map<number, string>();
  const HYPERLINK_FORMULA_RE = /=HYPERLINK\(\s*"([^"]+)"/i;

  function extractLink(cell: any): string | undefined {
    if (cell?.hyperlink) return cell.hyperlink as string;
    const formula: string | undefined = cell?.userEnteredValue?.formulaValue;
    const match = formula?.match(HYPERLINK_FORMULA_RE);
    return match?.[1];
  }

  rowData.forEach((row, rowIndex) => {
    const values: any[] = row.values ?? [];
    for (const cell of values) {
      const link = extractLink(cell);
      if (link) {
        map.set(rowIndex, link);
        break; // company name is the only linked cell in a job row
      }
    }
  });

  return map;
}
