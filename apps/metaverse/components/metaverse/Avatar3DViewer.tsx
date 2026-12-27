"use client";

import { useEffect, useRef, useState } from "react";
import type { EquippedCosmetics } from "@repo/utils/metaverse";
import {
  addStudioLights3D,
  animateCharacter3D,
  createCharacter3D,
} from "@/lib/character-3d";
import { AvatarPreview } from "./AvatarPreview";

interface Avatar3DViewerProps {
  color: string;
  equipped?: EquippedCosmetics;
  size?: number;
  className?: string;
  interactive?: boolean;
}

/**
 * 실시간 3D 매트 클레이 캐릭터 스튜디오 뷰어 (Three.js WebGL).
 * - 고해상도 스타일라이즈드 얼굴 텍스처 + 조각 3D 헤어·의상·모자·반려 펫을 지원합니다.
 * - 드래그로 360도 회전, 마우스 호버로 시선 추적이 가능합니다.
 */
export function Avatar3DViewer({
  color,
  equipped = {},
  size = 210,
  className = "",
  interactive = true,
}: Avatar3DViewerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [webglReady, setWebglReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const hair = equipped.hair ?? "hair-bob";
  const hairColor = equipped.hairColor ?? "#3B2822";
  const outfit = equipped.outfit ?? "outfit-uniform";
  const hat = equipped.hat ?? "";
  const eyewear = equipped.eyewear ?? "";
  const pet = equipped.pet ?? "";

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let cleanup: (() => void) | undefined;

    (async () => {
      const THREE = await import("three");
      if (disposed || !hostRef.current) return;

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        });
      } catch {
        setWebglFailed(true);
        return;
      }

      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
      camera.position.set(0, 0.34, 5.25);
      camera.lookAt(0, 0.14, 0);

      addStudioLights3D(THREE, scene);

      const rig = createCharacter3D(THREE, {
        color,
        equipped: {
          hair,
          hairColor,
          outfit,
          ...(hat ? { hat } : {}),
          ...(eyewear ? { eyewear } : {}),
          ...(pet ? { pet } : {}),
        },
      });
      scene.add(rig.root);

      hostRef.current.appendChild(renderer.domElement);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";

      const resize = () => {
        const w = host.clientWidth || size;
        const h = host.clientHeight || size;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);

      let dragRotY = -0.14;
      let targetRotY = -0.14;
      let hoverX = 0;
      let hoverY = 0;
      let dragging = false;
      let lastPointerX = 0;

      const onPointerDown = (e: PointerEvent) => {
        if (!interactive) return;
        dragging = true;
        lastPointerX = e.clientX;
        host.setPointerCapture(e.pointerId);
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!interactive) return;
        const rect = host.getBoundingClientRect();
        if (dragging) {
          const dx = e.clientX - lastPointerX;
          lastPointerX = e.clientX;
          targetRotY += dx * 0.015;
        } else {
          hoverX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          hoverY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        }
      };
      const onPointerUp = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        if (host.hasPointerCapture(e.pointerId)) {
          host.releasePointerCapture(e.pointerId);
        }
      };
      const onPointerLeave = () => {
        hoverX = 0;
        hoverY = 0;
      };

      host.addEventListener("pointerdown", onPointerDown);
      host.addEventListener("pointermove", onPointerMove);
      host.addEventListener("pointerup", onPointerUp);
      host.addEventListener("pointerleave", onPointerLeave);

      let raf = 0;
      const start = performance.now();
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      const renderFrame = (now: number) => {
        if (disposed) return;
        const t = reduceMotion ? 0 : (now - start) / 1000;
        dragRotY += (targetRotY - dragRotY) * 0.1;

        animateCharacter3D(rig, {
          timeSec: t,
          facingY: dragRotY + hoverX * 0.22,
          hoverX,
          hoverY,
        });

        renderer.render(scene, camera);
        if (!reduceMotion) {
          raf = requestAnimationFrame(renderFrame);
        }
      };

      setWebglReady(true);
      raf = requestAnimationFrame(renderFrame);

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        host.removeEventListener("pointerdown", onPointerDown);
        host.removeEventListener("pointermove", onPointerMove);
        host.removeEventListener("pointerup", onPointerUp);
        host.removeEventListener("pointerleave", onPointerLeave);
        rig.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [color, hair, hairColor, outfit, hat, eyewear, pet, size, interactive]);

  if (webglFailed) {
    return (
      <div
        className={`flex items-center justify-center ${className}`}
        style={{ width: size, height: size }}
      >
        <AvatarPreview color={color} equipped={equipped} size={size * 0.85} />
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      style={{ width: size, height: size }}
      className={`relative select-none touch-none ${
        interactive ? "cursor-grab active:cursor-grabbing" : ""
      } ${className}`}
      aria-label="3D 캐릭터 미리보기 (드래그하여 회전)"
    >
      {!webglReady && (
        <div className="absolute inset-0 flex items-center justify-center">
          <AvatarPreview color={color} equipped={equipped} size={size * 0.8} />
        </div>
      )}
    </div>
  );
}
