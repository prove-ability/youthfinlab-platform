import {
  getMetaverseClasses,
  getMetaverseQuizzes,
} from "@/actions/metaverseActions";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MetaverseQuizManager } from "./components/metaverse-quiz-manager";

export default async function MetaverseQuizzesPage() {
  const [quizzes, classes] = await Promise.all([
    getMetaverseQuizzes(),
    getMetaverseClasses(),
  ]);

  if ("success" in quizzes || "success" in classes) {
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
            <span>퀴즈 관리</span>
          </div>
          <h1 className="text-2xl font-bold">핀플레이 퀴즈 관리</h1>
          <p className="text-sm text-muted-foreground">
            교육 대상과 주제에 맞는 OX·단답형 퀴즈를 추가하세요. 기존 코스용 기본 문제는 이전 수업에서만 출제됩니다.
          </p>
        </div>
      </div>

      <MetaverseQuizManager
        initialQuizzes={quizzes}
        classes={classes.map((c) => ({
          id: c.id, name: c.name, code: c.code, metaverseProgram: c.metaverseProgram,
        }))}
      />
    </div>
  );
}
