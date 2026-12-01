"use client";

import { useEffect } from "react";

export default function PWAInstaller() {
  useEffect(() => {
    // 기존 Service Worker가 있다면 제거
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((registration) => {
          registration.unregister();
        });
      });
    }

    const suppressInstallPrompt = (event: Event) => event.preventDefault();
    window.addEventListener("beforeinstallprompt", suppressInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", suppressInstallPrompt);
  }, []);

  return null;
}
