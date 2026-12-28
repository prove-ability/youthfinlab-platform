"use client";

import { useState } from "react";
import type { TownStateDto } from "@/actions/game";
import { renderReportCardToBlob } from "@/lib/report-card-export";
import { AUDIENCE_META, formatWon, programTitle } from "@repo/utils/metaverse";
import { DialogModal } from "@/components/ui/DialogModal";
import { Download, Printer } from "lucide-react";

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  state: TownStateDto;
}

const ENTRY_STYLE: Record<string, { label: string; cls: string }> = {
  quiz_reward: { label: "퀴즈 보상", cls: "bg-emerald-100 text-emerald-800" },
  deposit: { label: "저축 입금", cls: "bg-blue-100 text-blue-800" },
  withdraw: { label: "저축 출금", cls: "bg-sky-100 text-sky-800" },
  interest: { label: "은행 이자", cls: "bg-teal-100 text-teal-800" },
  buy_want: { label: "꾸미기 소비", cls: "bg-amber-100 text-amber-800" },
  buy_asset: { label: "자산 투자", cls: "bg-violet-100 text-violet-800" },
  impulse_buy: { label: "충동 구매", cls: "bg-rose-100 text-rose-800" },
  unexpected_expense: { label: "돌발 지출", cls: "bg-red-100 text-red-800" },
  insurance_saved: { label: "보험 방어", cls: "bg-cyan-100 text-cyan-800" },
};

export function ReportModal({ open, onClose, state }: ReportModalProps) {
  const { report } = state;
  const [savingImage, setSavingImage] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const handleSaveImage = async () => {
    setSavingImage(true);
    setSaveMessage(null);
    try {
      const { blob, filename } = await renderReportCardToBlob(state);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
      setSaveMessage("금융 리포트 카드가 PNG 이미지로 저장되었어요!");
    } catch {
      setSaveMessage("이미지 저장 중 오류가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      setSavingImage(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      title="나의 금융 리포트 & 거래 내역서"
      subtitle={`${state.nickname ? state.nickname + "님의 " : ""}소비·자산 운용 분석 (Day ${state.virtualDay})`}
      icon="📊"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        {state.program && (
          <p className="text-sm font-semibold text-emerald-800">
            {AUDIENCE_META[state.program.audience].label} 과정 · {programTitle(state.program)}
          </p>
        )}
        {/* 이미지 저장 & 인쇄 바 */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 ring-1 ring-slate-200/80 print:hidden">
          <p className="text-xs font-medium text-slate-600">
            활동 결과를 이미지로 저장해 공유하거나 인쇄할 수 있어요.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={savingImage}
              onClick={handleSaveImage}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {savingImage ? "이미지 만드는 중..." : "이미지 저장 (PNG)"}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <Printer className="h-3.5 w-3.5" />
              인쇄
            </button>
          </div>
        </div>
        {saveMessage && (
          <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200 print:hidden">
            {saveMessage}
          </p>
        )}
        {/* 금융 페르소나 배너 */}
        <div className="rounded-2xl bg-gradient-to-br from-emerald-50 via-teal-50 to-sky-50 p-5 ring-1 ring-emerald-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-emerald-800">
                유스핀랩 소비 성향 진단
              </p>
              <h2 className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-slate-900">
                <span>{report.personaBadge}</span>
                <span>{report.personaTitle}</span>
              </h2>
            </div>
            <div className="rounded-xl bg-white/90 px-4 py-2 text-right shadow-sm">
              <p className="text-[11px] text-slate-500">총 자산 (현금+저축)</p>
              <p className="text-lg font-extrabold text-emerald-700">
                {formatWon(report.totalAssets)}
              </p>
            </div>
          </div>
          <p className="mt-2 text-sm text-slate-700">{report.personaSummary}</p>
        </div>

        {/* 4대 핵심 지표 */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border p-3">
            <p className="text-xs text-slate-500">저축률</p>
            <p className="mt-1 text-xl font-extrabold text-emerald-700">
              {report.savingsRate}%
            </p>
            <p className="text-[11px] text-slate-400">
              이자 수익 {formatWon(report.totalInterestEarned)}
            </p>
          </div>
          <div className="rounded-xl border p-3">
            <p className="text-xs text-slate-500">자산 투자 비중</p>
            <p className="mt-1 text-xl font-extrabold text-violet-700">
              {report.assetRatio}%
            </p>
            <p className="text-[11px] text-slate-400">
              자산 {formatWon(report.totalAssetSpent)} / 꾸미기{" "}
              {formatWon(report.totalWantSpent)}
            </p>
          </div>
          <div className="rounded-xl border p-3">
            <p className="text-xs text-slate-500">금융 퀴즈 정답률</p>
            <p className="mt-1 text-xl font-extrabold text-blue-700">
              {report.quizAccuracy}%
            </p>
            <p className="text-[11px] text-slate-400">
              {report.correctQuizCount} / {report.totalQuizAttempts}문항
            </p>
          </div>
          <div className="rounded-xl border p-3">
            <p className="text-xs text-slate-500">충동구매 방어율</p>
            <p className="mt-1 text-xl font-extrabold text-amber-700">
              {report.impulseControlRate}%
            </p>
            <p className="text-[11px] text-slate-400">
              절제 {report.resistedImpulseCount}회 · 충동 {report.impulseBuyCount}회
            </p>
          </div>
        </div>

        {/* 잘한 점 & 금융 조언 */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-emerald-50/60 p-4 ring-1 ring-emerald-200/70">
            <h3 className="text-xs font-extrabold text-emerald-900">
              👍 잘하고 있는 금융 습관
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-emerald-950">
              {report.strengths.map((s, idx) => (
                <li key={idx}>• {s}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl bg-amber-50/70 p-4 ring-1 ring-amber-200/70">
            <h3 className="text-xs font-extrabold text-amber-900">
              💡 다음 단계 성장 팁
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-amber-950">
              {report.advice.map((a, idx) => (
                <li key={idx}>• {a}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* 거래 내역서 원장 */}
        <div>
          <h3 className="mb-2 text-sm font-bold text-slate-900">
            📒 나의 거래 내역서 (최근 {state.ledgerEntries.length}건)
          </h3>
          {state.ledgerEntries.length === 0 ? (
            <p className="rounded-xl border border-dashed py-8 text-center text-xs text-slate-400">
              아직 기록이 없어요. 퀴즈를 풀거나 은행·상점을 이용해 보세요!
            </p>
          ) : (
            <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="p-2.5">Day</th>
                    <th className="p-2.5">분류</th>
                    <th className="p-2.5">내역</th>
                    <th className="p-2.5 text-right">금액</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.ledgerEntries.map((entry) => {
                    const style = ENTRY_STYLE[entry.entryType] ?? {
                      label: entry.entryType,
                      cls: "bg-slate-100 text-slate-700",
                    };
                    return (
                      <tr key={entry.id}>
                        <td className="p-2.5 font-mono text-slate-500">
                          D{entry.virtualDay}
                        </td>
                        <td className="p-2.5">
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${style.cls}`}
                          >
                            {style.label}
                          </span>
                        </td>
                        <td className="p-2.5 text-slate-700">
                          {entry.description}
                        </td>
                        <td
                          className={`p-2.5 text-right font-bold ${
                            entry.amount >= 0
                              ? "text-emerald-700"
                              : "text-rose-700"
                          }`}
                        >
                          {entry.amount > 0 ? "+" : ""}
                          {formatWon(entry.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DialogModal>
  );
}
