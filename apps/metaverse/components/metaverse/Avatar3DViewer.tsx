"use client";

import { useEffect, useRef, useState } from "react";
import type { EquippedCosmetics } from "@repo/utils/metaverse";
import {
  applyStudioLighting3D,
  createCharacterRig3D,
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
}

/**
 * CC0 Kenney Mini Characters 2.0 리깅 GLTF 기반 실시간 3D 스튜디오 뷰어.
 * - RoomEnvironment IBL 스튜디오 조명 + 실제 스켈레탈 idle/emote 애니메이션
 * - 드래그로 360도 회전, 클릭으로 인사(emote) 모션 재생
 * - 캠퍼스 맵(TownCanvas)의 3D 캐릭터와 100% 동일한 모델·액세서리를 공유합니다.
 */
export function Avatar3DViewer({
  color,
  equipped = {},
  size = 210,
  className = "",
  interactive = true,
}: Avatar3DViewerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [modelReady, setModelReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const character = equipped.character ?? "";
  const hair = equipped.hair ?? "";
  const hairColor = equipped.hairColor ?? "";
  const outfit = equipped.outfit ?? "";
  const hat = equipped.hat ?? "";
  const eyewear = equipped.eyewear ?? "";
  const pet = equipped.pet ?? "";

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let cleanup: (() => void) | undefined;
    setModelReady(false);

    (async () => {
      const deps = await loadThreeCharacterDeps();
      if (disposed || !hostRef.current) return;

      const { THREE } = deps;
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
      const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 24);
      camera.position.set(0.18, 0.56, 2.22);
      camera.lookAt(0, 0.4, 0);

      const disposeLighting = applyStudioLighting3D(deps, renderer, scene);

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

      let rig: Character3DRig | null = null;
      try {
        rig = await createCharacterRig3D({
          color,
          equipped: {
            ...(character ? { character } : {}),
            ...(hair ? { hair } : {}),
            ...(hairColor ? { hairColor } : {}),
            ...(outfit ? { outfit } : {}),
            ...(hat ? { hat } : {}),
            ...(eyewear ? { eyewear } : {}),
            ...(pet ? { pet } : {}),
          },
        });
      } catch {
        if (!disposed) {
          setWebglFailed(true);
        }
        ro.disconnect();
        disposeLighting();
        renderer.dispose();
        renderer.domElement.remove();
        return;
      }

      if (disposed) {
        rig.dispose();
        ro.disconnect();
        disposeLighting();
        renderer.dispose();
        renderer.domElement.remove();
        return;
      }

      scene.add(rig.root);

      let dragRotY = -0.22;
      let targetRotY = -0.22;
      let hoverX = 0;
      let dragging = false;
      let draggedDistance = 0;
      let lastPointerX = 0;
      let emoteUntil = 0;

      const onPointerDown = (e: PointerEvent) => {
        if (!interactive) return;
        dragging = true;
        draggedDistance = 0;
        lastPointerX = e.clientX;
        host.setPointerCapture(e.pointerId);
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!interactive) return;
        const rect = host.getBoundingClientRect();
        if (dragging) {
          const dx = e.clientX - lastPointerX;
          lastPointerX = e.clientX;
          draggedDistance += Math.abs(dx);
          targetRotY += dx * 0.015;
        } else {
          hoverX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        }
      };
      const onPointerUp = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        if (host.hasPointerCapture(e.pointerId)) {
          host.releasePointerCapture(e.pointerId);
        }
        // 드래그 없이 탭/클릭하면 인사 애니메이션 재생
        if (draggedDistance < 6) {
          emoteUntil = performance.now() + 950;
        }
      };
      const onPointerLeave = () => {
        hoverX = 0;
      };

      host.addEventListener("pointerdown", onPointerDown);
      host.addEventListener("pointermove", onPointerMove);
      host.addEventListener("pointerup", onPointerUp);
      host.addEventListener("pointerleave", onPointerLeave);

      let raf = 0;
      let lastNow = performance.now();
      const start = lastNow;
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      const renderFrame = (now: number) => {
        if (disposed || !rig) return;
        const dt = reduceMotion ? 0 : Math.min(0.05, (now - lastNow) / 1000);
        lastNow = now;
        const t = reduceMotion ? 0 : (now - start) / 1000;
        dragRotY += (targetRotY - dragRotY) * 0.12;

        updateCharacterRig3D(rig, {
          dt,
          timeSec: t,
          facingY: dragRotY + hoverX * 0.24,
          emoting: now < emoteUntil,
        });

        renderer.render(scene, camera);
        if (!reduceMotion) {
          raf = requestAnimationFrame(renderFrame);
        }
      };

      setModelReady(true);
      raf = requestAnimationFrame(renderFrame);

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        host.removeEventListener("pointerdown", onPointerDown);
        host.removeEventListener("pointermove", onPointerMove);
        host.removeEventListener("pointerup", onPointerUp);
        host.removeEventListener("pointerleave", onPointerLeave);
        rig?.dispose();
        disposeLighting();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [
    color,
    character,
    hair,
    hairColor,
    outfit,
    hat,
    eyewear,
    pet,
    size,
    interactive,
  ]);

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
      aria-label="3D 캐릭터 미리보기 (드래그하여 회전, 클릭하여 인사)"
    >
      {!modelReady && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
          <div className="h-14 w-14 animate-pulse rounded-full bg-[#1C8254]/12" />
          <span className="text-[11px] font-medium text-[#6B7280]">
            3D 모델 불러오는 중...
          </span>
        </div>
      )}
    </div>
  );
}
