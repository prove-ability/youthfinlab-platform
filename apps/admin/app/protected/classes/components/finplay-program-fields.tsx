"use client";

import { useState } from "react";
import {
  AUDIENCE_META,
  FINPLAY_AUDIENCES,
  FINPLAY_TOPICS,
  TOPIC_META,
  defaultProgram,
  finplayMapTheme,
  topicSubtitle,
  type FinplayProgram,
  type FinplayTopic,
} from "@repo/utils/metaverse";
import { FinplayMapPicker } from "./finplay-map-picker";

const choice =
  "flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-lg border px-2 py-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald-700";
const selected = "border-emerald-700 bg-emerald-50 text-emerald-900";
const idle = "border-gray-300 bg-white hover:bg-gray-50";
const numberField =
  "mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 text-base tabular-nums focus:border-emerald-700 focus:outline-emerald-700";

export function FinplayProgramFields({ initial = defaultProgram() }: { initial?: FinplayProgram }) {
  const [audience, setAudience] = useState(initial.audience);
  const [topics, setTopics] = useState(initial.topics);
  const [mapTheme, setMapTheme] = useState(finplayMapTheme(initial));
  const [cashUnits, setCashUnits] = useState(String(initial.startingCash / 10_000));
  const [minutes, setMinutes] = useState(String(initial.durationMinutes));
  const all = topics.length === FINPLAY_TOPICS.length;
  const program: FinplayProgram = {
    audience,
    topics,
    mapTheme,
    startingCash: Number(cashUnits) * 10_000,
    durationMinutes: Number(minutes),
  };

  function toggle(topic: FinplayTopic) {
    setTopics((previous) =>
      FINPLAY_TOPICS.filter((id) => id === topic ? !previous.includes(id) : previous.includes(id)),
    );
  }

  return (
    <div className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 sm:p-4">
      <input type="hidden" name="metaverseProgram" value={JSON.stringify(program)} />
      <fieldset className="min-w-0">
        <legend className="mb-2 font-semibold">교육 대상</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {FINPLAY_AUDIENCES.map((id) => (
            <label key={id} className={`${choice} flex-col justify-center min-[375px]:flex-row ${audience === id ? selected : idle}`}>
              <input
                type="radio"
                name="finplayAudience"
                value={id}
                checked={audience === id}
                onChange={() => {
                  setAudience(id);
                  setCashUnits(String(AUDIENCE_META[id].startingCash / 10_000));
                }}
                className="size-4 shrink-0 accent-emerald-700"
              />
              <span className="font-medium">{AUDIENCE_META[id].label}</span>
            </label>
          ))}
        </div>
        <p className="mt-1.5 break-keep text-xs leading-5 text-slate-600">
          {AUDIENCE_META[audience].description} 대상 · 기본 시작 자금 {AUDIENCE_META[audience].startingCash / 10_000}만 원
        </p>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="font-semibold">금융 주제</legend>
        <div className="flex min-h-11 items-center justify-between gap-1">
          <span role="status" className="text-xs font-medium text-emerald-800">
            {all ? "전체 주제 통합 체험" : topics.length === 0 ? "주제를 하나 이상 선택하세요." :
              topics.length === 1 ? "단일 주제" : `복수 주제 · ${topics.length}개`}
          </span>
          <button
            type="button"
            className="min-h-11 shrink-0 px-1 text-xs font-semibold text-slate-700 underline underline-offset-4"
            onClick={() => setTopics(all ? [] : [...FINPLAY_TOPICS])}
          >
            {all ? "선택 해제" : "전체 통합"}
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2 min-[375px]:grid-cols-2">
          {FINPLAY_TOPICS.map((topic, index) => (
            <label key={topic} className={`${choice} ${topics.includes(topic) ? selected : idle}`}>
              <input
                type="checkbox"
                name="finplayTopics"
                value={topic}
                checked={topics.includes(topic)}
                required={index === 0 && topics.length === 0}
                onChange={() => toggle(topic)}
                className="size-4 shrink-0 accent-emerald-700"
              />
              <span className="min-w-0 break-keep">
                <span className="block font-semibold">{TOPIC_META[topic].label}</span>
                <span className="block text-xs leading-5 text-slate-600">
                  {topicSubtitle(audience, topic)}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <FinplayMapPicker value={mapTheme} onChange={setMapTheme} />

      <div className="grid grid-cols-1 gap-3 min-[375px]:grid-cols-2">
        <label className="min-w-0">
          <span className="font-semibold">시작 자금 (만 원)</span>
          <input
            type="number"
            aria-label="시작 자금 (만 원)"
            inputMode="numeric"
            required
            min={1}
            max={1000}
            step={1}
            value={cashUnits}
            onChange={(event) => setCashUnits(event.target.value)}
            className={numberField}
          />
          <span className="mt-1 block text-xs text-slate-600">1~1,000만 원</span>
        </label>
        <label className="min-w-0">
          <span className="font-semibold">수업 시간 (분)</span>
          <input
            type="number"
            aria-label="수업 시간 (분)"
            inputMode="numeric"
            required
            min={10}
            max={480}
            step={1}
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
            className={numberField}
          />
          <span className="mt-1 block text-xs text-slate-600">10~480분</span>
        </label>
      </div>
      <p className="text-xs leading-5 text-slate-600">
        참여자에게 위 설정이 자동으로 적용됩니다. 수업 시간은 안내용이며 종료는 강사가 직접 합니다.
      </p>
    </div>
  );
}
