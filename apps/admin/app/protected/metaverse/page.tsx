import { getMetaverseClasses } from "@/actions/metaverseActions";
import { formatWon } from "@repo/utils/metaverse";
import { finplaySummary } from "@/lib/finplay";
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
          <h1 className="text-2xl font-bold">핀플레이 (인터랙티브 금융 플레이그라운드)</h1>
          <p className="text-sm text-muted-foreground">
            기업 연수부터 학교 수업까지, 교육 대상과 금융 주제에 맞춰 수업을 개설하고 참여자별 리포트를 확인하세요.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/protected/metaverse/quizzes"
            className="inline-flex items-center gap-2 rounded-lg border bg-card px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
          >
            퀴즈 관리
          </Link>
          <Link
            href="/protected/classes?create=finplay"
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 transition-colors"
          >
            + 핀플레이 수업 만들기
          </Link>
        </div>
      </div>

      {classes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-20 text-center">
          <div className="mb-4 rounded-full bg-violet-50 p-6 text-3xl">🗺️</div>
          <h3 className="mb-1 text-lg font-semibold">
            아직 핀플레이 수업이 없습니다
          </h3>
          <p className="mb-4 max-w-md text-sm text-muted-foreground">
            교육 대상과 주제를 선택한 뒤 수업을 시작하세요. 참여자는 QR 코드 또는 수업 코드로 입장할 수 있습니다.
          </p>
          <Link
            href="/protected/classes?create=finplay"
            className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700"
          >
            첫 수업 만들기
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
                  {cls.metaverseProgram && (
                    <p className="mb-2 break-keep font-semibold text-emerald-800">
                      {finplaySummary(cls.metaverseProgram)}
                    </p>
                  )}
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
                    <span className="text-muted-foreground">참여자</span>{" "}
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
