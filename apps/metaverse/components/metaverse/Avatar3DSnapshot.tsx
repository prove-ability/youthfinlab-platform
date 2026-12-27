"use client";

import { useEffect, useState } from "react";
import type { EquippedCosmetics } from "@repo/utils/metaverse";
import {
  getCachedCharacterThumbnail,
  renderCharacterThumbnail3D,
} from "@/lib/character-3d";
import { AvatarPreview } from "./AvatarPreview";

interface Avatar3DSnapshotProps {
  color: string;
  equipped?: EquippedCosmetics;
  size?: number;
  className?: string;
  alt?: string;
}

/**
 * 단일 공유 WebGL 오프스크린 렌더러로 생성한 실제 3D Kenney 캐릭터 포트레이트 이미지.
 * 아바타 꾸미기 카드·좌측 하단 HUD 버튼 등에서 WebGL 컨텍스트 한도 걱정 없이 3D 캐릭터를 일관되게 표시합니다.
 */
export function Avatar3DSnapshot({
  color,
  equipped = {},
  size = 52,
  className = "",
  alt = "3D 캐릭터 미리보기",
}: Avatar3DSnapshotProps) {
  const character = equipped.character;
  const hair = equipped.hair;
  const outfit = equipped.outfit;
  const hat = equipped.hat;
  const eyewear = equipped.eyewear;
  const pet = equipped.pet;

  const [src, setSrc] = useState<string | null>(() =>
    getCachedCharacterThumbnail(color, {
      character,
      hair,
      outfit,
      hat,
      eyewear,
      pet,
    }),
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const eq: EquippedCosmetics = {
      character,
      hair,
      outfit,
      hat,
      eyewear,
      pet,
    };
    const cached = getCachedCharacterThumbnail(color, eq);
    if (cached) {
      setSrc(cached);
      setFailed(false);
      return;
    }

    void renderCharacterThumbnail3D(color, eq).then((url) => {
      if (cancelled) return;
      if (url) {
        setSrc(url);
        setFailed(false);
      } else {
        setFailed(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [color, character, hair, outfit, hat, eyewear, pet]);

  if (failed) {
    return (
      <AvatarPreview
        color={color}
        equipped={equipped}
        size={size}
        className={className}
      />
    );
  }

  if (!src) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`shrink-0 animate-pulse rounded-full bg-[#E5E7EB]/70 ${className}`}
        aria-hidden="true"
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      style={{ width: size, height: size }}
      className={`shrink-0 object-contain select-none ${className}`}
    />
  );
}
