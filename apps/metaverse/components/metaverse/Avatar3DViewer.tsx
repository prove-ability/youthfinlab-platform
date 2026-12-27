"use client";

import { useEffect, useRef, useState } from "react";
import type { EquippedCosmetics } from "@repo/utils/metaverse";
import {
  applyStudioLighting3D,
  frameCharacter,
  getCharacterThumbnailCacheKey,
  loadThreeCharacterDeps,
  updateCharacterRig3D,
  type Character3DRig,
} from "@/lib/character-3d";
import { AvatarPreview } from "./AvatarPreview";

interface Avatar3DViewerProps {
  color: string;
  equipped?: EquippedCosmetics;
  size?: number;
  className?: string;
  interactive?: boolean;
  paused?: boolean;
  closeUp?: boolean;
}

type Style = { color: string; equipped: EquippedCosmetics };

function createStudio(
  deps: Awaited<ReturnType<typeof loadThreeCharacterDeps>>,
  host: HTMLDivElement,
  interactive: boolean,
  onFailure: () => void,
) {
  const { THREE } = deps;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setClearColor(0, 0);
  canvas.style.cssText = "display:block;width:100%;height:100%";
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
  const disposeLighting = applyStudioLighting3D(deps, renderer, scene, true);
  host.appendChild(canvas);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let visible = true;
  let paused = false;
  let closeUp = false;
  let rig: Character3DRig | undefined;
  let style: Style;
  let styleKey: string | undefined;
  let width = 0;
  let height = 0;
  let rotation = -0.23;
  let target = rotation;
  let hover = 0;
  let pointer: number | undefined;
  let lastX = 0;
  let distance = 0;
  let emoteUntil = 0;
  let frame = 0;
  let elapsed = 0;
  let last = performance.now();

  const draw = (now: number) => {
    frame = 0;
    if (!rig || paused || !visible || document.hidden) return;
    const dt = motion.matches ? 0 : Math.min(0.05, Math.max(0, (now - last) / 1000));
    elapsed += dt;
    last = now;
    rotation = motion.matches ? target : rotation + (target - rotation) * (1 - Math.exp(-15 * dt));
    updateCharacterRig3D(rig, {
      dt,
      timeSec: elapsed,
      facingY: rotation + (motion.matches ? 0 : hover),
      emoting: !motion.matches && now < emoteUntil,
    });
    try {
      renderer.render(scene, camera);
    } catch {
      onFailure();
      return;
    }
    if (!motion.matches) frame = requestAnimationFrame(draw);
  };
  const invalidate = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = visible && !paused && !document.hidden ? requestAnimationFrame(draw) : 0;
  };
  const reframe = () => {
    if (!rig) return;
    frameCharacter(camera, rig, style.equipped, false, closeUp);
    rig.petGroup.visible = !closeUp;
    invalidate();
  };
  // Outfit and zoom changes only move the camera. Resize the multisampled
  // drawing buffer once per actual size change, preserving supersampling.
  const resize = () => {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    width = w;
    height = h;
    renderer.setDrawingBufferSize(w, h, Math.min(2, 768 / Math.max(w, h)));
    camera.aspect = w / h;
    reframe();
  };
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    invalidate();
  });
  visibilityObserver.observe(host);
  const events = new AbortController();
  const opts = { signal: events.signal };
  motion.addEventListener("change", invalidate, opts);
  document.addEventListener("visibilitychange", invalidate, opts);
  canvas.addEventListener("webglcontextlost", onFailure, opts);
  if (interactive) {
    host.addEventListener(
      "pointerdown",
      (e) => {
        if (!e.isPrimary || e.button !== 0) return;
        pointer = e.pointerId;
        distance = 0;
        hover = 0;
        lastX = e.clientX;
        host.setPointerCapture(pointer);
      },
      opts,
    );
    host.addEventListener(
      "pointermove",
      (e) => {
        if (pointer === e.pointerId) {
          const dx = e.clientX - lastX;
          distance += Math.abs(dx);
          lastX = e.clientX;
          target += dx * 0.016;
          if (motion.matches) invalidate();
        } else if (e.pointerType === "mouse") {
          const rect = host.getBoundingClientRect();
          hover = ((e.clientX - rect.left) / rect.width - 0.5) * 0.38;
        }
      },
      opts,
    );
    host.addEventListener(
      "pointerup",
      (e) => {
        if (pointer !== e.pointerId) return;
        if (distance < 6) emoteUntil = performance.now() + 760;
        pointer = undefined;
      },
      opts,
    );
    host.addEventListener(
      "lostpointercapture",
      () => {
        pointer = undefined;
      },
      opts,
    );
    host.addEventListener(
      "pointerleave",
      () => {
        hover = 0;
      },
      opts,
    );
    host.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight")
          target += e.key === "ArrowRight" ? 0.36 : -0.36;
        else if (e.key === "Enter" || e.key === " ") emoteUntil = performance.now() + 760;
        else return;
        e.preventDefault();
        invalidate();
      },
      opts,
    );
  }
  return {
    setCloseUp(value: boolean) {
      if (closeUp === value) return;
      closeUp = value;
      reframe();
    },
    setPaused(value: boolean) {
      paused = value;
      invalidate();
    },
    show(next: Style) {
      const key = getCharacterThumbnailCacheKey(next.color, next.equipped);
      if (styleKey === key) return;
      const newRig = deps.buildAvatar({ ...next, display: true });
      const previous = rig;
      style = next;
      styleKey = key;
      rig = newRig;
      if (previous) {
        scene.remove(previous.root);
        // Let Three reuse matching shaders before disposing the materials
        // that hold their last references. Only the new mesh is drawn.
        try {
          renderer.compile(rig.root, camera, scene);
        } finally {
          previous.dispose();
        }
      }
      scene.add(rig.root);
      reframe();
    },
    dispose() {
      cancelAnimationFrame(frame);
      events.abort();
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      rig?.dispose();
      disposeLighting();
      renderer.dispose();
      canvas.remove();
    },
  };
}

