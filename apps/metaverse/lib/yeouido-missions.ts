// Each stop is a separate exercise with the same starting budget. The numbers
// below describe the fictional event, never a change to a player's wallet.
export const YEOUIDO_PLACES = ["bank", "securities", "insurance", "card"] as const;
export type YeouidoPlace = (typeof YEOUIDO_PLACES)[number];

export const YEOUIDO_MISSIONS = {
  bank: {
    name: "은행",
    topic: "돈 모으기",
    location: "광장 왼쪽 위",
    question: "예약금은 언제 필요할까요?",
    prompt: "일주일 뒤에 예약금 10만 원을 내야 해요. 오늘 예금에 넣은 돈은 30일 뒤에만 찾을 수 있어요.",
    art: "coins",
  },
  securities: {
    name: "증권사",
    topic: "돈 불리기",
    location: "광장 오른쪽 위",
    question: "예약금을 낼 수 있을까요?",
    prompt:
      "예약금 10만 원을 모의 투자했어요. 나머지 20만 원은 다른 행사비로 남겨 두고, 투자한 돈만으로 예약금을 낼 수 있는지 비교해 보세요.",
    art: "growth",
  },
  insurance: {
    name: "보험사",
    topic: "돈 지키기",
    location: "광장 왼쪽 아래",
    question: "비가 와서 행사를 취소한다면?",
    prompt:
      "취소하면 예약금 10만 원을 잃어요. 아래 가상 보험 중 각 상황에서 보상금을 더 많이 주는 쪽을 골라 보세요.",
    art: "shield",
  },
  card: {
    name: "카드사",
    topic: "돈 쓰기",
    location: "광장 오른쪽 아래",
    question: "통장 잔액을 다 써도 될까요?",
    prompt:
      "준비물을 신용카드로 결제했어요. 카드값은 다음 주에 빠져나가요. 다른 지출이 없다면 앞으로 얼마를 더 쓸 수 있을까요?",
    art: "wallet",
  },
} as const;

export const EVENT_BUDGET = 300_000;
export const BOOKING_FEE = 100_000;
export const CARD_CHARGE = 80_000;
export const MARKET_VALUES = [(BOOKING_FEE * 110) / 100, (BOOKING_FEE * 90) / 100] as const;

export function nextYeouidoPlace(place: YeouidoPlace, completed: readonly string[]) {
  const start = YEOUIDO_PLACES.indexOf(place);
  for (let offset = 1; offset < YEOUIDO_PLACES.length; offset++) {
    const candidate = YEOUIDO_PLACES[(start + offset) % YEOUIDO_PLACES.length]!;
    if (!completed.includes(candidate)) return candidate;
  }
  return null;
}

type Answer =
  | { place: "bank"; available: number }
  | { place: "card"; amount: string }
  | { place: "securities" | "insurance"; first: string; second: string };

export interface MissionResult {
  passed: boolean;
  title: string;
  explanation: string;
}

function retry(explanation: string): MissionResult {
  return { passed: false, title: "다시 생각해 보세요", explanation };
}

function complete(title: string, explanation: string): MissionResult {
  return { passed: true, title, explanation };
}

export function won(value: number) {
  return value.toLocaleString("ko-KR") + "원";
}

export function evaluateYeouidoMission(answer: Answer): MissionResult {
  switch (answer.place) {
    case "bank": {
      const amount = answer.available;
      if (!Number.isInteger(amount) || amount < 0 || amount > EVENT_BUDGET) {
        return retry("행사 예산 30만 원 안에서 금액을 나눠 주세요.");
      }
      if (amount < BOOKING_FEE) {
        return retry(
          `예약금을 내는 날에 ${won(BOOKING_FEE - amount)}이 부족해요. 예금 만기보다 예약일이 먼저예요.`,
        );
      }
      return complete(
        "예약일에 맞춰 준비했어요",
        `예약금 10만 원을 내면 바로 쓸 수 있는 돈은 ${won(amount - BOOKING_FEE)}이에요. 30일 예금 ${won(EVENT_BUDGET - amount)}까지 합치면 남은 예산은 20만 원이에요.`,
      );
    }
    case "securities": {
      if (answer.first !== "enough") return retry("오른 뒤의 11만 원과 예약금 10만 원을 비교해 보세요.");
      if (answer.second !== "short") return retry("내린 뒤의 9만 원으로 예약금 10만 원을 모두 낼 수 있을까요?");
      return complete(
        "가격이 내려가면 1만 원이 부족해요",
        "10% 오르면 11만 원, 10% 내리면 9만 원이 돼요. 꼭 써야 하는 돈을 투자하면 필요한 날에 부족할 수도 있어요.",
      );
    }
    case "insurance": {
      if (answer.first !== "B")
        return retry("비가 조금 와도 행사장은 열려 있어요. A형의 폐쇄 조건을 다시 확인하세요.");
      if (answer.second !== "A")
        return retry("공식 폐쇄 때는 두 상품 모두 보상해요. 10만 원과 5만 원 중 어느 쪽이 더 클까요?");
      return complete(
        "보상 조건과 금액을 모두 확인했어요",
        "행사장이 열려 있을 때 팀이 취소하면 B형만 5만 원을 줘요. 폭우로 공식 폐쇄되면 A형이 예약금 10만 원 전액을 보상해요.",
      );
    }
    case "card": {
      const text = answer.amount.trim();
      if (!/^(?:\d{1,6}|\d{1,3},\d{3})$/.test(text)) return retry("남은 예산을 원 단위 숫자로 입력하세요.");
      const amount = Number(text.replace(",", ""));
      const left = EVENT_BUDGET - CARD_CHARGE;
      if (amount > left)
        return retry("다음 주에 빠져나갈 카드값 8만 원도 이미 쓴 돈이에요. 통장 잔액에서 빼 보세요.");
      if (amount < left)
        return retry("준비물 외에는 아직 지출이 없어요. 30만 원에서 8만 원을 빼고 원 단위로 입력하세요.");
      return complete(
        "앞으로 쓸 수 있는 돈은 22만 원이에요",
        "통장에는 30만 원이 보이지만 8만 원은 카드값으로 나갈 돈이에요. 결제 예정액을 빼고 남은 22만 원으로 다음 지출을 계획하세요.",
      );
    }
  }
}
