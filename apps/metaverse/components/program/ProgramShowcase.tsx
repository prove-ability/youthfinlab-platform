"use client";

import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight, Play } from "lucide-react";
import { useRef, useState } from "react";
import { preload } from "react-dom";
import { COMPANY } from "@repo/brand";
import styles from "./ProgramShowcase.module.css";

const inquiryUrl = `${COMPANY.url}/education-inquiry`;
const steps = ["캐릭터", "OX 퀴즈", "은행", "리포트"] as const;

const examples = [
  {
    audience: "청년센터·대학",
    topic: "첫 월급 관리와 자립 준비",
    icon: "wallet",
    title: "첫 월급 250만 원을 어떻게 나눌까요?",
    question:
      "월급 250만 원에서 고정비 90만 원과 저축 40만 원을 빼면 120만 원이 남을까요?",
    deposit: "비상금 40만 원",
    total: "100만 원",
    breakdown: "현금 60만 원 · 저축 40만 원",
    intro: "생활비와 고정비를 먼저 적고, 비상금으로 모을 금액을 정합니다.",
    answer:
      "250만 원에서 130만 원을 빼면 120만 원이 남습니다. 이 금액으로 한 달 생활비를 계획합니다.",
    bank: "처음 받은 월급에서 비상금을 먼저 떼어 둡니다. 남은 돈으로 세운 생활비 계획을 다시 살펴봅니다.",
    report:
      "40만 원을 저축하고 생활비까지 쓴 뒤 현금 60만 원이 남았습니다. 이번 달에 쓴 돈을 거래 내역에서 확인합니다.",
  },
  {
    audience: "기업·공공기관",
    topic: "임직원 자산관리와 투자 판단",
    icon: "growth",
    title: "투자 전, 쓸 돈부터 구분해요",
    question: "100만 원이 20% 하락한 뒤 20% 오르면 96만 원일까요?",
    deposit: "생활 예비비 80만 원",
    total: "200만 원",
    breakdown: "현금 120만 원 · 저축 80만 원",
    intro: "가까운 시일에 필요한 돈과 장기간 운용할 수 있는 돈을 분류합니다.",
    answer:
      "80만 원의 20%는 16만 원입니다. 같은 비율로 올라도 원금으로 돌아오지 않는 이유를 이야기합니다.",
    bank: "예상하지 못한 지출이 생겼을 때 바로 쓸 수 있는 돈을 계산하고 은행에 예치합니다.",
    report:
      "당장 쓸 돈과 예비비가 얼마나 남았는지 비교합니다. 투자 전에 어떤 준비가 필요할지 정리합니다.",
  },
  {
    audience: "중·고등학교",
    topic: "디지털 소비와 금융사기 예방",
    icon: "shield",
    title: "구독료와 일회성 지출을 구분해요",
    question: "월 5천 원짜리 구독 두 개를 1년 유지하면 12만 원일까요?",
    deposit: "취미 활동비 2만 원",
    total: "5만 원",
    breakdown: "현금 3만 원 · 저축 2만 원",
    intro:
      "한 달 동안 자동으로 나가는 금액을 세어 보고 가상 예산을 배분합니다.",
    answer:
      "월 1만 원을 12개월 동안 내면 12만 원입니다. 결제 알림을 직접 확인하고 의심스러운 링크를 구별하는 법도 살펴봅니다.",
    bank: "정기 결제를 줄여 모은 돈을 내 목표에 맞게 저축합니다.",
    report:
      "작은 지출이 모여 얼마가 됐는지 확인합니다. 다음 달에 유지할 구독과 해지할 구독을 정합니다.",
  },
  {
    audience: "초등학교",
    topic: "용돈 계획과 저축 습관",
    icon: "coins",
    title: "사고 싶은 것과 필요한 것을 나눠요",
    question: "용돈 1만 원에서 4천 원을 저축하면 6천 원을 쓸 수 있을까요?",
    deposit: "책 구입비 4천 원",
    total: "1만 원",
    breakdown: "현금 6천 원 · 저축 4천 원",
    intro:
      "일주일치 용돈으로 꼭 사야 할 것과 조금 기다려도 되는 것을 골라 봅니다.",
    answer:
      "먼저 저축한 돈을 빼고 남은 6천 원으로 일주일을 어떻게 보낼지 친구들과 이야기합니다.",
    bank: "사고 싶은 책을 떠올리고 이번 주에 모을 금액을 정해 봅니다.",
    report:
      "현금과 저축을 합쳐 내가 가진 돈을 확인하고 다음 주 용돈 계획을 세워 봅니다.",
  },
] as const;

