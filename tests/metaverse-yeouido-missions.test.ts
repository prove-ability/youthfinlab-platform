import { describe, expect, it } from "vitest";
import {
  EVENT_BUDGET,
  MARKET_VALUES,
  YEOUIDO_PLACES,
  evaluateYeouidoMission,
  nextYeouidoPlace,
} from "../apps/metaverse/lib/yeouido-missions";

describe("여의도 금융회사 탐방", () => {
  it("일주일 뒤에 예약금을 낼 수 있는 여러 예산 배분을 인정한다", () => {
    const bank = (available: number) => evaluateYeouidoMission({ place: "bank", available });
    expect(bank(90_000)).toMatchObject({ passed: false, explanation: expect.stringContaining("10,000원") });
    for (const available of [100_000, 120_000, EVENT_BUDGET]) {
      expect(bank(available).passed).toBe(true);
    }
    expect(bank(120_000).explanation).toContain("180,000원");
    for (const amount of [-1, NaN, EVENT_BUDGET + 1]) expect(bank(amount).passed).toBe(false);
  });

  it("가격이 오른 경우와 내린 경우를 모두 비교한다", () => {
    expect(MARKET_VALUES).toEqual([110_000, 90_000]);
    for (const first of ["enough", "short"]) {
      for (const second of ["enough", "short"]) {
        expect(evaluateYeouidoMission({ place: "securities", first, second }).passed).toBe(
          first === "enough" && second === "short",
        );
      }
    }
  });

  it("팀의 취소와 행사장 폐쇄 상황에 맞게 가상 보험 보상금을 비교한다", () => {
    for (const first of ["A", "B"]) {
      for (const second of ["A", "B"]) {
        expect(evaluateYeouidoMission({ place: "insurance", first, second }).passed).toBe(
          first === "B" && second === "A",
        );
      }
    }
  });

  it("신용카드 결제 예정액을 한 번만 빼고 숫자 단위와 형식을 확인한다", () => {
    const card = (amount: string) => evaluateYeouidoMission({ place: "card", amount });
    expect(card("220000").passed).toBe(true);
    expect(card(" 220,000 ").passed).toBe(true);
    for (const amount of ["", "22", "300000", "140000", "22,0000", "2.2e5", "220000asdf"]) {
      expect(card(amount).passed).toBe(false);
    }
  });

  it("출발 지점과 무관하게 미완료 회사만 안내하고 네 곳을 모두 마치면 광장으로 보낸다", () => {
    for (const first of YEOUIDO_PLACES) {
      const visited: string[] = [];
      let current: (typeof YEOUIDO_PLACES)[number] | null = first;
      for (let i = 0; i < YEOUIDO_PLACES.length; i++) {
        if (!current) throw new Error("아직 체험을 마치지 못한 회사가 있습니다.");
        expect(visited.includes(current)).toBe(false);
        const next = nextYeouidoPlace(current, visited);
        visited.push(current);
        expect(nextYeouidoPlace(current, visited)).toBe(next);
        current = next;
      }
      expect(current).toBeNull();
    }
    expect(nextYeouidoPlace("card", ["bank", "bank", "insurance", "other"])).toBe("securities");
    expect(nextYeouidoPlace("bank", YEOUIDO_PLACES)).toBeNull();
  });
});
