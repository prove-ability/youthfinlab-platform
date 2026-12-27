"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";

interface VirtualJoystickProps {
  onDirectionChange: (dx: number, dy: number) => void;
  onAction: () => void;
  actionLabel?: string | null;
  forceVisible?: boolean;
}

/**
 * 학교 태블릿(iPad/갤럭시탭/터치 크롬북)·모바일 환경을 위한 가상 방향 패드 & 상호작용 버튼.
 * Modern Web Guidance(form-factor-adaptation): pointer: coarse 기기에서 자동 노출되며 48x48px 터치 타깃을 보장합니다.
 */
export function VirtualJoystick({
  onDirectionChange,
  onAction,
  actionLabel,
  forceVisible = false,
}: VirtualJoystickProps) {
  const bindDir = (dx: number, dy: number) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      onDirectionChange(dx, dy);
    },
    onPointerUp: () => onDirectionChange(0, 0),
    onPointerCancel: () => onDirectionChange(0, 0),
    onLostPointerCapture: () => onDirectionChange(0, 0),
  });

  const btnCls =
    "flex h-12 w-12 items-center justify-center rounded-2xl bg-white/95 text-slate-800 shadow-md ring-1 ring-slate-900/10 active:scale-95 active:bg-emerald-100 touch-none select-none";

  const visibilityCls = forceVisible
    ? "flex"
    : "flex sm:hidden [@media(pointer:coarse)]:flex";

  return (
    <div
      className={`${visibilityCls} items-end justify-between gap-4 px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom,0px))]`}
    >
      <div
        className="grid grid-cols-3 gap-1.5"
        role="group"
        aria-label="캐릭터 이동 방향 패드"
      >
        <div />
        <button
          type="button"
          aria-label="위로 이동"
          className={btnCls}
          {...bindDir(0, -1)}
        >
          <ArrowUp className="h-5 w-5" aria-hidden="true" />
        </button>
        <div />
        <button
          type="button"
          aria-label="왼쪽 이동"
          className={btnCls}
          {...bindDir(-1, 0)}
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="아래로 이동"
          className={btnCls}
          {...bindDir(0, 1)}
        >
          <ArrowDown className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="오른쪽 이동"
          className={btnCls}
          {...bindDir(1, 0)}
        >
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        onClick={onAction}
        disabled={!actionLabel}
        className="flex min-h-14 min-w-32 items-center justify-center rounded-2xl bg-emerald-600 px-5 text-sm font-bold text-white shadow-lg transition-transform active:scale-95 disabled:bg-slate-300 disabled:text-slate-500 touch-none select-none"
      >
        {actionLabel ?? "구역으로 이동"}
      </button>
    </div>
  );
}
