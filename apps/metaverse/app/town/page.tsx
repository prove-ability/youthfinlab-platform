import { redirect } from "next/navigation";
import { logoutMetaverse } from "@/actions/auth";
import { getTownPageState } from "@/actions/game";
import { ReportContents } from "@/components/modals/ReportModal";
import { TownClient } from "@/components/TownClient";

async function leaveReport() {
  "use server";
  await logoutMetaverse();
  redirect("/");
}

export default async function TownPage() {
  const initialState = await getTownPageState();
  // An ended class has a signed, read-only report. Never mount the game or
  // reconnect its classroom socket from this page.
  if (initialState.classStatus === "ended") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-6 [overflow-wrap:anywhere] sm:py-10">
        <header className="mb-6 border-b border-[var(--line)] pb-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-[var(--primary-hover)]">핀플레이 · 수업 종료</p>
            <form action={leaveReport} className="print:hidden">
              <button type="submit" className="min-h-11 rounded-lg border border-[var(--edge)] px-4 text-sm font-semibold">
                로그아웃
              </button>
            </form>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">나의 금융 리포트</h1>
          <p className="mt-1 text-sm text-[var(--hint)]">
            {[initialState.className, initialState.nickname, `Day ${initialState.virtualDay}`].filter(Boolean).join(" · ")}
          </p>
        </header>
        <ReportContents state={initialState} />
      </main>
    );
  }
  return <TownClient initialState={initialState} />;
}
