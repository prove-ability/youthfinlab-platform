"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// The document root survives App Router navigation and contains the game dialogs.
// Fullscreen is optional. The same layout also works in an embedded browser.
export function requestCampusFullscreen() {
  const root = document.documentElement;
  if (
    document.fullscreenElement ||
    !document.fullscreenEnabled ||
    !root.requestFullscreen
  )
    return;
  if (navigator.userActivation && !navigator.userActivation.isActive) return;
  root.dataset.fpFullscreen = "requested";
  try {
    void root
      .requestFullscreen()
      .then(() => {
        // The user may have left the campus while the browser was switching.
        if (!root.dataset.fpFullscreen && document.fullscreenElement === root) {
          void document.exitFullscreen().catch(() => {});
        }
      })
      .catch(() => {
        delete root.dataset.fpFullscreen;
      });
  } catch {
    delete root.dataset.fpFullscreen;
  }
}

function leaveCampusFullscreen() {
  const root = document.documentElement;
  if (!root.dataset.fpFullscreen) return;
  delete root.dataset.fpFullscreen;
  if (document.fullscreenElement === root) {
    void document.exitFullscreen().catch(() => {});
  }
}

export function useCampusScreen(initial = false) {
  const [immersive, setImmersive] = useState(initial);
  const active = useRef(false);
  const enter = useCallback(() => {
    setImmersive(true);
    requestCampusFullscreen();
  }, []);
  const exit = useCallback(() => {
    setImmersive(false);
    leaveCampusFullscreen();
  }, []);

  useEffect(() => {
    if (!immersive) return;
    active.current = true;
    const root = document.documentElement;
    const oldOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    const onChange = () => {
      if (!document.fullscreenElement) {
        delete root.dataset.fpFullscreen;
        setImmersive(false);
      }
    };
    const onEscape = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        document.querySelector("dialog[open]")
      )
        return;
      exit();
    };
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("keydown", onEscape);
    return () => {
      root.style.overflow = oldOverflow;
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("keydown", onEscape);
      // Release native fullscreen on history navigation, including SPA routes.
      // Strict Mode can immediately reattach the same effect during development.
      active.current = false;
      queueMicrotask(() => {
        if (!active.current) leaveCampusFullscreen();
      });
    };
  }, [immersive, exit]);
  return { immersive, enter, exit };
}
