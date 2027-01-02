"use client";

import { useCallback, useMemo, useState } from "react";
import {
  getMetaverseStudentDetail,
  type MetaverseStudentSummaryRow,
} from "@/actions/metaverseActions";
import {
  buildDetailedClassReportCsv,
  formatWon,
} from "@repo/utils/metaverse";
import { Modal } from "@/components/common/modal";

interface DashboardSummary {
  classData: { id: string; name: string; code: string };
  studentCount: number;
  participantCount: number;
  avgTotalAssets: number;
  avgSavingsRate: number;
  avgQuizAccuracy: number;
  personaDistribution: Array<{
    code: string;
    title: string;
    badge: string;
    count: number;
  }>;
  students: MetaverseStudentSummaryRow[];
  csvContent: string;
  detailedCsvContent?: string;
}

type StudentDetailData = Awaited<ReturnType<typeof getMetaverseStudentDetail>>;

const LEDGER_LABELS: Record<string, { label: string; color: string }> = {
  quiz_reward: { label: "퀴즈 보상", color: "text-emerald-700 bg-emerald-50" },
  deposit: { label: "은행 저축", color: "text-blue-700 bg-blue-50" },
  withdraw: { label: "저축 출금", color: "text-sky-700 bg-sky-50" },
  interest: { label: "은행 이자", color: "text-teal-700 bg-teal-50" },
  buy_want: { label: "꾸미기 소비", color: "text-amber-700 bg-amber-50" },
  buy_asset: { label: "자산 구매", color: "text-violet-700 bg-violet-50" },
  impulse_buy: { label: "충동 구매", color: "text-rose-700 bg-rose-50" },
  unexpected_expense: { label: "돌발 지출", color: "text-red-700 bg-red-50" },
  insurance_saved: { label: "보험 방어", color: "text-cyan-700 bg-cyan-50" },
};

