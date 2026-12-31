import Link from "next/link";
import { Button } from "@repo/ui";
import { MonitorPlay, QrCode } from "lucide-react";
import type { Class } from "@/types";

type Course = Pick<Class, "id" | "programType" | "status" | "loginMethod" | "code">;

export function ClassDetailActions({ course, onShowQR }: { course: Course; onShowQR: () => void }) {
  const showLive = course.programType === "metaverse" && course.status === "active"
    && !["", "OPEN"].includes(course.code.trim().toUpperCase());
  const showQR = course.loginMethod === "qr";
  if (!showLive && !showQR) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {showLive && (
        <Link
          href={`/protected/metaverse/${course.id}/live`}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
        >
          <MonitorPlay className="size-5" aria-hidden="true" />
          실시간 현황판 · OX 진행
        </Link>
      )}
      {showQR && (
        <Button
          onClick={onShowQR}
          className="flex min-h-11 items-center space-x-2 bg-blue-600 hover:bg-blue-700"
        >
          <QrCode className="size-5" aria-hidden="true" />
          <span>QR 코드 표시</span>
        </Button>
      )}
    </div>
  );
}
