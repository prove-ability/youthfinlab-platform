"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  ChartNoAxesCombined,
  Compass,
  Footprints,
  Goal,
  Landmark,
  MessagesSquare,
  NotebookPen,
  ShieldCheck,
  Sofa,
  Wallet,
} from "lucide-react";
import { DialogModal } from "@/components/ui/DialogModal";
import { SPRINT_MS } from "@/lib/campus-boost";
import { OX_DURATION_MS, OX_REVIEW_MS } from "@/lib/ox-timer";
import {
  AUDIENCE_META,
  formatWon,
  GRADE_TRACK_META,
  programTitle,
  type FinplayProgram,
  type GradeTrack,
  type TownZoneId,
} from "@repo/utils/metaverse";
import styles from "./OnboardingTutorialModal.module.css";

interface OnboardingTutorialModalProps {
  open: boolean;
  nickname: string;
  gradeTrack: GradeTrack;
  program: FinplayProgram | null;
  programLocked: boolean;
  classroom?: boolean;
  onClose: () => void;
  onStart?: () => void;
  onQuickStart?: (zone: TownZoneId) => void;
}

function StepArt({ step }: { step: number }) {
  return (
    <div className={styles.art} aria-hidden="true">
      {step === 0 ? (
        <svg viewBox="0 0 128 100" fill="none">
          <g transform="rotate(-10 32 48)">
            <rect x="4" y="21" width="57" height="58" rx="12" fill="#2563b9" />
            <rect x="4" y="16" width="57" height="58" rx="12" fill="#438cf3" />
            <circle cx="32.5" cy="45" r="15" stroke="white" strokeWidth="7" />
          </g>
          <g transform="rotate(9 96 56)">
            <rect x="67" y="32" width="57" height="58" rx="12" fill="#c63c4a" />
            <rect x="67" y="27" width="57" height="58" rx="12" fill="#f15c68" />
            <path d="m83 43 25 26m0-26L83 69" stroke="white" strokeWidth="7" strokeLinecap="round" />
          </g>
        </svg>
      ) : (
        <Image
          src={step === 1 ? "/courses/coins.svg" : "/courses/wallet.svg"}
          width={96}
          height={96}
          alt=""
          unoptimized
        />
      )}
    </div>
  );
}

