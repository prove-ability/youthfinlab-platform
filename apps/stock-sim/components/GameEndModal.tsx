"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trophy } from "lucide-react";
import GameCompletionSurvey from "./GameCompletionSurvey";

type Step = "summary" | "survey" | "closed";

export default function GameEndModal({
  currentDay,
  totalDays,
  completionKey,
}: {
  currentDay: number;
  totalDays: number;
  completionKey?: string;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<Step>("closed");
  const finished = totalDays > 0 && currentDay >= totalDays;
  const key = "game-completion:" + completionKey;

  useEffect(() => {
    if (!finished || !completionKey) return;
    const saved = localStorage.getItem(key);
    setStep(saved === "closed" || saved === "survey" ? saved : "summary");
  }, [finished, completionKey, key]);

  useEffect(() => {
    const element = dialog.current;
    if (!element || !finished || step === "closed") return;
    element.showModal();
    return () => element.close();
  }, [step, finished]);

  function handleConfirm() {
    localStorage.setItem(key, "survey");
    setStep("survey");
    router.push("/ranking");
  }

  function handleLater() {
    localStorage.setItem(key, "survey");
    setStep("closed");
  }

  function complete() {
    localStorage.setItem(key, "closed");
    setStep("closed");
    if (window.location.pathname !== "/ranking") router.push("/ranking");
  }

  if (!finished || step === "closed") return null;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="completion-title"
      className="m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-md rounded-3xl bg-white p-6 shadow-2xl backdrop:bg-black/50"
      onCancel={(event) => {
        event.preventDefault();
        if (step === "summary") handleLater();
        else setStep("closed");
      }}
    >
      {step === "survey" ? (
        <GameCompletionSurvey onComplete={complete} />
      ) : (
        <div className="flex flex-col items-center text-center py-4">
          <div className="w-20 h-20 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-full flex items-center justify-center mb-4">
            <Trophy className="w-10 h-10 text-white" />
          </div>

          <h2
            id="completion-title"
            className="text-2xl font-bold text-gray-900 mb-6"
          >
            투자 게임 종료
          </h2>

          <div className="space-y-4 mb-6 text-left w-full bg-emerald-50 rounded-2xl p-5">
            <p className="text-lg text-emerald-900 font-bold">
              🎉 {totalDays}일간의 투자 끝!
            </p>

            <p className="text-sm text-emerald-800 leading-relaxed">
              뉴스 읽는 법, 주가 흐름, 위험 관리까지 배웠어요!
            </p>

            <p className="text-sm text-emerald-800 leading-relaxed">
              투자는 단순히 돈 버는 게 아니라 정보를 읽고 판단하는 거예요.
            </p>

            <p className="text-base text-emerald-900 font-bold">
              많이 배웠죠? 친구들과 내 실력을 비교해봐요!
            </p>
          </div>

          <div className="flex flex-col gap-3 w-full">
            <button
              onClick={handleConfirm}
              className="w-full bg-gradient-to-r from-emerald-600 to-teal-700 text-white font-bold py-3 px-6 rounded-xl hover:from-emerald-700 hover:to-teal-800 transition-all active:scale-95 shadow-lg"
            >
              랭킹 확인하기
            </button>

            <button
              onClick={handleLater}
              className="w-full bg-gray-100 text-gray-700 font-medium py-3 px-6 rounded-xl hover:bg-gray-200 transition-all active:scale-95"
            >
              다음에
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
