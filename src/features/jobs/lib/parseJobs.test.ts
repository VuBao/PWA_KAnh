import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseJobsCsv } from "./parseJobs";

describe("parseJobsCsv", () => {
  it("keeps each Mã attached to its source row without shifting later fields", () => {
    const csv = [
      "【募集会社】,,,,,,,,,,,,,,",
      "募集状況,優先度,Mã,会社名,経営形,募集人数,募集地方,特定技能2号 応募,給料,利点,日本語会話,概要,性別,メモ",
      "募集,⭐おすすめ,JP 64,株式会社テスト,ベトナム料理 レストラン,2,東京,可,275000円,寮あり,N3,経験不問,男女,新宿駅",
      ",,,,,,,,,,,,,",
      "募集,🔴急募,JP 24,有限会社サンプル,しゃぶしゃぶ レストラン,1,大阪,不,300000円,,N2,経験者優遇,男女,梅田駅",
    ].join("\n");

    const jobs = parseJobsCsv(csv, { sheetId: "sheet", gid: "123" });

    assert.equal(jobs.length, 2);
    assert.equal(jobs[0].orderCode, "JP 64");
    assert.equal(jobs[0].companyName, "株式会社テスト");
    assert.equal(jobs[0].businessType, "ベトナム料理 レストラン");
    assert.equal(jobs[0].positions, "2");
    assert.equal(jobs[0].rowIndex, 2);

    assert.equal(jobs[1].orderCode, "JP 24");
    assert.equal(jobs[1].companyName, "有限会社サンプル");
    assert.equal(jobs[1].businessType, "しゃぶしゃぶ レストラン");
    assert.equal(jobs[1].positions, "1");
    assert.equal(jobs[1].rowIndex, 4);
  });
});
