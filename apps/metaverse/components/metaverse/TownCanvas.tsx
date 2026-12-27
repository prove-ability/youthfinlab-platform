"use client";

import { useEffect, useRef } from "react";
import {
  BASE_PLAYER_SPEED,
  BICYCLE_ITEM_ID,
  BICYCLE_SPEED_MULTIPLIER,
  createInitialNpcs,
  detectActiveZone,
  detectOxPad,
  OX_PAD_O,
  OX_PAD_X,
  PLAYER_SPAWN,
  resolvePlayerMovement,
  stepNpcActor,
  TOWN_ZONES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type ClassmatePresenceDto,
  type EquippedCosmetics,
  type NpcActor,
  type Point2D,
  type TownEmote,
  type TownZoneId,
} from "@repo/utils/metaverse";

interface TownCanvasProps {
  nickname: string;
  avatarColor: string;
  equipped: EquippedCosmetics;
  ownedItemIds: readonly string[];
  classmates?: readonly ClassmatePresenceDto[];
  showNpcs?: boolean;
  playerEmote?: TownEmote | null;
  joystickDir: { dx: number; dy: number };
  oxRoundActive: boolean;
  /** NPC가 OX 라운드에서 나뉘어 몰려갈 목표(군중심리 연출) */
  oxNpcBias?: "O" | "X" | null;
  disabledInput: boolean;
  onActiveZoneChange: (zone: TownZoneId | null) => void;
  onOxPadChange: (pad: "O" | "X" | null) => void;
  onZoneActivate: (zone: TownZoneId) => void;
  onPositionSample?: (pos: Point2D) => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawTree(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(15,23,42,0.12)";
  ctx.beginPath();
  ctx.ellipse(0, 18, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#854d0e";
  ctx.fillRect(-4, 2, 8, 16);

  ctx.fillStyle = "#15803d";
  ctx.beginPath();
  ctx.arc(0, -6, 17, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#22c55e";
  ctx.beginPath();
  ctx.arc(-5, -10, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  label: string,
  options?: {
    isPlayer?: boolean;
    isClassmate?: boolean;
    equipped?: EquippedCosmetics;
    hasBike?: boolean;
    bobOffset?: number;
    walkPhase?: number;
    emote?: TownEmote | null;
    nowMs?: number;
  },
) {
  const bob = options?.bobOffset ?? 0;
  const stride = Math.sin(options?.walkPhase ?? 0) * 3;
  const equipped = options?.equipped ?? {};
  const isNpc = !options?.isPlayer && !options?.isClassmate;
  const shirtColor = equipped.outfit === "outfit-hoodie" ? "#10b981" : color;

  ctx.save();
  ctx.translate(x, y);

  // 바닥 그림자
  ctx.fillStyle = "rgba(15,23,42,0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 17.5, 14.5, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // 자전거 (영구 버프 보유 시: 프레임 + 핸들 + 두 바퀴)
  if (options?.hasBike) {
    ctx.save();
    ctx.strokeStyle = "#047857";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-13, 13, 6, 0, Math.PI * 2);
    ctx.arc(13, 13, 6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-13, 13);
    ctx.lineTo(0, 6);
    ctx.lineTo(13, 13);
    ctx.moveTo(8, 2);
    ctx.lineTo(13, 13);
    ctx.stroke();
    ctx.restore();
  }

  // 별빛 히어로 망토 (뒤쪽 레이어)
  if (equipped.outfit === "outfit-cape") {
    const grad = ctx.createLinearGradient(-15, -3 + bob, 15, 15 + bob);
    grad.addColorStop(0, "#8b5cf6");
    grad.addColorStop(1, "#4c1d95");
    ctx.fillStyle = grad;
    ctx.strokeStyle = "#3b0764";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, -2 + bob);
    ctx.lineTo(-17, 15 + bob);
    ctx.quadraticCurveTo(0, 18.5 + bob, 17, 15 + bob);
    ctx.lineTo(10, -2 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 망토 반짝임 별
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(-11, 10 + bob, 1.3, 0, Math.PI * 2);
    ctx.arc(11, 10 + bob, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 뒷머리 볼륨
  ctx.fillStyle = isNpc ? "#475569" : "#3b261d";
  ctx.strokeStyle = "#1e120d";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, -11.5 + bob, 13, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 다리 & 스니커즈 (걸을 때 교대 움직임)
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, -7, 9 + stride * 0.4, 5.5, 6.5, 2.4);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 1.5, 9 - stride * 0.4, 5.5, 6.5, 2.4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, -8, 13.5 + stride * 0.4, 7.2, 3.6, 1.8);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 0.8, 13.5 - stride * 0.4, 7.2, 3.6, 1.8);
  ctx.fill();
  ctx.stroke();

  // 양팔 & 손
  ctx.fillStyle = shirtColor;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, -14, -0.5 + bob - stride * 0.35, 5, 9.5, 2.5);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 9, -0.5 + bob + stride * 0.35, 5, 9.5, 2.5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#fde6c4";
  ctx.beginPath();
  ctx.arc(-11.5, 8.8 + bob - stride * 0.35, 2.4, 0, Math.PI * 2);
  ctx.arc(11.5, 8.8 + bob + stride * 0.35, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 몸통 (상의)
  ctx.fillStyle = shirtColor;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.9;
  drawRoundedRect(ctx, -10.5, -2 + bob, 21, 14.5, 6.5);
  ctx.fill();
  ctx.stroke();

  // 흰색 카라/넥라인
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(-4, -2 + bob);
  ctx.quadraticCurveTo(0, 2 + bob, 4, -2 + bob);
  ctx.closePath();
  ctx.fill();

  // 후드 디테일 (끈 + 포켓) 또는 망토 황금 브로치
  if (equipped.outfit === "outfit-hoodie") {
    ctx.strokeStyle = "#ecfdf5";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-2.8, 0.5 + bob);
    ctx.lineTo(-2.8, 5 + bob);
    ctx.moveTo(2.8, 0.5 + bob);
    ctx.lineTo(2.8, 5 + bob);
    ctx.stroke();

    ctx.fillStyle = "#059669";
    drawRoundedRect(ctx, -5.5, 6.2 + bob, 11, 4.5, 2);
    ctx.fill();
  }
  if (equipped.outfit === "outfit-cape") {
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#854d0e";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0.5 + bob, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 양쪽 귀
  ctx.fillStyle = "#fde6c4";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-11.5, -10.5 + bob, 2.6, 0, Math.PI * 2);
  ctx.arc(11.5, -10.5 + bob, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 얼굴
  const faceGrad = ctx.createLinearGradient(0, -22 + bob, 0, 0 + bob);
  faceGrad.addColorStop(0, "#fff0d9");
  faceGrad.addColorStop(1, "#fbd9b0");
  ctx.fillStyle = faceGrad;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.ellipse(0, -11 + bob, 11.5, 10.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 앞머리
  ctx.fillStyle = isNpc ? "#475569" : "#3b261d";
  ctx.beginPath();
  ctx.moveTo(-11.5, -12 + bob);
  ctx.bezierCurveTo(-11, -21 + bob, -4, -22.5 + bob, 0, -22.5 + bob);
  ctx.bezierCurveTo(4, -22.5 + bob, 11, -21 + bob, 11.5, -12 + bob);
  ctx.quadraticCurveTo(7.5, -16 + bob, 4, -14.5 + bob);
  ctx.quadraticCurveTo(0, -17.5 + bob, -4, -14.5 + bob);
  ctx.quadraticCurveTo(-7.5, -16 + bob, -11.5, -12 + bob);
  ctx.closePath();
  ctx.fill();

  // 머리 광택
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -15 + bob, 6, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // 반짝이는 치비 눈 (동공 + 하이라이트)
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.ellipse(-4.2, -10 + bob, 1.9, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(4.2, -10 + bob, 1.9, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-4.8, -10.8 + bob, 0.8, 0, Math.PI * 2);
  ctx.arc(3.6, -10.8 + bob, 0.8, 0, Math.PI * 2);
  ctx.fill();

  // 볼터치
  ctx.fillStyle = "rgba(251,113,133,0.52)";
  ctx.beginPath();
  ctx.ellipse(-7.4, -7.2 + bob, 2.2, 1.2, 0, 0, Math.PI * 2);
  ctx.ellipse(7.4, -7.2 + bob, 2.2, 1.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // 미소
  ctx.strokeStyle = "#7c2d12";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, -7.4 + bob, 2.3, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();

  // 안경 / 선글라스
  if (equipped.eyewear === "eye-sunglasses") {
    ctx.fillStyle = "#0f172a";
    drawRoundedRect(ctx, -9.2, -13 + bob, 8, 5.2, 2);
    ctx.fill();
    drawRoundedRect(ctx, 1.2, -13 + bob, 8, 5.2, 2);
    ctx.fill();
    ctx.fillRect(-1.2, -11.2 + bob, 2.4, 1.5);
    ctx.strokeStyle = "rgba(255,255,255,0.48)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-7.5, -9 + bob);
    ctx.lineTo(-5.2, -12 + bob);
    ctx.moveTo(2.9, -9 + bob);
    ctx.lineTo(5.2, -12 + bob);
    ctx.stroke();
  } else if (equipped.eyewear === "eye-glasses") {
    ctx.strokeStyle = "#4f46e5";
    ctx.fillStyle = "rgba(224,231,255,0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-4.2, -10 + bob, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(4.2, -10 + bob, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.6, -10 + bob);
    ctx.lineTo(0.6, -10 + bob);
    ctx.stroke();
  }

  // 모자 / 고양이 귀 / 왕관
  if (equipped.hat === "hat-cap") {
    ctx.fillStyle = "#2563eb";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -16.5 + bob, 11.2, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1d4ed8";
    drawRoundedRect(ctx, -12.5, -18.5 + bob, 26, 3.6, 1.8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, -21 + bob, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (equipped.hat === "hat-cat-ears") {
    ctx.strokeStyle = "#db2777";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -14 + bob, 11, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    ctx.fillStyle = "#f472b6";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-11, -18 + bob);
    ctx.lineTo(-8, -28 + bob);
    ctx.lineTo(-2.5, -20.5 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(11, -18 + bob);
    ctx.lineTo(8, -28 + bob);
    ctx.lineTo(2.5, -20.5 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fbcfe8";
    ctx.beginPath();
    ctx.moveTo(-9, -19.5 + bob);
    ctx.lineTo(-7.5, -25.2 + bob);
    ctx.lineTo(-4.2, -20.5 + bob);
    ctx.moveTo(9, -19.5 + bob);
    ctx.lineTo(7.5, -25.2 + bob);
    ctx.lineTo(4.2, -20.5 + bob);
    ctx.fill();
  } else if (equipped.hat === "hat-crown") {
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#854d0e";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-9, -20 + bob);
    ctx.lineTo(-7, -29 + bob);
    ctx.lineTo(-2.5, -23.5 + bob);
    ctx.lineTo(0, -30.5 + bob);
    ctx.lineTo(2.5, -23.5 + bob);
    ctx.lineTo(7, -29 + bob);
    ctx.lineTo(9, -20 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(0, -23.5 + bob, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#10b981";
    ctx.beginPath();
    ctx.arc(-5, -22.5 + bob, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3b82f6";
    ctx.beginPath();
    ctx.arc(5, -22.5 + bob, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // 새싹 펫
  if (equipped.pet === "pet-sprout") {
    const petY = 7 + Math.sin((options?.nowMs ?? 0) / 240) * 2.2;
    ctx.fillStyle = "#86efac";
    ctx.strokeStyle = "#14532d";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(19.5, petY, 6.2, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.ellipse(17, petY - 6.8, 3.2, 1.7, -0.45, 0, Math.PI * 2);
    ctx.ellipse(22, petY - 6.8, 3.2, 1.7, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#14532d";
    ctx.beginPath();
    ctx.arc(17.7, petY, 0.9, 0, Math.PI * 2);
    ctx.arc(21.3, petY, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // 이름표 (본인: 짙은 네이비, 같은 반 친구: 에메랄드, 타운 NPC: 🤖 NPC 뱃지 포함)
  if (isNpc) {
    const npcTag = "NPC";
    ctx.font = "800 8.5px Pretendard, sans-serif";
    const tagW = ctx.measureText(npcTag).width + 8;
    ctx.font = "600 10px Pretendard, sans-serif";
    const nameW = ctx.measureText(label).width;
    const pillW = tagW + nameW + 14;
    const startX = -pillW / 2;

    ctx.fillStyle = "rgba(241,245,249,0.94)";
    ctx.strokeStyle = "rgba(148,163,184,0.75)";
    ctx.lineWidth = 1.1;
    drawRoundedRect(ctx, startX, 20, pillW, 18, 9);
    ctx.fill();
    ctx.stroke();

    // NPC 미니 뱃지
    ctx.fillStyle = "#64748b";
    drawRoundedRect(ctx, startX + 3, 22.5, tagW, 13, 6.5);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 8.5px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(npcTag, startX + 3 + tagW / 2, 29.2);

    ctx.fillStyle = "#334155";
    ctx.font = "600 10px Pretendard, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, startX + tagW + 7, 29.2);
  } else {
    ctx.font = "700 11px Pretendard, sans-serif";
    const textW = ctx.measureText(label).width;
    const pillW = textW + 14;
    ctx.fillStyle = options?.isPlayer
      ? "rgba(15,23,42,0.92)"
      : "rgba(5,150,105,0.92)";
    drawRoundedRect(ctx, -pillW / 2, 20, pillW, 18, 9);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 29.2);
  }

  // 이모티콘 말풍선 (플레이어 & 같은 반 친구)
  if (options?.emote) {
    const floatY = Math.sin((options.nowMs ?? 0) / 220) * 2.5;
    const bubbleY = -48 + bob + floatY;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = options.isPlayer ? "#0f172a" : "#059669";
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, -16, bubbleY - 14, 32, 26, 12);
    ctx.fill();
    ctx.stroke();

    ctx.font = "16px Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(options.emote, 0, bubbleY - 1);
  }

  ctx.restore();
}

function buildStaticTownLayer(dpr: number): HTMLCanvasElement {
  const offscreen = document.createElement("canvas");
  offscreen.width = WORLD_WIDTH * dpr;
  offscreen.height = WORLD_HEIGHT * dpr;
  const ctx = offscreen.getContext("2d");
  if (!ctx) return offscreen;

  ctx.save();
  ctx.scale(dpr, dpr);

  // 잔디 배경
  ctx.fillStyle = "#dcfce7";
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 잔디 패턴 격자 (오프스크린 1회 캐싱)
  ctx.fillStyle = "#bbf7d0";
  for (let gx = 20; gx < WORLD_WIDTH; gx += 64) {
    for (let gy = 20; gy < WORLD_HEIGHT; gy += 64) {
      ctx.fillRect(gx, gy, 10, 4);
    }
  }

  // 중앙 보행 도로 (십자 광장)
  ctx.fillStyle = "#fef3c7";
  drawRoundedRect(ctx, 110, 275, 740, 95, 28);
  ctx.fill();
  drawRoundedRect(ctx, 430, 195, 100, 325, 24);
  ctx.fill();

  // 건물 진입로 연결
  ctx.fillRect(130, 175, 42, 110);
  ctx.fillRect(790, 175, 42, 110);
  ctx.fillRect(130, 355, 42, 110);
  ctx.fillRect(790, 355, 42, 110);

  // 도로 테두리
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 3;
  ctx.strokeRect(116, 281, 728, 83);

  // 정적 건물 본체 & 간판 + OX 광장 배경
  for (const zone of TOWN_ZONES) {
    const { rect } = zone;

    if (zone.id === "ox_plaza") {
      ctx.fillStyle = "#eff6ff";
      drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 22);
      ctx.fill();

      ctx.fillStyle = "#1e3a8a";
      ctx.font = "800 14px Pretendard, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("⭕ OX 퀴즈 광장 ❌", rect.x + rect.width / 2, rect.y + 24);
      continue;
    }

    // 건물 그림자 & 본체
    ctx.fillStyle = "rgba(15,23,42,0.12)";
    drawRoundedRect(ctx, rect.x + 6, rect.y + 10, rect.width, rect.height - 8, 18);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    drawRoundedRect(ctx, rect.x, rect.y + 24, rect.width, rect.height - 24, 16);
    ctx.fill();

    // 지붕
    ctx.fillStyle = zone.color;
    drawRoundedRect(ctx, rect.x - 4, rect.y, rect.width + 8, 44, 14);
    ctx.fill();

    // 간판 텍스트
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 14px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `${zone.emoji} ${zone.label}`,
      rect.x + rect.width / 2,
      rect.y + 22,
    );

    // 건물 설명
    ctx.fillStyle = "#475569";
    ctx.font = "600 11px Pretendard, sans-serif";
    ctx.fillText(
      zone.id === "quiz_center"
        ? "단답형 금융 퀴즈"
        : zone.id === "bank"
          ? "저축 · 이자 · 목표"
          : zone.id === "shop"
            ? "스타일 꾸미기 · 경제 도구"
            : "방 꾸미기 · 리포트",
      rect.x + rect.width / 2,
      rect.y + 72,
    );
  }

  // 장식 나무들
  drawTree(ctx, 278, 92, 0.95);
  drawTree(ctx, 680, 92, 0.95);
  drawTree(ctx, 35, 315, 0.9);
  drawTree(ctx, 926, 315, 0.9);
  drawTree(ctx, 315, 550, 1.0);
  drawTree(ctx, 645, 550, 1.0);

  ctx.restore();
  return offscreen;
}

export function TownCanvas({
  nickname,
  avatarColor,
  equipped,
  ownedItemIds,
  classmates = [],
  showNpcs = true,
  playerEmote = null,
  joystickDir,
  oxRoundActive,
  oxNpcBias,
  disabledInput,
  onActiveZoneChange,
  onOxPadChange,
  onZoneActivate,
  onPositionSample,
}: TownCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerRef = useRef<Point2D>({ ...PLAYER_SPAWN });
  const lastReportedPosRef = useRef<Point2D>({ ...PLAYER_SPAWN });
  const classmateSmoothPosRef = useRef<Map<string, Point2D>>(new Map());
  const targetPointRef = useRef<{ point: Point2D; openZone?: TownZoneId } | null>(
    null,
  );
  const npcsRef = useRef<NpcActor[]>(createInitialNpcs());
  const keysRef = useRef<Set<string>>(new Set());
  const lastZoneRef = useRef<TownZoneId | null>(null);
  const lastOxPadRef = useRef<"O" | "X" | null>(null);

  const hasBike = ownedItemIds.includes(BICYCLE_ITEM_ID);

  // 최신 props를 애니메이션 루프에서 안전하게 참조 (useEffect로 React Compiler 규칙 준수)
  const propsRef = useRef({
    nickname,
    avatarColor,
    equipped,
    hasBike,
    classmates,
    showNpcs,
    playerEmote,
    joystickDir,
    oxRoundActive,
    oxNpcBias,
    disabledInput,
    onActiveZoneChange,
    onOxPadChange,
    onZoneActivate,
    onPositionSample,
  });

  useEffect(() => {
    propsRef.current = {
      nickname,
      avatarColor,
      equipped,
      hasBike,
      classmates,
      showNpcs,
      playerEmote,
      joystickDir,
      oxRoundActive,
      oxNpcBias,
      disabledInput,
      onActiveZoneChange,
      onOxPadChange,
      onZoneActivate,
      onPositionSample,
    };
  }, [
    nickname,
    avatarColor,
    equipped,
    hasBike,
    classmates,
    showNpcs,
    playerEmote,
    joystickDir,
    oxRoundActive,
    oxNpcBias,
    disabledInput,
    onActiveZoneChange,
    onOxPadChange,
    onZoneActivate,
    onPositionSample,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (propsRef.current.disabledInput) return;
      const tag =
        e.target instanceof HTMLElement ? e.target.tagName : undefined;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const key = e.key.toLowerCase();
      if (
        ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(
          key,
        )
      ) {
        e.preventDefault();
        keysRef.current.add(key);
        targetPointRef.current = null;
      }

      if ((key === " " || key === "enter" || key === "e") && lastZoneRef.current) {
        e.preventDefault();
        propsRef.current.onZoneActivate(lastZoneRef.current);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let walkPhase = 0;
    let staticLayer: HTMLCanvasElement | null = null;
    let staticLayerDpr = 0;

    const renderFrame = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const p = propsRef.current;
      const speed =
        BASE_PLAYER_SPEED * (p.hasBike ? BICYCLE_SPEED_MULTIPLIER : 1);

      let dx = 0;
      let dy = 0;

      if (!p.disabledInput) {
        const keys = keysRef.current;
        if (keys.has("arrowup") || keys.has("w")) dy -= 1;
        if (keys.has("arrowdown") || keys.has("s")) dy += 1;
        if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
        if (keys.has("arrowright") || keys.has("d")) dx += 1;

        if (dx === 0 && dy === 0 && (p.joystickDir.dx !== 0 || p.joystickDir.dy !== 0)) {
          dx = p.joystickDir.dx;
          dy = p.joystickDir.dy;
          targetPointRef.current = null;
        }
      }

      let isMoving = false;
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        playerRef.current = resolvePlayerMovement(playerRef.current, {
          x: (dx / len) * speed * dt,
          y: (dy / len) * speed * dt,
        });
        isMoving = true;
      } else if (targetPointRef.current && !p.disabledInput) {
        const tgt = targetPointRef.current.point;
        const tdx = tgt.x - playerRef.current.x;
        const tdy = tgt.y - playerRef.current.y;
        const dist = Math.hypot(tdx, tdy);
        if (dist <= 8) {
          const zoneToOpen = targetPointRef.current.openZone;
          targetPointRef.current = null;
          if (zoneToOpen) {
            p.onZoneActivate(zoneToOpen);
          }
        } else {
          const step = Math.min(dist, speed * dt);
          const before = playerRef.current;
          const after = resolvePlayerMovement(before, {
            x: (tdx / dist) * step,
            y: (tdy / dist) * step,
          });
          playerRef.current = after;
          isMoving = true;
          // 막혔을 경우 자동 취소
          if (Math.hypot(after.x - before.x, after.y - before.y) < 0.3) {
            const zoneToOpen = targetPointRef.current.openZone;
            targetPointRef.current = null;
            if (zoneToOpen && detectActiveZone(after) === zoneToOpen) {
              p.onZoneActivate(zoneToOpen);
            }
          }
        }
      }

      if (isMoving) {
        walkPhase += dt * 12;
        const movedDist = Math.hypot(
          playerRef.current.x - lastReportedPosRef.current.x,
          playerRef.current.y - lastReportedPosRef.current.y,
        );
        if (movedDist >= 16) {
          lastReportedPosRef.current = { ...playerRef.current };
          p.onPositionSample?.(lastReportedPosRef.current);
        }
      }

      // 구역 및 O/X 발판 감지
      const currentZone = detectActiveZone(playerRef.current);
      if (currentZone !== lastZoneRef.current) {
        lastZoneRef.current = currentZone;
        p.onActiveZoneChange(currentZone);
      }

      const currentPad = detectOxPad(playerRef.current);
      if (currentPad !== lastOxPadRef.current) {
        lastOxPadRef.current = currentPad;
        p.onOxPadChange(currentPad);
      }

      // NPC 이동 업데이트
      const npcs = npcsRef.current;
      for (let idx = 0; idx < npcs.length; idx += 1) {
        const npc = npcs[idx];
        if (!npc) continue;
        let oxChoice: "O" | "X" | null = null;
        if (p.oxRoundActive) {
          // 일부 NPC는 편향 쪽, 일부는 반대쪽으로 움직여 군중심리 연출
          const bias = p.oxNpcBias ?? "O";
          const opposite = bias === "O" ? "X" : "O";
          oxChoice = idx % 3 === 0 ? opposite : bias;
        }
        npcs[idx] = stepNpcActor(npc, dt, { oxChoiceTarget: oxChoice });
      }

      // 캔버스 그리기 (정적 지형 1회 오프스크린 복사 + 동적 레이어만 갱신)
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          if (
            canvas.width !== WORLD_WIDTH * dpr ||
            canvas.height !== WORLD_HEIGHT * dpr
          ) {
            canvas.width = WORLD_WIDTH * dpr;
            canvas.height = WORLD_HEIGHT * dpr;
          }
          if (!staticLayer || staticLayerDpr !== dpr) {
            staticLayer = buildStaticTownLayer(dpr);
            staticLayerDpr = dpr;
          }

          ctx.save();
          ctx.scale(dpr, dpr);

          // 정적 배경/도로/건물/나무 단 1회 비트맵 복사
          ctx.drawImage(staticLayer, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);

          // 중앙 하단 분수대 (물결 애니메이션)
          ctx.save();
          ctx.translate(480, 532);
          ctx.fillStyle = "#94a3b8";
          ctx.beginPath();
          ctx.arc(0, 0, 32, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#38bdf8";
          ctx.beginPath();
          ctx.arc(0, 0, 24, 0, Math.PI * 2);
          ctx.fill();
          const ripple = 8 + Math.sin(now / 300) * 4;
          ctx.strokeStyle = "rgba(255,255,255,0.75)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, ripple, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // 동적 구역 테두리/출입구 매트 및 O/X 발판 상태 렌더링
          for (const zone of TOWN_ZONES) {
            const { rect } = zone;
            const isActive = currentZone === zone.id;

            if (zone.id === "ox_plaza") {
              ctx.strokeStyle = isActive ? "#2563eb" : "#93c5fd";
              ctx.lineWidth = isActive ? 4 : 2.5;
              drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 22);
              ctx.stroke();

              // O 발판
              const onO = currentPad === "O";
              ctx.fillStyle = onO ? "#bfdbfe" : "#dbeafe";
              ctx.strokeStyle = onO ? "#1d4ed8" : "#60a5fa";
              ctx.lineWidth = onO ? 4 : 2.5;
              drawRoundedRect(
                ctx,
                OX_PAD_O.x,
                OX_PAD_O.y,
                OX_PAD_O.width,
                OX_PAD_O.height,
                16,
              );
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = "#1d4ed8";
              ctx.font = "900 42px Pretendard, sans-serif";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(
                "O",
                OX_PAD_O.x + OX_PAD_O.width / 2,
                OX_PAD_O.y + OX_PAD_O.height / 2,
              );

              // X 발판
              const onX = currentPad === "X";
              ctx.fillStyle = onX ? "#fecdd3" : "#ffe4e6";
              ctx.strokeStyle = onX ? "#be123c" : "#fb7185";
              ctx.lineWidth = onX ? 4 : 2.5;
              drawRoundedRect(
                ctx,
                OX_PAD_X.x,
                OX_PAD_X.y,
                OX_PAD_X.width,
                OX_PAD_X.height,
                16,
              );
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = "#be123c";
              ctx.font = "900 42px Pretendard, sans-serif";
              ctx.fillText(
                "X",
                OX_PAD_X.x + OX_PAD_X.width / 2,
                OX_PAD_X.y + OX_PAD_X.height / 2,
              );
              continue;
            }

            // 건물 활성 테두리
            ctx.strokeStyle = isActive ? zone.color : "#cbd5e1";
            ctx.lineWidth = isActive ? 4 : 2;
            drawRoundedRect(
              ctx,
              rect.x,
              rect.y + 24,
              rect.width,
              rect.height - 24,
              16,
            );
            ctx.stroke();

            // 출입구 매트
            const doorY = rect.y < 300 ? rect.y + rect.height - 20 : rect.y + 44;
            ctx.fillStyle = isActive ? zone.color : "#e2e8f0";
            drawRoundedRect(ctx, rect.x + rect.width / 2 - 26, doorY, 52, 16, 6);
            ctx.fill();
          }

          // 클릭 이동 목표 링 표시
          if (targetPointRef.current) {
            const tp = targetPointRef.current.point;
            ctx.strokeStyle = "#10b981";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(tp.x, tp.y, 8 + Math.sin(now / 150) * 3, 0, Math.PI * 2);
            ctx.stroke();
          }

          // 깊이(Y좌표) 정렬 후 NPC(표시 시) + 같은 반 친구 + 플레이어 렌더링
          const actors: Array<{ y: number; draw: () => void }> = [];
          if (p.showNpcs) {
            for (const npc of npcs) {
              const npcMoving = Math.hypot(npc.vx, npc.vy) > 5;
              actors.push({
                y: npc.y,
                draw: () =>
                  drawCharacter(ctx, npc.x, npc.y, npc.color, npc.name, {
                    bobOffset: npcMoving
                      ? Math.sin(now / 110 + npc.homeX) * 2
                      : 0,
                    walkPhase: npcMoving ? now / 95 + npc.homeX : 0,
                    nowMs: now,
                  }),
              });
            }
          }

          // 같은 반 친구 아바타 부드러운 보간(Lerp) 렌더링
          const smoothMap = classmateSmoothPosRef.current;
          const activeClassmateIds = new Set<string>();
          for (const mate of p.classmates) {
            activeClassmateIds.add(mate.profileId);
            const cur = smoothMap.get(mate.profileId) ?? {
              x: mate.x,
              y: mate.y,
            };
            const lerpFactor = Math.min(1, dt * 4.5);
            const nextX = cur.x + (mate.x - cur.x) * lerpFactor;
            const nextY = cur.y + (mate.y - cur.y) * lerpFactor;
            const movingMate = Math.hypot(mate.x - cur.x, mate.y - cur.y) > 2;
            smoothMap.set(mate.profileId, { x: nextX, y: nextY });

            actors.push({
              y: nextY,
              draw: () =>
                drawCharacter(ctx, nextX, nextY, mate.avatarColor, mate.nickname, {
                  isClassmate: true,
                  equipped: mate.equipped,
                  emote: mate.emote,
                  nowMs: now,
                  bobOffset: movingMate ? Math.sin(now / 100 + nextX) * 2 : 0,
                  walkPhase: movingMate ? now / 90 + nextX : 0,
                }),
            });
          }
          for (const id of smoothMap.keys()) {
            if (!activeClassmateIds.has(id)) {
              smoothMap.delete(id);
            }
          }

          actors.push({
            y: playerRef.current.y,
            draw: () =>
              drawCharacter(
                ctx,
                playerRef.current.x,
                playerRef.current.y,
                p.avatarColor,
                p.nickname,
                {
                  isPlayer: true,
                  equipped: p.equipped,
                  hasBike: p.hasBike,
                  emote: p.playerEmote,
                  nowMs: now,
                  bobOffset: isMoving ? Math.sin(walkPhase) * 2.5 : 0,
                  walkPhase: isMoving ? walkPhase : 0,
                },
              ),
          });

          actors.sort((a, b) => a.y - b.y);
          for (const a of actors) a.draw();

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    rafId = requestAnimationFrame(renderFrame);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (disabledInput) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WORLD_WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * WORLD_HEIGHT;

    // 건물을 직접 클릭했는지 확인 (OX 광장은 발판 이동을 우선하므로 건물만 자동 열기)
    const clickedZone = TOWN_ZONES.find(
      (z) =>
        z.id !== "ox_plaza" &&
        x >= z.rect.x &&
        x <= z.rect.x + z.rect.width &&
        y >= z.rect.y &&
        y <= z.rect.y + z.rect.height,
    );

    if (clickedZone) {
      // 이미 해당 구역 앞에 있으면 즉시 열기
      if (detectActiveZone(playerRef.current) === clickedZone.id) {
        onZoneActivate(clickedZone.id);
        return;
      }
      targetPointRef.current = {
        point: {
          x: clickedZone.triggerRect.x + clickedZone.triggerRect.width / 2,
          y: clickedZone.triggerRect.y + clickedZone.triggerRect.height / 2,
        },
        openZone: clickedZone.id,
      };
      return;
    }

    targetPointRef.current = { point: { x, y } };
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleCanvasClick}
      aria-label="유스핀 타운 2D 메타버스 맵 (클릭하거나 방향키로 이동)"
      className="mx-auto block h-auto max-h-[64dvh] w-full max-w-full cursor-pointer rounded-2xl border-2 border-emerald-900/10 bg-emerald-100 shadow-lg touch-none object-contain"
      style={{ aspectRatio: `${WORLD_WIDTH} / ${WORLD_HEIGHT}` }}
    />
  );
}
