"use client";

import Link from "next/link";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-emerald-50/70 p-4">
      <div className="w-full max-w-md rounded-3xl border border-emerald-900/10 bg-white p-6 text-center shadow-xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-3xl">
          ⚠️
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-slate-900">
          잠시 연결이 원활하지 않아요
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          유스핀 타운을 불러오는 중 일시적인 오류가 발생했습니다. 아래 버튼을 눌러 다시 시도해 주세요.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="rounded-xl bg-[#19391f] px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-900"
          >
            다시 시도하기
          </button>
          <Link
            href="/"
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            처음으로
          </Link>
        </div>
      </div>
    </main>
  );
}
