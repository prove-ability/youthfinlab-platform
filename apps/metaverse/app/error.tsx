"use client";

import Link from "next/link";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-white p-4">
      <div className="w-full max-w-md text-center">
        <h1 className="text-2xl font-bold tracking-tight">
          잠시 연결이 원활하지 않아요
        </h1>
        <p className="mt-2 text-base leading-relaxed text-[var(--hint)]">
          핀플레이를 불러오는 중 일시적인 오류가 발생했습니다. 아래 버튼을 눌러 다시 시도해 주세요.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="min-h-11 rounded-md bg-[var(--primary)] px-5 py-2.5 text-sm font-bold text-white hover:bg-[var(--primary-hover)]"
          >
            다시 시도하기
          </button>
          <Link
            href="/"
            className="min-h-11 rounded-md border border-[var(--edge)] px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            처음으로
          </Link>
        </div>
      </div>
    </main>
  );
}
