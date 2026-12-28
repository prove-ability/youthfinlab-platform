import type { TownStateDto } from "@/actions/game";
import { AUDIENCE_META, formatWon, GRADE_TRACK_META, programTitle } from "@repo/utils/metaverse";

export interface ReportCardPayload {
  filename: string;
  headerBadge: string;
  studentLine: string;
  issuedDate: string;
  personaBadge: string;
  personaTitle: string;
  personaSummary: string;
  totalAssetsText: string;
  cashAndSavingsText: string;
  metrics: ReadonlyArray<{
    label: string;
    value: string;
    sub: string;
    accent: string;
  }>;
  strengths: readonly string[];
  advice: readonly string[];
  recentEntries: ReadonlyArray<{
    day: string;
    description: string;
    amountText: string;
    isPositive: boolean;
  }>;
}

/**
 * 참여자 닉네임과 가상 일자로 안전한 PNG 파일명을 생성합니다.
 */
export function buildReportCardFilename(
  nickname: string,
  virtualDay: number,
): string {
  const safeName =
    nickname
      .trim()
      .replace(/[\\/:*?"<>|\s]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 24);
  return ["핀플레이_금융리포트", safeName, `Day${virtualDay}.png`].filter(Boolean).join("_");
}

/**
 * 긴 한국어 문장을 지정된 글자 수 기준으로 줄바꿈합니다 (Canvas 렌더링용).
 */
export function wrapKoreanText(text: string, maxCharsPerLine: number): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  const words = cleaned.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }
    if ((current + " " + word).length <= maxCharsPerLine) {
      current += " " + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Canvas 이미지 카드 렌더링에 필요한 구조화 페이로드를 생성합니다.
 */
export function buildReportCardPayload(
  state: TownStateDto,
  now: Date = new Date(),
): ReportCardPayload {
  const { report } = state;
  const course = state.program
    ? `${AUDIENCE_META[state.program.audience].label} 과정 · ${programTitle(state.program)}`
    : GRADE_TRACK_META[state.gradeTrack].label;
  const issuedDate = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}.${String(now.getDate()).padStart(2, "0")}`;

  return {
    filename: buildReportCardFilename(state.nickname, state.virtualDay),
    headerBadge: `youthfinlab · ${state.className}`,
    studentLine: [state.nickname, course, `Day ${state.virtualDay}`].filter(Boolean).join(" · "),
    issuedDate,
    personaBadge: report.personaBadge,
    personaTitle: report.personaTitle,
    personaSummary: report.personaSummary,
    totalAssetsText: formatWon(report.totalAssets),
    cashAndSavingsText: `현금 ${formatWon(report.cash)} · 저축 ${formatWon(report.savings)}`,
    metrics: [
      {
        label: "저축률",
        value: `${report.savingsRate}%`,
        sub: `이자 ${formatWon(report.totalInterestEarned)}`,
        accent: "#047857",
      },
      {
        label: "자산 투자 비중",
        value: `${report.assetRatio}%`,
        sub: `자산 ${formatWon(report.totalAssetSpent)}`,
        accent: "#6d28d9",
      },
      {
        label: "금융 퀴즈 정답률",
        value: `${report.quizAccuracy}%`,
        sub: `${report.correctQuizCount}/${report.totalQuizAttempts}문항`,
        accent: "#1d4ed8",
      },
      {
        label: "충동구매 방어율",
        value: `${report.impulseControlRate}%`,
        sub: `절제 ${report.resistedImpulseCount}회`,
        accent: "#b45309",
      },
    ],
    strengths: report.strengths.slice(0, 3),
    advice: report.advice.slice(0, 3),
    recentEntries: state.ledgerEntries.slice(0, 5).map((entry) => ({
      day: `D${entry.virtualDay}`,
      description:
        entry.description.length > 26
          ? `${entry.description.slice(0, 25)}…`
          : entry.description,
      amountText: `${entry.amount > 0 ? "+" : ""}${formatWon(entry.amount)}`,
      isPositive: entry.amount >= 0,
    })),
  };
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * 참여자의 금융 교육 리포트를 1200×1560 고해상도 PNG Blob으로 렌더링합니다.
 */
export async function renderReportCardToBlob(
  state: TownStateDto,
): Promise<{ blob: Blob; filename: string }> {
  const payload = buildReportCardPayload(state);
  const width = 1200;
  const height = 1560;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context를 생성할 수 없습니다.");
  }

  const fontBase =
    '"Pretendard Variable", "Pretendard", "Noto Sans KR", "Malgun Gothic", sans-serif';

  // 배경
  ctx.fillStyle = "#f4f8f3";
  ctx.fillRect(0, 0, width, height);

  // 상단 헤더 카드 (유스핀랩 포레스트 그라데이션)
  const headerGrad = ctx.createLinearGradient(0, 0, width, 280);
  headerGrad.addColorStop(0, "#19391f");
  headerGrad.addColorStop(0.6, "#065f46");
  headerGrad.addColorStop(1, "#0f766e");
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, width, 270);

  // 긴 기관·과정명도 발급일을 가리지 않도록 배지 폭을 제한합니다.
  ctx.font = `700 20px ${fontBase}`;
  const badgeWidth = Math.min(width - 350, ctx.measureText(payload.headerBadge).width + 44);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  roundRectPath(ctx, 64, 48, badgeWidth, 42, 21);
  ctx.fill();
  ctx.fillStyle = "#d1fae5";
  ctx.textBaseline = "middle";
  ctx.fillText(payload.headerBadge, 86, 69, badgeWidth - 44);

  // 발급일
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = `600 20px ${fontBase}`;
  ctx.textAlign = "right";
  ctx.fillText(`발급일 ${payload.issuedDate}`, width - 64, 69);
  ctx.textAlign = "left";

  // 타이틀 & 참여자 정보
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 48px ${fontBase}`;
  ctx.fillText("핀플레이 금융 리포트", 64, 146);

  ctx.fillStyle = "#a7f3d0";
  ctx.font = `600 24px ${fontBase}`;
  ctx.fillText(payload.studentLine, 64, 206, width - 128);

  // 1. 페르소나 & 총자산 배너
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#bbf7d0";
  ctx.lineWidth = 3;
  roundRectPath(ctx, 56, 304, width - 112, 224, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#047857";
  ctx.font = `700 20px ${fontBase}`;
  ctx.fillText("유스핀랩 소비 성향 진단", 92, 348);

  ctx.fillStyle = "#0f172a";
  ctx.font = `800 42px ${fontBase}`;
  ctx.fillText(`${payload.personaBadge} ${payload.personaTitle}`, 92, 404);

  // 요약 줄바꿈
  ctx.fillStyle = "#334155";
  ctx.font = `500 22px ${fontBase}`;
  const summaryLines = wrapKoreanText(payload.personaSummary, 34).slice(0, 2);
  summaryLines.forEach((line, idx) => {
    ctx.fillText(line, 92, 460 + idx * 32);
  });

  // 우측 총자산 박스
  ctx.fillStyle = "#ecfdf5";
  roundRectPath(ctx, width - 380, 336, 292, 160, 22);
  ctx.fill();
  ctx.textAlign = "right";
  ctx.fillStyle = "#065f46";
  ctx.font = `700 20px ${fontBase}`;
  ctx.fillText("총 자산 (현금+저축)", width - 116, 376);
  ctx.fillStyle = "#047857";
  ctx.font = `800 38px ${fontBase}`;
  ctx.fillText(payload.totalAssetsText, width - 116, 426, 236);
  ctx.fillStyle = "#475569";
  ctx.font = `600 18px ${fontBase}`;
  ctx.fillText(payload.cashAndSavingsText, width - 116, 468, 236);
  ctx.textAlign = "left";

  // 2. 4대 핵심 지표 카드
  const cardGap = 20;
  const cardW = (width - 112 - cardGap * 3) / 4;
  payload.metrics.forEach((m, idx) => {
    const x = 56 + idx * (cardW + cardGap);
    const y = 558;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    roundRectPath(ctx, x, y, cardW, 164, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#64748b";
    ctx.font = `700 20px ${fontBase}`;
    ctx.fillText(m.label, x + 24, y + 40);

    ctx.fillStyle = m.accent;
    ctx.font = `800 44px ${fontBase}`;
    ctx.fillText(m.value, x + 24, y + 96);

    ctx.fillStyle = "#64748b";
    ctx.font = `600 18px ${fontBase}`;
    ctx.fillText(m.sub, x + 24, y + 138);
  });

  // 3. 잘하고 있는 습관 & 다음 단계 팁 (2열)
  const halfW = (width - 112 - 24) / 2;
  const boxY = 752;
  const boxH = 310;

  // 좌: 잘하고 있는 습관
  ctx.fillStyle = "#ecfdf5";
  ctx.strokeStyle = "#a7f3d0";
  ctx.lineWidth = 2;
  roundRectPath(ctx, 56, boxY, halfW, boxH, 24);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#065f46";
  ctx.font = `800 24px ${fontBase}`;
  ctx.fillText("👍 잘하고 있는 금융 습관", 84, boxY + 42);

  ctx.fillStyle = "#064e3b";
  ctx.font = `500 20px ${fontBase}`;
  let curY = boxY + 90;
  for (const s of payload.strengths) {
    const wrapped = wrapKoreanText(`• ${s}`, 24);
    for (const line of wrapped) {
      if (curY > boxY + boxH - 22) break;
      ctx.fillText(line, 84, curY);
      curY += 30;
    }
    curY += 8;
  }

  // 우: 다음 단계 팁
  const rightX = 56 + halfW + 24;
  ctx.fillStyle = "#fffbeb";
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 2;
  roundRectPath(ctx, rightX, boxY, halfW, boxH, 24);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#92400e";
  ctx.font = `800 24px ${fontBase}`;
  ctx.fillText("💡 다음 단계 성장 팁", rightX + 28, boxY + 42);

  ctx.fillStyle = "#78350f";
  ctx.font = `500 20px ${fontBase}`;
  curY = boxY + 90;
  for (const a of payload.advice) {
    const wrapped = wrapKoreanText(`• ${a}`, 24);
    for (const line of wrapped) {
      if (curY > boxY + boxH - 22) break;
      ctx.fillText(line, rightX + 28, curY);
      curY += 30;
    }
    curY += 8;
  }

  // 4. 최근 거래 내역 요약
  const ledgerY = 1094;
  const ledgerH = 340;
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  roundRectPath(ctx, 56, ledgerY, width - 112, ledgerH, 24);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.font = `800 24px ${fontBase}`;
  ctx.fillText("📒 최근 거래 내역 기록", 88, ledgerY + 44);

  if (payload.recentEntries.length === 0) {
    ctx.fillStyle = "#94a3b8";
    ctx.font = `500 22px ${fontBase}`;
    ctx.fillText(
      "아직 거래 기록이 없어요. 퀴즈·은행·상점을 체험해 보세요!",
      88,
      ledgerY + 130,
    );
  } else {
    payload.recentEntries.forEach((entry, idx) => {
      const rowY = ledgerY + 98 + idx * 46;
      if (idx > 0) {
        ctx.strokeStyle = "#f1f5f9";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(88, rowY - 22);
        ctx.lineTo(width - 88, rowY - 22);
        ctx.stroke();
      }
      ctx.fillStyle = "#64748b";
      ctx.font = `700 20px ${fontBase}`;
      ctx.fillText(entry.day, 88, rowY);

      ctx.fillStyle = "#334155";
      ctx.font = `500 21px ${fontBase}`;
      ctx.fillText(entry.description, 170, rowY);

      ctx.textAlign = "right";
      ctx.fillStyle = entry.isPositive ? "#047857" : "#be123c";
      ctx.font = `800 22px ${fontBase}`;
      ctx.fillText(entry.amountText, width - 88, rowY);
      ctx.textAlign = "left";
    });
  }

  // 푸터
  ctx.fillStyle = "#64748b";
  ctx.font = `600 20px ${fontBase}`;
  ctx.textAlign = "center";
  ctx.fillText(
    "youthfinlab · 핀플레이 인터랙티브 금융 플레이그라운드 · metaverse.youthfinlab.com",
    width / 2,
    height - 54,
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error("PNG 이미지 변환에 실패했습니다."));
    }, "image/png");
  });

  return { blob, filename: payload.filename };
}
