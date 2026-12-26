export default function Loading() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-emerald-50 via-teal-50/70 to-amber-50/70 p-4">
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-emerald-900/10 bg-white/90 px-8 py-6 shadow-lg backdrop-blur">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-700" />
        <p className="text-sm font-bold text-slate-700">
          유스핀 타운을 준비하고 있어요...
        </p>
      </div>
    </main>
  );
}
