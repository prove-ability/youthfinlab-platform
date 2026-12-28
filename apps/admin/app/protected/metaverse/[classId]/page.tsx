import { getMetaverseClassSummary } from "@/actions/metaverseActions";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MetaverseClassDashboard } from "./components/metaverse-class-dashboard";
import { finplaySummary } from "@/lib/finplay";

export default async function MetaverseClassDetailPage({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const { classId } = await params;
  const result = await getMetaverseClassSummary(classId);

  if ("success" in result) {
    redirect("/login");
  }

  return (
    <div className="flex flex-1 flex-col gap-5 p-4 pt-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
            <Link href="/protected/metaverse" className="hover:underline">
              핀플레이
            </Link>
            <span>/</span>
            <span>{result.classData.name}</span>
          </div>
          <h1 className="text-2xl font-bold">{result.classData.name}</h1>
          {result.classData.metaverseProgram && (
            <p className="mt-1 break-keep text-sm font-semibold text-emerald-800">
              {finplaySummary(result.classData.metaverseProgram)}
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            {result.classData.client?.name} · {result.classData.manager?.name} ·
            수업 코드{" "}
            <span className="font-mono font-semibold text-foreground">
              {result.classData.code}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/protected/metaverse/${classId}/live`}
            className="rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            📺 실시간 현황판 (TV 모드)
          </Link>
          <Link
            href={`/protected/classes/${classId}`}
            className="rounded-lg border bg-card px-3.5 py-2 text-sm font-medium hover:bg-muted"
          >
            QR / 수업 설정
          </Link>
          <Link
            href="/protected/metaverse/quizzes"
            className="rounded-lg bg-violet-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-violet-700"
          >
            퀴즈 관리
          </Link>
        </div>
      </div>

      <MetaverseClassDashboard summary={result} />
    </div>
  );
}
