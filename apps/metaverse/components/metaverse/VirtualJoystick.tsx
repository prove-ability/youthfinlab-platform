"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { type CampusPad, padDirectionAt, type PadDirection } from "../../lib/campus-pad";

interface VirtualJoystickProps {
  pad: CampusPad;
  immersive: boolean;
  disabled: boolean;
  onAction: () => void;
  actionLabel?: string | null;
  forceVisible?: boolean;
}

/**
 * 학교 태블릿(iPad/갤럭시탭/터치 크롬북)·모바일 환경을 위한 가상 방향 패드 & 상호작용 버튼.
 * Modern Web Guidance(form-factor-adaptation): pointer: coarse 기기에서 자동 노출되며 48x48px 터치 타깃을 보장합니다.
 */
export function VirtualJoystick({
  pad,
  immersive,
  disabled,
  onAction,
  actionLabel,
  forceVisible = false,
}: VirtualJoystickProps) {
  const [active, setActive] = useState({ dx: 0, dy: 0 });
  const keyTimer = useRef<number | undefined>(undefined);

  function publish(next: { dx: number; dy: number } | undefined) {
    if (!next) return;
    setActive(next);
  }

  const stop = useEffectEvent(() => {
    window.clearTimeout(keyTimer.current);
    publish(pad.clear());
  });

  useEffect(() => {
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
      stop();
    };
  }, [forceVisible, immersive, disabled]);

  const cancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    publish(pad.update(e.pointerId));
  };

  const bindDir = (direction: PadDirection, pressed: boolean) => ({
    "data-active": pressed,
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (disabled || e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      publish(pad.update(e.pointerId, direction));
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!pad.has(e.pointerId)) return;
      const grid = e.currentTarget.parentElement;
      if (!grid) return;
      const next = padDirectionAt(grid.getBoundingClientRect(), e.clientX, e.clientY);
      publish(pad.update(e.pointerId, next));
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => publish(pad.release(e.pointerId)),
    onPointerCancel: cancel,
    onLostPointerCapture: cancel,
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      // Keyboard and screen-reader activation has no pointer hold/release pair.
      if (disabled || e.detail !== 0) return;
      window.clearTimeout(keyTimer.current);
      publish(pad.update("keyboard", direction));
      keyTimer.current = window.setTimeout(() => publish(pad.update("keyboard")), 160);
    },
  });

  const btnCls =
    "flex h-12 w-12 items-center justify-center rounded-2xl bg-white/95 text-slate-800 shadow-md ring-1 ring-slate-900/10 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 data-[active=true]:bg-emerald-700 data-[active=true]:text-white data-[active=true]:shadow-inner touch-none select-none [-webkit-user-select:none]";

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
          {...bindDir("up", active.dy < 0)}
        >
          <ArrowUp className="h-5 w-5" aria-hidden="true" />
        </button>
        <div />
        <button
          type="button"
          aria-label="왼쪽 이동"
          className={btnCls}
          {...bindDir("left", active.dx < 0)}
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="아래로 이동"
          className={btnCls}
          {...bindDir("down", active.dy > 0)}
        >
          <ArrowDown className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="오른쪽 이동"
          className={btnCls}
          {...bindDir("right", active.dx > 0)}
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
