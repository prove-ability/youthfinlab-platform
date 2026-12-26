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
              용돈 메타버스
            </Link>
            <span>/</span>
            <span>퀴즈 관리</span>
          </div>
          <h1 className="text-2xl font-bold">메타버스 퀴즈 관리</h1>
          <p className="text-sm text-muted-foreground">
            유스핀랩 기본 45문항을 확인하고, 수업 특성에 맞는 OX·단답형 커스텀 문제를 추가할 수 있습니다.
          </p>
        </div>
      </div>

      <MetaverseQuizManager
        initialQuizzes={quizzes}
        classes={classes.map((c) => ({ id: c.id, name: c.name, code: c.code }))}
      />
    </div>
  );
}
