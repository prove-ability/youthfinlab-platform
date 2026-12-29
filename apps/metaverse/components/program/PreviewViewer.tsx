"use client";

import { Maximize, RotateCw, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./ProgramShowcase.module.css";

export function PreviewViewer({ children }: { children: ReactNode }) {
  const inline = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const viewer = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const [rotated, setRotated] = useState(false);

  useEffect(() => {
    const modal = dialog.current!;
    const panel = viewer.current!;
    function onFullscreenChange() {
      if (modal.open && !document.fullscreenElement) modal.close();
    }
    panel.addEventListener("fullscreenchange", onFullscreenChange);
    return () => panel.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  function moveFrame(parent: HTMLDivElement & { moveBefore?: (node: Node, before: Node | null) => void }) {
    const content = frame.current!;
    if (typeof parent.moveBefore === "function") parent.moveBefore(content, null);
    else parent.append(content);
    content.querySelector("video")?.dispatchEvent(new Event("finplay:reframe"));
  }

  function expand() {
    const modal = dialog.current!;
    const panel = viewer.current!;
    if (modal.open) return;
    modal.showModal();
    // Keep the same decoder, playback position, and live OX overlay on both surfaces.
    // React owns the frame contents. The empty slot only hosts the frame while open.
    moveFrame(slot.current!);
    if (document.fullscreenEnabled && panel.requestFullscreen) {
      // On iPhone and embedded browsers the modal already fills the available viewport.
      void panel.requestFullscreen().catch(() => {});
    }
  }

  function close() {
    const modal = dialog.current;
    if (document.fullscreenElement === viewer.current) {
      void document.exitFullscreen().catch(() => modal?.close());
    } else {
      modal?.close();
    }
  }

  function restore() {
    if (document.fullscreenElement === viewer.current) void document.exitFullscreen().catch(() => {});
    moveFrame(inline.current!);
    setRotated(false);
    requestAnimationFrame(() => {
      if (!dialog.current?.open) launcher.current?.focus({ preventScroll: true });
    });
  }

  return (
    <div className={styles.viewerHost}>
      <div ref={inline} className={styles.inline}>
        <div ref={frame} className={styles.frame}>
          {children}
        </div>
      </div>
      <button
        type="button"
        ref={launcher}
        className={styles.expand}
        onClick={expand}
        aria-label="전체 화면으로 보기"
        aria-haspopup="dialog"
      >
        <Maximize aria-hidden="true" />
      </button>
      <dialog ref={dialog} className={styles.modal} aria-label="플레이 미리보기 전체 화면" onClose={restore}>
        <div ref={viewer} className={styles.viewer} data-rotated={rotated}>
          <button type="button" className={styles.close} aria-label="전체 화면 닫기" onClick={close}>
            <X aria-hidden="true" />
          </button>
          <div ref={slot} className={styles.slot} />
          <button type="button" className={styles.rotate} onClick={() => setRotated((prev) => !prev)}>
            <RotateCw aria-hidden="true" />
            {rotated ? "원래 방향으로 보기" : "가로로 크게 보기"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
