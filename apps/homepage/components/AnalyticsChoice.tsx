"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  disable,
  preference,
  track,
  view,
  visitorKey,
  refreshVisitor,
} from "@/lib/analytics";
type Choice = "yes" | "no" | "ask";
export default function AnalyticsChoice({
  id,
  paths,
}: {
  id: string;
  paths: string[];
}) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [editing, setEditing] = useState(false);
  const pathname = usePathname();
  useEffect(() => {
    if (
      location.hostname !== "www.youthfinlab.com" &&
      !(
        location.hostname === "127.0.0.1" &&
        process.env.NEXT_PUBLIC_GA4_TEST === "local"
      )
    )
      return;
    function sync() {
      let value: string | null = null;
      try {
        value = localStorage.getItem(preference);
      } catch {
        /* Optional storage */
      }
      setChoice(value === "yes" || value === "no" ? value : "ask");
    }
    function changed(e: StorageEvent) {
      if (e.key === visitorKey) refreshVisitor();
      if (e.key === preference || e.key === null) {
        if (e.newValue !== "yes") {
          disable();
          setChoice(e.key === null || e.newValue === null ? "ask" : "no");
        } else sync();
      }
    }
    sync();
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  useEffect(() => {
    if (choice !== "yes") return;
    view(id, paths);
    function click(e: MouseEvent) {
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (
        a &&
        a.origin === location.origin &&
        a.pathname === "/education-inquiry" &&
        a.id !== "custom-button-2"
      )
        track("inquiry_click");
    }
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, [choice, pathname, id, paths]);
  function choose(next: "yes" | "no") {
    try {
      localStorage.setItem(preference, next);
    } catch {
      /* Use current page only */
    }
    setEditing(false);
    setChoice(next);
    if (next === "no" && choice === "yes") {
      disable();
    }
  }
  if (!choice) return null;
  return (
    <>
      <button
        type="button"
        className="text-sm text-neutral-300 underline underline-offset-4"
        aria-expanded={editing || choice === "ask"}
        onClick={() => setEditing(!editing)}
      >
        방문 분석 설정
      </button>
      {(editing || choice === "ask") && (
        <section
          aria-label="선택적 방문 분석"
          className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-2xl max-h-[65dvh] overflow-auto rounded-2xl border border-border bg-background p-5 text-left text-foreground shadow-xl"
        >
          <h2 className="font-bold">방문 분석에 동의하시겠어요?</h2>
          <p className="mt-2 text-sm leading-6">
            동의하면 Google Analytics 쿠키(최대 90일, 재방문 시 갱신)로 유입
            경로와 페이지 이용, 교육 문의 접수 여부를 분석합니다. 문의 시 유입
            경로와 첫 방문 페이지가 접수 기록과 담당자 알림에 함께 남습니다.
            이름과 연락처, 문의 내용은 분석 도구에 보내지 않습니다.
          </p>
          <p className="mt-2 text-sm">
            거부해도 문의할 수 있으며 하단의 방문 분석 설정에서 변경할 수
            있습니다.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {(["no", "yes"] as const).map((v) => (
              <button
                type="button"
                key={v}
                className="min-h-11 flex-1 rounded-xl border border-foreground px-4 py-2 font-medium hover:bg-muted"
                onClick={() => choose(v)}
              >
                {v === "yes" ? "동의" : "거부"}
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
