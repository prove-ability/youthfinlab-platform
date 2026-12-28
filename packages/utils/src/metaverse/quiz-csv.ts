/**
 * @file 강사 행정 편의성 유틸리티: 학년별 퀴즈 프리셋 팩, Excel 호환 CSV 템플릿 생성 및 RFC 4180 CSV 파싱/검증.
 */
import { escapeCsvCell } from "./economy";
import { generateInitialHint, parseAcceptedAnswersInput } from "./quiz-grading";
import type { GradeTrack, QuizCategory, QuizType } from "./types";

export interface QuizPresetItem {
  gradeTrack: GradeTrack;
  quizType: QuizType;
  category: QuizCategory;
  prompt: string;
  acceptedAnswers: string[];
  hintText: string;
  explanation: string;
  rewardAmount: number;
}

export interface QuizPresetPack {
  id: "elementary_daily_pack" | "middle_smart_pack" | "high_credit_invest_pack";
  title: string;
  subtitle: string;
  gradeTrack: GradeTrack;
  badge: string;
  items: readonly QuizPresetItem[];
}

export const MAX_CSV_QUIZ_UPLOAD_ROWS = 100;

export const QUIZ_PRESET_PACKS: readonly QuizPresetPack[] = [
  {
    id: "elementary_daily_pack",
    title: "초등 실생활 용돈 심화 팩",
    subtitle: "거스름돈, 저금통, 충동구매, 나눔까지 초등 눈높이 8문항 (OX 5 + 단답 3)",
    gradeTrack: "elementary",
    badge: "🌱 초등 심화",
    items: [
      {
        gradeTrack: "elementary",
        quizType: "ox",
        category: "allowance",
        prompt: "물건을 사고 거스름돈을 받으면 자리에서 금액이 맞는지 바로 확인하는 습관이 좋다.",
        acceptedAnswers: ["O"],
        hintText: "영수증과 잔돈을 함께 살펴봐요.",
        explanation: "거스름돈과 영수증을 바로 확인하면 계산 실수를 막고 돈의 흐름을 정확히 익힐 수 있어요.",
        rewardAmount: 1000,
      },
      {
        gradeTrack: "elementary",
        quizType: "ox",
        category: "spending",
        prompt: "친구가 새 학용품을 샀다고 해서 나도 이미 있는 물건을 또 사는 것은 현명한 소비다.",
        acceptedAnswers: ["X"],
        hintText: "꼭 필요한 것인지 먼저 생각해 봐요.",
        explanation: "남을 따라 사는 모방 소비는 예산을 금방 바닥나게 해요. 내게 정말 필요한지 먼저 점검해야 해요.",
        rewardAmount: 1000,
      },
      {
        gradeTrack: "elementary",
        quizType: "ox",
        category: "saving",
        prompt: "목표 금액을 정해 두고 저축하면 그냥 모을 때보다 저축을 꾸준히 실천하기 쉽다.",
        acceptedAnswers: ["O"],
        hintText: "사고 싶은 목표나 꿈을 적어 두면 동기부여가 돼요.",
        explanation: "구체적인 목표와 기간을 정하면 소비 유혹을 이겨내고 저축 습관을 기르는 데 큰 도움이 돼요.",
        rewardAmount: 1000,
      },
      {
        gradeTrack: "elementary",
        quizType: "ox",
        category: "spending",
        prompt: "마트에서 같은 과자라도 용량과 가격을 비교해 보면 더 알뜰하게 살 수 있다.",
        acceptedAnswers: ["O"],
        hintText: "가격표 아래 단위 가격을 비교해 보세요.",
        explanation: "포장 크기만 보지 않고 용량 대비 가격을 비교하면 합리적인 소비를 할 수 있어요.",
        rewardAmount: 1000,
      },
      {
        gradeTrack: "elementary",
        quizType: "ox",
        category: "allowance",
        prompt: "용돈은 전부 다 쓰고 남을 때만 저축하는 것이 가장 좋은 방법이다.",
        acceptedAnswers: ["X"],
        hintText: "'선저축 후소비'를 떠올려 보세요!",
        explanation: "용돈을 받으면 먼저 저축할 금액을 떼어 두고 남은 돈으로 계획해 쓰는 '선저축 후소비'가 좋아요.",
        rewardAmount: 1000,
      },
      {
        gradeTrack: "elementary",
        quizType: "short",
        category: "allowance",
        prompt: "물건을 살 때 낸 돈에서 물건값을 빼고 돌려받는 돈을 무엇이라고 할까요?",
        acceptedAnswers: ["거스름돈", "잔돈"],
        hintText: "ㄱㅅㄹㄷ",
        explanation: "낸 돈에서 물건 가격을 뺀 나머지 금액을 거스름돈(잔돈)이라고 해요.",
        rewardAmount: 1200,
      },
      {
        gradeTrack: "elementary",
        quizType: "short",
        category: "spending",
        prompt: "계획에 없던 물건을 할인 문구나 기분에 이끌려 갑자기 사 버리는 소비를 무엇이라고 할까요?",
        acceptedAnswers: ["충동구매", "충동 구매", "충동소비"],
        hintText: "ㅊㄷㄱㅁ",
        explanation: "충동구매를 줄이려면 장바구니에 담아 두고 하루만 더 생각해 보는 습관이 효과적이에요.",
        rewardAmount: 1200,
      },
      {
        gradeTrack: "elementary",
        quizType: "short",
        category: "saving",
        prompt: "돈을 은행에 맡기면 은행이 고마움의 표시로 원금에 더해 주는 돈을 무엇이라고 할까요?",
        acceptedAnswers: ["이자"],
        hintText: "ㅇㅈ",
        explanation: "은행에 저축하면 맡긴 돈(원금)에 약속된 비율만큼 이자가 붙어 자산이 늘어나요.",
        rewardAmount: 1200,
      },
    ],
  },
  {
    id: "middle_smart_pack",
    title: "중·고등 스마트 금융·소비 팩",
    subtitle: "기회비용, 구독경제, 체크카드, 정기적금, 환율 기초 8문항 (OX 5 + 단답 3)",
    gradeTrack: "middle",
    badge: "중·고등 실전",
    items: [
      {
        gradeTrack: "middle",
        quizType: "ox",
        category: "spending",
        prompt: "매달 자동 결제되는 구독 서비스는 쓰지 않아도 요금이 빠져나가므로 정기적으로 점검해야 한다.",
        acceptedAnswers: ["O"],
        hintText: "잠자는 구독 요금이 용돈을 새게 만들어요.",
        explanation: "소액 자동 결제가 여러 개 쌓이면 고정 지출이 크게 늘어나므로 매달 불필요한 구독을 정리해야 합니다.",
        rewardAmount: 1200,
      },
      {
        gradeTrack: "middle",
        quizType: "ox",
        category: "credit",
        prompt: "체크카드는 통장에 잔액이 없어도 먼저 결제하고 다음 달에 갚는 카드이다.",
        acceptedAnswers: ["X"],
        hintText: "통장 잔액 한도 내에서 즉시 빠져나가요.",
        explanation: "체크카드는 연결된 계좌 잔액 안에서만 결제되어 과소비를 막아 주며, 외상 결제는 신용카드의 특징입니다.",
        rewardAmount: 1200,
      },
      {
        gradeTrack: "middle",
        quizType: "ox",
        category: "saving",
        prompt: "갑작스러운 병원비나 고장 수리비에 대비해 따로 모아 두는 돈을 비상금이라고 한다.",
        acceptedAnswers: ["O"],
        hintText: "예상치 못한 지출을 막아 주는 안전망이에요.",
        explanation: "비상금을 준비해 두면 돌발 지출이 생겨도 저축 목표를 깨지 않고 안정적으로 대응할 수 있습니다.",
        rewardAmount: 1200,
      },
      {
        gradeTrack: "middle",
        quizType: "ox",
        category: "investing",
        prompt: "원/달러 환율이 상승하면 같은 달러 가격의 해외 직구 상품은 원화로 더 비싸진다.",
        acceptedAnswers: ["O"],
        hintText: "1달러를 사기 위해 필요한 원화가 많아져요.",
        explanation: "환율이 오르면 원화 가치가 하락해 같은 10달러 상품이라도 더 많은 원화를 지불해야 합니다.",
        rewardAmount: 1200,
      },
      {
        gradeTrack: "middle",
        quizType: "ox",
        category: "allowance",
        prompt: "예산을 세울 때는 식비·교통비 같은 고정 지출보다 사고 싶은 물건값을 먼저 배정하는 것이 안전하다.",
        acceptedAnswers: ["X"],
        hintText: "필수 지출과 저축을 먼저 확보해야 해요.",
        explanation: "필수 고정 지출과 저축액을 먼저 확보한 뒤 남은 여유 예산으로 선택 소비를 계획해야 적자를 막습니다.",
        rewardAmount: 1200,
      },
      {
        gradeTrack: "middle",
        quizType: "short",
        category: "spending",
        prompt: "하나를 선택함으로써 포기하게 되는 다른 대안 중 가장 큰 가치를 경제학에서 무엇이라고 할까요?",
        acceptedAnswers: ["기회비용", "기회 비용"],
        hintText: "ㄱㅎㅂㅇ",
        explanation: "한정된 용돈으로 A를 선택하면 B를 포기해야 하므로 항상 기회비용을 따져 합리적으로 선택해야 합니다.",
        rewardAmount: 1500,
      },
      {
        gradeTrack: "middle",
        quizType: "short",
        category: "saving",
        prompt: "매달 일정한 금액을 정해진 기간 동안 꾸준히 저축해 만기에 목돈을 받는 은행 상품은 무엇일까요?",
        acceptedAnswers: ["적금", "정기적금", "정기 적금"],
        hintText: "ㅈㄱㅈㄱ",
        explanation: "목돈을 한 번에 맡기는 정기예금과 달리, 정기적금은 매달 일정 금액을 모아 목돈을 만드는 상품입니다.",
        rewardAmount: 1500,
      },
      {
        gradeTrack: "middle",
        quizType: "short",
        category: "investing",
        prompt: "우리나라 돈과 외국 돈이 교환되는 비율을 무엇이라고 할까요?",
        acceptedAnswers: ["환율"],
        hintText: "ㅎㅇ",
        explanation: "환율은 여행, 해외 직구, 수출입 기업 실적과 물가에 큰 영향을 미치는 핵심 경제 지표입니다.",
        rewardAmount: 1500,
      },
    ],
  },
  {
    id: "high_credit_invest_pack",
    title: "성인 신용·투자·세금 팩",
    subtitle: "복리·72법칙, 신용점수, ETF 분산투자, 인플레이션, 원천징수 8문항 (OX 5 + 단답 3)",
    gradeTrack: "high",
    badge: "성인 심화",
    items: [
      {
        gradeTrack: "high",
        quizType: "ox",
        category: "credit",
        prompt: "소액이라도 휴대폰 요금이나 카드 대금을 연체하면 개인 신용점수가 하락할 수 있다.",
        acceptedAnswers: ["O"],
        hintText: "연체 기록은 신용 평가에서 가장 큰 감점 요인이에요.",
        explanation: "금액의 크기보다 약속된 기한을 지키는 신뢰가 중요하므로 자동이체와 잔액 확인으로 연체를 예방해야 합니다.",
        rewardAmount: 1500,
      },
      {
        gradeTrack: "high",
        quizType: "ox",
        category: "investing",
        prompt: "여러 종목과 자산군에 나누어 투자하는 분산 투자는 개별 종목의 위험을 줄이는 데 도움이 된다.",
        acceptedAnswers: ["O"],
        hintText: "달걀을 한 바구니에 담지 말라는 격언을 떠올려 보세요.",
        explanation: "분산 투자는 특정 기업이나 산업에 악재가 발생했을 때 전체 포트폴리오 손실 폭을 완화합니다.",
        rewardAmount: 1500,
      },
      {
        gradeTrack: "high",
        quizType: "ox",
        category: "investing",
        prompt: "물가 상승률(인플레이션)이 예금 금리보다 높으면 예금의 실질 구매력은 오히려 줄어든다.",
        acceptedAnswers: ["O"],
        hintText: "실질금리 = 명목금리 - 물가상승률",
        explanation: "통장 숫자는 늘어나도 물가가 더 빨리 오르면 살 수 있는 재화의 양(실질 구매력)은 감소합니다.",
        rewardAmount: 1500,
      },
      {
        gradeTrack: "high",
        quizType: "ox",
        category: "investing",
        prompt: "기대 수익률이 매우 높은 투자 상품은 원금 손실 위험도 대체로 낮다.",
        acceptedAnswers: ["X"],
        hintText: "High Risk, High Return 원칙을 생각해 보세요.",
        explanation: "금융 시장에서는 높은 기대 수익에는 그에 상응하는 변동성과 원금 손실 위험이 따릅니다.",
        rewardAmount: 1500,
      },
      {
        gradeTrack: "high",
        quizType: "ox",
        category: "saving",
        prompt: "이자에 다시 이자가 붙는 복리 효과는 투자 기간이 길어질수록 단리와의 격차가 커진다.",
        acceptedAnswers: ["O"],
        hintText: "시간이 복리의 가장 강력한 친구입니다.",
        explanation: "복리는 수익이 재투자되어 기하급수적으로 불어나므로 일찍 시작해 장기 유지할수록 유리합니다.",
        rewardAmount: 1500,
      },
      {
        gradeTrack: "high",
        quizType: "short",
        category: "investing",
        prompt: "복리 수익률로 원금이 2배가 되는 데 걸리는 대략적인 기간을 계산하는 법칙은 무엇일까요?",
        acceptedAnswers: ["72의 법칙", "72법칙", "72의법칙"],
        hintText: "72ㅇ ㅂㅊ",
        explanation: "72를 연 수익률(%)로 나누면 원금이 2배가 되는 기간을 빠르게 어림잡을 수 있습니다(예: 연 6% → 약 12년).",
        rewardAmount: 1800,
      },
      {
        gradeTrack: "high",
        quizType: "short",
        category: "investing",
        prompt: "특정 주가지수를 추종하며 주식처럼 실시간으로 사고팔 수 있는 상장지수펀드의 영문 약자는 무엇일까요?",
        acceptedAnswers: ["ETF", "상장지수펀드"],
        hintText: "E_F",
        explanation: "ETF(Exchange Traded Fund)는 적은 금액으로도 여러 기업에 분산 투자할 수 있는 대표적인 금융 상품입니다.",
        rewardAmount: 1800,
      },
      {
        gradeTrack: "high",
        quizType: "short",
        category: "allowance",
        prompt: "아르바이트 급여나 예금 이자를 지급할 때 세금을 미리 떼고 지급하는 제도를 무엇이라고 할까요?",
        acceptedAnswers: ["원천징수", "원천 징수"],
        hintText: "ㅇㅊㅈㅅ",
        explanation: "소득을 지급하는 쪽이 세금을 미리 징수해 국가에 납부하는 제도를 원천징수라고 합니다.",
        rewardAmount: 1800,
      },
    ],
  },
];

