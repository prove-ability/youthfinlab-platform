"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { requestCampusFullscreen } from "@/lib/campus-screen";
import { createQRGuestSession } from "@/actions/qr-auth";
import { GRADE_TRACK_META, type GradeTrack } from "@repo/utils/metaverse";
import { AvatarPreview } from "@/components/metaverse/AvatarPreview";

export function QrLoginClient({
  classId,
  className,
}: {
  classId: string;
  className: string;
}) {
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [gradeTrack, setGradeTrack] = useState<GradeTrack>("elementary");
  const [avatarColor, setAvatarColor] = useState("#10b981");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await createQRGuestSession(
        classId,
        nickname,
        gradeTrack,
        avatarColor,
      );
      if (!res.success) {
        setError(res.error ?? "입장에 실패했습니다.");
        return;
      }
      requestCampusFullscreen();
      router.push("/town");
      router.refresh();
    } catch {
      setError("연결을 확인한 뒤 다시 입장해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-emerald-50 to-teal-50 p-4">
      <form
        onSubmit={handleJoin}
        className="w-full max-w-md space-y-5 rounded-3xl border bg-white p-6 shadow-xl"
      >
        <div className="text-center">
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
            QR 수업 입장
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
            {className}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            닉네임과 참여 코스를 선택하면 핀플레이에 바로 입장해요.
          </p>
        </div>

        <div className="flex justify-center">
          <AvatarPreview color={avatarColor} size={72} />
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(["elementary", "middle", "high"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={gradeTrack === t}
              onClick={() => setGradeTrack(t)}
              className={`min-h-11 rounded-xl border-2 py-2 text-xs font-bold ${
                gradeTrack === t
                  ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              {GRADE_TRACK_META[t].shortLabel}
            </button>
          ))}
        </div>

        <div>
          <label
            htmlFor="qr-nickname"
            className="mb-1 block text-xs font-bold text-slate-700"
          >
            닉네임 *
          </label>
          <input
            id="qr-nickname"
            type="text"
            required
            maxLength={20}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="수업에서 사용할 이름 또는 닉네임"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="flex justify-center gap-2">
          {["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#ec4899"].map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`아바타 색상 ${c}`}
              onClick={() => setAvatarColor(c)}
              className={`h-6 w-6 rounded-full ring-offset-2 ${
                avatarColor === c ? "ring-2 ring-slate-900" : ""
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-emerald-700 py-3 text-sm font-extrabold text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {loading ? "입장 중..." : "핀플레이 시작하기"}
        </button>
      </form>
    </main>
  );
}
