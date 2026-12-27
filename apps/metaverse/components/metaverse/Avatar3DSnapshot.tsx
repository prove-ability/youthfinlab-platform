"use client";

import { useEffect, useState } from "react";
import type { EquippedCosmetics } from "@repo/utils/metaverse";
import {
  getCachedCharacterThumbnail,
  renderCharacterThumbnail3D,
  type ThumbnailFocus,
} from "@/lib/character-3d";
import { AvatarPreview } from "./AvatarPreview";

interface Avatar3DSnapshotProps {
  color: string;
  equipped?: EquippedCosmetics;
  size?: number;
  className?: string;
  alt?: string;
  focus?: ThumbnailFocus;
}

/**
 * 단일 공유 WebGL 오프스크린 렌더러로 생성한 실제 3D 캐릭터 포트레이트 이미지.
 * 아바타 꾸미기 카드·좌측 하단 HUD 버튼 등에서 WebGL 컨텍스트 한도 걱정 없이 3D 캐릭터를 일관되게 표시합니다.
 */
export function Avatar3DSnapshot({
  color,
  equipped = {},
  size = 52,
  className = "",
  alt = "3D 캐릭터 미리보기",
  focus,
}: Avatar3DSnapshotProps) {
  const { character, hair, outfit, hat, eyewear, pet, appearance } = equipped;
  const [src, setSrc] = useState<string | null>(() =>
    getCachedCharacterThumbnail(color, equipped, focus),
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    const eq: EquippedCosmetics = {
      character,
      appearance,
      hair,
      outfit,
      hat,
      eyewear,
      pet,
    };
    const cached = getCachedCharacterThumbnail(color, eq, focus);
    if (cached) {
      setSrc(cached);
      setFailed(false);
      return;
    }

    setFailed(false);
    setSrc(null);
    void renderCharacterThumbnail3D(color, eq, abort.signal, focus).then((url) => {
      if (abort.signal.aborted) return;
      if (url) {
        setSrc(url);
        setFailed(false);
      } else {
        setFailed(true);
      }
    });

    return () => {
      abort.abort();
    };
  }, [color, character, hair, outfit, hat, eyewear, pet, appearance, focus]);

  if (failed) {
    return <AvatarPreview color={color} equipped={equipped} size={size} className={className} />;
  }

  if (!src) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`shrink-0 motion-safe:animate-pulse rounded-full bg-[#E5E7EB]/70 ${className}`}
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