export function getQuizPresetPackById(packId: string): QuizPresetPack | undefined {
  return QUIZ_PRESET_PACKS.find((p) => p.id === packId);
}

/**
 * RFC 4180 호환 CSV 파서 (UTF-8 BOM, CRLF/LF, 따옴표 이스케이프, 셀 내 줄바꿈 지원).
 */
export function parseCsvRecords(csvText: string): string[][] {
  const input = csvText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"' && field.length === 0) {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && input[i + 1] === "\n") {
        i += 1;
      }
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) {
      rows.push(row);
    }
  }

  return rows;
}

export interface ParsedCsvQuizRow {
  rowNumber: number;
  gradeTrack: GradeTrack;
  quizType: QuizType;
  category: QuizCategory;
  prompt: string;
  acceptedAnswersRaw: string;
  acceptedAnswers: string[];
  hintText: string;
  explanation: string;
  rewardAmount: number;
}

export interface CsvQuizParseError {
  rowNumber: number;
  reason: string;
}

export interface CsvQuizParseResult {
  valid: ParsedCsvQuizRow[];
  errors: CsvQuizParseError[];
}

function normalizeTrackCell(raw: string, legacyHeader: boolean): GradeTrack | null {
  const v = raw.trim().toLowerCase();
  if (v === "elementary" || v === "초등" || v === "초등학생" || v === "초") {
    return "elementary";
  }
  if (v === "teen" || v === "중·고등" || v === "중고등" || v === "middle" || v === "중등" || v === "중학생" || v === "중") {
    return "middle";
  }
  if (v === "고등" || v === "고등학생" || v === "고") {
    return legacyHeader ? "high" : "middle";
  }
  if (v === "adult" || v === "성인" || v === "high") {
    return "high";
  }
  return null;
}

