import { getMetaverseClasses } from "@/actions/metaverseActions";
import { formatWon } from "@repo/utils/metaverse";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function MetaversePage() {
  const result = await getMetaverseClasses();

  if ("success" in result) {
    redirect("/login");
  }

  const classes = result;

  return (
    <div className="flex flex-1 flex-col gap-5 p-4 pt-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">게이미피케이션 금융 메타버스 (유스핀 타운)</h1>
          <p className="text-sm text-muted-foreground">
            학교 수업부터 기업 연수·워크숍까지 메타버스 세션을 운영하고 참여자 금융 성향 리포트와 커스텀 퀴즈를 관리합니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/protected/metaverse/quizzes"
            className="inline-flex items-center gap-2 rounded-lg border bg-card px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
          >
            📝 메타버스 퀴즈 관리
          </Link>
          <Link
            href="/protected/classes"
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 transition-colors"
          >
            + 새 메타버스 수업 만들기
          </Link>
        </div>
      </div>

      {classes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-20 text-center">
          <div className="mb-4 rounded-full bg-violet-50 p-6 text-3xl">🗺️</div>
          <h3 className="mb-1 text-lg font-semibold">
            아직 메타버스 세션이 없습니다
          </h3>
          <p className="mb-4 max-w-md text-sm text-muted-foreground">
            클래스 관리에서 프로그램 유형을 &quot;메타버스&quot;로 선택해 세션을
            만들고, QR 코드 또는 세션 코드로 참여자들을 유스핀 타운에 초대해 보세요.
          </p>
          <Link
            href="/protected/classes"
            className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700"
          >
            클래스 관리로 이동
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {classes.map((cls) => {
            const participationRate =
              cls.studentCount > 0
                ? Math.round((cls.participantCount / cls.studentCount) * 100)
                : cls.participantCount > 0
                  ? 100
                  : 0;

            return (
              <Link
                key={cls.id}
                href={`/protected/metaverse/${cls.id}`}
                className="group rounded-xl border bg-card p-5 transition-colors hover:border-violet-400"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold group-hover:text-violet-700 transition-colors">
                    {cls.name}
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      cls.status === "active"
                        ? "bg-green-100 text-green-700"
                        : cls.status === "ended"
                          ? "bg-gray-100 text-gray-600"
                          : "bg-yellow-100 text-yellow-700"
                    }`}
                  >
                    {cls.status === "active"
                      ? "진행중"
                      : cls.status === "ended"
                        ? "종료"
                        : "설정중"}
                  </span>
                </div>

                <div className="mb-3 text-sm text-muted-foreground">
                  <p>
                    {cls.client?.name ?? "고객사 미지정"} ·{" "}
                    {cls.manager?.name ?? "담당자 미지정"}
                  </p>
                  <p>
                    수업 코드:{" "}
                    <span className="font-mono font-semibold text-foreground">
                      {cls.code}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">참여 학생</span>{" "}
                    <span className="font-semibold text-violet-700">
                      {cls.participantCount}명
                    </span>
                    {cls.studentCount > 0 && (
                      <span className="text-xs text-muted-foreground">
                        {" "}
                        / {cls.studentCount}명
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-muted-foreground">평균 총자산</span>{" "}
                    <span className="font-semibold">
                      {formatWon(cls.avgAssets)}
                    </span>
                  </div>
                </div>

                <div className="mt-3 h-1.5 rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-violet-500 transition-all"
                    style={{ width: `${Math.min(100, participationRate)}%` }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
