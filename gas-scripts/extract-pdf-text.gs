/**
 * Extract PDF Text — Job Dashboard helper script
 * =================================================
 * Reads the PDF linked on each company-name cell (either a manual hyperlink
 * or an =HYPERLINK() formula), extracts its text content via Google Drive's
 * PDF→Docs conversion, and writes the result into a text column you create.
 *
 * SETUP (one-time):
 * 1. Open your sheet → Extensions → Apps Script.
 * 2. Paste this whole file in, replacing the default Code.gs content.
 * 3. In the Apps Script editor: Services (+) → add "Drive API" (v3) as an
 *    Advanced Google Service. This also needs the Drive API enabled in the
 *    linked Google Cloud project — the "+" dialog gives a direct link for
 *    that; just click it and enable, no extra setup needed.
 * 4. Add a new column in your sheet with a header (any name you like) and
 *    set TEXT_COLUMN_HEADER below to match it exactly.
 * 5. Run `extractAllPdfText` once from the editor (▶ button). The first run
 *    will ask you to authorize — approve it (it's your own script).
 * 6. Re-run as many times as needed — already-filled rows are skipped, so
 *    it's safe to run repeatedly until every row is done. Optionally set up
 *    a time-driven trigger (see setupAutoTrigger at the bottom) to have it
 *    keep going automatically every few minutes without you re-clicking Run.
 */

// ============ CONFIG — edit these to match your sheet ============
const SHEET_NAME = '募集会社';           // tab name, matches the one Job Dashboard reads
const COMPANY_NAME_HEADER = '会社名';    // column holding the hyperlinked company name
const TEXT_COLUMN_HEADER = 'Nội dung PDF'; // <-- rename to whatever you name the new column
const MAX_RUN_SECONDS = 280;              // stop before GAS's 6-minute hard limit (safety margin)
// ====================================================================

function extractAllPdfText() {
  const startTime = Date.now();
  const sheet = SpreadsheetApp.getActive().getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error(`Không tìm thấy sheet tên "${SHEET_NAME}"`);

  const data = sheet.getDataRange().getValues();
  const headerRowIndex = data.findIndex((row) => row.includes(COMPANY_NAME_HEADER));
  if (headerRowIndex === -1) throw new Error(`Không tìm thấy cột "${COMPANY_NAME_HEADER}"`);

  const headerRow = data[headerRowIndex];
  const companyCol = headerRow.indexOf(COMPANY_NAME_HEADER);
  const textCol = headerRow.indexOf(TEXT_COLUMN_HEADER);
  if (textCol === -1) {
    throw new Error(
      `Không tìm thấy cột "${TEXT_COLUMN_HEADER}". Tạo cột đó trong sheet trước, ` +
      `hoặc sửa TEXT_COLUMN_HEADER ở đầu file cho khớp tên cột bạn đã tạo.`
    );
  }

  let processed = 0;
  let skipped = 0;
  let failed = 0;

  for (let r = headerRowIndex + 1; r < data.length; r++) {
    if ((Date.now() - startTime) / 1000 > MAX_RUN_SECONDS) {
      Logger.log(`Dừng theo giờ an toàn ở dòng ${r + 1}. Chạy lại hàm này để tiếp tục.`);
      break;
    }

    const rowNum = r + 1; // 1-indexed for Range API
    const existingText = data[r][textCol];
    if (existingText && String(existingText).trim()) {
      skipped++;
      continue; // already processed — safe to re-run this script anytime
    }

    const companyName = data[r][companyCol];
    if (!companyName) continue; // blank row, nothing to do

    try {
      const fileId = getLinkedFileId(sheet, rowNum, companyCol + 1);
      if (!fileId) continue; // no PDF link on this row, leave blank

      const text = pdfFileIdToText(fileId);
      sheet.getRange(rowNum, textCol + 1).setValue(text);
      processed++;
      Utilities.sleep(300); // small delay, be gentle on Drive API quota
    } catch (err) {
      sheet.getRange(rowNum, textCol + 1).setValue('ERROR: ' + err.message);
      failed++;
      Logger.log(`Lỗi ở dòng ${rowNum}: ${err.message}`);
    }
  }

  Logger.log(`Xong lượt này — Đã xử lý: ${processed}, Bỏ qua (đã có sẵn): ${skipped}, Lỗi: ${failed}`);
}

/**
 * Gets the Drive file ID linked on a cell — handles both a manually
 * inserted link (Insert > Link) and an =HYPERLINK("url", "text") formula.
 */
function getLinkedFileId(sheet, row, col) {
  const cell = sheet.getRange(row, col);

  // Case 1: manual hyperlink
  const richText = cell.getRichTextValue();
  let url = richText ? richText.getLinkUrl() : null;

  // Case 2: =HYPERLINK() formula
  if (!url) {
    const formula = cell.getFormula();
    const match = formula.match(/=HYPERLINK\(\s*"([^"]+)"/i);
    if (match) url = match[1];
  }

  if (!url) return null;

  const idMatch = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return idMatch ? idMatch[1] : null;
}

/**
 * Converts a PDF (by Drive file ID) to a temporary Google Doc — this
 * extracts the real embedded text if the PDF has one, and falls back to
 * OCR automatically for scanned/image-only PDFs — then reads the text back
 * out and deletes the temp Doc.
 */
function pdfFileIdToText(fileId) {
  const blob = DriveApp.getFileById(fileId).getBlob();

  const resource = {
    name: 'tmp_ocr_' + fileId,
    mimeType: MimeType.GOOGLE_DOCS,
  };
  const created = Drive.Files.create(resource, blob, { ocr: true });

  const doc = DocumentApp.openById(created.id);
  const text = doc.getBody().getText();

  DriveApp.getFileById(created.id).setTrashed(true); // clean up the temp copy
  return text.trim();
}

/**
 * OPTIONAL: run this ONCE to set up an automatic trigger that re-runs
 * extractAllPdfText every 10 minutes until every row is filled in, so you
 * don't have to keep clicking Run manually for a large sheet (618+ rows).
 * Go delete the trigger afterward (Triggers ⏰ icon in the left sidebar)
 * once everything is processed, so it stops running.
 */
function setupAutoTrigger() {
  ScriptApp.newTrigger('extractAllPdfText')
    .timeBased()
    .everyMinutes(10)
    .create();
  Logger.log('Đã tạo trigger tự động chạy mỗi 10 phút.');
}