function normalizeQuizTypeCell(raw: string): QuizType | null {
  const v = raw.trim().toLowerCase();
  if (v === "ox" || v === "o/x" || v === "ox퀴즈" || v === "ox 퀴즈") {
    return "ox";
  }
  if (v === "short" || v === "단답" || v === "단답형" || v === "주관식") {
    return "short";
  }
  return null;
}

function normalizeCategoryCell(raw: string): QuizCategory {
  const v = raw.trim().toLowerCase();
  if (v === "돈 모으기" || v === "saving" || v.includes("저축") || v.includes("이자")) return "saving";
  if (v === "돈 쓰기" || v === "spending" || v.includes("소비")) return "spending";
  if (v === "돈 지키기" || v === "credit" || v.includes("신용")) return "credit";
  if (v === "돈 불리기" || v === "investing" || v.includes("투자")) return "investing";
  return "allowance";
}

function resolveHeaderMap(headerRow: string[]): Record<string, number> {
  const map: Record<string, number> = {};
  headerRow.forEach((cell, idx) => {
    const key = cell.replace(/\s+/g, "").toLowerCase();
    if (["교육대상", "대상", "학년트랙", "학년", "트랙", "gradetrack", "track"].includes(key)) {
      map.gradeTrack = idx;
    } else if (["유형", "문제유형", "퀴즈유형", "quiztype", "type"].includes(key)) {
      map.quizType = idx;
    } else if (["주제", "금융주제", "카테고리", "영역", "category"].includes(key)) {
      map.category = idx;
    } else if (["문제", "문제내용", "질문", "prompt", "question"].includes(key)) {
      map.prompt = idx;
    } else if (
      ["정답", "허용정답", "답", "acceptedanswers", "answer", "answers"].includes(
        key,
      )
    ) {
      map.acceptedAnswers = idx;
    } else if (["힌트", "경제신문힌트", "hint", "hinttext"].includes(key)) {
      map.hintText = idx;
    } else if (["해설", "정답해설", "설명", "explanation"].includes(key)) {
      map.explanation = idx;
    } else if (["보상", "보상금액", "보상금액(원)", "reward", "rewardamount"].includes(key)) {
      map.rewardAmount = idx;
    }
  });
  return map;
}

