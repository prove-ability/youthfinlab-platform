"use client";

import { useId } from "react";
import {
  FINPLAY_MAP_THEMES,
  MAP_THEME_META,
  type FinplayMapTheme,
} from "@repo/utils/metaverse";
import "./finplay-map-picker.css";

const descriptions = {
  campus: "운동장과 교실, 매점을 오가며 일상 속 돈 관리를 연습해요.",
  yeouido: "금융회사 네 곳을 방문하고 한강 앞 광장에서 퀴즈를 풀어요.",
} satisfies Record<FinplayMapTheme, string>;

export function FinplayMapPicker({
  value,
  onChange,
}: {
  value: FinplayMapTheme;
  onChange: (theme: FinplayMapTheme) => void;
}) {
  const groupId = useId();
  return (
    <fieldset className="finplay-map-picker">
      <legend className="font-semibold">수업 공간</legend>
      <p className="mb-2 mt-1 break-keep text-xs leading-5 text-slate-600">
        모든 참여자가 같은 맵에서 만나요. 수업 시작 전까지 변경할 수 있어요.
      </p>
      <div className="finplay-map-options">
        {FINPLAY_MAP_THEMES.map((theme) => {
          const id = `${groupId}-${theme}`;
          return (
            <label
              key={theme}
              htmlFor={id}
              className="finplay-map-option"
              data-selected={value === theme}
            >
              {/* These are pre-sized, locally bundled WebP thumbnails shared with the class preview. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/program/${theme}.webp`}
                width={640}
                height={theme === "campus" ? 426 : 401}
                alt=""
                decoding="async"
              />
              <input
                id={id}
                type="radio"
                name="mapTheme"
                value={theme}
                checked={value === theme}
                onChange={() => onChange(theme)}
                aria-labelledby={`${id}-name`}
                aria-describedby={`${id}-description`}
              />
              <span className="finplay-map-copy">
                <strong id={`${id}-name`}>{MAP_THEME_META[theme].label}</strong>
                <span id={`${id}-description`}>{descriptions[theme]}</span>
              </span>
            </label>
          );
        })}
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-2 break-keep text-xs leading-5 text-slate-600">
        참여자 입장 안내
        <strong className="text-sm text-emerald-800">
          {MAP_THEME_META[value].label}에 입장합니다
        </strong>
      </p>
    </fieldset>
  );
}
