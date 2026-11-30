export const assets = [
  "국내 주식 ETF",
  "해외 주식 ETF",
  "채권 ETF",
  "원자재 ETF",
  "현금",
];
export const roles = [
  "CIO",
  "매크로 애널리스트",
  "주식 애널리스트",
  "자산배분 매니저",
  "리스크 매니저",
];
export const capital = 10000000;
export const market = [
  {
    news: "물가 상승세가 이어지고 중앙은행이 긴축을 예고했습니다.",
    indicators: "금리 3.0% · 물가 4.2% · 달러 1,300원",
    prices: [100, 100, 100, 100, 100],
  },
  {
    news: "금리가 오르고 원자재 공급 차질이 길어집니다.",
    indicators: "금리 3.5% · 물가 4.8% · 달러 1,360원",
    prices: [94, 98, 95, 112, 100],
  },
  {
    news: "경기가 둔화되고 안전자산 수요가 늘었습니다.",
    indicators: "금리 3.5% · 물가 3.1% · 달러 1,390원",
    prices: [87, 94, 104, 98, 100],
  },
  {
    news: "물가가 안정되면서 금리 인하 기대가 커집니다.",
    indicators: "금리 3.0% · 물가 2.4% · 달러 1,320원",
    prices: [101, 103, 108, 96, 100],
  },
  {
    news: "수출 회복과 함께 주식시장이 반등했습니다.",
    indicators: "금리 2.75% · 물가 2.2% · 달러 1,280원",
    prices: [111, 109, 105, 102, 100],
  },
];
export type Decision = { weights: number[]; reason: string };
export const roleOutputs = [
  "최종 판단",
  "경제지표 해석과 시장 전망",
  "국내·해외 주식 ETF 비교와 투자 의견",
  "목표 비중과 리밸런싱 근거",
  "예상 손실 상황과 대응안",
];
export type RoleReport = { reason: string; weights?: number[] };
type Reports = Record<string, RoleReport>;
export type Review = {
  reports?: Reports;
  values: number[];
  reason: string;
  weights: number[];
};
export type Team = {
  name: string;
  members: string[];
  values: number[];
  history: Review[];
  decision?: Decision;
  reports?: Reports;
  reportVersion?: number;
};
export type Workshop = { round: number; teams: Team[] };
export function validateDecision(weights: number[], reason: string): Decision {
  if (
    weights.length !== assets.length ||
    weights.some((w) => !Number.isInteger(w) || w < 0 || w > 100) ||
    total(weights) !== 100
  )
    throw new Error("각 비중을 정수로 입력하고 합계를 100%로 맞춰 주세요.");
  if (!reason.trim() || reason.length > 500)
    throw new Error("판단 근거를 1~500자로 입력해 주세요.");
  return { weights, reason: reason.trim() };
}
export function total(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0);
}
export function settle(workshop: Workshop, expected: number) {
  if (workshop.round !== expected || expected >= market.length - 1)
    throw new Error("라운드가 변경되었거나 종료되었습니다.");
  const now = market[expected]!,
    next = market[expected + 1]!;
  for (const team of workshop.teams) {
    const balance = total(team.values);
    const weights =
      team.decision?.weights ??
      team.values.map((value) => (value / balance) * 100);
    const values = weights.map((weight, i) =>
      Math.round(
        ((team.decision ? (balance * weight) / 100 : team.values[i]!) *
          next.prices[i]!) /
          now.prices[i]!,
      ),
    );
    team.history.push({
      values,
      weights,
      reports: team.reports,
      reason: team.decision?.reason ?? "미제출 · 기존 보유 유지",
    });
    team.values = values;
    delete team.decision;
    delete team.reports;
    delete team.reportVersion;
  }
  workshop.round++;
}
export function drawdown(team: Team) {
  let peak = capital,
    worst = 0;
  for (const review of team.history) {
    const value = total(review.values);
    peak = Math.max(peak, value);
    worst = Math.max(worst, 100 * (1 - value / peak));
  }
  return worst;
}

/** Round current positions to whole percentages while preserving a 100% total. */
export function allocationPercentages(values: number[]) {
  const balance = total(values);
  const exact = values.map((value) => (value * 100) / balance);
  const weights = exact.map(Math.floor);
  const priority = exact
    .map((value, index) => ({ index, remainder: value - weights[index]! }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { index } of priority.slice(0, 100 - total(weights)))
    weights[index] = weights[index]! + 1;
  return weights;
}
