"use client";

import Image from "next/image";
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { COMPANY } from "@repo/brand";
import { PreviewClip, previewUrl } from "./PreviewClip";
import { PreviewViewer } from "./PreviewViewer";
import styles from "./ProgramShowcase.module.css";

const inquiryUrl = `${COMPANY.url}/education-inquiry`;
const steps = ["캐릭터", "OX 퀴즈", "은행", "리포트"] as const;

const examples = [
  {
    audience: "청년센터·대학",
    topic: "첫 월급 관리와 자립 준비",
    initial: "2,500,000원",
    title: "첫 월급 250만 원을 어떻게 나눌까요?",
    question: "수수료 없이 예금으로 대출 원금을 갚으면 순자산은 그대로일까요?",
    solution: "예금과 부채가 같은 금액만큼 줄어 순자산은 그대로입니다.",
    scenario: "예금 250만 원 중 100만 원으로 대출 원금을 갚았습니다. 상환 전후의 자산과 부채를 비교해 보세요.",
    deposit: "비상금 40만 원",
    total: "100만 원",
    breakdown: "현금 60만 원 · 저축 40만 원",
    intro: "생활비와 고정비를 먼저 적고, 비상금으로 모을 금액을 정합니다.",
    answer: "순자산은 자산에서 부채를 뺀 금액입니다. 예금과 대출 잔액이 각각 100만 원씩 줄어 순자산은 그대로입니다.",
    bank: "가상 월급 250만 원 중 40만 원을 비상금으로 저축합니다. 남은 현금으로 한 달 생활비를 계획해 봅니다.",
    report:
      "40만 원을 저축하고 생활비까지 쓴 뒤 현금 60만 원이 남았습니다. 이번 달에 쓴 돈을 거래 내역에서 확인합니다.",
  },
  {
    audience: "기업·공공기관",
    topic: "임직원 자산관리와 투자 판단",
    initial: "2,000,000원",
    title: "투자 전, 쓸 돈부터 구분해요",
    question: "영업이익이 흑자여도 영업현금흐름은 마이너스일 수 있을까요?",
    solution: "외상 매출은 이번 달 실적에 잡혀도 현금은 나중에 들어옵니다.",
    scenario: "이번 달 매출 1억 원은 다음 달에 받습니다. 인건비 7천만 원은 이미 지급했다면 손익과 현금흐름은 어떻게 다를까요?",
    deposit: "생활 예비비 80만 원",
    total: "200만 원",
    breakdown: "현금 120만 원 · 저축 80만 원",
    intro: "가까운 시일에 필요한 돈과 장기간 운용할 수 있는 돈을 분류합니다.",
    answer: "이 거래만 보면 영업이익은 3천만 원입니다. 매출 대금은 아직 받지 못해 이번 달 영업현금흐름은 마이너스 7천만 원입니다.",
    bank: "예상치 못한 지출에 대비해 가상 자산 200만 원 중 80만 원을 생활 예비비로 따로 모아 둡니다.",
    report: "당장 쓸 돈과 예비비가 얼마나 남았는지 비교합니다. 투자 전에 어떤 준비가 필요할지 정리합니다.",
  },
  {
    audience: "중·고등학교",
    topic: "디지털 소비와 금융사기 예방",
    initial: "50,000원",
    title: "구독료와 일회성 지출을 구분해요",
    question: "월 5천 원짜리 구독 두 개를 1년 유지하면 12만 원일까요?",
    solution: "한 달에 1만 원씩 12개월이면 12만 원이에요.",
    deposit: "취미 활동비 2만 원",
    total: "5만 원",
    breakdown: "현금 3만 원 · 저축 2만 원",
    intro: "한 달 동안 자동으로 나가는 금액을 세어 보고 가상 예산을 배분합니다.",
    answer:
      "월 1만 원을 12개월 동안 내면 12만 원입니다. 결제 알림을 직접 확인하고 의심스러운 링크를 구별하는 법도 살펴봅니다.",
    bank: "정기 결제를 줄여 아낀 2만 원을 가상 은행에 입금하고 취미 활동비 목표를 달성했는지 확인합니다.",
    report: "작은 지출이 모여 얼마가 됐는지 확인합니다. 다음 달에 유지할 구독과 해지할 구독을 정합니다.",
  },
  {
    audience: "초등학교",
    topic: "용돈 계획과 저축 습관",
    initial: "10,000원",
    title: "사고 싶은 것과 필요한 것을 나눠요",
    question: "용돈 1만 원에서 4천 원을 저축하면 6천 원을 쓸 수 있을까요?",
    solution: "1만 원에서 4천 원을 빼면 6천 원이에요.",
    deposit: "책 구입비 4천 원",
    total: "1만 원",
    breakdown: "현금 6천 원 · 저축 4천 원",
    intro: "일주일치 용돈으로 꼭 사야 할 것과 조금 기다려도 되는 것을 골라 봅니다.",
    answer: "먼저 저축한 돈을 빼고 남은 6천 원으로 일주일을 어떻게 보낼지 친구들과 이야기합니다.",
    bank: "사고 싶은 책을 떠올려 보세요. 용돈 1만 원 중 4천 원을 가상 은행에 저축하면 얼마가 남을까요?",
    report: "현금과 저축을 합쳐 내가 가진 돈을 확인하고 다음 주 용돈 계획을 세워 봅니다.",
  },
] as const;

