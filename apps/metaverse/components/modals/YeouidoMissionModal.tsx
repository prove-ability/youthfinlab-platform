"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, CreditCard, Landmark, MapPin, ShieldCheck, TrendingUp } from "lucide-react";
import { DialogModal } from "@/components/ui/DialogModal";
import {
  CARD_CHARGE,
  EVENT_BUDGET,
  MARKET_VALUES,
  YEOUIDO_MISSIONS,
  YEOUIDO_PLACES,
  evaluateYeouidoMission,
  nextYeouidoPlace,
  won,
  type MissionResult,
  type YeouidoPlace,
} from "@/lib/yeouido-missions";
import styles from "./YeouidoMissionModal.module.css";

interface Props {
  place: YeouidoPlace;
  onClose: () => void;
  onComplete: (place: YeouidoPlace) => void;
  completed: readonly string[];
}

const icons = { bank: Landmark, securities: TrendingUp, insurance: ShieldCheck, card: CreditCard };

function BudgetSplit() {
  const [available, setAvailable] = useState(5);
  const input = useId();
  const budget = EVENT_BUDGET / 10_000;
  return (
    <div className={styles.split}>
      <div className={styles.amounts}>
        <div>
          <label htmlFor={input}>바로 꺼낼 돈</label>
          <strong>{available}만 원</strong>
        </div>
        <div>
          <span>30일 예금</span>
          <strong>{budget - available}만 원</strong>
        </div>
      </div>
      <input
        id={input}
        type="range"
        name="available"
        min={0}
        max={budget}
        step={1}
        value={available}
        aria-valuetext={`바로 꺼낼 돈 ${available}만 원, 30일 예금 ${budget - available}만 원`}
        onChange={(event) => setAvailable(event.target.valueAsNumber)}
      />
      <p>손잡이를 움직여 1만 원씩 나눠 보세요.</p>
    </div>
  );
}

function Scenario({ name, title, market }: { name: string; title: string; market?: number }) {
  const options =
    market !== undefined
      ? [
          ["enough", "낼 수 있어요"],
          ["short", "부족해요"],
        ]
      : [
          ["A", "A형"],
          ["B", "B형"],
        ];
  return (
    <fieldset className={styles.scenario}>
      <legend>
        {title}
        {market !== undefined && <strong> → {won(market)}</strong>}
      </legend>
      <div>
        {options.map(([value, text]) => (
          <label key={value}>
            <input type="radio" name={name} value={value} required />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Exercise({ place }: Pick<Props, "place">) {
  switch (place) {
    case "bank":
      return <BudgetSplit />;
    case "securities":
      return (
        <>
          <Scenario name="first" title="10% 올랐을 때" market={MARKET_VALUES[0]} />
          <Scenario name="second" title="10% 내렸을 때" market={MARKET_VALUES[1]} />
        </>
      );
    case "insurance":
      return (
        <>
          <dl className={styles.terms}>
            <div>
              <dt>A형</dt>
              <dd>폭우로 행사장이 공식 폐쇄되면 10만 원</dd>
            </div>
            <div>
              <dt>B형</dt>
              <dd>비 때문에 행사를 취소하면 폐쇄 여부와 관계없이 5만 원</dd>
            </div>
          </dl>
          <Scenario name="first" title="약한 비에 우리 팀이 직접 취소했어요" />
          <Scenario name="second" title="폭우로 행사장이 공식 폐쇄됐어요" />
        </>
      );
    case "card":
      return (
        <>
          <dl className={styles.bill}>
            <div>
              <dt>오늘 통장 잔액</dt>
              <dd>{won(EVENT_BUDGET)}</dd>
            </div>
            <div>
              <dt>다음 주 카드 결제 예정액</dt>
              <dd>{won(CARD_CHARGE)}</dd>
            </div>
          </dl>
          <label className={styles.answer}>
            남은 예산
            <span>
              <input
                type="text"
                name="amount"
                inputMode="numeric"
                required
                autoComplete="off"
                placeholder="원 단위로 입력"
              />
              원
            </span>
          </label>
        </>
      );
  }
}

export function YeouidoMissionModal(props: Props) {
  return <Mission key={props.place} {...props} />;
}

function Mission({ place, onClose, onComplete, completed }: Props) {
  const formId = useId();
  const feedback = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<MissionResult | null>(null);
  const mission = YEOUIDO_MISSIONS[place];
  const Icon = icons[place];
  const next = nextYeouidoPlace(place, completed);
  const count = YEOUIDO_PLACES.filter(
    (id) => completed.includes(id) || (id === place && result?.passed),
  ).length;

  useEffect(() => {
    if (!result) return;
    if (result.passed) feedback.current?.focus({ preventScroll: true });
    feedback.current?.scrollIntoView({ block: "nearest" });
  }, [result]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const outcome = evaluateYeouidoMission(
      place === "bank"
        ? { place, available: Number(data.get("available")) * 10_000 }
        : place === "card"
          ? { place, amount: String(data.get("amount")) }
          : { place, first: String(data.get("first")), second: String(data.get("second")) },
    );
    setResult(outcome);
    if (outcome.passed && !completed.includes(place)) onComplete(place);
  }

  return (
    <DialogModal
      open
      onClose={onClose}
      title={`${mission.name} · ${mission.topic}`}
      subtitle="한강 행사까지 30일 · 가상 예산 30만 원"
      maxWidthClass="max-w-xl"
      icon={<Icon size={21} />}
      footer={
        <div className={styles.footer}>
          <div>
            금융회사 {count} / {YEOUIDO_PLACES.length}
            <span className={styles.progress} aria-hidden="true">
              {YEOUIDO_PLACES.map((id, i) => (
                <i key={id} data-done={i < count} />
              ))}
            </span>
          </div>
          {result?.passed ? (
            <button type="button" onClick={onClose}>
              지도로 돌아가기 <ArrowRight size={17} aria-hidden />
            </button>
          ) : (
            <button type="submit" form={formId}>
              결과 확인 <ArrowRight size={17} aria-hidden />
            </button>
          )}
        </div>
      }
    >
      {result?.passed ? (
        <div className={styles.complete} tabIndex={-1} ref={feedback}>
          <CheckCircle2 size={34} aria-hidden />
          <h2>{result.title}</h2>
          <p>{result.explanation}</p>
          <div className={styles.destination}>
            <MapPin size={20} aria-hidden />
            <div>
              <strong>
                {next ? `다음 추천 장소 · ${YEOUIDO_MISSIONS[next].name}` : "금융회사 네 곳 탐방 완료"}
              </strong>
              <p>
                {next
                  ? `${YEOUIDO_MISSIONS[next].location}에서 찾을 수 있어요.`
                  : "중앙 OX 광장에 모여 함께 문제를 풀어 보세요."}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <form id={formId} className={styles.exercise} onSubmit={submit} onInput={() => setResult(null)}>
          <div className={styles.intro}>
            <h2>{mission.question}</h2>
            <p>{mission.prompt}</p>
            <Image src={`/courses/${mission.art}.svg`} alt="" width={80} height={80} unoptimized />
          </div>
          <Exercise place={place} />
          {result && (
            <div role="alert" ref={feedback} className={styles.feedback}>
              <strong>{result.title}</strong>
              <p>{result.explanation}</p>
            </div>
          )}
        </form>
      )}
    </DialogModal>
  );
}
