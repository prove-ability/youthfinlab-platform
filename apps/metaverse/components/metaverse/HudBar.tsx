"use client";

import type { TownStateDto } from "@/actions/game";
import {
  AUDIENCE_META,
  BICYCLE_ITEM_ID,
  formatWon,
  GOLDEN_PIGGYBANK_ITEM_ID,
  GRADE_TRACK_META,
  INSURANCE_ITEM_ID,
  NEWSPAPER_ITEM_ID,
  programTitle,
  type GradeTrack,
} from "@repo/utils/metaverse";
import {
  BarChart3,
  Bike,
  CircleHelp,
  LogOut,
  Newspaper,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Wallet,
} from "lucide-react";
import { Avatar3DSnapshot } from "./Avatar3DSnapshot";

interface HudBarProps {
  state: TownStateDto;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  onOpenMyRoom?: () => void;
  onOpenReport: () => void;
  onOpenTutorial: () => void;
  onOpenFlashSale: () => void;
  onSwitch: (choice: GradeTrack) => void;
  switching: boolean;
  switchError: string | null;
  quizInProgress: boolean;
  onLogout: () => void;
}

export function HudBar({
  state,
  sfxEnabled,
  onToggleSfx,
  onOpenMyRoom,
  onOpenReport,
  onOpenTutorial,
  onOpenFlashSale,
  onSwitch,
  switching,
  switchError,
  quizInProgress,
  onLogout,
}: HudBarProps) {
  const { program, programLocked } = state;
  const qtyMap = new Map(state.ownedItems.map((item) => [item.itemId, item.quantity]));
  const insuranceQty = qtyMap.get(INSURANCE_ITEM_ID) ?? 0;
  const newspaperQty = qtyMap.get(NEWSPAPER_ITEM_ID) ?? 0;
  const hasPiggy = (qtyMap.get(GOLDEN_PIGGYBANK_ITEM_ID) ?? 0) > 0;
  const hasBike = (qtyMap.get(BICYCLE_ITEM_ID) ?? 0) > 0;

  return (
    <header className="fp-account">
      <div className="fp-profile">
        <button
          type="button"
          onClick={onOpenMyRoom}
          title="아바타 옷장 & 마이룸 열기"
          aria-label="아바타 옷장 및 마이룸 열기"
          aria-haspopup="dialog"
          className="fp-avatar"
        >
          <Avatar3DSnapshot color={state.avatarColor} equipped={state.equipped} size={50} />
        </button>
        <div>
          <div className="fp-profile-name">
            {state.nickname && <strong>{state.nickname}</strong>}
            <span className="fp-day">Day {state.virtualDay}</span>
            {state.streak >= 2 && <span>{state.streak}연속</span>}
          </div>
          {program ? (
            <section aria-label="참여 프로그램">
              <p>
                {AUDIENCE_META[program.audience].label} 과정 · {programTitle(program)}
              </p>
              <p>
                시작 자금 {formatWon(program.startingCash)}
                {programLocked && ` · 교육 시간 ${program.durationMinutes}분`}
              </p>
            </section>
          ) : (
            <select
              aria-label="참여 코스 전환"
              value={state.gradeTrack}
              disabled={state.classStatus !== "active" || switching || quizInProgress}
              onChange={(e) => {
                const val = e.target.value;
                if (val === "elementary" || val === "middle" || val === "high") onSwitch(val);
              }}
            >
              {Object.values(GRADE_TRACK_META).map(({ id, shortLabel }) => (
                <option key={id} value={id}>
                  {shortLabel}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="fp-class-meta">
          {state.classCode && <span>수업 코드 {state.classCode}</span>}
          <span title={`${state.quizzesPerDay}문항 풀이 시 다음 날 이자 정산`}>
            오늘의 퀴즈{" "}
            <b>
              {state.quizzesSinceDay} / {state.quizzesPerDay}
            </b>
          </span>
        </div>
      </div>
      {switchError && (
        <p role="alert" className="text-sm text-[color:var(--error-text)]">
          {switchError}
        </p>
      )}
      <dl className="fp-balances">
        <div>
          <dt>
            <Wallet size={16} aria-hidden="true" />
            현금
          </dt>
          <dd>{formatWon(state.cash)}</dd>
        </div>
        <div>
          <dt>
            <PiggyBank size={17} aria-hidden="true" />
            저축 · 이자율 {Math.round(state.interestRate * 100)}%
          </dt>
          <dd>{formatWon(state.savings)}</dd>
        </div>
      </dl>
      <div className="fp-tools">
        <span title="생활 보험권 (돌발 지출 방어)">
          <ShieldCheck aria-hidden="true" size={16} />
          보험권 {insuranceQty}
        </span>
        <span title="경제신문 (퀴즈 힌트)">
          <Newspaper aria-hidden="true" size={16} />
          경제신문 {newspaperQty}
        </span>
        {hasPiggy && (
          <span>
            <PiggyBank aria-hidden="true" size={16} />
            황금 저금통 +3%p
          </span>
        )}
        {hasBike && (
          <span>
            <Bike aria-hidden="true" size={16} />
            자전거 1.45배
          </span>
        )}
      </div>
      <div className="fp-settings">
        <button type="button" onClick={onOpenReport} aria-haspopup="dialog">
          <BarChart3 aria-hidden="true" size={18} />
          금융 리포트
        </button>
        <button type="button" onClick={onOpenTutorial} aria-label="이용 안내 보기" aria-haspopup="dialog">
          <CircleHelp aria-hidden="true" size={18} />
          이용 안내
        </button>
        <button
          type="button"
          onClick={onToggleSfx}
          aria-label={sfxEnabled ? "효과음 끄기" : "효과음 켜기"}
          aria-pressed={sfxEnabled}
        >
          {sfxEnabled ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
          효과음 {sfxEnabled ? "켬" : "끔"}
        </button>
        <button type="button" onClick={onLogout} aria-label="나가기">
          <LogOut size={18} aria-hidden="true" />
          나가기
        </button>
        {state.pendingFlashSale && (
          <button type="button" onClick={onOpenFlashSale} className="fp-sale" aria-haspopup="dialog">
            <Sparkles aria-hidden="true" size={18} /> 반짝 세일!
          </button>
        )}
      </div>
    </header>
  );
}