const places = [
  { id: "yeouido", label: "여의도 금융지구" },
  { id: "campus", label: "핀플레이 캠퍼스" },
] as const;

function InquiryLink() {
  return (
    <a className={styles.primary} href={inquiryUrl}>
      교육 문의하기 <ArrowRight aria-hidden="true" />
    </a>
  );
}

// Two lightweight silhouettes keep the homepage composition off the game's WebGL context.
export function HomeBackdrop() {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      <svg viewBox="0 0 500 545" preserveAspectRatio="none">
        <defs>
          <linearGradient id="fp-top" x1=".72" y1="0" x2=".35" y2="1">
            <stop stopColor="#6adab0" />
            <stop offset=".6" stopColor="#74ddb4" />
            <stop offset="1" stopColor="#a5f5ce" />
          </linearGradient>
        </defs>
        <path
          d="M0 0H482C485 115 520 215 429 308C357 381 376 461 236 501C140 529 68 544 0 545Z"
          fill="url(#fp-top)"
        />
      </svg>
      <svg viewBox="0 0 520 540" preserveAspectRatio="none">
        <defs>
          <linearGradient id="fp-bottom" x1="1" y1="0" x2=".48" y2="1">
            <stop stopColor="#76c7a1" />
            <stop offset=".5" stopColor="#6cdaaf" />
            <stop offset="1" stopColor="#79e2b8" />
          </linearGradient>
        </defs>
        <path
          d="M520 50C454 38 326 -38 184 39C30 124 48 245 9 348C-19 431 48 486 87 540H520Z"
          fill="url(#fp-bottom)"
        />
      </svg>
    </div>
  );
}

