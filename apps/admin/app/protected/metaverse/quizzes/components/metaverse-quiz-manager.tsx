"use client";

import { useMemo, useState } from "react";
import {
  bulkCreateMetaverseQuizzes,
  createMetaverseQuiz,
  deleteMetaverseQuiz,
  importMetaverseQuizPresetPack,
  updateMetaverseQuiz,
  type MetaverseQuizInput,
} from "@/actions/metaverseActions";
import {
  buildQuizTemplateCsv,
  formatWon,
  generateInitialHint,
  GRADE_TRACK_META,
  parseAcceptedAnswersInput,
  parseQuizzesCsv,
  QUIZ_PRESET_PACKS,
  type CsvQuizParseResult,
  type GradeTrack,
  type QuizCategory,
  type QuizType,
} from "@repo/utils/metaverse";
import { Modal } from "@/components/common/modal";

export interface AdminQuizRow {
  id: string;
  classId: string | null;
  className: string | null;
  gradeTrack: GradeTrack;
  quizType: QuizType;
  category: QuizCategory;
  prompt: string;
  acceptedAnswers: string[];
  hintText: string;
  explanation: string;
  rewardAmount: number;
  isCustom: boolean;
  createdAt: string;
}

const CATEGORY_LABELS: Record<QuizCategory, string> = {
  allowance: "용돈·예산",
  saving: "저축·이자",
  spending: "합리적 소비",
  credit: "신용 관리",
  investing: "투자 기초",
};

const EMPTY_FORM: MetaverseQuizInput = {
  gradeTrack: "elementary",
  quizType: "ox",
  category: "allowance",
  prompt: "",
  acceptedAnswersRaw: "O",
  hintText: "",
  explanation: "",
  rewardAmount: 1000,
  classId: null,
};

