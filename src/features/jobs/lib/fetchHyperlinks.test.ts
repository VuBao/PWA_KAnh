import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractCompanyHyperlinksFromSheetData } from "./fetchHyperlinks";

describe("extractCompanyHyperlinksFromSheetData", () => {
  it("extracts only links attached to the company-name column", () => {
    const data = {
      sheets: [
        {
          properties: { sheetId: 123 },
          data: [
            {
              rowData: [
                { values: [{ formattedValue: "【募集会社】" }] },
                {
                  values: [
                    { formattedValue: "募集状況" },
                    { formattedValue: "会社名" },
                    { formattedValue: "メモ" },
                  ],
                },
                {
                  values: [
                    { formattedValue: "募集" },
                    {
                      formattedValue: "株式会社テスト",
                      hyperlink: "https://drive.google.com/file/d/job-pdf/view",
                    },
                    {
                      formattedValue: "wrong link",
                      hyperlink: "https://docs.google.com/spreadsheets/d/full-sheet/edit",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const result = extractCompanyHyperlinksFromSheetData(data, "123");

    assert.equal(result.links.get(2), "https://drive.google.com/file/d/job-pdf/view");
  });

  it("supports HYPERLINK formulas on the company-name column", () => {
    const data = {
      sheets: [
        {
          properties: { sheetId: "sheet" },
          data: [
            {
              rowData: [
                {
                  values: [
                    { formattedValue: "募集状況" },
                    { formattedValue: "会社名" },
                  ],
                },
                {
                  values: [
                    { formattedValue: "募集" },
                    {
                      formattedValue: "株式会社テスト",
                      userEnteredValue: {
                        formulaValue:
                          '=HYPERLINK("https://drive.google.com/file/d/formula-pdf/view", "株式会社テスト")',
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const result = extractCompanyHyperlinksFromSheetData(data, "sheet");

    assert.equal(result.links.get(1), "https://drive.google.com/file/d/formula-pdf/view");
  });
});