export function MetaverseClassDashboard({
  summary,
}: {
  summary: DashboardSummary;
}) {
  const [gradeFilter, setGradeFilter] = useState("all");
  const programs = useMemo(
    () => [...new Set(summary.students.map((row) => row.programLabel))],
    [summary.students],
  );
  const [search, setSearch] = useState("");
  const totals = summary.students.reduce((sum, { report }) => ({
    correct: sum.correct + report.correctQuizCount,
    attempts: sum.attempts + report.totalQuizAttempts,
  }), { correct: 0, attempts: 0 });
  const [detail, setDetail] = useState<StudentDetailData | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summary.students.filter((s) => {
      if (gradeFilter !== "all" && s.programLabel !== gradeFilter) return false;
      if (q && !s.nickname.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [summary.students, gradeFilter, search]);

  const triggerCsvDownload = useCallback((content: string, filename: string) => {
    const blob = new Blob([content], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleDownloadCsv = useCallback(() => {
    const isFiltered =
      gradeFilter !== "all" || search.trim().length > 0;

    if (!isFiltered && summary.detailedCsvContent) {
      triggerCsvDownload(
        summary.detailedCsvContent,
        `youthfin-metaverse-report-${summary.classData.code}.csv`,
      );
      return;
    }

    const detailed = buildDetailedClassReportCsv({
      className: summary.classData.name,
      classCode: summary.classData.code,
      exportedAtIso: new Date().toISOString(),
      rows: filteredStudents.map((s) => ({
        nickname: s.nickname,
        gradeTrack: s.programLabel,
        virtualDay: s.virtualDay,
        cash: s.report.cash,
        savings: s.report.savings,
        totalAssets: s.report.totalAssets,
        totalEarned: s.report.totalEarned,
        totalWantSpent: s.report.totalWantSpent,
        totalAssetSpent: s.report.totalAssetSpent,
        totalInterestEarned: s.report.totalInterestEarned,
        savingsRate: s.report.savingsRate,
        assetRatio: s.report.assetRatio,
        quizAccuracy: s.report.quizAccuracy,
        totalQuizAttempts: s.report.totalQuizAttempts,
        impulseControlRate: s.report.impulseControlRate,
        ownedItemCount: s.ownedItemCount,
        personaTitle: s.report.personaTitle,
        updatedAt: s.updatedAt,
      })),
    });

    triggerCsvDownload(
      detailed,
      `youthfin-metaverse-report-${summary.classData.code}${isFiltered ? "-filtered" : ""}.csv`,
    );
  }, [
    filteredStudents,
    gradeFilter,
    search,
    summary.classData.code,
    summary.classData.name,
    summary.detailedCsvContent,
    triggerCsvDownload,
  ]);

  const handleOpenDetail = useCallback(async (profileId: string) => {
    setLoadingDetail(true);
    try {
      const res = await getMetaverseStudentDetail(profileId);
      if (res && !("success" in res)) {
        setDetail(res);
      }
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  return (
    <div className="space-y-6">
      {/* KPI 카드 */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">핀플레이 참여자</p>
          <p className="mt-1 text-2xl font-bold text-violet-700">
            {summary.participantCount}명
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            등록 인원 {summary.studentCount}명
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">평균 총자산 (현금+저축)</p>
          <p className="mt-1 text-2xl font-bold">
            {formatWon(summary.avgTotalAssets)}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">평균 저축률</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">
            {summary.avgSavingsRate}%
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">평균 퀴즈 정답률</p>
          <p className="mt-1 text-2xl font-bold text-blue-600">
            {summary.avgQuizAccuracy}%
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            전체 정답 {totals.correct} / {totals.attempts}건 · 미선택 포함
          </p>
        </div>
      </div>

      {/* 소비 성향 분포 */}
      {summary.personaDistribution.length > 0 && (
        <div className="rounded-xl border bg-card p-5">
          <h2 className="mb-3 text-base font-semibold">참여자 금융 소비 성향 분포</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {summary.personaDistribution.map((item) => {
              const pct =
                summary.participantCount > 0
                  ? Math.round((item.count / summary.participantCount) * 100)
                  : 0;
              return (
                <div
                  key={item.code}
                  className="rounded-lg border bg-muted/30 p-3 text-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg">{item.badge}</span>
                    <span className="font-semibold text-violet-700">
                      {item.count}명 ({pct}%)
                    </span>
                  </div>
                  <p className="mt-1 font-medium">{item.title}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 학생 리포트 테이블 */}
      <div className="rounded-xl border bg-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold">참여자별 금융 리포트</h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="참여자 이름 검색"
              placeholder="참여자 이름 검색"
              className="rounded-lg border px-3 py-1.5 text-sm"
            />
            {programs.length > 1 && (
              <select
                aria-label="교육 과정 필터"
                value={gradeFilter}
                onChange={(e) => setGradeFilter(e.target.value)}
                className="max-w-full rounded-lg border px-3 py-1.5 text-sm"
              >
                <option value="all">전체 과정</option>
                {programs.map((label) => (
                  <option key={label} value={label}>{label}</option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              ⬇ 엑셀 결과 리포트 (CSV)
            </button>
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            표시할 참여 기록이 없습니다.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs text-muted-foreground">
                <tr>
                  <th className="py-2.5 pr-3">참여자명</th>
                  <th className="py-2.5 px-3">교육 과정</th>
                  <th className="py-2.5 px-3">가상 일자</th>
                  <th className="py-2.5 px-3 text-right">총자산</th>
                  <th className="py-2.5 px-3 text-right">저축률</th>
                  <th className="py-2.5 px-3 text-right">퀴즈 정답률</th>
                  <th className="py-2.5 px-3">소비 성향</th>
                  <th className="py-2.5 pl-3 text-right">상세</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredStudents.map((s) => (
                  <tr key={s.profileId} className="hover:bg-muted/30">
                    <td className="py-3 pr-3 font-medium">{s.nickname}</td>
                    <td className="py-3 px-3">
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
                        {s.programLabel}
                      </span>
                    </td>
                    <td className="py-3 px-3">Day {s.virtualDay}</td>
                    <td className="py-3 px-3 text-right font-semibold">
                      {formatWon(s.report.totalAssets)}
                    </td>
                    <td className="py-3 px-3 text-right text-emerald-700">
                      {s.report.savingsRate}%
                    </td>
                    <td className="py-3 px-3 text-right">
                      {s.report.quizAccuracy}% ({s.report.correctQuizCount}/
                      {s.report.totalQuizAttempts})
                    </td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-700">
                        {s.report.personaBadge} {s.report.personaTitle}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        disabled={loadingDetail}
                        onClick={() => handleOpenDetail(s.profileId)}
                        className="rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-muted"
                      >
                        거래 내역 보기
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 학생 상세 모달 */}
      <Modal
        isOpen={Boolean(detail && !("success" in detail))}
        onClose={() => setDetail(null)}
        title={
          detail && !("success" in detail)
            ? `${detail.nickname} 참여자 금융 리포트`
            : "참여자 리포트"
        }
        size="xl"
      >
        {detail && !("success" in detail) && (
          <div className="space-y-5">
            <div className="rounded-xl bg-violet-50 p-4">
              <div className="flex items-center gap-2 text-lg font-bold text-violet-900">
                <span>{detail.report.personaBadge}</span>
                <span>{detail.report.personaTitle}</span>
              </div>
              <p className="mt-1 text-sm text-violet-800">
                {detail.report.personaSummary}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-lg bg-white p-2.5">
                  <span className="text-muted-foreground">보유 현금</span>
                  <p className="mt-0.5 text-sm font-bold">
                    {formatWon(detail.report.cash)}
                  </p>
                </div>
                <div className="rounded-lg bg-white p-2.5">
                  <span className="text-muted-foreground">은행 저축</span>
                  <p className="mt-0.5 text-sm font-bold text-emerald-700">
                    {formatWon(detail.report.savings)}
                  </p>
                </div>
                <div className="rounded-lg bg-white p-2.5">
                  <span className="text-muted-foreground">꾸미기 소비</span>
                  <p className="mt-0.5 text-sm font-bold text-amber-700">
                    {formatWon(detail.report.totalWantSpent)}
                  </p>
                </div>
                <div className="rounded-lg bg-white p-2.5">
                  <span className="text-muted-foreground">자산 투자</span>
                  <p className="mt-0.5 text-sm font-bold text-violet-700">
                    {formatWon(detail.report.totalAssetSpent)}
                  </p>
                </div>
              </div>
            </div>

            {detail.items.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold">보유 아이템</h3>
                <div className="flex flex-wrap gap-2">
                  {detail.items.map((item) => (
                    <span
                      key={item.itemId}
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs"
                    >
                      <span>{item.emoji}</span>
                      <span>{item.name}</span>
                      {item.quantity > 1 && (
                        <span className="font-semibold text-violet-700">
                          ×{item.quantity}
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="mb-2 text-sm font-semibold">
                최근 거래 내역 ({detail.ledgerEntries.length}건)
              </h3>
              <div className="max-h-64 overflow-y-auto rounded-lg border">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-muted/80">
                    <tr>
                      <th className="p-2">Day</th>
                      <th className="p-2">구분</th>
                      <th className="p-2">내용</th>
                      <th className="p-2 text-right">금액</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {detail.ledgerEntries.map((entry) => {
                      const meta = LEDGER_LABELS[entry.entryType] ?? {
                        label: entry.entryType,
                        color: "bg-gray-100 text-gray-700",
                      };
                      return (
                        <tr key={entry.id}>
                          <td className="p-2 font-mono">D{entry.virtualDay}</td>
                          <td className="p-2">
                            <span
                              className={`rounded px-1.5 py-0.5 font-medium ${meta.color}`}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="p-2">{entry.description}</td>
                          <td
                            className={`p-2 text-right font-semibold ${
                              entry.amount >= 0
                                ? "text-emerald-700"
                                : "text-rose-700"
                            }`}
                          >
                            {entry.amount >= 0 ? "+" : ""}
                            {formatWon(entry.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
