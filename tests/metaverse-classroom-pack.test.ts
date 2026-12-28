import { describe, it, expect } from "vitest";
import {
  buildDetailedClassReportCsv,
  buildQuizTemplateCsv,
  getQuizPresetPackById,
  parseCsvRecords,
  parseQuizzesCsv,
  QUIZ_PRESET_PACKS,
  SEED_METAVERSE_QUIZZES,
  TOWN_EMOTES,
} from "@repo/utils/metaverse";
import {
  buildSlackAlertPayload,
  checkEndpoint,
  evaluateSmokeResults,
} from "../scripts/metaverse-smoke-check.mjs";

describe("Quiz Preset Packs & CSV Bulk Upload Parser", () => {
  it("provides 3 distinct grade preset packs with 24 valid non-duplicate quizzes", () => {
    expect(QUIZ_PRESET_PACKS).toHaveLength(3);
    const seedPrompts = new Set(SEED_METAVERSE_QUIZZES.map((q) => q.prompt.trim()));
    const presetPrompts = new Set<string>();

    for (const pack of QUIZ_PRESET_PACKS) {
      expect(getQuizPresetPackById(pack.id)?.id).toBe(pack.id);
      expect(pack.items).toHaveLength(8);
      expect(pack.items.filter((i) => i.quizType === "ox")).toHaveLength(5);
      expect(pack.items.filter((i) => i.quizType === "short")).toHaveLength(3);

      for (const item of pack.items) {
        expect(item.gradeTrack).toBe(pack.gradeTrack);
        expect(item.prompt.length).toBeGreaterThanOrEqual(5);
        expect(item.explanation.length).toBeGreaterThanOrEqual(5);
        expect(item.acceptedAnswers.length).toBeGreaterThan(0);
        expect(item.rewardAmount).toBeGreaterThanOrEqual(100);
        expect(seedPrompts.has(item.prompt.trim())).toBe(false);
        expect(presetPrompts.has(item.prompt.trim())).toBe(false);
        presetPrompts.add(item.prompt.trim());
      }
    }
  });

  it("round-trips buildQuizTemplateCsv through parseQuizzesCsv cleanly", () => {
    const template = buildQuizTemplateCsv();
    expect(template.startsWith("\uFEFF")).toBe(true);

    const parsed = parseQuizzesCsv(template);
    expect(parsed.errors).toEqual([]);
    expect(parsed.valid).toHaveLength(3);
    expect(parsed.valid[2]).toMatchObject({ gradeTrack: "high", category: "investing", acceptedAnswers: ["자산배분"] });
    expect(parsed.valid[0]?.quizType).toBe("ox");
    expect(parsed.valid[0]?.acceptedAnswers).toEqual(["O"]);
    expect(parsed.valid[1]?.quizType).toBe("short");
    expect(parsed.valid[1]?.acceptedAnswers).toEqual(["기회비용"]);
  });

  it("distinguishes the combined teen audience from the old high-school track", () => {
    const csv = buildQuizTemplateCsv().replace("중·고등", "고등학생");
    expect(parseQuizzesCsv(csv).valid[1]?.gradeTrack).toBe("middle");
    expect(parseQuizzesCsv(csv.replace("교육 대상", "학년트랙")).valid[1]?.gradeTrack).toBe("high");
  });

  it("parses RFC 4180 quoted commas, escaped quotes, and flags invalid rows accurately", () => {
    const rawCsv = [
      "학년트랙,유형,카테고리,문제,정답,힌트,해설,보상금액(원)",
      '초등,OX,저축,"저축, 예산 관리 ""선저축 후소비""는 좋은 습관이다.",o,,먼저 저축하고 남은 돈으로 계획 소비해요.,1200',
      "중등,단답형,투자,주가지수를 추종하는 상장지수펀드 약자는?,ETF|상장지수펀드,,적은 금액으로 분산 투자할 수 있어요.,",
      "유치원,OX,용돈,학년 트랙이 잘못된 문제입니다.,O,,해설은 충분히 깁니다.,1000",
      "고등,OX,신용,정답이 O/X가 아닌 잘못된 문제입니다.,YES,,해설은 충분히 깁니다.,1000",
      "고등,단답형,신용,짧음,정답,,해설은 충분히 깁니다.,1000",
    ].join("\r\n");

    const records = parseCsvRecords(rawCsv);
    expect(records).toHaveLength(6);

    const result = parseQuizzesCsv(rawCsv);
    expect(result.valid).toHaveLength(2);
    expect(result.valid[0]?.prompt).toBe(
      '저축, 예산 관리 "선저축 후소비"는 좋은 습관이다.',
    );
    expect(result.valid[0]?.acceptedAnswers).toEqual(["O"]);
    expect(result.valid[1]?.acceptedAnswers).toEqual(["ETF", "상장지수펀드"]);
    expect(result.valid[1]?.hintText).toBe("E_F");
    expect(result.valid[1]?.rewardAmount).toBe(1000);

    expect(result.errors).toHaveLength(3);
    expect(result.errors.map((e) => e.rowNumber)).toEqual([4, 5, 6]);
  });

  it("rejects CSV missing required headers", () => {
    const res = parseQuizzesCsv("이름,점수\n민수,100");
    expect(res.valid).toHaveLength(0);
    expect(res.errors[0]?.reason).toContain("필수 열 헤더");
  });
});

