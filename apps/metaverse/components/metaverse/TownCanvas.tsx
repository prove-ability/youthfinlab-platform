"use client";

import { useEffect, useRef, useState } from "react";
import {
  BASE_PLAYER_SPEED,
  BICYCLE_ITEM_ID,
  BICYCLE_SPEED_MULTIPLIER,
  computeCameraPosition,
  createInitialNpcs,
  detectActiveZone,
  detectDiscoverySpot,
  detectOxPad,
  detectSpeedPad,
  OX_PAD_O,
  OX_PAD_X,
  PLAYER_SPAWN,
  resolvePlayerMovement,
  SPEED_BOOST_PADS,
  SPEED_PAD_MULTIPLIER,
  stepNpcActor,
  TOWN_DISCOVERY_SPOTS,
  TOWN_ZONES,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTH,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type ClassmatePresenceDto,
  type EquippedCosmetics,
  type NpcActor,
  type Point2D,
  type TownDiscoverySpot,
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
  discoveredSpotIds?: readonly string[];
  playerEmote?: TownEmote | null;
  jumpTrigger?: number;
  joystickDir: { dx: number; dy: number };
  oxRoundActive: boolean;
  /** NPC가 OX 라운드에서 나뉘어 몰려갈 목표(군중심리 연출) */
  oxNpcBias?: "O" | "X" | null;
  disabledInput: boolean;
  onActiveZoneChange: (zone: TownZoneId | null) => void;
  onOxPadChange: (pad: "O" | "X" | null) => void;
  onZoneActivate: (zone: TownZoneId) => void;
  onDiscoverySpot?: (spot: TownDiscoverySpot) => void;
  onSpeedBoost?: () => void;
  onJump?: () => void;
  onPositionSample?: (pos: Point2D) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface ClickRipple {
  x: number;
  y: number;
  age: number;
}

type HoverTarget =
  | { kind: "zone"; id: TownZoneId; label: string; x: number; y: number }
  | { kind: "spot"; spot: TownDiscoverySpot }
  | { kind: "minimap" };

const MINIMAP_W = 168;
const MINIMAP_H = 112;
const MINIMAP_MARGIN = 14;
const MINIMAP_X = VIEWPORT_WIDTH - MINIMAP_W - MINIMAP_MARGIN;
const MINIMAP_Y = MINIMAP_MARGIN;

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

  ctx.fillStyle = "rgba(15,23,42,0.14)";
  ctx.beginPath();
  ctx.ellipse(0, 22, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#78350f";
  drawRoundedRect(ctx, -5, 2, 10, 20, 3);
  ctx.fill();

  ctx.fillStyle = "#15803d";
  ctx.beginPath();
  ctx.arc(0, -8, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#16a34a";
  ctx.beginPath();
  ctx.arc(-8, -11, 14, 0, Math.PI * 2);
  ctx.arc(9, -7, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#4ade80";
  ctx.beginPath();
  ctx.arc(-6, -15, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawFlowerCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  petalColor: string,
) {
  ctx.save();
  ctx.translate(x, y);
  const offsets = [
    [-7, -3],
    [6, -5],
    [0, 5],
    [10, 4],
  ] as const;
  for (const [ox, oy] of offsets) {
    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.arc(ox, oy + 2, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = petalColor;
    ctx.beginPath();
    ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(ox, oy, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBench(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(15,23,42,0.14)";
  drawRoundedRect(ctx, -22, 7, 44, 8, 4);
  ctx.fill();

  ctx.fillStyle = "#92400e";
  drawRoundedRect(ctx, -22, -6, 44, 13, 4);
  ctx.fill();

  ctx.fillStyle = "#b45309";
  drawRoundedRect(ctx, -20, -4, 40, 4, 2);
  ctx.fill();
  drawRoundedRect(ctx, -20, 1, 40, 4, 2);
  ctx.fill();

  ctx.fillStyle = "#451a03";
  ctx.fillRect(-17, 6, 4, 5);
  ctx.fillRect(13, 6, 4, 5);
  ctx.restore();
}

function drawLampPost(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(15,23,42,0.14)";
  ctx.beginPath();
  ctx.ellipse(0, 12, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#334155";
  ctx.fillRect(-2.5, -24, 5, 36);
  drawRoundedRect(ctx, -6, 7, 12, 5, 2);
  ctx.fill();

  // 따뜻한 가로등 빛
  ctx.fillStyle = "rgba(254, 240, 138, 0.35)";
  ctx.beginPath();
  ctx.arc(0, -27, 15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fef08a";
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -27, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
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
    jumpOffset?: number;
    walkPhase?: number;
    emote?: TownEmote | null;
    speechText?: string | null;
    boosted?: boolean;
    nowMs?: number;
  },
) {
  const jump = options?.jumpOffset ?? 0;
  const bob = (options?.bobOffset ?? 0) - jump;
  const stride = Math.sin(options?.walkPhase ?? 0) * 3;
  const equipped = options?.equipped ?? {};
  const isNpc = !options?.isPlayer && !options?.isClassmate;
  const shirtColor = equipped.outfit === "outfit-hoodie" ? "#10b981" : color;

  ctx.save();
  ctx.translate(x, y);

  // 바닥 그림자 (점프할수록 살짝 작아짐)
  const shadowScale = Math.max(0.65, 1 - jump / 55);
  ctx.fillStyle = "rgba(15,23,42,0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 17.5, 14.5 * shadowScale, 5.2 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // 스피드 부스트 오라
  if (options?.boosted) {
    ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 16, 18 + Math.sin((options.nowMs ?? 0) / 90) * 3, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 자전거 (영구 버프 보유 시)
  if (options?.hasBike) {
    ctx.save();
    ctx.strokeStyle = "#047857";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-13, 13 - jump * 0.6, 6, 0, Math.PI * 2);
    ctx.arc(13, 13 - jump * 0.6, 6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-13, 13 - jump * 0.6);
    ctx.lineTo(0, 6 - jump * 0.6);
    ctx.lineTo(13, 13 - jump * 0.6);
    ctx.moveTo(8, 2 - jump * 0.6);
    ctx.lineTo(13, 13 - jump * 0.6);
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

  // 다리 & 스니커즈
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, -7, 9 - jump + stride * 0.4, 5.5, 6.5, 2.4);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 1.5, 9 - jump - stride * 0.4, 5.5, 6.5, 2.4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, -8, 13.5 - jump + stride * 0.4, 7.2, 3.6, 1.8);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 0.8, 13.5 - jump - stride * 0.4, 7.2, 3.6, 1.8);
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

  // 흰색 카라
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(-4, -2 + bob);
  ctx.quadraticCurveTo(0, 2 + bob, 4, -2 + bob);
  ctx.closePath();
  ctx.fill();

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

  // 반짝이는 치비 눈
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

  // 볼터치 & 미소
  ctx.fillStyle = "rgba(251,113,133,0.52)";
  ctx.beginPath();
  ctx.ellipse(-7.4, -7.2 + bob, 2.2, 1.2, 0, 0, Math.PI * 2);
  ctx.ellipse(7.4, -7.2 + bob, 2.2, 1.2, 0, 0, Math.PI * 2);
  ctx.fill();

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
    const petY = 7 - jump * 0.4 + Math.sin((options?.nowMs ?? 0) / 240) * 2.2;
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

  // 이름표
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

  // 이모티콘 말풍선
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
  } else if (options?.speechText) {
    // 근접 NPC 말풍선 인사 (Gather.town 느낌)
    ctx.font = "600 10.5px Pretendard, sans-serif";
    const textW = ctx.measureText(options.speechText).width;
    const bw = textW + 18;
    const by = -48 + bob;
    ctx.fillStyle = "rgba(255,255,255,0.96)";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.4;
    drawRoundedRect(ctx, -bw / 2, by - 12, bw, 23, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(options.speechText, 0, by - 0.5);
  }

  ctx.restore();
}

/**
 * 1920×1280 대형 2D RPG 타운 지형 오프스크린 1회 캐싱.
 */
function buildStaticTownLayer(scale: number): HTMLCanvasElement {
  const offscreen = document.createElement("canvas");
  offscreen.width = Math.round(WORLD_WIDTH * scale);
  offscreen.height = Math.round(WORLD_HEIGHT * scale);
  const ctx = offscreen.getContext("2d");
  if (!ctx) return offscreen;

  ctx.save();
  ctx.scale(scale, scale);

  // 1. 풍부한 초원 베이스
  ctx.fillStyle = "#d9f99d";
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 부드러운 초원 구역 명암
  ctx.fillStyle = "#dcfce7";
  drawRoundedRect(ctx, 80, 60, WORLD_WIDTH - 160, WORLD_HEIGHT - 120, 64);
  ctx.fill();

  // 잔디 텍스처 도트 패턴
  ctx.fillStyle = "#bbf7d0";
  for (let gx = 40; gx < WORLD_WIDTH - 40; gx += 72) {
    for (let gy = 40; gy < WORLD_HEIGHT - 40; gy += 72) {
      ctx.fillRect(gx, gy, 12, 4);
      ctx.fillRect(gx + 26, gy + 32, 8, 4);
    }
  }

  // 2. 남쪽 보물 공원 잔디 타원
  ctx.fillStyle = "#bbf7d0";
  ctx.beginPath();
  ctx.ellipse(960, 1110, 380, 130, 0, 0, Math.PI * 2);
  ctx.fill();

  // 피크닉 매트 (남쪽 공원)
  ctx.fillStyle = "#fef2f2";
  ctx.strokeStyle = "#fca5a5";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 1080, 1080, 96, 68, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fecaca";
  for (let rx = 1092; rx < 1168; rx += 22) {
    ctx.fillRect(rx, 1084, 10, 60);
  }

  // 3. 도로 & 중앙 분수 광장 (스톤/모래 타일)
  ctx.fillStyle = "#fef3c7";
  // 동서 메인 애비뉴
  drawRoundedRect(ctx, 210, 565, 1500, 94, 34);
  ctx.fill();
  // 남북 메인 애비뉴
  drawRoundedRect(ctx, 905, 315, 110, 815, 30);
  ctx.fill();
  // 건물 연결 진입로
  drawRoundedRect(ctx, 255, 290, 90, 540, 22);
  ctx.fill();
  drawRoundedRect(ctx, 1575, 290, 90, 540, 22);
  ctx.fill();
  // 상단 횡단 산책로 (아카데미 ↔ OX 아레나 ↔ 중앙은행)
  drawRoundedRect(ctx, 434, 205, 1052, 58, 20);
  ctx.fill();
  // 하단 횡단 산책로 (상점 ↔ 공원 ↔ 마이룸)
  drawRoundedRect(ctx, 444, 900, 1032, 58, 20);
  ctx.fill();

  // 도로 따뜻한 경계선
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 4;
  ctx.strokeRect(220, 573, 1480, 78);
  ctx.strokeRect(913, 323, 94, 800);

  // 중앙 분수 원형 광장
  ctx.fillStyle = "#fef9c3";
  ctx.strokeStyle = "#fcd34d";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(960, 612, 142, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "rgba(217, 119, 6, 0.22)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(960, 612, 118, 0, Math.PI * 2);
  ctx.stroke();

  // 4. 서쪽 오리 연못 + 나무 다리
  ctx.fillStyle = "#bae6fd";
  drawRoundedRect(ctx, 245, 445, 140, 315, 48);
  ctx.fill();
  ctx.fillStyle = "#38bdf8";
  drawRoundedRect(ctx, 257, 457, 116, 291, 40);
  ctx.fill();
  // 연잎 장식
  ctx.fillStyle = "#22c55e";
  ctx.beginPath();
  ctx.arc(290, 505, 11, 0.2, Math.PI * 1.85);
  ctx.lineTo(290, 505);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(335, 705, 13, 0.5, Math.PI * 2.1);
  ctx.lineTo(335, 705);
  ctx.fill();
  // 나무 다리 (y: 572..652 통과 가능)
  ctx.fillStyle = "#b45309";
  ctx.strokeStyle = "#78350f";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 236, 574, 158, 76, 8);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#92400e";
  ctx.lineWidth = 2;
  for (let bx = 252; bx < 388; bx += 16) {
    ctx.beginPath();
    ctx.moveTo(bx, 576);
    ctx.lineTo(bx, 648);
    ctx.stroke();
  }

  // 5. 5대 핵심 구역/건물 본체
  for (const zone of TOWN_ZONES) {
    const { rect } = zone;

    if (zone.id === "ox_plaza") {
      // OX 스타디움 아레나
      ctx.fillStyle = "#eff6ff";
      drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 28);
      ctx.fill();

      // 상단 스타디움 헤더 배너
      ctx.fillStyle = "#1d4ed8";
      drawRoundedRect(ctx, rect.x + 80, rect.y + 12, rect.width - 160, 34, 17);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 15px Pretendard, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("⭕ OX 퀴즈 아레나 ❌", rect.x + rect.width / 2, rect.y + 29);
      continue;
    }

    // 건물 그림자 & 본체 (지붕 아래로 깔끔하게 정렬된 외벽 테두리)
    ctx.fillStyle = "rgba(15,23,42,0.14)";
    drawRoundedRect(ctx, rect.x + 8, rect.y + 14, rect.width, rect.height - 6, 20);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, rect.x, rect.y + 42, rect.width, rect.height - 42, 16);
    ctx.fill();
    ctx.stroke();

    // 창문 디테일 (십자 창살 + 창틀, 중앙 문/설명과 겹치지 않게 양옆 배치)
    const winW = 38;
    const winH = 30;
    const winY = rect.y + 92;
    for (const wx of [rect.x + 20, rect.x + rect.width - 20 - winW]) {
      ctx.fillStyle = "#e0f2fe";
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.8;
      drawRoundedRect(ctx, wx, winY, winW, winH, 7);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(wx + winW / 2, winY + 2);
      ctx.lineTo(wx + winW / 2, winY + winH - 2);
      ctx.moveTo(wx + 2, winY + winH / 2);
      ctx.lineTo(wx + winW - 2, winY + winH / 2);
      ctx.stroke();
    }

    // 아치형 출입문 디테일 (중앙 하단)
    const doorFrameW = 46;
    const doorFrameH = 38;
    const doorFrameX = rect.x + rect.width / 2 - doorFrameW / 2;
    const doorFrameY = rect.y + rect.height - doorFrameH - 6;
    ctx.fillStyle = "#f1f5f9";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.6;
    drawRoundedRect(ctx, doorFrameX, doorFrameY, doorFrameW, doorFrameH, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.arc(doorFrameX + doorFrameW - 10, doorFrameY + doorFrameH / 2, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // 지붕 (외벽 상단을 깔끔하게 덮음)
    ctx.fillStyle = zone.color;
    drawRoundedRect(ctx, rect.x - 6, rect.y, rect.width + 12, 52, 16);
    ctx.fill();

    // 지붕 하이라이트 스트라이프
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    drawRoundedRect(ctx, rect.x + 6, rect.y + 7, rect.width - 12, 9, 4.5);
    ctx.fill();

    // 간판
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 16px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `${zone.emoji} ${zone.label}`,
      rect.x + rect.width / 2,
      rect.y + 27,
    );

    // 건물 설명 (지붕 바로 아래, 창문/문 위로 여유롭게 배치)
    ctx.fillStyle = "#475569";
    ctx.font = "700 12px Pretendard, sans-serif";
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

  // 6. 광장 방향 표지판
  ctx.fillStyle = "#78350f";
  ctx.fillRect(1042, 668, 6, 26);
  ctx.fillStyle = "#fef3c7";
  ctx.strokeStyle = "#92400e";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 1004, 650, 82, 24, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#78350f";
  ctx.font = "700 10px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("⬆️ OX 아레나", 1045, 662);

  // 7. 공원 벤치 & 가로등 & 꽃밭 & 나무 숲
  const benches = [
    [840, 560],
    [1080, 560],
    [845, 1085],
    [1020, 1185],
    [620, 295],
    [1300, 295],
  ] as const;
  for (const [bx, by] of benches) drawBench(ctx, bx, by);

  const lamps = [
    [850, 480],
    [1070, 480],
    [850, 745],
    [1070, 745],
    [450, 545],
    [1470, 545],
    [450, 875],
    [1470, 875],
  ] as const;
  for (const [lx, ly] of lamps) drawLampPost(ctx, lx, ly);

  const flowers = [
    [790, 620, "#fb7185"],
    [1130, 620, "#f472b6"],
    [480, 320, "#fbbf24"],
    [1430, 320, "#60a5fa"],
    [660, 1050, "#f472b6"],
    [1240, 1050, "#c084fc"],
    [460, 725, "#fb7185"],
    [1460, 725, "#fbbf24"],
  ] as const;
  for (const [fx, fy, fc] of flowers) drawFlowerCluster(ctx, fx, fy, fc);

  const trees = [
    [88, 120, 1.15],
    [108, 285, 1.0],
    [85, 490, 1.1],
    [95, 720, 1.05],
    [95, 960, 1.15],
    [135, 1130, 1.1],
    [1830, 125, 1.15],
    [1815, 310, 1.05],
    [1835, 520, 1.1],
    [1825, 745, 1.0],
    [1830, 975, 1.15],
    [1790, 1140, 1.1],
    [560, 115, 1.05],
    [645, 95, 0.95],
    [1275, 95, 0.95],
    [1365, 115, 1.05],
    [680, 445, 0.95],
    [1245, 445, 0.95],
    [675, 780, 0.95],
    [1245, 780, 0.95],
    [555, 1135, 1.1],
    [735, 1185, 1.0],
    [1210, 1185, 1.0],
    [1385, 1135, 1.1],
  ] as const;
  for (const [tx, ty, ts] of trees) drawTree(ctx, tx, ty, ts);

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
  discoveredSpotIds = [],
  playerEmote = null,
  jumpTrigger = 0,
  joystickDir,
  oxRoundActive,
  oxNpcBias,
  disabledInput,
  onActiveZoneChange,
  onOxPadChange,
  onZoneActivate,
  onDiscoverySpot,
  onSpeedBoost,
  onJump,
  onPositionSample,
}: TownCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cursorMode, setCursorMode] = useState<"default" | "pointer">("default");
  const playerRef = useRef<Point2D>({ ...PLAYER_SPAWN });
  const cameraRef = useRef<Point2D>(
    computeCameraPosition({
      player: PLAYER_SPAWN,
      currentCamera: { x: 0, y: 0 },
      snap: true,
    }),
  );
  const lastReportedPosRef = useRef<Point2D>({ ...PLAYER_SPAWN });
  const classmateSmoothPosRef = useRef<Map<string, Point2D>>(new Map());
  const targetPointRef = useRef<{
    point: Point2D;
    openZone?: TownZoneId;
    spot?: TownDiscoverySpot;
  } | null>(null);
  const npcsRef = useRef<NpcActor[]>(createInitialNpcs());
  const keysRef = useRef<Set<string>>(new Set());
  const lastZoneRef = useRef<TownZoneId | null>(null);
  const lastOxPadRef = useRef<"O" | "X" | null>(null);
  const speedBoostUntilRef = useRef<number>(0);
  const lastBoostPadIdRef = useRef<string | null>(null);
  const lastTriggeredSpotIdRef = useRef<string | null>(null);
  const jumpVelRef = useRef<number>(0);
  const jumpHeightRef = useRef<number>(0);
  const hoverTargetRef = useRef<HoverTarget | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const ripplesRef = useRef<ClickRipple[]>([]);

  const hasBike = ownedItemIds.includes(BICYCLE_ITEM_ID);

  const propsRef = useRef({
    nickname,
    avatarColor,
    equipped,
    hasBike,
    classmates,
    showNpcs,
    discoveredSpotIds,
    playerEmote,
    joystickDir,
    oxRoundActive,
    oxNpcBias,
    disabledInput,
    onActiveZoneChange,
    onOxPadChange,
    onZoneActivate,
    onDiscoverySpot,
    onSpeedBoost,
    onJump,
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
      discoveredSpotIds,
      playerEmote,
      joystickDir,
      oxRoundActive,
      oxNpcBias,
      disabledInput,
      onActiveZoneChange,
      onOxPadChange,
      onZoneActivate,
      onDiscoverySpot,
      onSpeedBoost,
      onJump,
      onPositionSample,
    };
  }, [
    nickname,
    avatarColor,
    equipped,
    hasBike,
    classmates,
    showNpcs,
    discoveredSpotIds,
    playerEmote,
    joystickDir,
    oxRoundActive,
    oxNpcBias,
    disabledInput,
    onActiveZoneChange,
    onOxPadChange,
    onZoneActivate,
    onDiscoverySpot,
    onSpeedBoost,
    onJump,
    onPositionSample,
  ]);

  // 외부 점프 버튼 트리거
  useEffect(() => {
    if (jumpTrigger > 0 && jumpHeightRef.current === 0) {
      jumpVelRef.current = 215;
    }
  }, [jumpTrigger]);

  const spawnBurst = (
    x: number,
    y: number,
    count: number,
    palette: readonly string[],
  ) => {
    const arr = particlesRef.current;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 45 + Math.random() * 85;
      arr.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 20,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        color: palette[i % palette.length] ?? "#facc15",
        size: 3 + Math.random() * 2.5,
      });
    }
    if (arr.length > 120) {
      arr.splice(0, arr.length - 120);
    }
  };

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

      if (key === "shift" && jumpHeightRef.current === 0) {
        jumpVelRef.current = 215;
        propsRef.current.onJump?.();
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
    let trailAccum = 0;
    let staticLayer: HTMLCanvasElement | null = null;
    let staticLayerScale = 0;

    const renderFrame = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const p = propsRef.current;
      const isBoosted = now < speedBoostUntilRef.current;
      const speed =
        BASE_PLAYER_SPEED *
        (p.hasBike ? BICYCLE_SPEED_MULTIPLIER : 1) *
        (isBoosted ? SPEED_PAD_MULTIPLIER : 1);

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
        if (dist <= 10) {
          const zoneToOpen = targetPointRef.current.openZone;
          const spotToOpen = targetPointRef.current.spot;
          targetPointRef.current = null;
          if (zoneToOpen) {
            p.onZoneActivate(zoneToOpen);
          } else if (spotToOpen) {
            spawnBurst(spotToOpen.x, spotToOpen.y, 14, [
              "#facc15",
              "#34d399",
              "#60a5fa",
              "#f472b6",
            ]);
            p.onDiscoverySpot?.(spotToOpen);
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
          if (Math.hypot(after.x - before.x, after.y - before.y) < 0.3) {
            const zoneToOpen = targetPointRef.current.openZone;
            targetPointRef.current = null;
            if (zoneToOpen && detectActiveZone(after) === zoneToOpen) {
              p.onZoneActivate(zoneToOpen);
            }
          }
        }
      }

      // 점프 물리
      if (jumpHeightRef.current > 0 || jumpVelRef.current > 0) {
        jumpHeightRef.current += jumpVelRef.current * dt;
        jumpVelRef.current -= 720 * dt;
        if (jumpHeightRef.current <= 0) {
          jumpHeightRef.current = 0;
          jumpVelRef.current = 0;
        }
      }

      // 걷기 발자국 먼지 / 부스트 스파클
      if (isMoving) {
        walkPhase += dt * (isBoosted ? 16 : 12);
        trailAccum += dt;
        if (trailAccum >= (isBoosted ? 0.05 : 0.14)) {
          trailAccum = 0;
          particlesRef.current.push({
            x: playerRef.current.x + (Math.random() - 0.5) * 10,
            y: playerRef.current.y + 15,
            vx: (Math.random() - 0.5) * 16,
            vy: -10 - Math.random() * 12,
            life: 0,
            maxLife: isBoosted ? 0.42 : 0.3,
            color: isBoosted
              ? "#facc15"
              : p.hasBike
                ? "#34d399"
                : "rgba(148,163,184,0.65)",
            size: isBoosted ? 3.8 : 2.8,
          });
        }

        const movedDist = Math.hypot(
          playerRef.current.x - lastReportedPosRef.current.x,
          playerRef.current.y - lastReportedPosRef.current.y,
        );
        if (movedDist >= 16) {
          lastReportedPosRef.current = { ...playerRef.current };
          p.onPositionSample?.(lastReportedPosRef.current);
        }
      }

      // 카메라 부드럽게 추적
      cameraRef.current = computeCameraPosition({
        player: playerRef.current,
        currentCamera: cameraRef.current,
        dtSeconds: dt,
      });

      // 스피드 부스트 패드 감지
      const boostPad = detectSpeedPad(playerRef.current);
      if (boostPad) {
        if (lastBoostPadIdRef.current !== boostPad.id || now >= speedBoostUntilRef.current - 500) {
          lastBoostPadIdRef.current = boostPad.id;
          speedBoostUntilRef.current = now + 2600;
          spawnBurst(playerRef.current.x, playerRef.current.y + 10, 10, [
            "#facc15",
            "#38bdf8",
            "#34d399",
          ]);
          p.onSpeedBoost?.();
        }
      } else {
        lastBoostPadIdRef.current = null;
      }

      // 숨겨진 탐험 포인트 자동 발견 감지
      const touchedSpot = detectDiscoverySpot(playerRef.current, 32);
      if (touchedSpot) {
        if (lastTriggeredSpotIdRef.current !== touchedSpot.id) {
          lastTriggeredSpotIdRef.current = touchedSpot.id;
          if (!p.discoveredSpotIds.includes(touchedSpot.id)) {
            spawnBurst(touchedSpot.x, touchedSpot.y, 16, [
              "#facc15",
              "#34d399",
              "#60a5fa",
              "#f472b6",
            ]);
          }
          p.onDiscoverySpot?.(touchedSpot);
        }
      } else {
        lastTriggeredSpotIdRef.current = null;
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
          const bias = p.oxNpcBias ?? "O";
          const opposite = bias === "O" ? "X" : "O";
          oxChoice = idx % 3 === 0 ? opposite : bias;
        }
        npcs[idx] = stepNpcActor(npc, dt, { oxChoiceTarget: oxChoice });
      }

      // 파티클 & 클릭 파문 업데이트
      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const pt = particles[i]!;
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }

      const ripples = ripplesRef.current;
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i]!;
        rp.age += dt;
        if (rp.age >= 0.55) {
          ripples.splice(i, 1);
        }
      }

      // 캔버스 렌더링
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          if (
            canvas.width !== VIEWPORT_WIDTH * dpr ||
            canvas.height !== VIEWPORT_HEIGHT * dpr
          ) {
            canvas.width = VIEWPORT_WIDTH * dpr;
            canvas.height = VIEWPORT_HEIGHT * dpr;
          }
          const targetLayerScale = Math.min(dpr, 1.5);
          if (!staticLayer || staticLayerScale !== targetLayerScale) {
            staticLayer = buildStaticTownLayer(targetLayerScale);
            staticLayerScale = targetLayerScale;
          }

          const camX = cameraRef.current.x;
          const camY = cameraRef.current.y;

          ctx.save();
          ctx.scale(dpr, dpr);

          // 1. 오프스크린 대형 맵의 카메라 뷰포트 슬라이스 고속 복사
          ctx.drawImage(
            staticLayer,
            camX * staticLayerScale,
            camY * staticLayerScale,
            VIEWPORT_WIDTH * staticLayerScale,
            VIEWPORT_HEIGHT * staticLayerScale,
            0,
            0,
            VIEWPORT_WIDTH,
            VIEWPORT_HEIGHT,
          );

          // 2. 월드 좌표계 변환 (카메라 오프셋)
          ctx.save();
          ctx.translate(-camX, -camY);

          // 중앙 분수대 애니메이션
          ctx.save();
          ctx.translate(960, 612);
          ctx.fillStyle = "#94a3b8";
          ctx.beginPath();
          ctx.arc(0, 0, 38, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#38bdf8";
          ctx.beginPath();
          ctx.arc(0, 0, 29, 0, Math.PI * 2);
          ctx.fill();
          const ripple1 = 9 + ((now / 18) % 18);
          ctx.strokeStyle = `rgba(255,255,255,${Math.max(0.15, 1 - ripple1 / 27)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, ripple1, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "#e0f2fe";
          ctx.beginPath();
          ctx.arc(0, 0, 5 + Math.sin(now / 140) * 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 서쪽 오리 연못 물결 반짝임
          ctx.strokeStyle = "rgba(255,255,255,0.55)";
          ctx.lineWidth = 2;
          const shimmerOffset = Math.sin(now / 420) * 6;
          ctx.beginPath();
          ctx.moveTo(282 + shimmerOffset, 490);
          ctx.lineTo(318 + shimmerOffset, 490);
          ctx.moveTo(300 - shimmerOffset, 718);
          ctx.lineTo(342 - shimmerOffset, 718);
          ctx.stroke();

          // 스피드 부스트 패드 렌더링
          const pulsePhase = (now / 450) % 1;
          for (const pad of SPEED_BOOST_PADS) {
            const { rect } = pad;
            ctx.save();
            ctx.fillStyle = "rgba(16, 185, 129, 0.2)";
            ctx.strokeStyle = "#10b981";
            ctx.lineWidth = 2;
            drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 12);
            ctx.fill();
            ctx.stroke();

            const cx = rect.x + rect.width / 2;
            const cy = rect.y + rect.height / 2;
            ctx.translate(cx, cy);
            const rot =
              pad.direction === "up"
                ? 0
                : pad.direction === "right"
                  ? Math.PI / 2
                  : pad.direction === "down"
                    ? Math.PI
                    : -Math.PI / 2;
            ctx.rotate(rot);

            for (let k = -1; k <= 1; k += 1) {
              const alpha = 0.35 + 0.65 * Math.abs(Math.sin((pulsePhase + k * 0.25) * Math.PI));
              ctx.strokeStyle = `rgba(5, 150, 105, ${alpha})`;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(-10, k * 9 + 4);
              ctx.lineTo(0, k * 9 - 5);
              ctx.lineTo(10, k * 9 + 4);
              ctx.stroke();
            }
            ctx.restore();
          }

          // 동적 구역 테두리/출입구 매트 + 호버 하이라이트 + O/X 발판
          const hovered = hoverTargetRef.current;
          for (const zone of TOWN_ZONES) {
            const { rect } = zone;
            const isActive = currentZone === zone.id;
            const isHovered = hovered?.kind === "zone" && hovered.id === zone.id;

            if (zone.id === "ox_plaza") {
              ctx.strokeStyle = isActive || isHovered ? "#2563eb" : "#93c5fd";
              ctx.lineWidth = isActive || isHovered ? 4.5 : 2.5;
              drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 28);
              ctx.stroke();

              // O 발판
              const onO = currentPad === "O";
              ctx.fillStyle = onO ? "#bfdbfe" : "#dbeafe";
              ctx.strokeStyle = onO ? "#1d4ed8" : "#60a5fa";
              ctx.lineWidth = onO ? 4.5 : 2.5;
              drawRoundedRect(
                ctx,
                OX_PAD_O.x,
                OX_PAD_O.y,
                OX_PAD_O.width,
                OX_PAD_O.height,
                20,
              );
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = "#1d4ed8";
              ctx.font = "900 54px Pretendard, sans-serif";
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
              ctx.lineWidth = onX ? 4.5 : 2.5;
              drawRoundedRect(
                ctx,
                OX_PAD_X.x,
                OX_PAD_X.y,
                OX_PAD_X.width,
                OX_PAD_X.height,
                20,
              );
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = "#be123c";
              ctx.font = "900 54px Pretendard, sans-serif";
              ctx.fillText(
                "X",
                OX_PAD_X.x + OX_PAD_X.width / 2,
                OX_PAD_X.y + OX_PAD_X.height / 2,
              );
              continue;
            }

            // 호버/활성 시 건물 전체 외곽을 감싸는 글로우 & 강조 테두리 (지붕/간판을 절대 가로지르지 않음)
            if (isHovered || isActive) {
              ctx.save();
              ctx.strokeStyle = zone.color;
              ctx.lineWidth = isHovered ? 7 : 4;
              ctx.globalAlpha = isHovered ? 0.28 : 0.45;
              drawRoundedRect(
                ctx,
                rect.x - 10,
                rect.y - 4,
                rect.width + 20,
                rect.height + 8,
                20,
              );
              ctx.stroke();
              ctx.restore();

              ctx.strokeStyle = zone.color;
              ctx.lineWidth = 3;
              drawRoundedRect(
                ctx,
                rect.x - 7,
                rect.y - 1,
                rect.width + 14,
                rect.height + 2,
                18,
              );
              ctx.stroke();
            }

            // 건물 진입로 앞 웰컴 매트 (북쪽 건물은 아래쪽, 남쪽 건물은 위쪽 진입로에 배치)
            const matY =
              rect.y < 500 ? rect.y + rect.height + 4 : rect.y - 22;
            ctx.fillStyle = isActive || isHovered ? zone.color : "#cbd5e1";
            drawRoundedRect(ctx, rect.x + rect.width / 2 - 36, matY, 72, 16, 8);
            ctx.fill();
            ctx.fillStyle = isActive || isHovered ? "#ffffff" : "#475569";
            ctx.font = "700 9.5px Pretendard, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("입구", rect.x + rect.width / 2, matY + 8.5);
          }

          // 숨겨진 6개 금융 보물 포인트 렌더링
          const discoveredSet = new Set(p.discoveredSpotIds);
          for (const spot of TOWN_DISCOVERY_SPOTS) {
            const found = discoveredSet.has(spot.id);
            const isHoveredSpot =
              hovered?.kind === "spot" && hovered.spot.id === spot.id;
            const floatY = Math.sin(now / 320 + spot.x) * 3.5;

            ctx.save();
            ctx.translate(spot.x, spot.y);

            // 반짝이는 오라 링
            ctx.strokeStyle = found
              ? "rgba(16, 185, 129, 0.55)"
              : `rgba(245, 158, 11, ${0.45 + Math.sin(now / 220) * 0.35})`;
            ctx.lineWidth = isHoveredSpot ? 3.5 : 2.2;
            ctx.beginPath();
            ctx.arc(0, 0, isHoveredSpot ? 22 : 18 + Math.sin(now / 260) * 2.5, 0, Math.PI * 2);
            ctx.stroke();

            // 원형 코인/보물 배지
            ctx.fillStyle = found ? "#ecfdf5" : "#fef3c7";
            ctx.strokeStyle = found ? "#10b981" : "#f59e0b";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, floatY, 15, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.font = "16px Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(spot.emoji, 0, floatY + 1);

            if (!found) {
              ctx.fillStyle = "#dc2626";
              ctx.beginPath();
              ctx.arc(11, floatY - 11, 6, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#ffffff";
              ctx.font = "900 9px Pretendard, sans-serif";
              ctx.fillText("!", 11, floatY - 10.5);
            } else {
              ctx.fillStyle = "#10b981";
              ctx.beginPath();
              ctx.arc(11, floatY - 11, 6, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#ffffff";
              ctx.font = "900 8.5px Pretendard, sans-serif";
              ctx.fillText("✓", 11, floatY - 10.5);
            }

            ctx.restore();
          }

          // 클릭 파문(Ripple)
          for (const rp of ripples) {
            const t = rp.age / 0.55;
            ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - t) * 0.9})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, 6 + t * 24, 0, Math.PI * 2);
            ctx.stroke();
          }

          // 클릭 이동 목표 링
          if (targetPointRef.current) {
            const tp = targetPointRef.current.point;
            ctx.strokeStyle = "#10b981";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(tp.x, tp.y, 9 + Math.sin(now / 150) * 3, 0, Math.PI * 2);
            ctx.stroke();
          }

          // 파티클 렌더링
          for (const pt of particles) {
            const alpha = 1 - pt.life / pt.maxLife;
            ctx.save();
            ctx.globalAlpha = Math.max(0, alpha);
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 깊이(Y좌표) 정렬 후 NPC + 같은 반 친구 + 플레이어 렌더링
          const actors: Array<{ y: number; draw: () => void }> = [];
          if (p.showNpcs) {
            for (const npc of npcs) {
              const npcMoving = Math.hypot(npc.vx, npc.vy) > 5;
              const distToPlayer = Math.hypot(
                npc.x - playerRef.current.x,
                npc.y - playerRef.current.y,
              );
              const showGreeting =
                !p.oxRoundActive && distToPlayer < 110 ? npc.greeting : null;

              actors.push({
                y: npc.y,
                draw: () =>
                  drawCharacter(ctx, npc.x, npc.y, npc.color, npc.name, {
                    bobOffset: npcMoving
                      ? Math.sin(now / 110 + npc.homeX) * 2
                      : 0,
                    walkPhase: npcMoving ? now / 95 + npc.homeX : 0,
                    speechText: showGreeting,
                    nowMs: now,
                  }),
              });
            }
          }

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
                  boosted: isBoosted,
                  nowMs: now,
                  bobOffset: isMoving ? Math.sin(walkPhase) * 2.5 : 0,
                  jumpOffset: jumpHeightRef.current,
                  walkPhase: isMoving ? walkPhase : 0,
                },
              ),
          });

          actors.sort((a, b) => a.y - b.y);
          for (const a of actors) a.draw();

          // 호버 툴팁 (월드 오브젝트 위)
          if (hovered && hovered.kind !== "minimap") {
            const text =
              hovered.kind === "zone"
                ? `${hovered.label} · 클릭해서 이동`
                : `${hovered.spot.emoji} ${hovered.spot.title} · 클릭해서 확인`;
            const tx = hovered.kind === "zone" ? hovered.x : hovered.spot.x;
            const ty =
              hovered.kind === "zone" ? hovered.y - 16 : hovered.spot.y - 32;

            ctx.font = "700 11.5px Pretendard, sans-serif";
            const tw = ctx.measureText(text).width + 20;
            ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
            drawRoundedRect(ctx, tx - tw / 2, ty - 14, tw, 26, 13);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(text, tx, ty - 1);
          }

          ctx.restore(); // 월드 좌표계 종료

          // 3. 우측 상단 인터랙티브 RPG 미니맵 (스크린 고정 HUD)
          ctx.save();
          ctx.translate(MINIMAP_X, MINIMAP_Y);

          ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
          ctx.strokeStyle =
            hovered?.kind === "minimap"
              ? "rgba(52, 211, 153, 0.95)"
              : "rgba(255, 255, 255, 0.25)";
          ctx.lineWidth = hovered?.kind === "minimap" ? 2.4 : 1.5;
          drawRoundedRect(ctx, 0, 0, MINIMAP_W, MINIMAP_H, 12);
          ctx.fill();
          ctx.stroke();

          const sx = MINIMAP_W / WORLD_WIDTH;
          const sy = MINIMAP_H / WORLD_HEIGHT;

          // 미니맵 도로
          ctx.fillStyle = "rgba(254, 243, 199, 0.28)";
          ctx.fillRect(210 * sx, 565 * sy, 1500 * sx, 94 * sy);
          ctx.fillRect(905 * sx, 315 * sy, 110 * sx, 815 * sy);

          // 미니맵 5대 구역 블록
          for (const zone of TOWN_ZONES) {
            ctx.fillStyle = zone.color;
            drawRoundedRect(
              ctx,
              zone.rect.x * sx,
              zone.rect.y * sy,
              zone.rect.width * sx,
              zone.rect.height * sy,
              3,
            );
            ctx.fill();
          }

          // 미발견 보물 포인트(금색 점)
          for (const spot of TOWN_DISCOVERY_SPOTS) {
            if (discoveredSet.has(spot.id)) continue;
            ctx.fillStyle = "#facc15";
            ctx.beginPath();
            ctx.arc(spot.x * sx, spot.y * sy, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }

          // 실제 접속 친구(초록 점)
          for (const mate of p.classmates) {
            ctx.fillStyle = "#34d399";
            ctx.beginPath();
            ctx.arc(mate.x * sx, mate.y * sy, 2.8, 0, Math.PI * 2);
            ctx.fill();
          }

          // 현재 카메라 시야 박스
          ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
          ctx.lineWidth = 1;
          ctx.strokeRect(
            camX * sx,
            camY * sy,
            VIEWPORT_WIDTH * sx,
            VIEWPORT_HEIGHT * sy,
          );

          // 플레이어 위치 점
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#10b981";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(
            playerRef.current.x * sx,
            playerRef.current.y * sy,
            3.8,
            0,
            Math.PI * 2,
          );
          ctx.fill();
          ctx.stroke();

          // 미니맵 라벨
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          ctx.font = "700 9px Pretendard, sans-serif";
          ctx.textAlign = "left";
          ctx.textBaseline = "bottom";
          ctx.fillText("🗺️ 미니맵 (클릭 이동)", 6, MINIMAP_H - 4);

          ctx.restore();

          // 부스트 활성 배지 (좌하단)
          if (isBoosted) {
            const remain = Math.max(0.1, (speedBoostUntilRef.current - now) / 1000);
            ctx.fillStyle = "rgba(245, 158, 11, 0.92)";
            drawRoundedRect(ctx, 14, VIEWPORT_HEIGHT - 38, 128, 26, 13);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.font = "800 11px Pretendard, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(`⚡ 스피드 부스트 ${remain.toFixed(1)}s`, 78, VIEWPORT_HEIGHT - 25);
          }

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

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * VIEWPORT_WIDTH;
    const vy = ((clientY - rect.top) / rect.height) * VIEWPORT_HEIGHT;
    return {
      vx,
      vy,
      wx: vx + cameraRef.current.x,
      wy: vy + cameraRef.current.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabledInput) {
      hoverTargetRef.current = null;
      return;
    }
    const coords = toCanvasCoords(e.clientX, e.clientY);
    if (!coords) return;

    // 1. 미니맵 호버 체크
    if (
      coords.vx >= MINIMAP_X &&
      coords.vx <= MINIMAP_X + MINIMAP_W &&
      coords.vy >= MINIMAP_Y &&
      coords.vy <= MINIMAP_Y + MINIMAP_H
    ) {
      hoverTargetRef.current = { kind: "minimap" };
      if (cursorMode !== "pointer") setCursorMode("pointer");
      return;
    }

    // 2. 숨겨진 탐험 포인트 호버 체크
    const spot = detectDiscoverySpot({ x: coords.wx, y: coords.wy }, 24);
    if (spot) {
      hoverTargetRef.current = { kind: "spot", spot };
      if (cursorMode !== "pointer") setCursorMode("pointer");
      return;
    }

    // 3. 5대 건물/구역 호버 체크
    const zone = TOWN_ZONES.find(
      (z) =>
        coords.wx >= z.rect.x &&
        coords.wx <= z.rect.x + z.rect.width &&
        coords.wy >= z.rect.y &&
        coords.wy <= z.rect.y + z.rect.height,
    );
    if (zone) {
      hoverTargetRef.current = {
        kind: "zone",
        id: zone.id,
        label: `${zone.emoji} ${zone.label}`,
        x: zone.rect.x + zone.rect.width / 2,
        y: zone.rect.y,
      };
      if (cursorMode !== "pointer") setCursorMode("pointer");
      return;
    }

    hoverTargetRef.current = null;
    if (cursorMode !== "default") setCursorMode("default");
  };

  const handlePointerLeave = () => {
    hoverTargetRef.current = null;
    if (cursorMode !== "default") setCursorMode("default");
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (disabledInput) return;
    const coords = toCanvasCoords(e.clientX, e.clientY);
    if (!coords) return;

    // 1. 미니맵 클릭 → 해당 월드 좌표로 즉시 이동 시작!
    if (
      coords.vx >= MINIMAP_X &&
      coords.vx <= MINIMAP_X + MINIMAP_W &&
      coords.vy >= MINIMAP_Y &&
      coords.vy <= MINIMAP_Y + MINIMAP_H
    ) {
      const targetX = ((coords.vx - MINIMAP_X) / MINIMAP_W) * WORLD_WIDTH;
      const targetY = ((coords.vy - MINIMAP_Y) / MINIMAP_H) * WORLD_HEIGHT;
      ripplesRef.current.push({ x: targetX, y: targetY, age: 0 });
      targetPointRef.current = { point: { x: targetX, y: targetY } };
      return;
    }

    // 2. 숨겨진 보물 포인트 클릭
    const clickedSpot = detectDiscoverySpot({ x: coords.wx, y: coords.wy }, 26);
    if (clickedSpot) {
      ripplesRef.current.push({ x: clickedSpot.x, y: clickedSpot.y, age: 0 });
      if (
        Math.hypot(
          playerRef.current.x - clickedSpot.x,
          playerRef.current.y - clickedSpot.y,
        ) <= 65
      ) {
        spawnBurst(clickedSpot.x, clickedSpot.y, 16, [
          "#facc15",
          "#34d399",
          "#60a5fa",
          "#f472b6",
        ]);
        onDiscoverySpot?.(clickedSpot);
        return;
      }
      targetPointRef.current = {
        point: { x: clickedSpot.x, y: clickedSpot.y },
        spot: clickedSpot,
      };
      return;
    }

    // 3. 건물을 직접 클릭했는지 확인 (OX 광장은 발판 이동 우선)
    const clickedZone = TOWN_ZONES.find(
      (z) =>
        z.id !== "ox_plaza" &&
        coords.wx >= z.rect.x &&
        coords.wx <= z.rect.x + z.rect.width &&
        coords.wy >= z.rect.y &&
        coords.wy <= z.rect.y + z.rect.height,
    );

    if (clickedZone) {
      if (detectActiveZone(playerRef.current) === clickedZone.id) {
        onZoneActivate(clickedZone.id);
        return;
      }
      const dest = {
        x: clickedZone.triggerRect.x + clickedZone.triggerRect.width / 2,
        y: clickedZone.triggerRect.y + clickedZone.triggerRect.height / 2,
      };
      ripplesRef.current.push({ x: dest.x, y: dest.y, age: 0 });
      targetPointRef.current = { point: dest, openZone: clickedZone.id };
      return;
    }

    // 4. 일반 지형 클릭 → 파문 애니메이션 + 걸어가기
    ripplesRef.current.push({ x: coords.wx, y: coords.wy, age: 0 });
    targetPointRef.current = { point: { x: coords.wx, y: coords.wy } };
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleCanvasClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-label="유스핀 타운 2D RPG 메타버스 맵 (방향키, 지도 클릭, 미니맵 클릭으로 탐험)"
      className={`mx-auto block h-auto max-h-[64dvh] w-full max-w-full rounded-2xl border-2 border-emerald-900/15 bg-emerald-100 shadow-lg touch-none object-contain transition-shadow hover:shadow-xl ${
        cursorMode === "pointer" ? "cursor-pointer" : "cursor-crosshair"
      }`}
      style={{ aspectRatio: `${VIEWPORT_WIDTH} / ${VIEWPORT_HEIGHT}` }}
    />
  );
}
