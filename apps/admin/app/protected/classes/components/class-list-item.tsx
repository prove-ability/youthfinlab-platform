"use client";

import Link from "next/link";
import "../../list-refinement.css";
import { useEffect, useState } from "react";
import { Button } from "@repo/ui";
import { deleteClass, updateClassStatus } from "@/actions/classActions";
import { CreateUserModal } from "./create-user-modal";
import { useRouter } from "next/navigation";
import { Class, Manager, Client } from "@/types";
import { AUDIENCE_META, MAP_THEME_META, finplayMapTheme } from "@repo/utils/metaverse";

interface ClassWithRelations extends Class {
  isMarketEvent?: boolean;
  client: Client | null;
  manager: Manager | null;
}

interface ClassListItemProps {
  classItem: ClassWithRelations;
  onClassUpdated: () => void;
  onEditClass: (classItem: ClassWithRelations) => void;
}

export function ClassListItem({
  classItem,
  onClassUpdated,
  onEditClass,
}: ClassListItemProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [closure, setClosure] = useState<"idle" | "closing" | "uncertain" | "closed">("idle");
  const finplay = classItem.programType === "metaverse";
  const ended = classItem.status === "ended" || closure === "closed";
  const canRetry = closure === "uncertain" && !ended;

  useEffect(() => {
    if (!canRetry) return;
    // Only refresh the roster on reconnect. Another write requires confirmation.
    const refresh = () => onClassUpdated();
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, [canRetry, onClassUpdated]);

  const earlyEvent = classItem.isMarketEvent && classItem.status === "active" && classItem.currentDay < classItem.totalDays;
  const handleStatusChange = async () => {
    const currentStatus = classItem.status || "setting";

    let confirmMessage = "";
    let newStatus: "active" | "ended" = "active";

    if (currentStatus === "setting") {
      confirmMessage = classItem.programType === "metaverse"
        ? `${MAP_THEME_META[finplayMapTheme(classItem.metaverseProgram)].label}에서 수업을 시작할까요? 시작한 뒤에는 수업 공간을 바꿀 수 없습니다.`
        : "클래스를 '진행 중' 상태로 변경하시겠습니까?";
      newStatus = "active";
    } else if (currentStatus === "active") {
      confirmMessage = finplay
        ? `‘${classItem.name}’ 수업을 종료할까요?\n지금까지 선택한 OX 답안과 보상을 정산합니다. 종료 후에는 리포트만 볼 수 있습니다.`
        : "클래스를 '종료' 상태로 변경하시겠습니까?\n종료된 클래스는 학생들이 접속할 수 없습니다.";
      newStatus = "ended";
    } else {
      alert("이미 종료된 클래스는 상태를 변경할 수 없습니다.");
      return;
    }

    if (!confirm(confirmMessage)) {
      return;
    }

    const closing = finplay && newStatus === "ended";
    setIsUpdatingStatus(true);
    if (closing) setClosure("closing");
    try {
      const result = await updateClassStatus(classItem.id, newStatus);
      if (closing) {
        setClosure(result.success ? "closed" : "uncertain");
        onClassUpdated();
        if (!result.success) alert(result.error || result.message || "수업 상태를 확인해 주세요.");
        return;
      }
      if (result.success) {
        alert(result.message);
        onClassUpdated();
      } else {
        alert(result.error || "상태 변경에 실패했습니다.");
      }
    } catch (error) {
      if (closing) {
        setClosure("uncertain");
        onClassUpdated();
        return;
      }
      console.error("Error updating class status:", error);
      alert("상태 변경 중 오류가 발생했습니다.");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleDeleteClass = async (classId: string, className: string) => {
    if (
      !confirm(
        `"${className}" 수업을 삭제하시겠습니까?\n\n이 작업은 되돌릴 수 없습니다.\n해당 수업에 속한 학생(guests), 뉴스, 주식 가격 정보도 함께 삭제됩니다.`
      )
    ) {
      return;
    }

    setIsDeleting(true);
    try {
      const result = await deleteClass(classId);
      if ("error" in result && result.error) {
        alert("삭제 중 오류가 발생했습니다.");
      } else if ("success" in result && !result.success) {
        alert(result.message || "삭제 중 오류가 발생했습니다.");
      } else {
        onClassUpdated();
      }
    } catch (error) {
      console.error("Error deleting class:", error);
      alert("삭제 중 오류가 발생했습니다.");
    } finally {
      setIsDeleting(false);
    }
  };

  const statusConfig = {
    ended: { label: "종료", className: "bg-gray-100 text-gray-700" },
    active: { label: "진행 중", className: "bg-green-100 text-green-700" },
    setting: { label: "설정 중", className: "bg-yellow-100 text-yellow-700" },
  };
  const status = ended
    ? statusConfig.ended
    : statusConfig[classItem.status as keyof typeof statusConfig] ?? statusConfig.setting;

  return (
    <div className="yfl-class-row yfl-class-refined">
      {/* 카드 헤더 */}
      <Link
        className="yfl-class-summary"
        href={`/protected/classes/${classItem.id}`}
      >
        <div className="yfl-class-heading flex items-start justify-between gap-2 mb-3">
          <h3 className="text-base font-semibold text-gray-900 leading-snug hover:text-blue-600 transition-colors">
            {classItem.name}
          </h3>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
              classItem.programType === "finance_sim"
                ? "bg-blue-100 text-blue-700"
                : classItem.programType === "metaverse"
                  ? "bg-violet-100 text-violet-700"
                  : "bg-emerald-100 text-emerald-700"
            }`}>
              {classItem.programType === "finance_sim"
                ? "재무"
                : classItem.programType === "metaverse"
                  ? "핀플레이"
                  : "주식"}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${status.className}`}>
              {status.label}
            </span>
          </div>
        </div>

        {/* 정보 그리드 */}
        <div className="yfl-class-meta grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-gray-500">
          <div>
            <span className="text-gray-400">고객사</span>
            <p className="font-medium text-gray-700 mt-0.5">
              {classItem.client?.name || "—"}
            </p>
          </div>
          <div>
            <span className="text-gray-400">담당 매니저</span>
            <p className="font-medium text-gray-700 mt-0.5">
              {classItem.manager?.name || "—"}
            </p>
          </div>
          <div>
            <span className="text-gray-400">생성일</span>
            <p className="font-medium text-gray-700 mt-0.5">
              {new Date(classItem.createdAt).toLocaleDateString("ko-KR")}
            </p>
          </div>
          {classItem.programType === "metaverse" ? (
            <div>
              <span className="text-gray-400">수업 공간</span>
              <p className="break-keep font-medium text-gray-700 mt-0.5">
                {MAP_THEME_META[finplayMapTheme(classItem.metaverseProgram)].label}
                {classItem.metaverseProgram && <>
                  <br />
                  {AUDIENCE_META[classItem.metaverseProgram.audience].label} · {classItem.metaverseProgram.durationMinutes}분
                </>}
              </p>
            </div>
          ) : <div>
            <span className="text-gray-400">현재 Day</span>
            <p className="font-medium text-gray-700 mt-0.5">
              {classItem.currentDay || 1}
              {'totalDays' in classItem && classItem.totalDays > 0 && (
                <span className="text-gray-400"> / {classItem.totalDays}</span>
              )}
            </p>
          </div>}
        </div>
      </Link>

      {/* 액션 버튼 영역 */}
      <div className="yfl-class-actions flex items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            onClick={() => router.push(`/protected/classes/${classItem.id}`)}
            className="text-xs text-blue-600 hover:bg-blue-50 h-7 px-2.5"
          >
            상세 보기
          </Button>
          {finplay && ended ? (
            <Link
              href={`/protected/metaverse/${classItem.id}`}
              prefetch={false}
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold underline underline-offset-4"
            >
              결과 리포트
            </Link>
          ) : (
            <Button
              variant="ghost"
              onClick={() => setIsStudentModalOpen(true)}
              className="text-xs text-emerald-600 hover:bg-emerald-50 h-7 px-2.5"
            >
              {finplay ? "참여자 추가" : "학생 추가"}
            </Button>
          )}
        </div>
        <details className="yfl-secondary-actions">
          <summary aria-label={`${classItem.name} 수업 관리`}>수업 관리</summary>
          <div className="yfl-secondary-action-items">
          {earlyEvent && <p className="text-xs">Day {classItem.totalDays} 회고 후 종료할 수 있습니다.</p>}
          {!ended && (
            <Button
              onClick={handleStatusChange}
              type="button"
              disabled={isUpdatingStatus || earlyEvent}
              className={`text-xs h-7 px-2.5 ${
                classItem.status === "setting"
                  ? "text-green-600 hover:bg-green-50"
                  : "text-orange-600 hover:bg-orange-50"
              }`}
              variant="ghost"
            >
              {isUpdatingStatus
                ? "변경중..."
                : classItem.status === "setting"
                  ? "진행 시작"
                  : canRetry ? "수업 종료 재시도" : "수업 종료"}
            </Button>
          )}
          <Button
            onClick={() => onEditClass(classItem)}
            className="text-xs text-gray-500 hover:bg-gray-100 h-7 px-2.5"
            variant="ghost"
          >
            수정
          </Button>
          <Button
            onClick={() =>
              handleDeleteClass(classItem.id, classItem.name || "수업")
            }
            disabled={isDeleting}
            className="text-xs text-red-500 hover:bg-red-50 h-7 px-2.5"
            variant="ghost"
          >
            {isDeleting ? "삭제중..." : "삭제"}
          </Button>
          </div>
        </details>
        {finplay && (
          <p role="status" className={closure === "idle" ? "sr-only" : "basis-full break-keep text-sm leading-relaxed"}>
            {closure !== "idle" && (ended
              ? "수업이 종료됐습니다. 결과 리포트에서 정산 내역을 확인하세요."
              : canRetry
                ? "종료 여부를 확인하지 못했습니다. 연결 후에도 진행 중이면 수업 관리에서 종료를 다시 시도하세요. 보상은 한 번만 지급됩니다."
                : "OX 답안과 보상을 정산하고 있습니다.")}
          </p>
        )}
      </div>

      <CreateUserModal
        audience={classItem.metaverseProgram?.audience}
        isOpen={isStudentModalOpen}
        setIsOpen={setIsStudentModalOpen}
        classId={classItem.id}
        clientId={classItem.clientId || ""}
        onUserCreated={onClassUpdated}
      />
    </div>
  );
}
