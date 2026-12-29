export default function Loading() {
  return (
    <main className="grid min-h-dvh place-items-center bg-white p-4">
      <div role="status" className="flex flex-col items-center gap-4 text-base font-semibold">
        <span
          aria-hidden="true"
          className="size-9 rounded-full border-[3px] border-[var(--line)] border-t-[var(--primary)] motion-safe:animate-spin"
        />
        핀플레이를 준비하고 있어요…
      </div>
    </main>
  );
}