describe("Detailed Class Report CSV & Presence Emotes", () => {
  it("builds detailed class report CSV with summary KPIs, BOM, and formula escaping", () => {
    const csv = buildDetailedClassReportCsv({
      className: "=5학년 2반",
      classCode: "CLASS2026",
      exportedAtIso: "2026-12-27T01:00:00.000Z",
      rows: [
        {
          nickname: "+지수",
          gradeTrack: "초등",
          virtualDay: 4,
          cash: 1500,
          savings: 4500,
          totalAssets: 6000,
          totalEarned: 7000,
          totalWantSpent: 1000,
          totalAssetSpent: 1500,
          totalInterestEarned: 450,
          savingsRate: 75,
          assetRatio: 60,
          quizAccuracy: 90,
          totalQuizAttempts: 10,
          impulseControlRate: 100,
          ownedItemCount: 3,
          personaTitle: "전략적 자산 설계자",
          updatedAt: "2026-12-27T00:55:00.000Z",
        },
      ],
    });

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("'=5학년 2반");
    expect(csv).toContain("'+지수");
    expect(csv).toContain("충동방어율(%)");
    expect(csv).toContain("전략적 자산 설계자");
  });

  it("exposes supported classroom emotes", () => {
    expect(TOWN_EMOTES).toEqual(["👍", "🎉", "💡", "💖", "👋"]);
  });
});

describe("Production Smoke Monitor & Slack Alert Payload", () => {
  it("evaluates passing and failing endpoints cleanly", async () => {
    const mockFetch = async (url: string) => {
      if (url.endsWith("/api/health")) {
        return new Response(
          JSON.stringify({ ok: true, db: "ok", latencyMs: 18 }),
          { status: 200 },
        );
      }
      return new Response("Internal error", { status: 503 });
    };

    const health = await checkEndpoint(
      {
        id: "health",
        label: "DB 헬스",
        url: "https://metaverse.youthfinlab.com/api/health",
        expectStatus: 200,
        expectJsonOk: true,
      },
      mockFetch as unknown as typeof fetch,
    );
    expect(health.ok).toBe(true);
    expect(health.detail).toContain("DB ok");

    const broken = await checkEndpoint(
      {
        id: "home",
        label: "메인",
        url: "https://metaverse.youthfinlab.com/",
        expectStatus: 200,
        expectText: "유스핀",
      },
      mockFetch as unknown as typeof fetch,
    );
    expect(broken.ok).toBe(false);
    expect(broken.status).toBe(503);

    const summary = evaluateSmokeResults([health, broken]);
    expect(summary.allPassed).toBe(false);
    expect(summary.passedCount).toBe(1);
    expect(summary.failed).toHaveLength(1);

    const slack = buildSlackAlertPayload({
      summary,
      results: [health, broken],
      trigger: "schedule",
      commitSha: "58a37473ff025b8aff67b2b841f79b7e6c7c8876",
      runUrl: "https://github.com/prove-ability/youthfinlab-platform/actions/runs/1",
    });
    expect(slack.text).toContain("장애/지연 감지");
    expect(slack.blocks).toHaveLength(3);
  });
});
