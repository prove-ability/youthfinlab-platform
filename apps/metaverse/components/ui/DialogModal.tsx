"use client";

import { useEffect, useId, useRef, type DialogHTMLAttributes, type ReactNode } from "react";
import { X } from "lucide-react";
import styles from "./DialogModal.module.css";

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
  footer?: ReactNode;
  flush?: boolean;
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
  footer,
  flush = false,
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
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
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
      className={`${styles.dialog} ${maxWidthClass}`}
    >
      <div className={styles.heading}>
        {icon && (
          <div className={styles.icon} aria-hidden="true">
            {icon}
          </div>
        )}
        <div className={styles.title}>
          <h1 id={titleId}>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="창 닫기"
          className={styles.close}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.body} data-flush={flush || undefined}>
        {children}
      </div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </dialog>
  );
}
