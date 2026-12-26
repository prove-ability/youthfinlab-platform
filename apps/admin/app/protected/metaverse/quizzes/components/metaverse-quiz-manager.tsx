"use client";

import { useMemo, useState } from "react";
import {
  createMetaverseQuiz,
  deleteMetaverseQuiz,
  updateMetaverseQuiz,
  type MetaverseQuizInput,
} from "@/actions/metaverseActions";
import {
  formatWon,
  generateInitialHint,
  GRADE_TRACK_META,
  parseAcceptedAnswersInput,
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={trackFilter}
            onChange={(e) =>
              setTrackFilter(e.target.value as "all" | GradeTrack)
            }
            className="rounded-lg border px-3 py-1.5 text-sm"
          >
            <option value="all">전체 학년 트랙</option>
            <option value="elementary">초등 트랙</option>
            <option value="middle">중등 트랙</option>
            <option value="high">고등 트랙</option>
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

        <button
          type="button"
          onClick={openCreate}
          className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700"
        >
          + 커스텀 퀴즈 추가
        </button>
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
                <option value="elementary">초등 트랙</option>
                <option value="middle">중등 트랙</option>
                <option value="high">고등 트랙</option>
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
    </div>
  );
}
