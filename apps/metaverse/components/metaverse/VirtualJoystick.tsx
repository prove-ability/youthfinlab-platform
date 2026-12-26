"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";

interface VirtualJoystickProps {
  onDirectionChange: (dx: number, dy: number) => void;
  onAction: () => void;
  actionLabel?: string | null;
}

/**
 * 학교 태블릿·모바일 터치 환경을 위한 가상 방향 패드 & 상호작용 버튼.
 */
export function VirtualJoystick({
  onDirectionChange,
  onAction,
  actionLabel,
}: VirtualJoystickProps) {
  const bindDir = (dx: number, dy: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onDirectionChange(dx, dy);
    },
    onPointerUp: () => onDirectionChange(0, 0),
    onPointerLeave: () => onDirectionChange(0, 0),
    onPointerCancel: () => onDirectionChange(0, 0),
  });

  const btnCls =
    "flex h-11 w-11 items-center justify-center rounded-xl bg-white/90 text-slate-800 shadow-md ring-1 ring-slate-900/10 active:scale-95 active:bg-emerald-100 touch-none select-none";

  return (
    <div className="flex items-end justify-between gap-4 sm:hidden px-2 pt-2">
      <div className="grid grid-cols-3 gap-1.5">
        <div />
        <button type="button" aria-label="위로 이동" className={btnCls} {...bindDir(0, -1)}>
          <ArrowUp className="h-5 w-5" />
        </button>
        <div />
        <button type="button" aria-label="왼쪽 이동" className={btnCls} {...bindDir(-1, 0)}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button type="button" aria-label="아래로 이동" className={btnCls} {...bindDir(0, 1)}>
          <ArrowDown className="h-5 w-5" />
        </button>
        <button type="button" aria-label="오른쪽 이동" className={btnCls} {...bindDir(1, 0)}>
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>

      <button
        type="button"
        onClick={onAction}
        disabled={!actionLabel}
        className="flex h-14 min-w-28 items-center justify-center rounded-2xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-lg transition-transform active:scale-95 disabled:bg-slate-300 disabled:text-slate-500"
      >
        {actionLabel ?? "구역으로 이동"}
      </button>
    </div>
  );
}