export function MetaverseQuizManager({
  initialQuizzes,
  classes,
}: {
  initialQuizzes: AdminQuizRow[];
  classes: Array<{ id: string; name: string; code: string }>;
}) {
  const [quizzes, setQuizzes] = useState<AdminQuizRow[]>(initialQuizzes);
  const [trackFilter, setTrackFilter] = useState<"all" | GradeTrack>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | QuizType>("all");
  const [onlyCustom, setOnlyCustom] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MetaverseQuizInput>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  // 프리셋 팩 불러오기 모달 상태
  const [isPresetOpen, setIsPresetOpen] = useState(false);
  const [presetClassId, setPresetClassId] = useState<string | null>(null);
  const [importingPackId, setImportingPackId] = useState<string | null>(null);
  const [presetError, setPresetError] = useState<string | null>(null);

  // CSV 일괄 업로드 모달 상태
  const [isCsvOpen, setIsCsvOpen] = useState(false);
  const [csvClassId, setCsvClassId] = useState<string | null>(null);
  const [csvRawText, setCsvRawText] = useState("");
  const [csvParseResult, setCsvParseResult] =
    useState<CsvQuizParseResult | null>(null);
  const [csvUploading, setCsvUploading] = useState(false);
  const [csvError, setCsvError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return quizzes.filter((q) => {
      if (trackFilter !== "all" && q.gradeTrack !== trackFilter) return false;
      if (typeFilter !== "all" && q.quizType !== typeFilter) return false;
      if (onlyCustom && !q.isCustom) return false;
      return true;
    });
  }, [quizzes, trackFilter, typeFilter, onlyCustom]);

  const previewHint = useMemo(() => {
    if (form.quizType !== "short") return "";
    const answers = parseAcceptedAnswersInput(form.acceptedAnswersRaw);
    return answers[0] ? generateInitialHint(answers[0]) : "";
  }, [form.quizType, form.acceptedAnswersRaw]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const openEdit = (quiz: AdminQuizRow) => {
    setEditingId(quiz.id);
    setForm({
      gradeTrack: quiz.gradeTrack,
      quizType: quiz.quizType,
      category: quiz.category,
      prompt: quiz.prompt,
      acceptedAnswersRaw: quiz.acceptedAnswers.join(", "),
      hintText: quiz.hintText,
      explanation: quiz.explanation,
      rewardAmount: quiz.rewardAmount,
      classId: quiz.classId,
    });
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = editingId
        ? await updateMetaverseQuiz(editingId, form)
        : await createMetaverseQuiz(form);

      if (!res.success || !("data" in res) || !res.data) {
        const msg =
          "error" in res && typeof res.error === "string"
            ? res.error
            : "저장에 실패했습니다.";
        setErrorMsg(msg);
        return;
      }

      const saved = res.data;
      const cls = classes.find((c) => c.id === saved.classId);
      const nextRow: AdminQuizRow = {
        id: saved.id,
        classId: saved.classId,
        className: cls?.name ?? null,
        gradeTrack: saved.gradeTrack,
        quizType: saved.quizType,
        category: saved.category,
        prompt: saved.prompt,
        acceptedAnswers: saved.acceptedAnswersJson,
        hintText: saved.hintText,
        explanation: saved.explanation,
        rewardAmount: saved.rewardAmount,
        isCustom: true,
        createdAt: new Date(saved.createdAt).toISOString(),
      };

      setQuizzes((prev) =>
        editingId
          ? prev.map((q) => (q.id === editingId ? nextRow : q))
          : [nextRow, ...prev],
      );
      setIsModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("이 커스텀 퀴즈를 삭제할까요?")) return;
    const res = await deleteMetaverseQuiz(id);
    if (res.success) {
      setQuizzes((prev) => prev.filter((q) => q.id !== id));
    }
  };

  const appendInsertedRows = (
    inserted: Array<{
      id: string;
      classId: string | null;
      gradeTrack: GradeTrack;
      quizType: QuizType;
      category: QuizCategory;
      prompt: string;
      acceptedAnswersJson: string[];
      hintText: string;
      explanation: string;
      rewardAmount: number;
      createdAt: Date | string;
    }>,
  ) => {
    if (inserted.length === 0) return;
    const newRows: AdminQuizRow[] = inserted.map((saved) => {
      const cls = classes.find((c) => c.id === saved.classId);
      return {
        id: saved.id,
        classId: saved.classId,
        className: cls?.name ?? null,
        gradeTrack: saved.gradeTrack,
        quizType: saved.quizType,
        category: saved.category,
        prompt: saved.prompt,
        acceptedAnswers: saved.acceptedAnswersJson,
        hintText: saved.hintText,
        explanation: saved.explanation,
        rewardAmount: saved.rewardAmount,
        isCustom: true,
        createdAt: new Date(saved.createdAt).toISOString(),
      };
    });
    setQuizzes((prev) => [...newRows, ...prev]);
  };

  const handleImportPreset = async (packId: string, packTitle: string) => {
    setImportingPackId(packId);
    setPresetError(null);
    try {
      const res = await importMetaverseQuizPresetPack({
        packId,
        classId: presetClassId,
      });
      if (!res.success || !("data" in res)) {
        setPresetError(
          "error" in res && typeof res.error === "string"
            ? res.error
            : "프리셋 팩을 불러오지 못했습니다.",
        );
        return;
      }
      appendInsertedRows(res.data);
      setBannerMsg(
        `📦 "${packTitle}" 적용 완료: ${res.insertedCount}문항 등록${res.skippedCount > 0 ? ` (중복 ${res.skippedCount}문항 건너뜀)` : ""}`,
      );
      setIsPresetOpen(false);
    } finally {
      setImportingPackId(null);
    }
  };

  const handleDownloadCsvTemplate = () => {
    const csv = buildQuizTemplateCsv();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "youthfin-metaverse-quiz-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvTextUpdate = (text: string) => {
    setCsvRawText(text);
    setCsvError(null);
    if (!text.trim()) {
      setCsvParseResult(null);
      return;
    }
    setCsvParseResult(parseQuizzesCsv(text));
  };

  const handleCsvFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    handleCsvTextUpdate(text);
    e.target.value = "";
  };

  const handleCsvBulkUpload = async () => {
    if (!csvParseResult || csvParseResult.valid.length === 0) return;
    setCsvUploading(true);
    setCsvError(null);
    try {
      const res = await bulkCreateMetaverseQuizzes({
        classId: csvClassId,
        items: csvParseResult.valid.map((row) => ({
          gradeTrack: row.gradeTrack,
          quizType: row.quizType,
          category: row.category,
          prompt: row.prompt,
          acceptedAnswersRaw: row.acceptedAnswersRaw,
          hintText: row.hintText,
          explanation: row.explanation,
          rewardAmount: row.rewardAmount,
          classId: csvClassId,
        })),
      });
      if (!res.success || !("data" in res)) {
        setCsvError(
          "error" in res && typeof res.error === "string"
            ? res.error
            : "CSV 일괄 등록에 실패했습니다.",
        );
        return;
      }
      appendInsertedRows(res.data);
      setBannerMsg(
        `📄 CSV 일괄 등록 완료: ${res.insertedCount}문항 추가${res.skippedCount > 0 ? ` (중복 ${res.skippedCount}문항 건너뜀)` : ""}`,
      );
      setCsvRawText("");
      setCsvParseResult(null);
      setIsCsvOpen(false);
    } finally {
      setCsvUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      {bannerMsg && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
          <span>{bannerMsg}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            닫기
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={trackFilter}
            onChange={(e) =>
              setTrackFilter(e.target.value as "all" | GradeTrack)
            }
            className="rounded-lg border px-3 py-1.5 text-sm"
          >
            <option value="all">전체 참여 코스</option>
            <option value="elementary">스타터 코스</option>
            <option value="middle">스탠다드 코스</option>
            <option value="high">마스터 · 연수 코스</option>
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "all" | QuizType)}
            className="rounded-lg border px-3 py-1.5 text-sm"
          >
            <option value="all">전체 유형 (OX + 단답)</option>
            <option value="ox">OX 퀴즈</option>
            <option value="short">단답형 퀴즈</option>
          </select>
          <label className="flex items-center gap-1.5 px-2 text-sm">
            <input
              type="checkbox"
              checked={onlyCustom}
              onChange={(e) => setOnlyCustom(e.target.checked)}
            />
            커스텀 문제만 보기
          </label>
          <span className="text-xs text-muted-foreground">
            총 {filtered.length}문항
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPresetError(null);
              setIsPresetOpen(true);
            }}
            className="rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
          >
            📦 학년별 프리셋 팩
          </button>
          <button
            type="button"
            onClick={() => {
              setCsvError(null);
              setIsCsvOpen(true);
            }}
            className="rounded-lg border bg-card px-3.5 py-2 text-sm font-medium hover:bg-muted"
          >
            📄 CSV 일괄 업로드
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700"
          >
            + 커스텀 퀴즈 추가
          </button>
        </div>
      </div>

      <div className="grid gap-3">
        {filtered.map((q) => (
          <div key={q.id} className="rounded-xl border bg-card p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="rounded-full bg-violet-100 px-2.5 py-0.5 font-medium text-violet-700">
                  {GRADE_TRACK_META[q.gradeTrack].shortLabel}
                </span>
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 font-medium text-blue-700">
                  {q.quizType === "ox" ? "OX" : "단답형"}
                </span>
                <span className="rounded-full bg-muted px-2.5 py-0.5">
                  {CATEGORY_LABELS[q.category]}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                  보상 {formatWon(q.rewardAmount)}
                </span>
                {q.isCustom ? (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-medium text-amber-800">
                    커스텀{q.className ? ` · ${q.className}` : " · 전체 수업"}
                  </span>
                ) : (
                  <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-gray-600">
                    유스핀랩 기본
                  </span>
                )}
              </div>

              {q.isCustom && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(q)}
                    className="rounded border px-2.5 py-1 text-xs hover:bg-muted"
                  >
                    수정
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(q.id)}
                    className="rounded border border-rose-200 px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-50"
                  >
                    삭제
                  </button>
                </div>
              )}
            </div>

            <p className="font-medium text-foreground">{q.prompt}</p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span>
                <strong className="text-foreground">정답:</strong>{" "}
                {q.acceptedAnswers.join(", ")}
              </span>
              {q.hintText && (
                <span>
                  <strong className="text-foreground">힌트:</strong> {q.hintText}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              해설: {q.explanation}
            </p>
          </div>
        ))}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId ? "커스텀 퀴즈 수정" : "새 커스텀 퀴즈 추가"}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">학년 트랙</label>
              <select
                value={form.gradeTrack}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    gradeTrack: e.target.value as GradeTrack,
                  }))
                }
                className="w-full rounded-lg border px-2.5 py-2 text-sm"
              >
                <option value="elementary">스타터 코스</option>
                <option value="middle">스탠다드 코스</option>
                <option value="high">마스터 · 연수 코스</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">문제 유형</label>
              <select
                value={form.quizType}
                onChange={(e) => {
                  const nextType = e.target.value as QuizType;
                  setForm((f) => ({
                    ...f,
                    quizType: nextType,
                    acceptedAnswersRaw: nextType === "ox" ? "O" : "",
                  }));
                }}
                className="w-full rounded-lg border px-2.5 py-2 text-sm"
              >
                <option value="ox">OX 퀴즈</option>
                <option value="short">단답형</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">카테고리</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    category: e.target.value as QuizCategory,
                  }))
                }
                className="w-full rounded-lg border px-2.5 py-2 text-sm"
              >
                {Object.entries(CATEGORY_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">
                적용 수업 (선택)
              </label>
              <select
                value={form.classId ?? ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, classId: e.target.value || null }))
                }
                className="w-full rounded-lg border px-2.5 py-2 text-sm"
              >
                <option value="">내 모든 메타버스 수업</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">보상 금액(원)</label>
              <input
                type="number"
                min={100}
                max={50000}
                step={100}
                value={form.rewardAmount}
                onChange={(e) =>
                  setForm((f) => ({ ...f, rewardAmount: Number(e.target.value) }))
                }
                required
                className="w-full rounded-lg border px-2.5 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">문제 내용 *</label>
            <textarea
              rows={3}
              required
              value={form.prompt}
              onChange={(e) => setForm((f) => ({ ...f, prompt: e.target.value }))}
              placeholder="학생에게 출제할 금융·용돈 문제를 입력하세요."
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">
              {form.quizType === "ox"
                ? "정답 (O 또는 X) *"
                : "허용 정답 (쉼표로 복수 입력 가능) *"}
            </label>
            {form.quizType === "ox" ? (
              <div className="flex gap-3">
                {(["O", "X"] as const).map((ans) => (
                  <label
                    key={ans}
                    className={`flex flex-1 cursor-pointer items-center justify-center rounded-lg border py-2.5 font-bold ${
                      form.acceptedAnswersRaw === ans
                        ? "border-violet-500 bg-violet-50 text-violet-700"
                        : "hover:bg-muted"
                    }`}
                  >
                    <input
                      type="radio"
                      name="oxAns"
                      value={ans}
                      checked={form.acceptedAnswersRaw === ans}
                      onChange={() =>
                        setForm((f) => ({ ...f, acceptedAnswersRaw: ans }))
                      }
                      className="sr-only"
                    />
                    {ans}
                  </label>
                ))}
              </div>
            ) : (
              <>
                <input
                  type="text"
                  required
                  value={form.acceptedAnswersRaw}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, acceptedAnswersRaw: e.target.value }))
                  }
                  placeholder="예: 용돈기입장, 용돈 기입장, 가계부"
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
                {previewHint && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    자동 초성 힌트 미리보기:{" "}
                    <span className="font-mono font-semibold text-violet-700">
                      {previewHint}
                    </span>
                  </p>
                )}
              </>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">
              경제신문 힌트 (비워두면 단답형은 초성 자동 생성)
            </label>
            <input
              type="text"
              value={form.hintText ?? ""}
              onChange={(e) =>
                setForm((f) => ({ ...f, hintText: e.target.value }))
              }
              placeholder="학생이 경제신문 아이템을 썼을 때 보여줄 힌트"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">정답 해설 *</label>
            <textarea
              rows={2}
              required
              value={form.explanation}
              onChange={(e) =>
                setForm((f) => ({ ...f, explanation: e.target.value }))
              }
              placeholder="문제 풀이 후 학생에게 보여줄 금융 교육 해설"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="rounded-lg border px-4 py-2 text-sm hover:bg-muted"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50"
            >
              {submitting ? "저장 중..." : editingId ? "수정 저장" : "퀴즈 등록"}
            </button>
          </div>
        </form>
      </Modal>

      {/* 학년별 퀴즈 프리셋 팩 불러오기 모달 */}
      <Modal
        isOpen={isPresetOpen}
        onClose={() => setIsPresetOpen(false)}
        title="📦 학년별 퀴즈 프리셋 팩 불러오기"
        size="lg"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            기본 45문항 외에 수업 심화용으로 검증된 OX·단답형 문제 세트를 클릭 한 번으로 추가합니다. 이미 등록된 문항은 자동으로 중복 제외됩니다.
          </p>

          {presetError && (
            <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
              {presetError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium">
              프리셋 적용 대상 수업
            </label>
            <select
              value={presetClassId ?? ""}
              onChange={(e) => setPresetClassId(e.target.value || null)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              <option value="">내 모든 메타버스 수업</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {QUIZ_PRESET_PACKS.map((pack) => (
              <div
                key={pack.id}
                className="rounded-xl border bg-muted/20 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      {pack.badge}
                    </span>
                    <h3 className="mt-1.5 text-base font-bold">{pack.title}</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {pack.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={importingPackId !== null}
                    onClick={() => handleImportPreset(pack.id, pack.title)}
                    className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {importingPackId === pack.id
                      ? "불러오는 중..."
                      : `${pack.items.length}문항 불러오기`}
                  </button>
                </div>
                <ul className="mt-3 space-y-1 border-t pt-2.5 text-xs text-muted-foreground">
                  {pack.items.slice(0, 3).map((item) => (
                    <li key={item.prompt} className="truncate">
                      · [{item.quizType === "ox" ? "OX" : "단답"}] {item.prompt}
                    </li>
                  ))}
                  {pack.items.length > 3 && (
                    <li className="text-[11px] font-medium text-violet-700">
                      외 {pack.items.length - 3}문항 포함
                    </li>
                  )}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* CSV 일괄 업로드 모달 */}
      <Modal
        isOpen={isCsvOpen}
        onClose={() => setIsCsvOpen(false)}
        title="📄 퀴즈 CSV 일괄 업로드"
        size="xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/30 p-3 text-xs">
            <span className="text-muted-foreground">
              Excel에서 작성한 CSV(UTF-8) 파일을 업로드하면 최대 100문항까지 한 번에 등록됩니다.
            </span>
            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="rounded-lg border bg-card px-3 py-1.5 font-semibold hover:bg-muted"
            >
              ⬇ CSV 템플릿 다운로드
            </button>
          </div>

          {csvError && (
            <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
              {csvError}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">
                적용 수업 (선택)
              </label>
              <select
                value={csvClassId ?? ""}
                onChange={(e) => setCsvClassId(e.target.value || null)}
                className="w-full rounded-lg border px-2.5 py-2 text-sm"
              >
                <option value="">내 모든 메타버스 수업</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                CSV 파일 선택 (.csv)
              </label>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileChange}
                className="w-full rounded-lg border px-2.5 py-1.5 text-sm file:mr-2 file:rounded file:border-0 file:bg-violet-50 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-violet-700"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">
              또는 CSV 내용 직접 붙여넣기
            </label>
            <textarea
              rows={4}
              value={csvRawText}
              onChange={(e) => handleCsvTextUpdate(e.target.value)}
              placeholder={"학년트랙,유형,카테고리,문제,정답,힌트,해설,보상금액(원)\n초등,OX,저축,용돈을 받으면 먼저 저축하는 습관이 좋다.,O,선저축,계획적 저축이 좋아요.,1000"}
              className="w-full rounded-lg border px-3 py-2 font-mono text-xs"
            />
          </div>

          {csvParseResult && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-800">
                  등록 가능 {csvParseResult.valid.length}문항
                </span>
                {csvParseResult.errors.length > 0 && (
                  <span className="rounded-full bg-rose-100 px-2.5 py-1 text-rose-700">
                    오류 {csvParseResult.errors.length}건
                  </span>
                )}
              </div>

              {csvParseResult.errors.length > 0 && (
                <div className="max-h-32 overflow-y-auto rounded-lg border border-rose-200 bg-rose-50/70 p-2.5 text-xs text-rose-800">
                  {csvParseResult.errors.map((err, idx) => (
                    <p key={`${err.rowNumber}-${idx}`}>
                      · {err.rowNumber}행: {err.reason}
                    </p>
                  ))}
                </div>
              )}

              {csvParseResult.valid.length > 0 && (
                <div className="max-h-48 overflow-y-auto rounded-lg border">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-muted">
                      <tr>
                        <th className="p-2">트랙</th>
                        <th className="p-2">유형</th>
                        <th className="p-2">문제</th>
                        <th className="p-2">정답</th>
                        <th className="p-2 text-right">보상</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {csvParseResult.valid.map((row) => (
                        <tr key={row.rowNumber}>
                          <td className="p-2">
                            {GRADE_TRACK_META[row.gradeTrack].shortLabel}
                          </td>
                          <td className="p-2">
                            {row.quizType === "ox" ? "OX" : "단답"}
                          </td>
                          <td className="max-w-xs truncate p-2">{row.prompt}</td>
                          <td className="p-2 font-medium">
                            {row.acceptedAnswers.join(", ")}
                          </td>
                          <td className="p-2 text-right">
                            {formatWon(row.rewardAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsCsvOpen(false)}
              className="rounded-lg border px-4 py-2 text-sm hover:bg-muted"
            >
              닫기
            </button>
            <button
              type="button"
              disabled={
                csvUploading ||
                !csvParseResult ||
                csvParseResult.valid.length === 0
              }
              onClick={handleCsvBulkUpload}
              className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50"
            >
              {csvUploading
                ? "등록 중..."
                : `${csvParseResult?.valid.length ?? 0}문항 일괄 등록`}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
