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
interface HyperlinkExtractionResult {
  links: Map<number, string>;
  unresolvedRows: Array<{ rowIndex: number; rowText: string }>;
}

const HYPERLINK_FORMULA_RE = /=HYPERLINK\(\s*"([^"]+)"/i;

function normalizeHeader(s: string): string {
  return s.replace(/[\s\u3000]+/g, "").trim();
}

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

export function extractCompanyHyperlinksFromSheetData(data: any, gid: string): HyperlinkExtractionResult {
  const sheets: any[] = data.sheets ?? [];
  const targetSheet = sheets.find((s) => String(s.properties?.sheetId) === String(gid));
  if (!targetSheet) return { links: new Map(), unresolvedRows: [] };

  const rowData: any[] = targetSheet.data?.[0]?.rowData ?? [];
  const headerRowIndex = rowData.findIndex((row) =>
    (row.values ?? []).some((cell: any) => normalizeHeader(cell?.formattedValue ?? "") === "会社名")
  );
  if (headerRowIndex === -1) return { links: new Map(), unresolvedRows: [] };

  const companyNameColumnIndex = (rowData[headerRowIndex].values ?? []).findIndex(
    (cell: any) => normalizeHeader(cell?.formattedValue ?? "") === "会社名"
  );
  if (companyNameColumnIndex === -1) return { links: new Map(), unresolvedRows: [] };

  const links = new Map<number, string>();
  const unresolvedRows: Array<{ rowIndex: number; rowText: string }> = [];

  rowData.forEach((row, rowIndex) => {
    if (rowIndex <= headerRowIndex) return;

    const values: any[] = row.values ?? [];
    const companyNameCell = values[companyNameColumnIndex];
    const link = extractLink(companyNameCell);
    if (link) {
      links.set(rowIndex, link);
      return;
    }

    if (companyNameCell?.formattedValue) {
      const rowText = values
        .map((c) => c?.formattedValue)
        .filter(Boolean)
        .slice(0, 6)
        .join(" | ");
      unresolvedRows.push({ rowIndex, rowText });
    }
  });

  return { links, unresolvedRows };
}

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
  const { links, unresolvedRows } = extractCompanyHyperlinksFromSheetData(data, gid);

  if (unresolvedRows.length > 0) {
    console.warn(
      `[fetchCompanyHyperlinks] ${unresolvedRows.length} dòng không tìm thấy link trên cột 会社名 (có thể hợp lệ nếu job đó thật sự chưa gắn PDF):`,
      unresolvedRows
    );
  }

  return links;
}