function Character({
  index,
  className,
  hero = false,
}: {
  index: number;
  className?: string;
  hero?: boolean;
}) {
  return (
    <Image
      src={`/program/char${index + 1}.webp`}
      alt=""
      unoptimized
      width={540}
      height={850}
      loading={hero ? "eager" : "lazy"}
      fetchPriority={hero ? "high" : "auto"}
      className={className}
    />
  );
}

function CourseArt({ name }: { name: string }) {
  return (
    <Image
      alt=""
      src={`/courses/${name}.svg`}
      width={80}
      height={80}
      unoptimized
    />
  );
}

function InquiryLink() {
  return (
    <a className={styles.primary} href={inquiryUrl}>
      교육 문의하기 <ArrowRight aria-hidden="true" />
    </a>
  );
}

function CampusArtwork() {
  return (
    <div
      className={styles.visual}
      role="img"
      aria-label="핀플레이 캠퍼스와 두 참가자 캐릭터, 나의 보유 자산 2,500,000원, 저축 목표 비상금 만들기"
    >
      <div className={styles.scene} />
      <div className={styles.stage} />
      <Character index={1} className={`${styles.actor} ${styles.man}`} hero />
      <Character index={0} className={`${styles.actor} ${styles.woman}`} hero />
      <div className={`${styles.float} ${styles.funds}`}>
        <CourseArt name="wallet" />
        <div>
          나의 보유 자산<b>2,500,000원</b>
        </div>
      </div>
      <div className={`${styles.float} ${styles.savings}`}>
        <CourseArt name="coins" />
        <div>
          저축 목표<b>비상금 만들기</b>
        </div>
      </div>
      <span className={`${styles.star} ${styles.one}`}>✦</span>
      <span className={`${styles.star} ${styles.two}`}>✦</span>
    </div>
  );
}

function ExampleScene({ group, step }: { group: number; step: number }) {
  const example = examples[group] ?? examples[0];
  return (
    <div className={styles.game} aria-hidden="true" data-step={step}>
      <div className={styles.campus} />
      {step === 0 && (
        <div className={styles.inventory}>
          <span>나의 캐릭터</span>
          {examples.map(({ audience }, i) => (
            <Character
              key={audience}
              index={i}
              className={group === i ? styles.chosen : undefined}
            />
          ))}
        </div>
      )}
      {step === 1 && (
        <>
          <div className={styles.quiz}>
            <strong>OX 퀴즈</strong>
            <span>{example.question}</span>
          </div>
          <Character
            className={styles.friend}
            index={(group + 2) % examples.length}
          />
        </>
      )}
      {step !== 3 && <Character index={group} className={styles.learn} />}
      {step === 2 && (
        <div className={styles.bank}>
          <CourseArt name="coins" />
          <small>저축 목표</small>
          <b>{example.deposit}</b>
        </div>
      )}
      {step === 3 && (
        <div className={styles.report}>
          <div>
            <small>나의 금융 리포트</small>
            <strong>{example.total}</strong>
            <div className={styles.breakdown}>{example.breakdown}</div>
          </div>
          <div className={styles.pie}>
            <b>
              나의
              <br />
              자산
            </b>
          </div>
        </div>
      )}
      <div className={styles.sample}>예시 화면</div>
    </div>
  );
}