/**
 * 강사가 업로드한 퀴즈 CSV 텍스트를 검증해 등록 가능한 행과 행별 오류 목록으로 분리합니다.
 */
export function parseQuizzesCsv(csvText: string): CsvQuizParseResult {
  const records = parseCsvRecords(csvText);
  if (records.length < 2) {
    return {
      valid: [],
      errors: [
        {
          rowNumber: 1,
          reason: "헤더와 최소 1개 이상의 문제 행이 필요합니다.",
        },
      ],
    };
  }

  const headerMap = resolveHeaderMap(records[0] ?? []);
  const requiredCols = ["gradeTrack", "quizType", "prompt", "acceptedAnswers", "explanation"] as const;
  const missing = requiredCols.filter((k) => headerMap[k] === undefined);
  if (missing.length > 0) {
    return {
      valid: [],
      errors: [
        {
          rowNumber: 1,
          reason:
            "필수 열 헤더(교육 대상, 유형, 문제, 정답, 해설)를 찾을 수 없습니다. 템플릿을 다운로드해 사용해 주세요.",
        },
      ],
    };
  }

  const valid: ParsedCsvQuizRow[] = [];
  // Keep the original high-school track for spreadsheets exported before the audience selector.
  const legacyHeader = !records[0]?.some((key) => /^(교육)?대상$/.test(key.replace(/\s/g, "")));
  const errors: CsvQuizParseError[] = [];
  const dataRows = records.slice(1);

  if (dataRows.length > MAX_CSV_QUIZ_UPLOAD_ROWS) {
    errors.push({
      rowNumber: MAX_CSV_QUIZ_UPLOAD_ROWS + 2,
      reason: `한 번에 최대 ${MAX_CSV_QUIZ_UPLOAD_ROWS}문항까지 업로드할 수 있습니다. (현재 ${dataRows.length}행)`,
    });
    return { valid, errors };
  }

  for (let i = 0; i < dataRows.length; i += 1) {
    const row = dataRows[i] ?? [];
    const rowNumber = i + 2;
    const cell = (key: string) => {
      const idx = headerMap[key];
      return idx !== undefined ? (row[idx] ?? "").trim() : "";
    };

    const gradeTrack = normalizeTrackCell(cell("gradeTrack"), legacyHeader);
    if (!gradeTrack) {
      errors.push({
        rowNumber,
        reason: "교육 대상은 성인 / 중·고등 / 초등 중 하나여야 합니다.",
      });
      continue;
    }

    const quizType = normalizeQuizTypeCell(cell("quizType"));
    if (!quizType) {
      errors.push({
        rowNumber,
        reason: "유형은 OX 또는 단답형이어야 합니다.",
      });
      continue;
    }

    const prompt = cell("prompt");
    if (prompt.length < 5 || prompt.length > 500) {
      errors.push({
        rowNumber,
        reason: "문제 내용은 5자 이상 500자 이하로 입력해 주세요.",
      });
      continue;
    }

    const rawAnswer = cell("acceptedAnswers");
    const acceptedAnswers =
      quizType === "ox"
        ? [rawAnswer.toUpperCase()]
        : parseAcceptedAnswersInput(rawAnswer.replaceAll("|", ","));

    if (
      quizType === "ox" &&
      acceptedAnswers[0] !== "O" &&
      acceptedAnswers[0] !== "X"
    ) {
      errors.push({
        rowNumber,
        reason: "OX 문제의 정답은 O 또는 X여야 합니다.",
      });
      continue;
    }

    const firstAnswer = acceptedAnswers[0];
    if (!firstAnswer) {
      errors.push({
        rowNumber,
        reason: "정답을 최소 1개 이상 입력해 주세요.",
      });
      continue;
    }

    const explanation = cell("explanation");
    if (explanation.length < 5 || explanation.length > 600) {
      errors.push({
        rowNumber,
        reason: "해설은 5자 이상 600자 이하로 입력해 주세요.",
      });
      continue;
    }

    const rewardRaw = cell("rewardAmount").replace(/[,원\s]/g, "");
    const rewardAmount = rewardRaw === "" ? 1000 : Number(rewardRaw);
    if (
      !Number.isInteger(rewardAmount) ||
      rewardAmount < 100 ||
      rewardAmount > 50000
    ) {
      errors.push({
        rowNumber,
        reason: "보상 금액은 100원 이상 50,000원 이하의 정수여야 합니다.",
      });
      continue;
    }

    const rawHint = cell("hintText");
    if (rawHint.length > 200) {
      errors.push({
        rowNumber,
        reason: "힌트는 200자 이하로 입력해 주세요.",
      });
      continue;
    }

    const hintText =
      rawHint || (quizType === "short" ? generateInitialHint(firstAnswer) : "");

    valid.push({
      rowNumber,
      gradeTrack,
      quizType,
      category: normalizeCategoryCell(cell("category")),
      prompt,
      acceptedAnswersRaw: acceptedAnswers.join(", "),
      acceptedAnswers,
      hintText,
      explanation,
      rewardAmount,
    });
  }

  return { valid, errors };
}

