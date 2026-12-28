"use client";

import {
  useEffect,
  useId,
  useRef,
  type DialogHTMLAttributes,
  type ReactNode,
} from "react";
import { X } from "lucide-react";

type DialogPropsWithClosedBy = DialogHTMLAttributes<HTMLDialogElement> & {
  closedby?: "any" | "closerequest" | "none";
};

interface DialogModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  maxWidthClass?: string;
  allowLightDismiss?: boolean;
  children: ReactNode;
}

/**
 * 네이티브 <dialog> 기반 재사용 모달 컴포넌트.
 * - showModal(), closedby="any", Safari pointerdown/pointerup 폴백, overscroll-behavior 적용.
 */
export function DialogModal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  maxWidthClass = "max-w-2xl",
  allowLightDismiss = true,
  children,
}: DialogModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari 등 closedby 미지원 브라우저용 라이트 디스미스 폴백
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !allowLightDismiss) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [allowLightDismiss]);

  const handleNativeClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = "";
    }
    onClose();
  };

  const closedByProps: DialogPropsWithClosedBy = {
    closedby: allowLightDismiss ? "any" : "closerequest",
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleNativeClose}
      {...closedByProps}
      className={`m-auto w-[calc(100%-1.5rem)] ${maxWidthClass} max-h-[88dvh] overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl open:flex open:flex-col`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          {icon && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-xl shadow-sm ring-1 ring-slate-200/70">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <h1 id={titleId} className="break-keep text-lg font-bold text-slate-900 [overflow-wrap:anywhere]">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="창 닫기"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-all hover:bg-slate-200 hover:text-slate-900 active:scale-95"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="overflow-y-auto px-5 py-4">{children}</div>
    </dialog>
  );
}
