import { it, expect } from "vitest";
import {
  capital,
  settle,
  validateDecision,
  drawdown,
  total,
  type Workshop,
} from "../packages/db/src/team-market";
it("settles all teams once, carries positions and measures losses from the peak", () => {
  const workshop: Workshop = {
    round: 0,
    teams: ["A", "B"].map((name) => ({
      name,
      members: [],
      values: [0, 0, 0, 0, capital],
      history: [],
    })),
  };
  const [a, b] = workshop.teams;
  a!.decision = validateDecision([100, 0, 0, 0, 0], "주식 중심");
  settle(workshop, 0);
  expect(total(a!.values)).toBe(9400000);
  expect(total(b!.values)).toBe(capital);
  expect(() => settle(workshop, 0)).toThrow();
  settle(workshop, 1);
  expect(drawdown(a!)).toBeCloseTo(13);
  settle(workshop, 2);
  settle(workshop, 3);
  expect(total(a!.values)).toBe(11100000);
  expect(a!.history).toHaveLength(4);
  expect(() => settle(workshop, 4)).toThrow();
});
it("requires a complete allocation and rationale", () => {
  for (const weights of [
    [100],
    [10, 0, 0, 0, 0],
    [101, -1, 0, 0, 0],
    [NaN, 0, 0, 0, 0],
  ])
    expect(() => validateDecision(weights, "근거")).toThrow();
  expect(() => validateDecision([0, 0, 0, 0, 100], " ")).toThrow();
});