/**
 * Excel에서 바로 편집해 업로드할 수 있는 UTF-8 BOM 포함 퀴즈 CSV 템플릿.
 */
export function buildQuizTemplateCsv(): string {
  const header = [
    "교육 대상",
    "유형",
    "카테고리",
    "문제",
    "정답",
    "힌트",
    "해설",
    "보상금액(원)",
  ].map(escapeCsvCell);

  const examples = [
    [
      "초등",
      "OX",
      "저축",
      "용돈을 받으면 저축할 금액을 먼저 따로 떼어 두는 습관이 좋다.",
      "O",
      "선저축 후소비!",
      "먼저 저축하고 남은 예산으로 소비하면 계획적으로 돈을 모을 수 있어요.",
      1000,
    ],
    [
      "중·고등",
      "단답형",
      "소비",
      "하나를 선택하면서 포기하게 되는 가장 큰 가치를 무엇이라고 할까요?",
      "기회비용, 기회 비용",
      "ㄱㅎㅂㅇ",
      "한정된 예산을 쓸 때는 포기하는 대안의 가치(기회비용)를 함께 생각해야 해요.",
      1500,
    ],
    [
      "성인",
      "단답형",
      "투자",
      "여러 자산에 나누어 투자할 때 각 자산이 차지하는 비율을 정하는 과정을 무엇이라고 합니까?",
      "자산배분, 자산 배분",
      "ㅈㅅㅂㅂ",
      "자산배분은 투자 목표와 기간에 맞춰 주식, 채권 등 자산별 비중을 정하는 과정입니다.",
      2000,
    ],
  ].map((row) => row.map(escapeCsvCell).join(","));

  return `\uFEFF${[header.join(","), ...examples].join("\r\n")}`;
}
