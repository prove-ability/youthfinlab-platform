import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-white p-4">
      <div className="w-full max-w-md text-center">
        <h1 className="text-2xl font-bold tracking-tight">
          페이지를 찾을 수 없어요
        </h1>
        <p className="mt-2 text-base text-[var(--hint)]">
          주소가 잘못되었거나 이동된 페이지입니다. 핀플레이 입구로 돌아가 볼까요?
        </p>
        <div className="mt-5">
          <Link
            href="/"
            className="inline-flex min-h-11 rounded-md bg-[var(--primary)] px-5 py-2.5 text-sm font-bold text-white hover:bg-[var(--primary-hover)]"
          >
            핀플레이 입구로 이동
          </Link>
        </div>
      </div>
    </main>
  );
}