export function Avatar3DViewer({
  color,
  equipped = {},
  size = 210,
  className = "",
  interactive = true,
  paused = false,
  closeUp = false,
}: Avatar3DViewerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const studio = useRef<ReturnType<typeof createStudio>>(null);
  const pending = useRef<Style>({ color, equipped });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const { character, hair, outfit, hat, eyewear, pet, appearance } = equipped;

  useEffect(() => {
    const next = { color, equipped: { character, hair, outfit, hat, eyewear, pet, appearance } };
    pending.current = next;
    try {
      studio.current?.show(next);
    } catch {
      setFailed(true);
    }
  }, [color, character, hair, outfit, hat, eyewear, pet, appearance]);

  useEffect(() => {
    studio.current?.setCloseUp(closeUp);
    studio.current?.setPaused(paused);
  }, [paused, closeUp, ready]);

  // Preserve the camera, lighting, drag angle and WebGL context across style changes.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || failed) return;
    let disposed = false;
    const fallback = () => {
      if (!disposed) setFailed(true);
    };
    void loadThreeCharacterDeps()
      .then((deps) => {
        if (disposed) return;
        const controller = createStudio(deps, host, interactive, fallback);
        if (!controller) return fallback();
        studio.current = controller;
        controller.show(pending.current);
        setReady(true);
      })
      .catch(fallback);
    return () => {
      disposed = true;
      studio.current?.dispose();
      studio.current = null;
    };
  }, [interactive, failed]);

  const dimensions = { width: size, maxWidth: "100%", aspectRatio: "1" };
  if (failed)
    return (
      <div
        style={dimensions}
        className={`flex items-center justify-center overflow-hidden rounded-2xl ${className}`}
      >
        <AvatarPreview
          color={color}
          equipped={equipped}
          size={size * 0.85}
          className={
            closeUp
              ? "max-h-full max-w-full origin-[50%_35%] scale-[1.65]"
              : "max-h-full max-w-full"
          }
        />
      </div>
    );

  return (
    <div
      ref={hostRef}
      style={dimensions}
      className={`relative select-none touch-pan-y rounded-2xl ${interactive ? "cursor-grab active:cursor-grabbing" : ""} ${className}`}
      tabIndex={interactive ? 0 : undefined}
      role={interactive ? "button" : "img"}
      aria-label={
        interactive
          ? "3D 캐릭터 미리보기 (드래그 또는 좌우 방향키로 회전, 클릭 또는 Enter로 인사)"
          : "3D 캐릭터 미리보기"
      }
    >
      {!ready && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
          <div className="h-14 w-14 motion-safe:animate-pulse rounded-full bg-[#1C8254]/12" />
          <span className="text-[11px] font-medium text-[#6B7280]">3D 모델 불러오는 중...</span>
        </div>
      )}
    </div>
  );
}
