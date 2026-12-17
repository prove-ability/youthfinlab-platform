"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  visitorType,
  visitorKey,
  visitorLabels,
  refreshVisitor,
  type Visitor,
} from "@/lib/analytics";

export default function DeviceSettings() {
  const [current, setCurrent] = useState<Visitor | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    function sync() {
      try {
        localStorage.getItem(visitorKey);
        setCurrent(visitorType());
        setStatus("");
      } catch {
        setStatus("브라우저 저장소가 차단되어 있습니다.");
      }
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function save(value: Visitor) {
    try {
      if (value === "external") localStorage.removeItem(visitorKey);
      else localStorage.setItem(visitorKey, value);
      if (visitorType() !== value) throw Error();
      setCurrent(value);
      refreshVisitor();
      setStatus(
        value === "external"
          ? "내부 등록을 해제했습니다."
          : "이 브라우저에 저장했습니다."
      );
    } catch {
      setStatus(
        "저장하지 못했습니다. 브라우저의 사이트 데이터 설정을 확인하세요."
      );
    }
  }
  return (
    <section className="mx-auto max-w-xl px-6 py-32">
      <h1 className="text-2xl font-bold">방문 분석 기기 설정</h1>
      <p className="mt-4">
        유스핀랩 팀 전용 설정입니다. 이 브라우저에서 앞으로 발생하는 이벤트에
        선택한 유형이 기록됩니다. 로그인 권한에는 영향이 없습니다.
      </p>
      <p className="my-4 font-medium">
        현재 유형 · {current ? visitorLabels[current] : "확인 중"}
      </p>
      <fieldset disabled={!current} className="grid gap-3">
        <legend className="mb-3">이 브라우저의 방문 유형 선택</legend>
        {(["internal_01", "internal_02", "test", "external"] as const).map(
          (v) => (
            <button
              key={v}
              type="button"
              aria-pressed={current === v}
              className="min-h-12 rounded-xl border px-4 py-3 text-left aria-pressed:bg-foreground aria-pressed:text-background"
              onClick={() => save(v)}
            >
              {v === "external" ? "등록 해제 · 일반 방문자" : visitorLabels[v]}
            </button>
          )
        )}
      </fieldset>
      <p role="status" className="my-4">
        {status}
      </p>
      <p className="text-sm">
        방문 분석에 동의한 경우에만 전송됩니다. 기기나 브라우저가 바뀌거나
        사이트 데이터를 삭제하면 다시 등록하세요. 다른 탭은 새로고침하세요.
      </p>
      <Link href="/" className="mt-6 inline-block underline">
        홈페이지로 이동
      </Link>
    </section>
  );
}