export function ProgramShowcase() {
  preload("/program/finplay-display.woff2", {
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  });

  const [group, setGroup] = useState(0);
  const [step, setStep] = useState(1);
  const preview = useRef<HTMLElement>(null);
  const example = examples[group] ?? examples[0];
  const captions = [
    { title: example.title, detail: example.intro, summary: "나의 캐릭터" },
    {
      title: "캠퍼스에서 정답 칸으로 걸어가요",
      detail: example.answer,
      summary: example.question,
    },
    {
      title: "은행에서 저축 목표를 정해요",
      detail: example.bank,
      summary: example.deposit,
    },
    {
      title: "금융 리포트로 선택을 돌아봐요",
      detail: example.report,
      summary: `${example.total}, ${example.breakdown}`,
    },
  ] as const;
  const caption = captions[step] ?? captions[0];

  function selectAudience(index: number) {
    setGroup(index);
    setStep(0);
    if (window.matchMedia("(max-width: 870px)").matches) {
      preview.current?.focus({ preventScroll: true });
      preview.current?.scrollIntoView({ block: "start" });
    }
  }

  return (
    <div className={styles.showcase}>
      <section id="intro" className={styles.hero}>
        <div className={`${styles.bound} ${styles.heroGrid}`}>
          <div className={styles.message}>
            <div className={styles.flag}>
              <span />
              인터랙티브 금융 시뮬레이션
            </div>
            <h1>
              같은 돈으로 시작하면,
              <br />
              <em>결과도 같을까요?</em>
            </h1>
            <p>
              소비와 저축부터 투자와 자산관리까지,
              <br className={styles.wide} /> <span>가상 경제활동을</span> 통해
              내 선택이 만드는 차이를 경험하세요.
            </p>
            <div className={styles.cta}>
              <InquiryLink />
              <a
                className={styles.outline}
                href="#preview"
                onClick={() => setStep(1)}
              >
                <Play aria-hidden="true" fill="currentColor" />
                플레이 예시 보기
              </a>
            </div>
          </div>
          <CampusArtwork />
        </div>
      </section>

      <section id="program" className={`${styles.bound} ${styles.tour}`}>
        <div className={styles.audiences}>
          <h2>핀플레이 프로그램</h2>
          <p>교육 대상에 맞는 수업 예시를 살펴보세요.</p>
          <div
            className={styles.choose}
            role="group"
            aria-label="대상별 수업 예시"
          >
            {examples.map(({ audience, topic, icon }, index) => (
              <button
                key={audience}
                type="button"
                aria-pressed={index === group}
                aria-controls="preview"
                onClick={() => selectAudience(index)}
              >
                <CourseArt name={icon} />
                <span>
                  <b>{audience}</b>
                  {topic}
                </span>
                <ChevronRight aria-hidden="true" />
              </button>
            ))}
          </div>
          <a className={styles.textask} href={inquiryUrl}>
            우리 기관에 맞는 수업 문의하기 <ArrowRight aria-hidden="true" />
          </a>
        </div>

        <article
          id="preview"
          ref={preview}
          className={styles.preview}
          tabIndex={-1}
          aria-label="플레이 미리보기"
        >
          <div className={styles.cap}>
            <h2>플레이 미리보기</h2>
            <span>{example.audience} 수업 예시</span>
          </div>
          <div className={styles.player}>
            <ExampleScene group={group} step={step} />
            <div className={styles.script}>
              <div
                className={styles.steps}
                role="group"
                aria-label="미리보기 단계"
              >
                {steps.map((name, index) => (
                  <button
                    type="button"
                    key={name}
                    aria-pressed={index === step}
                    onClick={() => setStep(index)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div className={styles.bottom}>
                <div aria-live="polite" aria-atomic="true">
                  <span className="sr-only">
                    {example.audience}, {steps.length}단계 중 {step + 1}단계,{" "}
                    {steps[step]}. {caption.summary}
                  </span>
                  <b>{caption.title}</b>
                  <p>{caption.detail}</p>
                </div>
                <div className={styles.controls}>
                  <button
                    type="button"
                    aria-label="이전 장면"
                    onClick={() =>
                      setStep(
                        (current) =>
                          (current + steps.length - 1) % steps.length,
                      )
                    }
                  >
                    <ChevronLeft aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="다음 장면"
                    onClick={() =>
                      setStep((current) => (current + 1) % steps.length)
                    }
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
            <h2>어떤 수업을 준비하고 계세요?</h2>
            <p>
              교육 대상과 인원, 희망 주제를 알려주시면 수업 구성을 함께
              정합니다.
            </p>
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