export function OnboardingTutorialModal({
  open,
  nickname,
  gradeTrack,
  program,
  programLocked,
  classroom,
  onClose,
  onStart,
  onQuickStart,
}: OnboardingTutorialModalProps) {
  const [step, setStep] = useState(0);
  const stepsRef = useRef<HTMLDivElement>(null);
  const trackMeta = GRADE_TRACK_META[gradeTrack];
  const course = program
    ? `${AUDIENCE_META[program.audience].label} 과정 · ${programTitle(program)}`
    : trackMeta.label;
  const funds = formatWon(program?.startingCash ?? trackMeta.startingCash);
  const rate = `${Math.round(trackMeta.baseInterestRate * 100)}% ${trackMeta.interestType === "simple" ? "단리" : "복리"}`;
  const steps = [
    {
      label: "퀴즈",
      place: "2층 · OX 아레나",
      title: "정답 칸으로 걸어가세요",
      description: classroom
        ? `${OX_DURATION_MS / 1000}초가 끝날 때 서 있는 O 또는 X 칸이 내 답입니다. 이어서 ${OX_REVIEW_MS / 1000}초 동안 해설을 확인하세요.`
        : "O 또는 X 발판으로 이동하거나 버튼으로 답을 선택하세요.",
      tips: [
        {
          icon: Footprints,
          title: "이동",
          text: `방향키, WASD, 화면 방향 패드로 걷거나 지도를 누르세요. 파란 화살표 발판을 지나면 ${SPRINT_MS / 1000}초 동안 달립니다.`,
        },
        {
          icon: NotebookPen,
          title: "단답 퀴즈",
          text: "2층 금융 교실에서 답을 입력하세요. 연속으로 맞히면 보상이 늘어납니다.",
        },
        classroom
          ? {
              icon: MessagesSquare,
              title: "수업 대화",
              text: "대화창에서 이야기하거나 다른 참가자를 눌러 콕 찔러 보세요.",
            }
          : { icon: Compass, title: "바로 이동", text: "왼쪽 위 메뉴에서 원하는 장소를 선택하세요." },
      ],
    },
    {
      label: "저축",
      place: "2층 · 중앙은행",
      title: "얼마를 저축할까요?",
      description: `시작 자금 ${funds} 중 얼마를 쓸지 정하고 나머지는 은행에 맡겨 보세요.`,
      tips: [
        {
          icon: Goal,
          title: "저축 목표",
          text: "은행에서 목표 이름과 금액을 정하고 얼마나 모았는지 확인하세요.",
        },
        {
          icon: Landmark,
          title: "이자 받기",
          text: `퀴즈를 3문제 풀 때마다 하루가 지나고 이자가 붙습니다. 기본 금리는 하루 ${rate}입니다.`,
        },
        {
          icon: Wallet,
          title: "비상금",
          text: "하루가 바뀌면 예상 밖의 지출이 생길 수 있어요. 바로 쓸 현금도 남겨 두세요.",
        },
      ],
    },
    {
      label: "상점",
      place: "1층 · 상점과 마이룸",
      title: "무엇을 먼저 살까요?",
      description: "경제 도구와 가구의 가격을 비교하고 예산에 맞게 골라 보세요.",
      tips: [
        {
          icon: ShieldCheck,
          title: "경제 도구",
          text: "생활 보험권은 돌발 지출을 막고, 황금 저금통은 금리를 3%p 높여 줍니다. 경제신문으로 퀴즈 힌트도 볼 수 있어요.",
        },
        {
          icon: Sofa,
          title: "마이룸",
          text: "구입한 가구로 방을 꾸며 보세요. 캐릭터 스타일은 무료로 바꿀 수 있어요.",
        },
        {
          icon: ChartNoAxesCombined,
          title: "금융 리포트",
          text: "메뉴에서 금융 리포트를 열고 내 소비와 저축 기록을 이미지로 저장하세요.",
        },
      ],
    },
  ];
  const current = steps[step]!;
  const last = step === steps.length - 1;
  const showStep = (index: number) => {
    setStep(index);
    stepsRef.current?.scrollIntoView({ block: "start" });
  };
  const finish = (zone?: TownZoneId) => {
    if (!zone) onStart?.();
    onClose();
    if (zone) onQuickStart?.(zone);
  };

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      title="핀플레이 3단계 이용 안내"
      subtitle={`${nickname ? nickname + "님 · " : ""}${course}${program && programLocked ? " · " + program.durationMinutes + "분" : ""}`}
      icon={<Compass size={21} />}
      maxWidthClass="max-w-xl"
      flush
      footer={
        <div className={styles.actions}>
          <button type="button" onClick={() => (step === 0 ? onClose() : showStep(step - 1))}>
            {step === 0 ? (
              "건너뛰기"
            ) : (
              <>
                <ArrowLeft size={16} aria-hidden />
                이전
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => (last ? finish() : showStep(step + 1))}
            className={styles.primary}
          >
            {last ? "핀플레이 시작하기!" : `다음 단계 (${step + 2}/${steps.length})`}
            <ArrowRight size={17} aria-hidden />
          </button>
        </div>
      }
    >
      <div ref={stepsRef} className={styles.steps} role="group" aria-label="이용 안내 단계">
        {steps.map(({ label }, index) => (
          <button
            key={label}
            type="button"
            onClick={() => showStep(index)}
            aria-current={index === step ? "step" : undefined}
          >
            {index + 1}. {label}
          </button>
        ))}
      </div>
      <div className={styles.content}>
        <div className={styles.feature} aria-live="polite" aria-atomic="true">
          <div>
            <span>{current.place}</span>
            <h2>{current.title}</h2>
            <p>{current.description}</p>
          </div>
          <StepArt step={step} />
        </div>
        <ul className={styles.tips}>
          {current.tips.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Icon size={18} aria-hidden />
              <p>
                <strong>{title}</strong> {text}
              </p>
            </li>
          ))}
        </ul>
        {last && onQuickStart && (
          <div className={styles.shortcuts}>
            <button type="button" onClick={() => finish("ox_plaza")}>
              OX 퀴즈 바로 시작
            </button>
            <button type="button" onClick={() => finish("quiz_center")}>
              단답 퀴즈 바로 시작
            </button>
          </div>
        )}
      </div>
    </DialogModal>
  );
}
