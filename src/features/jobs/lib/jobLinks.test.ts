import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getJobPreviewUrl, getReadyJobShareUrl } from "./jobLinks";
import type { Job } from "../types/job";

const baseJob: Job = {
  id: "job-1",
  rowIndex: 4,
  status: "募集",
  priority: "🔴 急募",
  orderCode: "JP 64",
  companyName: "Example Co",
  businessType: "レストラン",
  businessTypes: ["レストラン"],
  positions: "1",
  locations: ["東京"],
  technicalSkill2: true,
  salary: "250,000 円～",
  benefits: [],
  japaneseLevel: "N3",
  experience: "あり",
  gender: "男女",
  note: "",
  sheetRowUrl: "https://docs.google.com/spreadsheets/d/sheet/edit#gid=1&range=A5",
};

describe("job link selection", () => {
  it("does not expose the sheet fallback before PDF link loading is finished", () => {
    assert.equal(getReadyJobShareUrl(baseJob, false), undefined);
  });

  it("prefers the real PDF link when it is available", () => {
    const job = { ...baseJob, pdfUrl: "https://drive.google.com/file/d/pdf/view" };

    assert.equal(getJobPreviewUrl(job), job.pdfUrl);
    assert.equal(getReadyJobShareUrl(job, true), job.pdfUrl);
  });

  it("uses the row fallback only after link loading is finished and no PDF exists", () => {
    assert.equal(getReadyJobShareUrl(baseJob, true), baseJob.sheetRowUrl);
  });
});
