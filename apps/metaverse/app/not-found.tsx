import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-emerald-50/70 p-4">
      <div className="w-full max-w-md rounded-3xl border border-emerald-900/10 bg-white p-6 text-center shadow-xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-3xl">
          🗺️
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-slate-900">
          페이지를 찾을 수 없어요
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          주소가 잘못되었거나 이동된 페이지입니다. 유스핀 타운 입구로 돌아가 볼까요?
        </p>
        <div className="mt-5">
          <Link
            href="/"
            className="inline-flex rounded-xl bg-[#19391f] px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-900"
          >
            유스핀 타운 입구로 이동
          </Link>
        </div>
      </div>
    </main>
  );
}
