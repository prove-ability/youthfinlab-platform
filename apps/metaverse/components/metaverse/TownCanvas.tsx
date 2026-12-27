"use client";

import { useEffect, useRef, useState } from "react";
import type * as THREE_NS from "three";
import {
  resolveAvatarCharacterId,
  BASE_PLAYER_SPEED,
  BICYCLE_ITEM_ID,
  BICYCLE_SPEED_MULTIPLIER,
  CAMPUS_STAIRCASES,
  CAMPUS_UPPER_FLOOR_Y,
  computeCameraPosition,
  createInitialNpcs,
  detectActiveZone,
  detectDiscoverySpot,
  detectOxPad,
  detectSpeedPad,
  detectStaircase,
  getCampusFloor,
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
import {
  applyStudioLighting3D,
  createCharacterRig3D,
  loadThreeCharacterDeps,
  updateCharacterRig3D,
  type Character3DRig,
} from "@/lib/character-3d";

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
  onFloorChange?: (floor: "2F" | "1F") => void;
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

const MINIMAP_W = 172;
const MINIMAP_H = 114;
const MINIMAP_MARGIN = 14;
const MINIMAP_X = VIEWPORT_WIDTH - MINIMAP_W - MINIMAP_MARGIN;
const MINIMAP_Y = MINIMAP_MARGIN;
const CHAR_INK = "#2A2135";

const NPC_STYLES: ReadonlyArray<EquippedCosmetics> = [
  { character: "char-male-a", hair: "hair-short", outfit: "outfit-uniform" },
  { character: "char-female-b", hair: "hair-twintail", outfit: "outfit-knit", hat: "hat-beret" },
  { character: "char-female-c", hair: "hair-ponytail", outfit: "outfit-gym" },
  { character: "char-male-b", hair: "hair-fluffy", outfit: "outfit-varsity", hat: "hat-cap" },
  { character: "char-female-d", hair: "hair-long", outfit: "outfit-uniform", eyewear: "eye-glasses" },
  { character: "char-female-e", hair: "hair-bob", outfit: "outfit-hoodie", hat: "hat-bunny" },
  { character: "char-male-d", hair: "hair-short", outfit: "outfit-varsity", hat: "hat-headset" },
  { character: "char-robot", hair: "hair-long", outfit: "outfit-knit", eyewear: "eye-blush-star" },
];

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

function drawTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  cherry = false,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = "rgba(15,23,42,0.13)";
  ctx.beginPath();
  ctx.ellipse(0, 22, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#78350f";
  drawRoundedRect(ctx, -5, 2, 10, 20, 3);
  ctx.fill();

  ctx.fillStyle = cherry ? "#f472b6" : "#15803d";
  ctx.beginPath();
  ctx.arc(0, -8, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = cherry ? "#f9a8d4" : "#16a34a";
  ctx.beginPath();
  ctx.arc(-8, -11, 14, 0, Math.PI * 2);
  ctx.arc(9, -7, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = cherry ? "#fce7f3" : "#4ade80";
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

  ctx.fillStyle = "rgba(254, 240, 138, 0.32)";
  ctx.beginPath();
  ctx.arc(0, -27, 15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fef08a";
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -27, 5.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawStaircase(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isGrand: boolean,
) {
  ctx.save();

  // 계단 그림자
  ctx.fillStyle = "rgba(15, 23, 42, 0.18)";
  drawRoundedRect(ctx, x - 4, y + 6, w + 8, h + 6, 8);
  ctx.fill();

  // 계단 베이스 프레임
  ctx.fillStyle = "#e2e8f0";
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();

  // 개별 계단 디딤판 (8단)
  const steps = 8;
  const stepH = (h - 8) / steps;
  for (let i = 0; i < steps; i += 1) {
    const sy = y + 4 + i * stepH;
    ctx.fillStyle = i % 2 === 0 ? "#f8fafc" : "#e2e8f0";
    ctx.fillRect(x + 8, sy, w - 16, stepH - 1.5);
    // 논슬립 골드/네이비 라인
    ctx.fillStyle = isGrand ? "rgba(37, 99, 235, 0.25)" : "rgba(100, 116, 139, 0.28)";
    ctx.fillRect(x + 8, sy + stepH - 3, w - 16, 2);
  }

  // 중앙 레드/네이비 카펫 러너 (중앙 대계단 포인트)
  if (isGrand) {
    ctx.fillStyle = "rgba(37, 99, 235, 0.16)";
    ctx.fillRect(x + w / 2 - 22, y + 4, 44, h - 8);
  }

  // 좌우 금속 핸드레일
  ctx.fillStyle = "#334155";
  drawRoundedRect(ctx, x - 2, y - 2, 9, h + 4, 4);
  ctx.fill();
  drawRoundedRect(ctx, x + w - 7, y - 2, 9, h + 4, 4);
  ctx.fill();

  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(x + 1, y + 2, 2.5, h - 4);
  ctx.fillRect(x + w - 4, y + 2, 2.5, h - 4);

  // 상단 2F / 하단 1F 안내 마크
  ctx.fillStyle = "#1e3a8a";
  ctx.font = "800 9.5px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("2F ▲", x + w / 2, y + 13);
  ctx.fillStyle = "#047857";
  ctx.fillText("1F ▼", x + w / 2, y + h - 11);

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
  const stride = Math.sin(options?.walkPhase ?? 0) * 2.8;
  const equipped = options?.equipped ?? {};
  const isNpc = !options?.isPlayer && !options?.isClassmate;

  const hairStyle = equipped.hair ?? "hair-bob";
  const hairColor = equipped.hairColor ?? (isNpc ? "#475569" : "#3B2822");
  const outfit = equipped.outfit ?? "outfit-uniform";

  const primaryTone =
    outfit === "outfit-uniform"
      ? "#1E3A5F"
      : outfit === "outfit-hoodie"
        ? "#10B981"
        : outfit === "outfit-knit"
          ? "#FDE68A"
          : outfit === "outfit-gym"
            ? "#0EA5E9"
            : color;

  ctx.save();
  ctx.translate(x, y);

  // 바닥 그림자
  const shadowScale = Math.max(0.65, 1 - jump / 55);
  ctx.fillStyle = "rgba(15,23,42,0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 17.5, 14 * shadowScale, 4.8 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // 스피드 부스트 오라
  if (options?.boosted) {
    ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(
      0,
      16,
      18 + Math.sin((options.nowMs ?? 0) / 90) * 3,
      7,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }

  // 자전거 (영구 버프 보유 시)
  if (options?.hasBike) {
    ctx.save();
    ctx.strokeStyle = "#047857";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-13, 13 - jump * 0.6, 5.8, 0, Math.PI * 2);
    ctx.arc(13, 13 - jump * 0.6, 5.8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-13, 13 - jump * 0.6);
    ctx.lineTo(0, 6 - jump * 0.6);
    ctx.lineTo(13, 13 - jump * 0.6);
    ctx.moveTo(8, 2 - jump * 0.6);
    ctx.lineTo(13, 13 - jump * 0.6);
    ctx.stroke();
    ctx.restore();
  }

  // 뒷머리 실루엣 (6종 헤어)
  ctx.fillStyle = hairColor;
  ctx.strokeStyle = CHAR_INK;
  ctx.lineWidth = 1.3;
  if (hairStyle === "hair-long") {
    ctx.beginPath();
    ctx.moveTo(-13, -12 + bob);
    ctx.bezierCurveTo(-16, -2 + bob, -15, 8 + bob, -12, 11 + bob);
    ctx.lineTo(12, 11 + bob);
    ctx.bezierCurveTo(15, 8 + bob, 16, -2 + bob, 13, -12 + bob);
    ctx.bezierCurveTo(11, -24 + bob, -11, -24 + bob, -13, -12 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hairStyle === "hair-twintail") {
    // 양옆 트윈테일 + 머리끈
    ctx.beginPath();
    ctx.ellipse(-15, -3 + bob, 4.5, 9, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(15, -3 + bob, 4.5, 9, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -12 + bob, 13, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(-12.5, -10.5 + bob, 2.2, 0, Math.PI * 2);
    ctx.arc(12.5, -10.5 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hairStyle === "hair-ponytail") {
    ctx.beginPath();
    ctx.ellipse(14.5, -7 + bob, 4.5, 9.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -12 + bob, 13, 11.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    drawRoundedRect(ctx, 10, -16 + bob, 3.5, 5, 1.5);
    ctx.fill();
    ctx.stroke();
  } else if (hairStyle === "hair-fluffy") {
    for (const [cx, cy, r] of [
      [-11, -10, 7],
      [11, -10, 7],
      [-7, -18, 7],
      [7, -18, 7],
    ] as const) {
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, -12 + bob, 13, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // hair-bob / hair-short
    ctx.beginPath();
    ctx.ellipse(
      0,
      -11.5 + bob,
      13.2,
      hairStyle === "hair-bob" ? 13 : 11.5,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();
  }

  // 스타라이트 망토 (뒤쪽 레이어)
  if (outfit === "outfit-cape") {
    const grad = ctx.createLinearGradient(-15, -3 + bob, 15, 15 + bob);
    grad.addColorStop(0, "#7c3aed");
    grad.addColorStop(1, "#311068");
    ctx.fillStyle = grad;
    ctx.strokeStyle = CHAR_INK;
    ctx.lineWidth = 1.3;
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

  // 다리 & 스니커즈
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = CHAR_INK;
  ctx.lineWidth = 1.3;
  drawRoundedRect(ctx, -6.8, 9 - jump + stride * 0.4, 5.2, 6.2, 2.3);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 1.6, 9 - jump - stride * 0.4, 5.2, 6.2, 2.3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, -7.8, 13.5 - jump + stride * 0.4, 6.8, 3.6, 1.8);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 1, 13.5 - jump - stride * 0.4, 6.8, 3.6, 1.8);
  ctx.fill();
  ctx.stroke();

  // 양팔 & 손
  const sleeveColor = outfit === "outfit-varsity" ? "#f8fafc" : primaryTone;
  ctx.fillStyle = sleeveColor;
  ctx.strokeStyle = CHAR_INK;
  ctx.lineWidth = 1.3;
  drawRoundedRect(ctx, -13.8, -0.5 + bob - stride * 0.35, 4.8, 9.2, 2.4);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 9, -0.5 + bob + stride * 0.35, 4.8, 9.2, 2.4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#fde6c4";
  ctx.beginPath();
  ctx.arc(-11.4, 8.6 + bob - stride * 0.35, 2.3, 0, Math.PI * 2);
  ctx.arc(11.4, 8.6 + bob + stride * 0.35, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 상체 의상
  ctx.fillStyle = primaryTone;
  ctx.strokeStyle = CHAR_INK;
  ctx.lineWidth = 1.4;
  drawRoundedRect(ctx, -10.2, -2 + bob, 20.4, 14.2, 6.2);
  ctx.fill();
  ctx.stroke();

  // 의상별 디테일
  if (outfit === "outfit-uniform") {
    // 흰 셔츠 V넥 + 넥타이 + 금색 교표
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-4.2, -2 + bob);
    ctx.lineTo(0, 5.2 + bob);
    ctx.lineTo(4.2, -2 + bob);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-1.4, 0.2 + bob);
    ctx.lineTo(1.4, 0.2 + bob);
    ctx.lineTo(1.8, 6.2 + bob);
    ctx.lineTo(0, 8 + bob);
    ctx.lineTo(-1.8, 6.2 + bob);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(5.5, 3 + bob, 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (outfit === "outfit-varsity") {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -1 + bob);
    ctx.lineTo(0, 11 + bob);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 6.5px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Y", 5, 4.5 + bob);
  } else if (outfit === "outfit-hoodie") {
    ctx.strokeStyle = "#ecfdf5";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-2.6, 0.5 + bob);
    ctx.lineTo(-2.6, 5 + bob);
    ctx.moveTo(2.6, 0.5 + bob);
    ctx.lineTo(2.6, 5 + bob);
    ctx.stroke();
    ctx.fillStyle = "#059669";
    drawRoundedRect(ctx, -5.5, 6.2 + bob, 11, 4.5, 2);
    ctx.fill();
  } else if (outfit === "outfit-knit") {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-4, -2 + bob);
    ctx.lineTo(0, 2.8 + bob);
    ctx.lineTo(4, -2 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(217, 119, 6, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-6, 5 + bob);
    ctx.lineTo(-3, 7.5 + bob);
    ctx.lineTo(0, 5 + bob);
    ctx.lineTo(3, 7.5 + bob);
    ctx.lineTo(6, 5 + bob);
    ctx.stroke();
  } else if (outfit === "outfit-gym") {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -1.5 + bob);
    ctx.lineTo(0, 11.5 + bob);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(-9, 3.5 + bob, 18, 2.6);
  } else if (outfit === "outfit-cape") {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-4, -2 + bob);
    ctx.quadraticCurveTo(0, 2 + bob, 4, -2 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#854d0e";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0.8 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 귀 & 얼굴
  ctx.fillStyle = "#fde6c4";
  ctx.strokeStyle = CHAR_INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(-11.4, -10.5 + bob, 2.5, 0, Math.PI * 2);
  ctx.arc(11.4, -10.5 + bob, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const faceGrad = ctx.createLinearGradient(0, -22 + bob, 0, 0 + bob);
  faceGrad.addColorStop(0, "#fff5e8");
  faceGrad.addColorStop(1, "#fcd8ba");
  ctx.fillStyle = faceGrad;
  ctx.strokeStyle = CHAR_INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, -11.2 + bob, 11.4, 10.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 대형 글로시 치비 눈
  ctx.fillStyle = "#221836";
  ctx.beginPath();
  ctx.ellipse(-4.3, -10.1 + bob, 2.1, 2.5, 0, 0, Math.PI * 2);
  ctx.ellipse(4.3, -10.1 + bob, 2.1, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-5, -11 + bob, 0.85, 0, Math.PI * 2);
  ctx.arc(3.6, -11 + bob, 0.85, 0, Math.PI * 2);
  ctx.fill();

  // 볼터치 & 밝은 미소
  ctx.fillStyle = "rgba(251,113,133,0.48)";
  ctx.beginPath();
  ctx.ellipse(-7.5, -7.2 + bob, 2.2, 1.2, 0, 0, Math.PI * 2);
  ctx.ellipse(7.5, -7.2 + bob, 2.2, 1.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#88392b";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, -7.4 + bob, 2.1, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();

  // 앞머리 (헤어스타일별)
  ctx.fillStyle = hairColor;
  ctx.beginPath();
  if (hairStyle === "hair-short") {
    ctx.moveTo(-11.6, -11.8 + bob);
    ctx.bezierCurveTo(-11, -21.5 + bob, -4, -22.8 + bob, 0, -22.8 + bob);
    ctx.bezierCurveTo(4.5, -22.8 + bob, 11, -21 + bob, 11.6, -12 + bob);
    ctx.quadraticCurveTo(6.5, -17 + bob, 2, -15 + bob);
    ctx.quadraticCurveTo(-2, -18 + bob, -6.5, -14.5 + bob);
    ctx.quadraticCurveTo(-9, -16 + bob, -11.6, -11.8 + bob);
  } else {
    ctx.moveTo(-11.8, -11 + bob);
    ctx.bezierCurveTo(-11.2, -21.5 + bob, -4, -22.8 + bob, 0, -22.8 + bob);
    ctx.bezierCurveTo(4, -22.8 + bob, 11.2, -21.5 + bob, 11.8, -11 + bob);
    ctx.quadraticCurveTo(7.5, -16 + bob, 4.2, -14.2 + bob);
    ctx.quadraticCurveTo(0, -17.5 + bob, -4.2, -14.2 + bob);
    ctx.quadraticCurveTo(-7.5, -16 + bob, -11.8, -11 + bob);
  }
  ctx.closePath();
  ctx.fill();

  // 실키 헤어 하이라이트
  ctx.strokeStyle = "rgba(255,255,255,0.34)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, -15 + bob, 6.2, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // 안경 / 얼굴 포인트 (3종)
  if (equipped.eyewear === "eye-sunglasses") {
    ctx.fillStyle = "rgba(15,23,42,0.9)";
    drawRoundedRect(ctx, -9.2, -13 + bob, 8, 5.2, 2);
    ctx.fill();
    drawRoundedRect(ctx, 1.2, -13 + bob, 8, 5.2, 2);
    ctx.fill();
    ctx.fillRect(-1.2, -11.2 + bob, 2.4, 1.5);
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-7.5, -9 + bob);
    ctx.lineTo(-5.2, -12 + bob);
    ctx.moveTo(2.9, -9 + bob);
    ctx.lineTo(5.2, -12 + bob);
    ctx.stroke();
  } else if (equipped.eyewear === "eye-glasses") {
    ctx.strokeStyle = "#6366f1";
    ctx.fillStyle = "rgba(224,231,255,0.26)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-4.3, -10.1 + bob, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(4.3, -10.1 + bob, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.7, -10.1 + bob);
    ctx.lineTo(0.7, -10.1 + bob);
    ctx.stroke();
  } else if (equipped.eyewear === "eye-blush-star") {
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 0.6;
    for (const sx of [-7.8, 7.8]) {
      ctx.beginPath();
      ctx.arc(sx, -7.2 + bob, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 모자 / 헤드웨어 (6종)
  if (equipped.hat === "hat-beret") {
    ctx.fillStyle = "#be123c";
    ctx.strokeStyle = CHAR_INK;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(1, -21 + bob, 12.2, 5.2, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#881337";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -25.5 + bob);
    ctx.lineTo(1.5, -28.2 + bob);
    ctx.stroke();
  } else if (equipped.hat === "hat-headset") {
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -12 + bob, 12.6, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.3;
    drawRoundedRect(ctx, -14.8, -14 + bob, 4.2, 8.5, 2);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, 10.6, -14 + bob, 4.2, 8.5, 2);
    ctx.fill();
    ctx.stroke();
  } else if (equipped.hat === "hat-bunny") {
    ctx.fillStyle = "#fff1f2";
    ctx.strokeStyle = CHAR_INK;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(-5.5, -28 + bob, 3, 7, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(5.5, -28 + bob, 3, 7, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f9a8d4";
    ctx.beginPath();
    ctx.ellipse(-5.5, -27.5 + bob, 1.4, 4.2, -0.18, 0, Math.PI * 2);
    ctx.ellipse(5.5, -27.5 + bob, 1.4, 4.2, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff1f2";
    ctx.strokeStyle = CHAR_INK;
    ctx.beginPath();
    ctx.arc(0, -18.5 + bob, 11.5, Math.PI * 1.12, Math.PI * 1.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (equipped.hat === "hat-cap") {
    ctx.fillStyle = "#2563eb";
    ctx.strokeStyle = CHAR_INK;
    ctx.lineWidth = 1.3;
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
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -14 + bob, 11, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    ctx.fillStyle = "#f472b6";
    ctx.strokeStyle = CHAR_INK;
    ctx.lineWidth = 1.3;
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
    ctx.lineWidth = 1.3;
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

  // 반려 펫 (4종)
  const petFloat = Math.sin((options?.nowMs ?? 0) / 240) * 2.2;
  if (equipped.pet === "pet-sprout") {
    const petY = 7 - jump * 0.4 + petFloat;
    ctx.fillStyle = "#86efac";
    ctx.strokeStyle = "#14532d";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(19.5, petY, 6, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.ellipse(17, petY - 6.6, 3.1, 1.6, -0.45, 0, Math.PI * 2);
    ctx.ellipse(22, petY - 6.6, 3.1, 1.6, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#14532d";
    ctx.beginPath();
    ctx.arc(17.7, petY, 0.9, 0, Math.PI * 2);
    ctx.arc(21.3, petY, 0.9, 0, Math.PI * 2);
    ctx.fill();
  } else if (equipped.pet === "pet-shiba") {
    const petY = 7.5 - jump * 0.4 + petFloat;
    ctx.fillStyle = "#f59e0b";
    ctx.strokeStyle = CHAR_INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(15, petY - 2);
    ctx.lineTo(14, petY - 8);
    ctx.lineTo(18.5, petY - 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(24, petY - 2);
    ctx.lineTo(25, petY - 8);
    ctx.lineTo(20.5, petY - 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(19.5, petY, 6.2, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fffbeb";
    ctx.beginPath();
    ctx.ellipse(19.5, petY + 1.8, 4.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CHAR_INK;
    ctx.beginPath();
    ctx.arc(17.5, petY - 0.5, 0.9, 0, Math.PI * 2);
    ctx.arc(21.5, petY - 0.5, 0.9, 0, Math.PI * 2);
    ctx.arc(19.5, petY + 1.2, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (equipped.pet === "pet-cat") {
    const petY = 7.5 - jump * 0.4 + petFloat;
    ctx.fillStyle = "#fdba74";
    ctx.strokeStyle = CHAR_INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(15, petY - 2);
    ctx.lineTo(14.5, petY - 8);
    ctx.lineTo(18.5, petY - 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(24, petY - 2);
    ctx.lineTo(24.5, petY - 8);
    ctx.lineTo(20.5, petY - 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(19.5, petY, 6, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = CHAR_INK;
    ctx.beginPath();
    ctx.arc(17.6, petY, 0.9, 0, Math.PI * 2);
    ctx.arc(21.4, petY, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f43f5e";
    ctx.beginPath();
    ctx.arc(19.5, petY + 1.6, 0.85, 0, Math.PI * 2);
    ctx.fill();
  } else if (equipped.pet === "pet-drone") {
    const petY = -4 - jump * 0.4 + petFloat * 1.4;
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.3;
    drawRoundedRect(ctx, 13.5, petY - 4.5, 12, 8.5, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(17.5, petY, 1.1, 0, Math.PI * 2);
    ctx.arc(21.5, petY, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(19.5, petY - 4.5);
    ctx.lineTo(19.5, petY - 8);
    ctx.stroke();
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
      ? "rgba(11,20,38,0.92)"
      : "rgba(5,150,105,0.92)";
    drawRoundedRect(ctx, -pillW / 2, 20, pillW, 18, 9);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 29.2);
  }

  // 이모티콘 말풍선 / 근접 NPC 인사
  if (options?.emote) {
    const floatY = Math.sin((options.nowMs ?? 0) / 220) * 2.5;
    const bubbleY = -48 + bob + floatY;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = options.isPlayer ? "#0f172a" : "#059669";
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, -16, bubbleY - 14, 32, 26, 12);
    ctx.fill();
    ctx.stroke();

    ctx.font =
      "16px Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(options.emote, 0, bubbleY - 1);
  } else if (options?.speechText) {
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

function drawActorNameAndBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  options?: {
    isPlayer?: boolean;
    isClassmate?: boolean;
    emote?: TownEmote | null;
    speechText?: string | null;
    jumpOffset?: number;
    nowMs?: number;
  },
) {
  const isNpc = !options?.isPlayer && !options?.isClassmate;
  const jump = options?.jumpOffset ?? 0;

  ctx.save();
  ctx.translate(x, y);

  if (isNpc) {
    const npcTag = "NPC";
    ctx.font = "800 8.5px Pretendard, sans-serif";
    const tagW = ctx.measureText(npcTag).width + 8;
    ctx.font = "600 10px Pretendard, sans-serif";
    const nameW = ctx.measureText(label).width;
    const pillW = tagW + nameW + 14;
    const startX = -pillW / 2;

    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.strokeStyle = "rgba(148,163,184,0.75)";
    ctx.lineWidth = 1.1;
    drawRoundedRect(ctx, startX, 24, pillW, 18, 9);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#64748b";
    drawRoundedRect(ctx, startX + 3, 26.5, tagW, 13, 6.5);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 8.5px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(npcTag, startX + 3 + tagW / 2, 33.2);

    ctx.fillStyle = "#1f2937";
    ctx.font = "600 10px Pretendard, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, startX + tagW + 7, 33.2);
  } else {
    ctx.font = "700 11px Pretendard, sans-serif";
    const textW = ctx.measureText(label).width;
    const pillW = textW + 14;
    ctx.fillStyle = options?.isPlayer
      ? "rgba(26,29,35,0.92)"
      : "rgba(28,130,84,0.94)";
    drawRoundedRect(ctx, -pillW / 2, 24, pillW, 18, 9);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 33.2);
  }

  if (options?.emote) {
    const floatY = Math.sin((options.nowMs ?? 0) / 220) * 2.5;
    const bubbleY = -48 - jump + floatY;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = options.isPlayer ? "#1a1d23" : "#1c8254";
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, -16, bubbleY - 14, 32, 26, 12);
    ctx.fill();
    ctx.stroke();

    ctx.font =
      "16px Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(options.emote, 0, bubbleY - 1);
  } else if (options?.speechText) {
    ctx.font = "600 10.5px Pretendard, sans-serif";
    const textW = ctx.measureText(options.speechText).width;
    const bw = textW + 18;
    const by = -48 - jump;
    ctx.fillStyle = "rgba(255,255,255,0.96)";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.4;
    drawRoundedRect(ctx, -bw / 2, by - 12, bw, 23, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#1a1d23";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(options.speechText, 0, by - 0.5);
  }

  ctx.restore();
}

function shortestAngleLerp(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/**
 * 1920×1280 2층 학교 캠퍼스 (2F 체육관 OX 아레나·교실동 ↔ 3개 계단 ↔ 1F 학교 운동장·매점·동아리실)
 * 오프스크린 1회 캐싱.
 */
function buildStaticTownLayer(scale: number): HTMLCanvasElement {
  const offscreen = document.createElement("canvas");
  offscreen.width = Math.round(WORLD_WIDTH * scale);
  offscreen.height = Math.round(WORLD_HEIGHT * scale);
  const ctx = offscreen.getContext("2d");
  if (!ctx) return offscreen;

  ctx.save();
  ctx.scale(scale, scale);

  // =========================================================================
  // 1. 2층 실내 교실동 & 복도 (y: 0 .. 460)
  // =========================================================================
  ctx.fillStyle = "#e8eef7";
  ctx.fillRect(0, 0, WORLD_WIDTH, 462);

  // 테라조 학교 복도 타일 격자
  ctx.strokeStyle = "rgba(148, 163, 184, 0.24)";
  ctx.lineWidth = 1;
  for (let tx = 0; tx < WORLD_WIDTH; tx += 48) {
    ctx.beginPath();
    ctx.moveTo(tx, 0);
    ctx.lineTo(tx, 460);
    ctx.stroke();
  }
  for (let ty = 0; ty < 460; ty += 48) {
    ctx.beginPath();
    ctx.moveTo(0, ty);
    ctx.lineTo(WORLD_WIDTH, ty);
    ctx.stroke();
  }

  // 2층 상단 학교 벽면 몰딩
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(0, 0, WORLD_WIDTH, 38);
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(0, 36, WORLD_WIDTH, 4);

  // 2층 복도 러너 카펫 (교실 ↔ 체육관 ↔ 학생은행)
  ctx.fillStyle = "#dbeafe";
  drawRoundedRect(ctx, 180, 342, 1560, 74, 18);
  ctx.fill();
  ctx.strokeStyle = "#93c5fd";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 184, 346, 1552, 66, 15);
  ctx.stroke();

  // 2층 라커룸 / 게시판 장식 (복도 양옆)
  for (const lx of [470, 550, 1310, 1390]) {
    ctx.fillStyle = "#334155";
    drawRoundedRect(ctx, lx, 64, 58, 34, 6);
    ctx.fill();
    ctx.fillStyle = "#64748b";
    ctx.fillRect(lx + 6, 70, 14, 22);
    ctx.fillRect(lx + 23, 70, 14, 22);
    ctx.fillRect(lx + 40, 70, 12, 22);
  }

  // 2층 층수 표시 바닥 데칼
  ctx.fillStyle = "rgba(30, 58, 138, 0.12)";
  ctx.font = "900 44px Pretendard, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("2F CAMPUS HALL", 56, 380);
  ctx.textAlign = "right";
  ctx.fillText("2F GYM & BANK", WORLD_WIDTH - 56, 380);

  // =========================================================================
  // 2. 1층 학교 운동장 & 교정 잔디 (y: 462 .. 1280)
  // =========================================================================
  ctx.fillStyle = "#dcfce7";
  ctx.fillRect(0, 462, WORLD_WIDTH, WORLD_HEIGHT - 462);

  // 잔디 텍스처
  ctx.fillStyle = "#bbf7d0";
  for (let gx = 40; gx < WORLD_WIDTH - 40; gx += 76) {
    for (let gy = 505; gy < WORLD_HEIGHT - 40; gy += 76) {
      ctx.fillRect(gx, gy, 12, 4);
      ctx.fillRect(gx + 28, gy + 34, 8, 4);
    }
  }

  // 1층 학교 포장 보행로 (계단 → 운동장 → 매점/동아리실)
  ctx.fillStyle = "#f1f5f9";
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 180, 488, 1560, 58, 16);
  ctx.fill();
  ctx.stroke();

  // 좌우 캠퍼스 도로
  drawRoundedRect(ctx, 250, 515, 92, 320, 16);
  ctx.fill();
  drawRoundedRect(ctx, 1578, 515, 92, 320, 16);
  ctx.fill();
  // 하단 횡단 산책로 (매점 ↔ 벚꽃 공원 ↔ 동아리실)
  drawRoundedRect(ctx, 430, 910, 1060, 58, 20);
  ctx.fill();
  // 중앙 남북 통로
  drawRoundedRect(ctx, 906, 496, 108, 635, 22);
  ctx.fill();

  // 1층 학교 육상 트랙 & 축구장 (중앙 운동장)
  // 외곽 테라코타 우레탄 육상 트랙
  ctx.fillStyle = "#e07a5f";
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 510, 560, 900, 324, 156);
  ctx.fill();
  ctx.stroke();

  // 육상 레인 라인
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 532, 580, 856, 284, 138);
  ctx.stroke();
  drawRoundedRect(ctx, 554, 600, 812, 244, 118);
  ctx.stroke();

  // 내부 인조잔디 축구 필드
  ctx.fillStyle = "#22c55e";
  drawRoundedRect(ctx, 580, 618, 760, 208, 100);
  ctx.fill();

  // 잔디 스트라이프
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  for (let sx = 620; sx < 1300; sx += 76) {
    ctx.fillRect(sx, 622, 38, 200);
  }

  // 축구장 하프라인 & 센터 서클
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(960, 622);
  ctx.lineTo(960, 822);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(960, 722, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(960, 722, 4, 0, Math.PI * 2);
  ctx.fill();

  // 양쪽 미니 골대
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3.5;
  ctx.strokeRect(592, 686, 26, 72);
  ctx.strokeRect(1302, 686, 26, 72);

  // 남쪽 교정 벚꽃 공원
  ctx.fillStyle = "#bbf7d0";
  ctx.beginPath();
  ctx.ellipse(960, 1120, 410, 128, 0, 0, Math.PI * 2);
  ctx.fill();

  // 피크닉 매트
  ctx.fillStyle = "#fef2f2";
  ctx.strokeStyle = "#fca5a5";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 1086, 1082, 96, 68, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fecaca";
  for (let rx = 1098; rx < 1174; rx += 22) {
    ctx.fillRect(rx, 1086, 10, 60);
  }

  // =========================================================================
  // 3. 2F ↔ 1F 층간 난간 벽체 + 3개 보행 가능 계단
  // =========================================================================
  // 난간 하단 드롭 섀도우 (2층이 떠 있는 입체감)
  ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
  ctx.fillRect(0, 480, WORLD_WIDTH, 14);

  // 콘크리트 난간 벽체 구간 (계단 3곳 제외)
  const wallSegments = [
    [0, 234],
    [358, 524],
    [1038, 524],
    [1686, 234],
  ] as const;
  for (const [wx, ww] of wallSegments) {
    ctx.fillStyle = "#475569";
    ctx.fillRect(wx, 454, ww, 28);
    // 상단 밝은 핸드레일 캡
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(wx, 454, ww, 7);
    // 유리/철제 난간 장식 바
    ctx.fillStyle = "rgba(226, 232, 240, 0.35)";
    for (let bx = wx + 18; bx < wx + ww - 18; bx += 36) {
      ctx.fillRect(bx, 464, 16, 10);
    }
  }

  // 3개의 실제 계단 렌더링
  for (const stair of CAMPUS_STAIRCASES) {
    drawStaircase(
      ctx,
      stair.rect.x,
      stair.rect.y,
      stair.rect.width,
      stair.rect.height,
      stair.id === "stairs-center",
    );
  }

  // =========================================================================
  // 4. 1F 서쪽 생태 연못 + 나무 다리
  // =========================================================================
  ctx.fillStyle = "#bae6fd";
  drawRoundedRect(ctx, 245, 505, 140, 248, 44);
  ctx.fill();
  ctx.fillStyle = "#38bdf8";
  drawRoundedRect(ctx, 256, 516, 118, 226, 36);
  ctx.fill();
  // 연잎
  ctx.fillStyle = "#22c55e";
  ctx.beginPath();
  ctx.arc(290, 545, 10, 0.2, Math.PI * 1.85);
  ctx.lineTo(290, 545);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(336, 706, 12, 0.5, Math.PI * 2.1);
  ctx.lineTo(336, 706);
  ctx.fill();
  // 중앙 나무 다리 (y: 585..655 통과 가능)
  ctx.fillStyle = "#b45309";
  ctx.strokeStyle = "#78350f";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 236, 586, 158, 70, 8);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#92400e";
  ctx.lineWidth = 2;
  for (let bx = 252; bx < 388; bx += 16) {
    ctx.beginPath();
    ctx.moveTo(bx, 588);
    ctx.lineTo(bx, 654);
    ctx.stroke();
  }

  // =========================================================================
  // 5. 5대 핵심 학교 캠퍼스 구역 / 건물 본체
  // =========================================================================
  for (const zone of TOWN_ZONES) {
    const { rect } = zone;

    if (zone.id === "ox_plaza") {
      // 2F 체육관 원목 농구코트 OX 아레나
      ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
      drawRoundedRect(ctx, rect.x + 6, rect.y + 10, rect.width, rect.height, 26);
      ctx.fill();

      // 체육관 외곽 딥네이비 프레임
      ctx.fillStyle = "#1e293b";
      drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 24);
      ctx.fill();

      // 원목 마루 농구코트
      const courtX = rect.x + 14;
      const courtY = rect.y + 50;
      const courtW = rect.width - 28;
      const courtH = rect.height - 64;
      ctx.fillStyle = "#e8b979";
      drawRoundedRect(ctx, courtX, courtY, courtW, courtH, 16);
      ctx.fill();

      // 원목 마루 결 스트라이프
      ctx.fillStyle = "rgba(180, 83, 9, 0.08)";
      for (let py = courtY + 14; py < courtY + courtH; py += 20) {
        ctx.fillRect(courtX + 6, py, courtW - 12, 8);
      }

      // 농구코트 흰색 라인 (센터라인, 센터서클, 양쪽 페인트존)
      ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, courtX + 6, courtY + 6, courtW - 12, courtH - 12, 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rect.x + rect.width / 2, courtY + 6);
      ctx.lineTo(rect.x + rect.width / 2, courtY + courtH - 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rect.x + rect.width / 2, courtY + courtH / 2, 36, 0, Math.PI * 2);
      ctx.stroke();

      // 좌우 농구 골대 백보드 & 림
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2;
      ctx.fillRect(courtX + 8, courtY + courtH / 2 - 22, 6, 44);
      ctx.strokeRect(courtX + 8, courtY + courtH / 2 - 22, 6, 44);
      ctx.fillRect(courtX + courtW - 14, courtY + courtH / 2 - 22, 6, 44);
      ctx.strokeRect(courtX + courtW - 14, courtY + courtH / 2 - 22, 6, 44);

      ctx.strokeStyle = "#ea580c";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(courtX + 20, courtY + courtH / 2, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(courtX + courtW - 20, courtY + courtH / 2, 6, 0, Math.PI * 2);
      ctx.stroke();

      // 상단 체육관 스코어보드 배너
      ctx.fillStyle = "#0f172a";
      drawRoundedRect(ctx, rect.x + 56, rect.y + 9, rect.width - 112, 34, 14);
      ctx.fill();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.6;
      drawRoundedRect(ctx, rect.x + 56, rect.y + 9, rect.width - 112, 34, 14);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 15px Pretendard, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        "🏀 2F 체육관 · OX 퀴즈 아레나",
        rect.x + rect.width / 2,
        rect.y + 26,
      );
      continue;
    }

    // 건물 그림자 & 본체 (지붕 아래로 깔끔하게 정렬된 외벽 테두리 - PR #94 수정 유지)
    ctx.fillStyle = "rgba(15,23,42,0.14)";
    drawRoundedRect(ctx, rect.x + 8, rect.y + 14, rect.width, rect.height - 6, 20);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, rect.x, rect.y + 42, rect.width, rect.height - 42, 16);
    ctx.fill();
    ctx.stroke();

    // 학교 건물 창문 디테일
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

    // 출입문 디테일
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
    ctx.arc(
      doorFrameX + doorFrameW - 10,
      doorFrameY + doorFrameH / 2,
      2.2,
      0,
      Math.PI * 2,
    );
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
    ctx.font = "800 15.5px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `${zone.emoji} ${zone.label}`,
      rect.x + rect.width / 2,
      rect.y + 27,
    );

    // 건물 설명
    ctx.fillStyle = "#475569";
    ctx.font = "700 12px Pretendard, sans-serif";
    ctx.fillText(
      zone.id === "quiz_center"
        ? "단답형 금융 퀴즈 교실"
        : zone.id === "bank"
          ? "저축 · 이자 · 목표"
          : zone.id === "shop"
            ? "경제 도구 · 마이룸 가구"
            : "방 꾸미기 · 리포트",
      rect.x + rect.width / 2,
      rect.y + 72,
    );
  }

  // 6. 운동장 조회대 & 방향 표지판
  ctx.fillStyle = "#475569";
  drawRoundedRect(ctx, 926, 514, 68, 22, 6);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.font = "800 10px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("⬆ 2F 체육관", 960, 525);

  // 7. 공원 벤치 & 가로등 & 꽃밭 & 벚꽃/교정 나무 숲
  const benches = [
    [760, 520],
    [1160, 520],
    [845, 1085],
    [1020, 1185],
    [520, 320],
    [1400, 320],
  ] as const;
  for (const [bx, by] of benches) drawBench(ctx, bx, by);

  const lamps = [
    [840, 505],
    [1080, 505],
    [450, 545],
    [1470, 545],
    [450, 885],
    [1470, 885],
  ] as const;
  for (const [lx, ly] of lamps) drawLampPost(ctx, lx, ly);

  const flowers = [
    [475, 650, "#fb7185"],
    [1445, 650, "#f472b6"],
    [660, 1055, "#f472b6"],
    [1245, 1055, "#c084fc"],
    [460, 745, "#fbbf24"],
    [1460, 745, "#60a5fa"],
  ] as const;
  for (const [fx, fy, fc] of flowers) drawFlowerCluster(ctx, fx, fy, fc);

  const trees = [
    [88, 560, 1.1, true],
    [95, 740, 1.05, false],
    [95, 965, 1.15, true],
    [135, 1130, 1.1, false],
    [1830, 560, 1.1, true],
    [1825, 745, 1.0, false],
    [1830, 975, 1.15, true],
    [1790, 1140, 1.1, false],
    [555, 1135, 1.15, true],
    [735, 1185, 1.05, true],
    [1210, 1185, 1.05, true],
    [1385, 1135, 1.15, true],
  ] as const;
  for (const [tx, ty, ts, isCherry] of trees) drawTree(ctx, tx, ty, ts, isCherry);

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
  onFloorChange,
  onZoneActivate,
  onDiscoverySpot,
  onSpeedBoost,
  onJump,
  onPositionSample,
}: TownCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const threeHostRef = useRef<HTMLDivElement>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement>(null);
  const [cursorMode, setCursorMode] = useState<"default" | "pointer">("default");
  const playerRef = useRef<Point2D>({ ...PLAYER_SPAWN });
  const playerFacingRef = useRef<number>(0);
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
  const lastFloorRef = useRef<"2F" | "1F">(getCampusFloor(PLAYER_SPAWN.y));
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
    onFloorChange,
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
      onFloorChange,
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
    onFloorChange,
    onZoneActivate,
    onDiscoverySpot,
    onSpeedBoost,
    onJump,
    onPositionSample,
  ]);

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
        [
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
          "w",
          "a",
          "s",
          "d",
        ].includes(key)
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
    let disposed = false;

    // 2D 캠퍼스 맵 위에서 CC0 Kenney 리깅 3D 캐릭터(플레이어·동료·NPC)를 렌더링하는 Three.js 오버레이 엔진
    const MAP_CHAR_SCALE = 68;
    const MAP_CHAR_TILT_X = 0.28;

    const threeState: {
      ready: boolean;
      renderer: THREE_NS.WebGLRenderer | null;
      scene: THREE_NS.Scene | null;
      camera: THREE_NS.OrthographicCamera | null;
      disposeLighting: (() => void) | null;
      rigs: Map<
        string,
        {
          sig: string;
          rig: Character3DRig | null;
          facingY: number;
        }
      >;
    } = {
      ready: false,
      renderer: null,
      scene: null,
      camera: null,
      disposeLighting: null,
      rigs: new Map(),
    };

    const initThreeOverlay = async () => {
      const host = threeHostRef.current;
      if (!host) return;
      try {
        const deps = await loadThreeCharacterDeps();
        if (disposed || !threeHostRef.current) return;
        const { THREE } = deps;

        const renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        });
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        renderer.setPixelRatio(dpr);
        renderer.setSize(VIEWPORT_WIDTH, VIEWPORT_HEIGHT, false);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        renderer.domElement.style.display = "block";
        threeHostRef.current.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(
          0,
          VIEWPORT_WIDTH,
          0,
          -VIEWPORT_HEIGHT,
          -2000,
          2000,
        );
        camera.position.set(0, 0, 1000);
        const disposeLighting = applyStudioLighting3D(deps, renderer, scene);

        threeState.renderer = renderer;
        threeState.scene = scene;
        threeState.camera = camera;
        threeState.disposeLighting = disposeLighting;
        threeState.ready = true;
      } catch {
        // WebGL 미지원 환경은 자동으로 2D 캐릭터 폴백 유지
      }
    };
    void initThreeOverlay();

    const ensureRig3D = (
      id: string,
      color: string,
      equipped: EquippedCosmetics | undefined,
      hasBike = false,
    ) => {
      if (!threeState.ready || !threeState.scene) {
        return null;
      }
      const charId = resolveAvatarCharacterId(equipped);
      const sig = `${charId}|${color}|${hasBike ? 1 : 0}|${equipped?.hat ?? ""}|${equipped?.eyewear ?? ""}|${equipped?.pet ?? ""}`;
      const existing = threeState.rigs.get(id);
      if (existing && existing.sig === sig) {
        return existing;
      }

      const entry = {
        sig,
        rig: existing?.rig ?? null,
        facingY: existing?.facingY ?? 0,
      };
      threeState.rigs.set(id, entry);

      void createCharacterRig3D({
        color,
        equipped,
        hasBike,
      })
        .then((nextRig) => {
          const current = threeState.rigs.get(id);
          if (disposed || !threeState.scene || current !== entry || current.sig !== sig) {
            nextRig.dispose();
            return;
          }
          if (entry.rig) {
            threeState.scene.remove(entry.rig.root);
            entry.rig.dispose();
          }
          nextRig.root.scale.setScalar(MAP_CHAR_SCALE);
          nextRig.actorGroup.rotation.x = MAP_CHAR_TILT_X;
          threeState.scene.add(nextRig.root);
          entry.rig = nextRig;
        })
        .catch(() => {
          // 개별 모델 로드 실패 시 다음 프레임 재시도 없이 조용히 무시
        });

      return entry;
    };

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

        if (
          dx === 0 &&
          dy === 0 &&
          (p.joystickDir.dx !== 0 || p.joystickDir.dy !== 0)
        ) {
          dx = p.joystickDir.dx;
          dy = p.joystickDir.dy;
          targetPointRef.current = null;
        }
      }

      let isMoving = false;
      const prevPlayer = { ...playerRef.current };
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

      const moveDx = playerRef.current.x - prevPlayer.x;
      const moveDy = playerRef.current.y - prevPlayer.y;
      if (Math.hypot(moveDx, moveDy) > 0.25) {
        const targetFacing = Math.atan2(moveDx, moveDy);
        playerFacingRef.current = shortestAngleLerp(
          playerFacingRef.current,
          targetFacing,
          Math.min(1, dt * 14),
        );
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

      // 계단 보행 감지 & 층수 전환
      const onStairs = detectStaircase(playerRef.current);
      const currentFloor = getCampusFloor(playerRef.current.y);
      if (currentFloor !== lastFloorRef.current) {
        lastFloorRef.current = currentFloor;
        p.onFloorChange?.(currentFloor);
      }

      // 걷기 발자국 먼지 / 부스트 스파클
      if (isMoving) {
        walkPhase += dt * (isBoosted ? 16 : onStairs ? 15 : 12);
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

      // 카메라 추적
      cameraRef.current = computeCameraPosition({
        player: playerRef.current,
        currentCamera: cameraRef.current,
        dtSeconds: dt,
      });

      // 스피드 부스트 패드 감지
      const boostPad = detectSpeedPad(playerRef.current);
      if (boostPad) {
        if (
          lastBoostPadIdRef.current !== boostPad.id ||
          now >= speedBoostUntilRef.current - 500
        ) {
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

          // 1. 오프스크린 대형 캠퍼스 맵의 카메라 뷰포트 슬라이스 고속 복사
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

          // 2. 월드 좌표계 변환
          ctx.save();
          ctx.translate(-camX, -camY);

          // 서쪽 생태 연못 물결 반짝임
          ctx.strokeStyle = "rgba(255,255,255,0.55)";
          ctx.lineWidth = 2;
          const shimmerOffset = Math.sin(now / 420) * 6;
          ctx.beginPath();
          ctx.moveTo(282 + shimmerOffset, 540);
          ctx.lineTo(318 + shimmerOffset, 540);
          ctx.moveTo(300 - shimmerOffset, 718);
          ctx.lineTo(342 - shimmerOffset, 718);
          ctx.stroke();

          // 스피드 부스트 패드 렌더링
          const pulsePhase = (now / 450) % 1;
          for (const pad of SPEED_BOOST_PADS) {
            const { rect } = pad;
            ctx.save();
            ctx.fillStyle = "rgba(37, 99, 235, 0.18)";
            ctx.strokeStyle = "#2563eb";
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
              const alpha =
                0.35 + 0.65 * Math.abs(Math.sin((pulsePhase + k * 0.25) * Math.PI));
              ctx.strokeStyle = `rgba(29, 78, 216, ${alpha})`;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(-10, k * 9 + 4);
              ctx.lineTo(0, k * 9 - 5);
              ctx.lineTo(10, k * 9 + 4);
              ctx.stroke();
            }
            ctx.restore();
          }

          // 동적 구역 하이라이트 & 2F 체육관 농구코트 O / X 존
          const hovered = hoverTargetRef.current;
          for (const zone of TOWN_ZONES) {
            const { rect } = zone;
            const isActive = currentZone === zone.id;
            const isHovered = hovered?.kind === "zone" && hovered.id === zone.id;

            if (zone.id === "ox_plaza") {
              if (isActive || isHovered) {
                ctx.strokeStyle = "#38bdf8";
                ctx.lineWidth = 4;
                drawRoundedRect(
                  ctx,
                  rect.x - 3,
                  rect.y - 3,
                  rect.width + 6,
                  rect.height + 6,
                  26,
                );
                ctx.stroke();
              }

              // O 존 (농구코트 왼쪽 반코트)
              const onO = currentPad === "O";
              ctx.fillStyle = onO
                ? "rgba(37, 99, 235, 0.34)"
                : "rgba(37, 99, 235, 0.16)";
              ctx.strokeStyle = onO ? "#1d4ed8" : "#2563eb";
              ctx.lineWidth = onO ? 4 : 2.2;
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
              ctx.fillStyle = onO ? "#1e3a8a" : "#1d4ed8";
              ctx.font = "900 54px Pretendard, sans-serif";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(
                "O",
                OX_PAD_O.x + OX_PAD_O.width / 2,
                OX_PAD_O.y + OX_PAD_O.height / 2,
              );

              // X 존 (농구코트 오른쪽 반코트)
              const onX = currentPad === "X";
              ctx.fillStyle = onX
                ? "rgba(225, 29, 72, 0.34)"
                : "rgba(225, 29, 72, 0.16)";
              ctx.strokeStyle = onX ? "#9f1239" : "#e11d48";
              ctx.lineWidth = onX ? 4 : 2.2;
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
              ctx.fillStyle = onX ? "#881337" : "#be123c";
              ctx.font = "900 54px Pretendard, sans-serif";
              ctx.fillText(
                "X",
                OX_PAD_X.x + OX_PAD_X.width / 2,
                OX_PAD_X.y + OX_PAD_X.height / 2,
              );
              continue;
            }

            // 호버/활성 시 건물 외곽 글로우 (지붕/간판을 가로지르지 않음)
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

            // 건물 진입로 앞 웰컴 매트
            const matY = rect.y < 500 ? rect.y + rect.height + 4 : rect.y - 22;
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

            ctx.strokeStyle = found
              ? "rgba(16, 185, 129, 0.55)"
              : `rgba(245, 158, 11, ${0.45 + Math.sin(now / 220) * 0.35})`;
            ctx.lineWidth = isHoveredSpot ? 3.5 : 2.2;
            ctx.beginPath();
            ctx.arc(
              0,
              0,
              isHoveredSpot ? 22 : 18 + Math.sin(now / 260) * 2.5,
              0,
              Math.PI * 2,
            );
            ctx.stroke();

            ctx.fillStyle = found ? "#ecfdf5" : "#fef3c7";
            ctx.strokeStyle = found ? "#10b981" : "#f59e0b";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, floatY, 15, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.font =
              "16px Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif";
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

          // 클릭 파문
          for (const rp of ripples) {
            const t = rp.age / 0.55;
            ctx.strokeStyle = `rgba(37, 99, 235, ${(1 - t) * 0.9})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, 6 + t * 24, 0, Math.PI * 2);
            ctx.stroke();
          }

          // 클릭 이동 목표 링
          if (targetPointRef.current) {
            const tp = targetPointRef.current.point;
            ctx.strokeStyle = "#2563eb";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(tp.x, tp.y, 9 + Math.sin(now / 150) * 3, 0, Math.PI * 2);
            ctx.stroke();
          }

          // 파티클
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

          // 깊이(Y좌표) 정렬 후 NPC + 같은 반 친구 + 플레이어 렌더링 (3D WebGL 우선, 미지원 시 2D 폴백)
          const use3D =
            threeState.ready &&
            threeState.renderer !== null &&
            threeState.scene !== null &&
            threeState.camera !== null;
          const hudCanvas = hudCanvasRef.current;
          let hudCtx: CanvasRenderingContext2D | null = null;
          if (use3D && hudCanvas) {
            if (
              hudCanvas.width !== VIEWPORT_WIDTH * dpr ||
              hudCanvas.height !== VIEWPORT_HEIGHT * dpr
            ) {
              hudCanvas.width = VIEWPORT_WIDTH * dpr;
              hudCanvas.height = VIEWPORT_HEIGHT * dpr;
            }
            hudCtx = hudCanvas.getContext("2d");
            if (hudCtx) {
              hudCtx.setTransform(1, 0, 0, 1, 0, 0);
              hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height);
              hudCtx.save();
              hudCtx.scale(dpr, dpr);
              hudCtx.save();
              hudCtx.translate(-camX, -camY);
            }
          }

          const used3DIds = new Set<string>();
          const timeSec = now / 1000;
          const actors: Array<{ y: number; draw: () => void }> = [];

          if (p.showNpcs) {
            for (let idx = 0; idx < npcs.length; idx += 1) {
              const npc = npcs[idx]!;
              const npcMoving = Math.hypot(npc.vx, npc.vy) > 5;
              const distToPlayer = Math.hypot(
                npc.x - playerRef.current.x,
                npc.y - playerRef.current.y,
              );
              const showGreeting =
                !p.oxRoundActive && distToPlayer < 110 ? npc.greeting : null;
              const npcStyle = NPC_STYLES[idx % NPC_STYLES.length];

              if (use3D) {
                const screenX = npc.x - camX;
                const screenY = npc.y - camY;
                const inView =
                  screenX > -70 &&
                  screenX < VIEWPORT_WIDTH + 70 &&
                  screenY > -90 &&
                  screenY < VIEWPORT_HEIGHT + 90;
                const entry = ensureRig3D(npc.id, npc.color, npcStyle, false);
                if (entry) {
                  used3DIds.add(npc.id);
                  if (entry.rig) {
                    entry.rig.root.visible = inView;
                    if (inView) {
                      if (npcMoving) {
                        entry.facingY = shortestAngleLerp(
                          entry.facingY,
                          Math.atan2(npc.vx, npc.vy),
                          Math.min(1, dt * 10),
                        );
                      }
                      entry.rig.root.position.set(
                        screenX,
                        -(screenY + 18),
                        (npc.y / WORLD_HEIGHT) * 800,
                      );
                      updateCharacterRig3D(entry.rig, {
                        dt,
                        timeSec,
                        isMoving: npcMoving,
                        facingY: entry.facingY,
                      });
                    }
                  }
                  if (inView && hudCtx) {
                    drawActorNameAndBubble(hudCtx, npc.x, npc.y, npc.name, {
                      speechText: showGreeting,
                      nowMs: now,
                    });
                  }
                }
              } else {
                actors.push({
                  y: npc.y,
                  draw: () =>
                    drawCharacter(ctx, npc.x, npc.y, npc.color, npc.name, {
                      equipped: npcStyle,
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
            const mDx = mate.x - cur.x;
            const mDy = mate.y - cur.y;
            const movingMate = Math.hypot(mDx, mDy) > 2;
            smoothMap.set(mate.profileId, { x: nextX, y: nextY });

            if (use3D) {
              const id = `mate:${mate.profileId}`;
              const screenX = nextX - camX;
              const screenY = nextY - camY;
              const inView =
                screenX > -70 &&
                screenX < VIEWPORT_WIDTH + 70 &&
                screenY > -90 &&
                screenY < VIEWPORT_HEIGHT + 90;
              const entry = ensureRig3D(
                id,
                mate.avatarColor,
                mate.equipped,
                false,
              );
              if (entry) {
                used3DIds.add(id);
                if (entry.rig) {
                  entry.rig.root.visible = inView;
                  if (inView) {
                    if (movingMate) {
                      entry.facingY = shortestAngleLerp(
                        entry.facingY,
                        Math.atan2(mDx, mDy),
                        Math.min(1, dt * 10),
                      );
                    }
                    entry.rig.root.position.set(
                      screenX,
                      -(screenY + 18),
                      (nextY / WORLD_HEIGHT) * 800,
                    );
                    updateCharacterRig3D(entry.rig, {
                      dt,
                      timeSec,
                      isMoving: movingMate,
                      facingY: entry.facingY,
                      emoting: Boolean(mate.emote),
                    });
                  }
                }
                if (inView && hudCtx) {
                  drawActorNameAndBubble(
                    hudCtx,
                    nextX,
                    nextY,
                    mate.nickname,
                    {
                      isClassmate: true,
                      emote: mate.emote,
                      nowMs: now,
                    },
                  );
                }
              }
            } else {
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
          }
          for (const id of smoothMap.keys()) {
            if (!activeClassmateIds.has(id)) {
              smoothMap.delete(id);
            }
          }

          const stairStepBob =
            onStairs && isMoving ? Math.abs(Math.sin(walkPhase * 1.4)) * 3.8 : 0;

          if (use3D) {
            const playerId = "player";
            const entry = ensureRig3D(
              playerId,
              p.avatarColor,
              p.equipped,
              p.hasBike,
            );
            if (entry) {
              used3DIds.add(playerId);
              if (entry.rig) {
                entry.rig.root.visible = true;
                entry.rig.root.position.set(
                  playerRef.current.x - camX,
                  -(playerRef.current.y - camY + 18) + stairStepBob,
                  (playerRef.current.y / WORLD_HEIGHT) * 800 + 2,
                );
                updateCharacterRig3D(entry.rig, {
                  dt,
                  timeSec,
                  isMoving,
                  isSprinting: isBoosted || p.hasBike,
                  facingY: playerFacingRef.current,
                  jumpUnits: jumpHeightRef.current / MAP_CHAR_SCALE,
                  emoting: Boolean(p.playerEmote),
                });
              }
            }
            if (hudCtx) {
              if (isBoosted) {
                hudCtx.strokeStyle = "rgba(250, 204, 21, 0.85)";
                hudCtx.lineWidth = 2.4;
                hudCtx.beginPath();
                hudCtx.ellipse(
                  playerRef.current.x,
                  playerRef.current.y + 18,
                  18 + Math.sin(now / 90) * 3,
                  7,
                  0,
                  0,
                  Math.PI * 2,
                );
                hudCtx.stroke();
              }
              drawActorNameAndBubble(
                hudCtx,
                playerRef.current.x,
                playerRef.current.y,
                p.nickname,
                {
                  isPlayer: true,
                  emote: p.playerEmote,
                  jumpOffset: jumpHeightRef.current,
                  nowMs: now,
                },
              );
            }

            // 사용하지 않는 3D 리그 정리 (NPC 숨김 / 퇴장한 동료)
            for (const [id, item] of threeState.rigs.entries()) {
              if (!used3DIds.has(id)) {
                if (item.rig) {
                  threeState.scene!.remove(item.rig.root);
                  item.rig.dispose();
                }
                threeState.rigs.delete(id);
              }
            }
            threeState.renderer!.render(threeState.scene!, threeState.camera!);
          } else {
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
                    bobOffset: isMoving
                      ? Math.sin(walkPhase) * 2.4 - stairStepBob
                      : 0,
                    jumpOffset: jumpHeightRef.current,
                    walkPhase: isMoving ? walkPhase : 0,
                  },
                ),
            });

            actors.sort((a, b) => a.y - b.y);
            for (const a of actors) a.draw();
          }

          const overlayCtx = hudCtx ?? ctx;

          // 호버 툴팁
          if (hovered && hovered.kind !== "minimap") {
            const text =
              hovered.kind === "zone"
                ? `${hovered.label} · 클릭해서 이동`
                : `${hovered.spot.emoji} ${hovered.spot.title} · 클릭해서 확인`;
            const tx = hovered.kind === "zone" ? hovered.x : hovered.spot.x;
            const ty =
              hovered.kind === "zone" ? hovered.y - 16 : hovered.spot.y - 32;

            overlayCtx.font = "700 11.5px Pretendard, sans-serif";
            const tw = overlayCtx.measureText(text).width + 20;
            overlayCtx.fillStyle = "rgba(26, 29, 35, 0.92)";
            drawRoundedRect(overlayCtx, tx - tw / 2, ty - 14, tw, 26, 13);
            overlayCtx.fill();
            overlayCtx.fillStyle = "#ffffff";
            overlayCtx.textAlign = "center";
            overlayCtx.textBaseline = "middle";
            overlayCtx.fillText(text, tx, ty - 1);
          }

          ctx.restore(); // 월드 좌표계 종료
          if (hudCtx) hudCtx.restore(); // HUD 월드 좌표계 종료

          // 3. 우측 상단 인터랙티브 캠퍼스 미니맵 (3D 캐릭터 위 최상단 HUD에 렌더)
          overlayCtx.save();
          overlayCtx.translate(MINIMAP_X, MINIMAP_Y);

          overlayCtx.fillStyle = "rgba(26, 29, 35, 0.86)";
          overlayCtx.strokeStyle =
            hovered?.kind === "minimap"
              ? "rgba(92, 193, 146, 0.95)"
              : "rgba(255, 255, 255, 0.25)";
          overlayCtx.lineWidth = hovered?.kind === "minimap" ? 2.4 : 1.5;
          drawRoundedRect(overlayCtx, 0, 0, MINIMAP_W, MINIMAP_H, 12);
          overlayCtx.fill();
          overlayCtx.stroke();

          const sx = MINIMAP_W / WORLD_WIDTH;
          const sy = MINIMAP_H / WORLD_HEIGHT;

          // 미니맵 2층 / 1층 배경 구분
          overlayCtx.fillStyle = "rgba(148, 163, 184, 0.22)";
          overlayCtx.fillRect(2, 2, MINIMAP_W - 4, CAMPUS_UPPER_FLOOR_Y * sy - 2);
          overlayCtx.fillStyle = "rgba(34, 197, 94, 0.16)";
          overlayCtx.fillRect(
            2,
            CAMPUS_UPPER_FLOOR_Y * sy,
            MINIMAP_W - 4,
            MINIMAP_H - CAMPUS_UPPER_FLOOR_Y * sy - 2,
          );

          // 1F 운동장 트랙
          overlayCtx.strokeStyle = "rgba(224, 122, 95, 0.7)";
          overlayCtx.lineWidth = 2;
          drawRoundedRect(overlayCtx, 510 * sx, 560 * sy, 900 * sx, 324 * sy, 12);
          overlayCtx.stroke();

          // 2F/1F 경계선 & 3개 계단 마커
          overlayCtx.strokeStyle = "rgba(255, 255, 255, 0.35)";
          overlayCtx.lineWidth = 1;
          overlayCtx.beginPath();
          overlayCtx.moveTo(2, CAMPUS_UPPER_FLOOR_Y * sy);
          overlayCtx.lineTo(MINIMAP_W - 2, CAMPUS_UPPER_FLOOR_Y * sy);
          overlayCtx.stroke();

          overlayCtx.fillStyle = "#fde047";
          for (const stair of CAMPUS_STAIRCASES) {
            overlayCtx.fillRect(
              stair.rect.x * sx,
              stair.rect.y * sy,
              Math.max(5, stair.rect.width * sx),
              Math.max(4, stair.rect.height * sy),
            );
          }

          // 5대 캠퍼스 구역 블록
          for (const zone of TOWN_ZONES) {
            overlayCtx.fillStyle = zone.color;
            drawRoundedRect(
              overlayCtx,
              zone.rect.x * sx,
              zone.rect.y * sy,
              zone.rect.width * sx,
              zone.rect.height * sy,
              3,
            );
            overlayCtx.fill();
          }

          // 미발견 보물 포인트
          for (const spot of TOWN_DISCOVERY_SPOTS) {
            if (discoveredSet.has(spot.id)) continue;
            overlayCtx.fillStyle = "#facc15";
            overlayCtx.beginPath();
            overlayCtx.arc(spot.x * sx, spot.y * sy, 2.5, 0, Math.PI * 2);
            overlayCtx.fill();
          }

          // 접속 친구
          for (const mate of p.classmates) {
            overlayCtx.fillStyle = "#5cc192";
            overlayCtx.beginPath();
            overlayCtx.arc(mate.x * sx, mate.y * sy, 2.8, 0, Math.PI * 2);
            overlayCtx.fill();
          }

          // 카메라 시야 박스
          overlayCtx.strokeStyle = "rgba(255, 255, 255, 0.55)";
          overlayCtx.lineWidth = 1;
          overlayCtx.strokeRect(
            camX * sx,
            camY * sy,
            VIEWPORT_WIDTH * sx,
            VIEWPORT_HEIGHT * sy,
          );

          // 플레이어 점
          overlayCtx.fillStyle = "#ffffff";
          overlayCtx.strokeStyle = "#5cc192";
          overlayCtx.lineWidth = 1.8;
          overlayCtx.beginPath();
          overlayCtx.arc(
            playerRef.current.x * sx,
            playerRef.current.y * sy,
            3.8,
            0,
            Math.PI * 2,
          );
          overlayCtx.fill();
          overlayCtx.stroke();

          // 미니맵 라벨
          overlayCtx.fillStyle = "rgba(255,255,255,0.88)";
          overlayCtx.font = "700 8.5px Pretendard, sans-serif";
          overlayCtx.textAlign = "left";
          overlayCtx.textBaseline = "bottom";
          overlayCtx.fillText("2F/1F 캠퍼스 미니맵", 6, MINIMAP_H - 4);

          overlayCtx.restore();

          // 부스트 활성 배지 (좌상단 HUD 배지 아래 배치해 좌하단 아바타 버튼과 겹치지 않음)
          if (isBoosted) {
            const remain = Math.max(
              0.1,
              (speedBoostUntilRef.current - now) / 1000,
            );
            overlayCtx.fillStyle = "rgba(245, 158, 11, 0.94)";
            drawRoundedRect(overlayCtx, 14, 46, 132, 24, 12);
            overlayCtx.fill();
            overlayCtx.fillStyle = "#ffffff";
            overlayCtx.font = "800 11px Pretendard, sans-serif";
            overlayCtx.textAlign = "center";
            overlayCtx.textBaseline = "middle";
            overlayCtx.fillText(
              `⚡ 스피드 부스트 ${remain.toFixed(1)}s`,
              80,
              58,
            );
          }

          if (hudCtx) hudCtx.restore();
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
      disposed = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (rafId) cancelAnimationFrame(rafId);
      for (const item of threeState.rigs.values()) {
        item.rig?.dispose();
      }
      threeState.rigs.clear();
      threeState.disposeLighting?.();
      if (threeState.renderer) {
        threeState.renderer.dispose();
        threeState.renderer.domElement.remove();
      }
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

    const spot = detectDiscoverySpot({ x: coords.wx, y: coords.wy }, 24);
    if (spot) {
      hoverTargetRef.current = { kind: "spot", spot };
      if (cursorMode !== "pointer") setCursorMode("pointer");
      return;
    }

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

    // 1. 미니맵 클릭 이동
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

    // 2. 보물 포인트 클릭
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

    // 3. 건물 클릭 이동 & 자동 진입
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

    // 4. 일반 바닥 클릭 이동
    ripplesRef.current.push({ x: coords.wx, y: coords.wy, age: 0 });
    targetPointRef.current = { point: { x: coords.wx, y: coords.wy } };
  };

  return (
    <div
      className="relative mx-auto w-full max-w-full overflow-hidden rounded-2xl border-2 border-slate-900/15 bg-slate-100 shadow-lg transition-shadow hover:shadow-xl"
      style={{
        aspectRatio: `${VIEWPORT_WIDTH} / ${VIEWPORT_HEIGHT}`,
        maxHeight: "66dvh",
      }}
    >
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        aria-label="핀플레이 2F/1F 인터랙티브 캠퍼스 맵 (방향키, 계단 이동, 미니맵 클릭으로 탐험)"
        className={`block h-full w-full touch-none ${
          cursorMode === "pointer" ? "cursor-pointer" : "cursor-crosshair"
        }`}
      />
      {/* 실시간 Three.js 3D 캐릭터 오버레이 레이어 */}
      <div
        ref={threeHostRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      {/* 최상단 이름표 · 말풍선 · 미니맵 HUD 레이어 */}
      <canvas
        ref={hudCanvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    </div>
  );
}
