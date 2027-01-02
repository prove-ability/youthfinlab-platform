"use client";

import * as React from "react";
import type { TownStateDto } from "@/actions/game";
import { renderReportCardToBlob } from "../../lib/report-card-export";
import { AUDIENCE_META, formatWon, programTitle } from "@repo/utils/metaverse";
import { ChartNoAxesCombined, Download, Printer, CircleCheck, Lightbulb } from "lucide-react";
import styles from "./Activity.module.css";
import { DialogModal } from "../ui/DialogModal";

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  state: TownStateDto;
}

const ENTRY_LABEL: Record<string, string> = {
  quiz_reward: "퀴즈 보상",
  deposit: "저축 입금",
  withdraw: "저축 출금",
  interest: "은행 이자",
  buy_want: "꾸미기 소비",
  buy_asset: "자산 투자",
  impulse_buy: "충동 구매",
  unexpected_expense: "돌발 지출",
  insurance_saved: "보험 방어",
};

export function ReportModal({ open, onClose, state }: ReportModalProps) {
  return (
    <DialogModal
      open={open}
      onClose={onClose}
      title="나의 금융 리포트 & 거래 내역서"
      subtitle={`${state.nickname ? state.nickname + "님의 " : ""}소비·자산 운용 분석 (Day ${state.virtualDay})`}
      icon={<ChartNoAxesCombined size={20} />}
      maxWidthClass="max-w-3xl"
    >
      <ReportContents state={state} />
    </DialogModal>
  );
}

export function ReportContents({ state }: { state: TownStateDto }) {
  const { report } = state;
  const [savingImage, setSavingImage] = React.useState(false);
  const [saveMessage, setSaveMessage] = React.useState<string | null>(null);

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
    <div className={styles.stack}>
      <div className={styles.row}>
        {state.program && (
          <strong className={styles.gain}>
            {AUDIENCE_META[state.program.audience].label} 과정 · {programTitle(state.program)}
          </strong>
        )}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button type="button" disabled={savingImage} onClick={handleSaveImage} className={styles.primary}>
            <Download size={16} aria-hidden="true" />
            {savingImage ? "이미지 만드는 중..." : "이미지 저장 (PNG)"}
          </button>
          <button type="button" onClick={handlePrint} className={styles.secondary}>
            <Printer size={16} aria-hidden="true" />
            인쇄
          </button>
        </div>
      </div>
      {saveMessage && (
        <p role="status" className="text-sm print:hidden">
          {saveMessage}
        </p>
      )}

      <div className={styles.notice}>
        <div className={styles.row}>
          <div>
            <p className={styles.gain}>유스핀랩 소비 성향 진단</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight">
              <span aria-hidden="true">{report.personaBadge}</span> {report.personaTitle}
            </h2>
          </div>
          <div>
            <p className={styles.hint}>총 자산 (현금+저축)</p>
            <strong className="text-xl">{formatWon(report.totalAssets)}</strong>
          </div>
        </div>
        <p className="mt-3">{report.personaSummary}</p>
      </div>

      <dl className={styles.metrics}>
        <div>
          <dt>저축률</dt>
          <dd>{report.savingsRate}%</dd>
          <dd>이자 수익 {formatWon(report.totalInterestEarned)}</dd>
        </div>
        <div>
          <dt>자산 투자 비중</dt>
          <dd>{report.assetRatio}%</dd>
          <dd>
            자산 {formatWon(report.totalAssetSpent)} / 꾸미기 {formatWon(report.totalWantSpent)}
          </dd>
        </div>
        <div>
          <dt>금융 퀴즈 정답률</dt>
          <dd>{report.quizAccuracy}%</dd>
          <dd>
            {report.correctQuizCount} / {report.totalQuizAttempts}문항
            {state.oxAnswers?.some(row => row.answer === "미선택") && " · 미선택 포함"}
          </dd>
        </div>
        <div>
          <dt>충동구매 방어율</dt>
          <dd>{report.impulseControlRate}%</dd>
          <dd>
            절제 {report.resistedImpulseCount}회 · 충동 {report.impulseBuyCount}회
          </dd>
        </div>
      </dl>

      {state.oxAnswers && state.oxAnswers.length > 0 && (
        <section aria-labelledby="ox-answer-heading">
          <div className={styles.row}>
            <h2 id="ox-answer-heading" className={styles.label}>OX 답안 기록 · {state.oxAnswers.length}문제</h2>
            <p className={styles.hint}>최신순</p>
          </div>
          <ol className="mt-2 divide-y divide-[var(--line)] rounded-lg border border-[var(--line)]">
            {state.oxAnswers.map(({ id, prompt, answer, isCorrect, reward }) => (
              <li key={id} className="break-inside-avoid p-4">
                <p className="font-semibold">{prompt}</p>
                <div className={`${styles.row} mt-1 text-sm`}>
                  <span className={isCorrect ? styles.gain : styles.loss}>
                    {answer === "O" || answer === "X" ? `내 답 ${answer} · ${isCorrect ? "정답" : "오답"}` : "미선택"}
                  </span>
                  <span>보상 {formatWon(reward)}</span>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className={styles.panel}>
          <h3 className={styles.label}>
            <CircleCheck size={17} aria-hidden="true" />
            잘하고 있는 금융 습관
          </h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm leading-relaxed">
            {report.strengths.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ul>
        </div>
        <div className={styles.panel}>
          <h3 className={styles.label}>
            <Lightbulb size={17} aria-hidden="true" />
            다음 단계 성장 팁
          </h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm leading-relaxed">
            {report.advice.map((a, idx) => (
              <li key={idx}>{a}</li>
            ))}
          </ul>
        </div>
      </div>

      <div>
        <h3 className={styles.label}>나의 거래 내역서 (최근 {state.ledgerEntries.length}건)</h3>
        {state.ledgerEntries.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--hint)]">
            {state.classStatus === "ended" ? "거래 내역이 없어요." : "아직 기록이 없어요. 퀴즈를 풀거나 은행·상점을 이용해 보세요."}
          </p>
        ) : (
          <div className={styles.ledger}>
            <table aria-label="나의 거래 내역서">
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  <th scope="col">분류</th>
                  <th scope="col">내역</th>
                  <th scope="col">금액</th>
                </tr>
              </thead>
              <tbody>
                {state.ledgerEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td>D{entry.virtualDay}</td>
                    <td>{ENTRY_LABEL[entry.entryType] ?? entry.entryType}</td>
                    <td>{entry.description}</td>
                    <td className={entry.amount >= 0 ? styles.gain : styles.loss}>
                      {entry.amount > 0 ? "+" : ""}
                      {formatWon(entry.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