export function ProgramShowcase() {
  const [group, setGroup] = useState(0);
  const [step, setStep] = useState(1);
  const [place, setPlace] = useState<(typeof places)[number]>(places[0]);
  const [playback, setPlayback] = useState<"auto" | "play" | "pause">("auto");
  const preview = useRef<HTMLElement>(null);
  const example = examples[group] ?? examples[0];
  const scenario = "scenario" in example ? example.scenario : undefined;
  const captions = [
    {
      file: "avatar",
      label: "옷과 헤어스타일이 바뀌는 두 캐릭터",
      title: example.title,
      detail: example.intro,
      summary: "원하는 머리 모양과 옷을 고르고 내 캐릭터로 수업에 참여합니다.",
    },
    {
      file: place.id,
      label: `${place.label}에서 O와 X로 나뉘어 이동하는 참가자들`,
      title: scenario ? "사례를 읽고 O 또는 X로 이동하세요" : "정답이라고 생각하는 칸으로 걸어가요",
      detail: scenario ?? "시간이 끝날 때 서 있는 칸이 내 답이 돼요. 정답과 해설을 확인하고 맞히면 보상도 받아요.",
      summary: `${place.label}. ${example.question} 정답은 O입니다. ${example.answer}`,
    },
    {
      file: `bank-${group}`,
      label: `은행에 입금하고 저축 목표를 달성하는 영상, ${example.deposit}`,
      title: "은행에 입금하고 저축 목표를 달성해요",
      detail: example.bank,
      summary: example.deposit,
    },
    {
      file: `report-${group}`,
      label: `금융 리포트에서 자산과 거래 내역을 확인하는 영상, ${example.breakdown}`,
      title: "금융 리포트로 선택을 돌아봐요",
      detail: example.report,
      summary: `${example.total}, ${example.breakdown}`,
    },
  ] as const;
  const caption = captions[step] ?? captions[0];
  const screen = useRef<HTMLDivElement>(null);

  // On a streamed entry page the browser can resolve the fragment before the preview is laid out.
  useEffect(() => {
    if (window.location.hash !== "#preview") return;
    const frame = requestAnimationFrame(() => {
      if (window.location.hash === "#preview" && !window.scrollY) {
        preview.current?.scrollIntoView({ block: "start", behavior: "instant" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // Warm only this audience's stills as the viewer approaches. Playback loads the selected MP4.
  useEffect(() => {
    const frame = screen.current;
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    if (!frame || connection?.saveData || connection?.effectiveType?.endsWith("2g")) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        const active = frame.querySelector("video")?.getAttribute("poster");
        for (const file of ["avatar", ...places.map((item) => item.id), `bank-${group}`, `report-${group}`]) {
          const src = previewUrl(file, "webp");
          if (src === active) continue;
          const image = new window.Image();
          image.fetchPriority = "low";
          image.src = src;
          void image.decode().catch(() => {});
        }
      },
      { rootMargin: "120px 0px" },
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, [group]);

  function showScreen() {
    const frame = screen.current;
    if (!frame) return;
    const { top, bottom } = frame.getBoundingClientRect();
    if (top < 64 || bottom > window.innerHeight) {
      frame.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }

  function selectAudience(index: number) {
    setGroup(index);
    setPlace(index < 2 ? places[0] : places[1]);
    setStep(0);
    if (preview.current && preview.current.getBoundingClientRect().bottom > window.innerHeight) {
      preview.current?.focus({ preventScroll: true });
      preview.current?.scrollIntoView({ block: "start" });
    }
  }

  return (
    <div className={styles.showcase}>
      <section id="intro" className={styles.hero}>
        <HomeBackdrop />
        <div className={styles.message}>
          <h1>
            같은 돈으로 시작하면,
            <br />
            결과도 같을까요?
          </h1>
          <p>
            소비와 저축부터 투자와 자산관리까지,
            <br />
            핀플레이에서 내 선택이 만든 차이를 확인해 보세요.
          </p>
          <div className={styles.cta}>
            <InquiryLink />
            <a className={styles.outline} href="#preview" onClick={() => setStep(1)}>
              플레이 예시 보기
            </a>
          </div>
        </div>
        <a href="#program" className={styles.down} aria-label="아래 내용 보기">
          <ChevronDown size={24} aria-hidden="true" />
        </a>
      </section>

      <section id="program" className={`${styles.bound} ${styles.tour}`}>
        <div className={styles.audiences}>
          <h2>핀플레이 프로그램</h2>
          <p>교육 대상을 선택하면 수업에서 다루는 주제와 활동을 볼 수 있어요.</p>
          <div className={styles.choose} role="group" aria-label="대상별 수업 예시">
            {examples.map(({ audience, topic }, index) => (
              <button
                key={audience}
                type="button"
                aria-pressed={index === group}
                aria-controls="preview"
                onClick={() => selectAudience(index)}
              >
                <b>{audience}</b>
                <span>{topic}</span>
              </button>
            ))}
          </div>
        </div>

        <article id="preview" ref={preview} className={styles.preview} tabIndex={-1} aria-label="플레이 미리보기">
          <div className={styles.cap}>
            <div>
              <span>{example.audience} 수업 예시</span>
              <h2>플레이 미리보기</h2>
            </div>
            <div
              className={styles.balance}
              role="img"
              aria-label={`나의 보유 자산 ${step === 3 ? example.total : example.initial}`}
            >
              <Wallet size={20} aria-hidden="true" />
              나의 보유 자산
              <b>{step === 3 ? example.total : example.initial}</b>
            </div>
          </div>
          <div className={styles.player}>
            <div className={styles.game} ref={screen} data-step={step}>
              <PreviewViewer>
                <PreviewClip
                  key={caption.file}
                  file={caption.file}
                  label={caption.label}
                  quiz={step === 1 ? example : undefined}
                  playback={playback}
                  onPlayback={setPlayback}
                />
              </PreviewViewer>
            </div>
            <div className={styles.script}>
              <div className={styles.steps} role="group" aria-label="미리보기 단계">
                {steps.map((name, index) => (
                  <button
                    type="button"
                    key={name}
                    aria-pressed={index === step}
                    onClick={() => {
                      setStep(index);
                      showScreen();
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div className={styles.bottom}>
                <div aria-live="polite" aria-atomic="true">
                  <span className="sr-only">
                    {example.audience}, {steps.length}단계 중 {step + 1}단계, {steps[step]}. {caption.summary}
                  </span>
                  <b>{caption.title}</b>
                  <p>{caption.detail}</p>
                </div>
                {step === 1 && (
                  <div className={styles.maps} role="group" aria-label="OX 퀴즈 수업 공간">
                    {places.map((option) => (
                      <button
                        type="button"
                        key={option.id}
                        aria-pressed={place.id === option.id}
                        onClick={() => {
                          setPlace(option);
                          showScreen();
                        }}
                      >
                        <Image
                          src={`/program/preview/${option.id}-map.webp`}
                          alt=""
                          width={64}
                          height={40}
                          loading="lazy"
                          unoptimized
                        />
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
                <div className={styles.controls}>
                  <button
                    type="button"
                    aria-label="이전 장면"
                    onClick={() => {
                      setStep((current) => (current + steps.length - 1) % steps.length);
                      showScreen();
                    }}
                  >
                    <ChevronLeft aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="다음 장면"
                    onClick={() => {
                      setStep((current) => (current + 1) % steps.length);
                      showScreen();
                    }}
                  >
                    <ChevronRight aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </article>
      </section>

      <section className={styles.last}>
        <div className={styles.bound}>
          <div>
            <h2>우리 기관에 맞는 금융교육이 필요하신가요?</h2>
            <p>교육 대상과 인원, 희망 주제를 알려주시면 수업 구성을 함께 정합니다.</p>
          </div>
          <InquiryLink />
        </div>
      </section>
      <footer className={`${styles.bound} ${styles.footer}`}>
        <a href={COMPANY.url}>{COMPANY.name}</a>
        <span>강사가 안내한 수업 코드나 QR 코드로 참여할 수 있습니다.</span>
      </footer>
    </div>
  );
}
