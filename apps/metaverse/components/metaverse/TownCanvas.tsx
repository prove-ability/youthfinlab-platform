"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ClassMessage } from "@/lib/classroom";
import { districtAt, districtActive, districtBoosts, districtWalls, financialDistrictPad, isPlazaSign, station } from "@/lib/yeouido";
import { districtPlan, drawDistrict } from "@/lib/yeouido-scene";
import { bubbleCenter, coversPlayer, crowdedPlaza, CrowdPortraits, isDenseCrowd, mapBubbles, spreadCrowd } from "@/lib/class-crowd";
import { classmateFrame, findClassmateAt, setPortraitTarget, type ClassmateFrame } from "@/lib/classmate-hit";
import type * as THREE_NS from "three";
import {
  BASE_PLAYER_SPEED,
  BICYCLE_ITEM_ID,
  BICYCLE_SPEED_MULTIPLIER,
  CAMPUS_STAIRCASES,
  computeCameraPosition,
  createInitialNpcs,
  detectActiveZone,
  detectDiscoverySpot,
  detectOxPad,
  detectSpeedPad,
  detectStaircase,
  getCampusFloor,
  PLAYER_SPAWN,
  pointInRect,
  resolvePlayerMovement,
  SPEED_PAD_MULTIPLIER,
  stepNpcActor,
  TOWN_DISCOVERY_SPOTS,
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
  getMapRigAppearance,
  loadThreeCharacterDeps,
  renderCharacterThumbnail3D,
  updateCharacterRig3D,
  type Character3DRig,
  type MapRigAppearance,
} from "@/lib/character-3d";
import {
  adultGreetings,
  campusDiscovery,
  campusZoneAt,
  campusZones,
  drawCampusArena,
  drawCampusDetails,
  drawCampusForeground,
  loadCampusDepth,
  type CampusForegroundMask,
} from "@/lib/campus";
import { getAvatarIllustration } from "./AvatarPreview";
import { campusCoordinates, campusViewport } from "@/lib/campus-viewport";
import { planCampusWalk, stepCampusWalk, type CampusWalk } from "@/lib/campus-walk";
import { campusKey, CampusPad } from "@/lib/campus-pad";
import { CampusBoost, type SprintState } from "@/lib/campus-boost";

interface TownCanvasProps {
  immersive?: boolean;
  adult?: boolean;
  city?: boolean;
  routeRequest?: {point: Point2D; openZone?: TownZoneId};
  initialPosition?: Point2D;
  meeting?: { point: Point2D; version: string };
  nickname: string;
  avatarColor: string;
  equipped: EquippedCosmetics;
  ownedItemIds: readonly string[];
  classmates?: readonly ClassmatePresenceDto[];
  myId?: string;
  messages?: readonly ClassMessage[];
  muted?: ReadonlySet<string>;
  onClassmate?: (id: string) => void;
  showNpcs?: boolean;
  discoveredSpotIds?: readonly string[];
  playerEmote?: TownEmote | null;
  jumpTrigger?: number;
  pad: CampusPad;
  oxRoundActive: boolean;
  deadline?: number;
  /** NPC가 OX 라운드에서 나뉘어 몰려갈 목표(군중심리 연출) */
  oxNpcBias?: "O" | "X" | null;
  disabledInput: boolean;
  onActiveZoneChange: (zone: TownZoneId | null) => void;
  onOxPadChange: (pad: "O" | "X" | null, position: Point2D) => void;
  onFloorChange?: (floor: "2F" | "1F") => void;
  onZoneActivate: (zone: TownZoneId) => void;
  onDiscoverySpot?: (spot: TownDiscoverySpot) => void;
  onSpeedBoost?: (state: SprintState) => void;
  onJump?: () => void;
  onPositionSample?: (pos: Point2D, meetingVersion?: string) => void;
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
const CHAR_INK = "#2A2135";
const MAP_CHAR_SCALE = 98;
const MAP_FEET_OFFSET = 18;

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

interface MapActorStyle {
  isPlayer?: boolean;
  isClassmate?: boolean;
  equipped?: EquippedCosmetics;
  hasBike?: boolean;
  bobOffset?: number;
  jumpOffset?: number;
  walkPhase?: number;
  reducedMotion?: boolean;
  emote?: TownEmote | null;
  speechText?: string | null;
  speechLift?: number;
  speechX?: number;
  boosted?: boolean;
  nowMs?: number;
}

interface MapActorRig {
  appearance: MapRigAppearance;
  foreground?: CampusForegroundMask;
  rig: Character3DRig | null;
  facingY: number;
  idleOffset: number;
}

type AvatarShape = ReturnType<typeof getAvatarIllustration>["front"][number];

function compileAvatar(equipped: EquippedCosmetics) {
  const avatar = getAvatarIllustration(equipped);
  const compile = ({ d, ...paint }: AvatarShape) => ({
    ...paint,
    shape: new Path2D(d),
  });
  return {
    ...avatar,
    back: avatar.back.map(compile),
    jacket: avatar.jacket.map(compile),
    front: avatar.front.map(compile),
  };
}

// Reuse vector paths across frames. A new wardrobe choice replaces the equipped object.
const defaultEquipment: EquippedCosmetics = {};
const fallbackAvatars = new WeakMap<
  EquippedCosmetics,
  ReturnType<typeof compileAvatar>
>();

function drawAvatarLayer(
  ctx: CanvasRenderingContext2D,
  layer: ReturnType<typeof compileAvatar>["front"],
  bob: number,
) {
  ctx.save();
  ctx.translate(-30, bob - 35);
  ctx.scale(0.5, 0.5);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const { shape, fill, stroke, strokeWidth } of layer) {
    if (fill !== "none") {
      ctx.fillStyle = fill;
      ctx.fill(shape);
    }
    if (stroke !== "none") {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = strokeWidth;
      ctx.stroke(shape);
    }
  }
  ctx.restore();
}

// The original canvas layer projects each pair of SVG units to one map unit,
// with y=70 at the actor origin. Keep headwear on the same pivot as the face.
function positionHead(
  ctx: CanvasRenderingContext2D,
  { head, headWidth, collar, neck }: ReturnType<typeof compileAvatar>["proportions"],
  bob: number,
) {
  ctx.translate(0, bob + (neck - 70) / 2);
  ctx.scale(headWidth, head);
  ctx.translate(0, -bob - (collar - 70) / 2);
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  label: string,
  options: MapActorStyle,
) {
  const jump = options?.jumpOffset ?? 0;
  const reduced = options.reducedMotion;
  const bob = (reduced ? 0 : options.bobOffset ?? 0) - jump;
  const stride = options.walkPhase && !jump ? Math.sin(options.walkPhase) : 0;
  const fast = options.boosted || options.hasBike;
  const equipped = options?.equipped ?? defaultEquipment;
  const isNpc = !options?.isPlayer && !options?.isClassmate;

  let avatar = fallbackAvatars.get(equipped);
  if (!avatar) {
    avatar = compileAvatar(equipped);
    fallbackAvatars.set(equipped, avatar);
  }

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

  ctx.save();
  positionHead(ctx, avatar.proportions, bob);
  drawAvatarLayer(ctx, avatar.back, bob);
  ctx.restore();

  // 다리 & 스니커즈
  const { shoulders, torso } = avatar.proportions;
  const leg = avatar.proportions.leg / 2;
  ctx.save();
  ctx.translate(0, (1 - torso) * (17.5 - jump));
  ctx.scale(shoulders, torso);
  ctx.strokeStyle = CHAR_INK;
  ctx.lineWidth = 1.3;
  // Keep the support foot planted. The trouser leg shortens as its knee lifts.
  const hip = 9 - leg + bob;
  for (const side of [-1, 1]) {
    const step = Math.max(0, side * stride);
    const lift = step * (reduced ? 0.85 : fast ? 4.4 : 3.5);
    const shoeY = 13.5 - jump - lift;
    ctx.fillStyle = avatar.pants;
    drawRoundedRect(ctx, side * 4.2 - 2.6, hip, 5.2, Math.max(2, shoeY + 1.7 - hip), 2.3);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(side * 4.4, shoeY + 1.8);
    if (step && !reduced) {
      ctx.rotate(-side * step * 0.18);
      ctx.scale(1 + step * 0.12, 1 + step * 0.08);
    }
    ctx.fillStyle = avatar.shoes;
    drawRoundedRect(ctx, -3.4, -1.8, 6.8, 3.6, 1.8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillRect(-2.4, -0.7, 4.8, 1.2);
    ctx.restore();
  }

  // Swing the opposite hand over the jacket and the trailing arm behind it.
  ctx.translate(0, -leg);
  const swing = reduced ? 0 : stride * (fast ? 1.2 : 1);
  const trailing = swing < 0 ? -1 : 1;
  for (const side of [trailing, -trailing]) {
    const reach = -side * swing;
    if (reach > 0) drawAvatarLayer(ctx, avatar.jacket, bob);
    ctx.save();
    ctx.translate(side * 11.4, 1.9 + bob);
    if (reach) {
      ctx.rotate(side * reach * (reach > 0 ? 0.51 : 0.29));
      ctx.scale(1 + reach * 0.1, 1 - Math.abs(reach) * 0.2);
    }
    ctx.fillStyle = avatar.sleeve;
    drawRoundedRect(ctx, -2.4, -2.4, 4.8, 9.2, 2.4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = avatar.skin;
    ctx.beginPath();
    ctx.arc(0, 6.7, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  if (!swing) drawAvatarLayer(ctx, avatar.jacket, bob);
  ctx.restore();

  ctx.save();
  positionHead(ctx, avatar.proportions, bob);
  drawAvatarLayer(ctx, avatar.front, bob);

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
    ctx.strokeStyle = "#352849";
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

  ctx.restore();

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
  } else if (label) {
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
  if (options?.emote && !options.speechText) {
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
    ctx.translate(options.speechX ?? 0, 0);
    ctx.font = "600 10.5px Pretendard, sans-serif";
    const textW = ctx.measureText(options.speechText).width;
    const bw = textW + 18;
    const by = -48 + bob - (options.speechLift ?? 0);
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
  options: MapActorStyle,
) {
  const isNpc = !options.isPlayer && !options.isClassmate;
  const hat = options.equipped?.hat;
  const height = hat === "hat-bunny" ? 1 : hat ? 0.93 : 0.84;
  const bubbleY = -MAP_CHAR_SCALE * height - 30 - (options.jumpOffset ?? 0);

  ctx.save();
  // 이름표는 발밑 그림자 아래, 말풍선은 모자와 점프 높이 위에 둡니다.
  ctx.translate(x, y + MAP_FEET_OFFSET + 10);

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
    drawRoundedRect(ctx, startX, 0, pillW, 18, 9);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#64748b";
    drawRoundedRect(ctx, startX + 3, 2.5, tagW, 13, 6.5);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 8.5px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(npcTag, startX + 3 + tagW / 2, 9.2);

    ctx.fillStyle = "#1f2937";
    ctx.font = "600 10px Pretendard, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, startX + tagW + 7, 9.2);
  } else if (label) {
    ctx.font = "700 11px Pretendard, sans-serif";
    const textW = ctx.measureText(label).width;
    const pillW = textW + 14;
    ctx.fillStyle = options?.isPlayer
      ? "rgba(26,29,35,0.92)"
      : "rgba(28,130,84,0.94)";
    drawRoundedRect(ctx, -pillW / 2, 0, pillW, 18, 9);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 9.2);
  }

  if (options?.emote && !options.speechText) {
    const floatY = Math.sin((options.nowMs ?? 0) / 220) * 2.5;
    const center = bubbleY + floatY;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = options.isPlayer ? "#1a1d23" : "#1c8254";
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, -16, center - 14, 32, 26, 12);
    ctx.fill();
    ctx.stroke();

    ctx.font =
      "16px Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(options.emote, 0, center - 1);
  } else if (options?.speechText) {
    ctx.translate(options.speechX ?? 0, 0);
    ctx.font = "600 10.5px Pretendard, sans-serif";
    const textW = ctx.measureText(options.speechText).width;
    const bw = textW + 18;
    const by = bubbleY - (options.speechLift ?? 0);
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
function buildStaticTownLayer(scale: number, adult: boolean): HTMLCanvasElement {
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
  for (const zone of campusZones(adult)) {
    const { rect } = zone;

    if (zone.id === "ox_plaza") continue;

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
        ? "단답형 금융 퀴즈"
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
  ctx.fillText(adult ? "⬆ 2F 아레나" : "⬆ 2F 체육관", 960, 525);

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
  immersive = false,
  adult = false,
  city = false,
  routeRequest,
  meeting,
  initialPosition = city ? station : PLAYER_SPAWN,
  nickname,
  avatarColor,
  equipped,
  ownedItemIds,
  classmates = [],
  myId, messages, muted, onClassmate,
  showNpcs = true,
  discoveredSpotIds = [],
  playerEmote = null,
  jumpTrigger = 0,
  pad,
  oxRoundActive, deadline,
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
  const viewRef = useRef(campusViewport(VIEWPORT_WIDTH, VIEWPORT_HEIGHT, false));
  const threeHostRef = useRef<HTMLDivElement>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement>(null);
  const [cursorMode, setCursorMode] = useState<"default" | "pointer">("default");
  const playerRef = useRef<Point2D>({ ...initialPosition });
  const cameraRef = useRef<Point2D>(
    computeCameraPosition({
      player: initialPosition,
      currentCamera: { x: 0, y: 0 },
      snap: true,
    }),
  );
  const lastReportedPosRef = useRef<Point2D>({ ...initialPosition });
  const classmateSmoothPosRef = useRef(new Map<string, ClassmateFrame>());
  const targetPointRef = useRef<CampusWalk & {
    openZone?: TownZoneId;
    spot?: TownDiscoverySpot;
  } | null>(null);
  const activeAt = city ? districtActive : detectActiveZone;
  const padAt = city ? financialDistrictPad : detectOxPad;
  const zoneAt = city ? districtAt : campusZoneAt;
  const npcsRef = useRef<NpcActor[]>(createInitialNpcs());
  const keysRef = useRef(new CampusPad());
  const lastZoneRef = useRef<TownZoneId | null>(null);
  const lastOxPadRef = useRef<"O" | "X" | null>(null);
  const lastFloorRef = useRef<"2F" | "1F">(getCampusFloor(initialPosition.y));
  const lastTriggeredSpotIdRef = useRef<string | null>(null);
  const jumpVelRef = useRef<number>(0);
  const jumpHeightRef = useRef<number>(0);
  const hoverTargetRef = useRef<HoverTarget | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const ripplesRef = useRef<ClickRipple[]>([]);

  const hasBike = ownedItemIds.includes(BICYCLE_ITEM_ID);

  const propsRef = useRef({
    adult,
    nickname,
    avatarColor,
    equipped,
    hasBike,
    classmates, myId, messages, muted,
    showNpcs,
    discoveredSpotIds,
    playerEmote,
    pad,
    oxRoundActive, deadline, meeting,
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

  // Keep the keyboard handler in sync with the first painted frame of an
  // unlocked question. A keydown before a passive effect can otherwise be lost.
  useLayoutEffect(() => {
    propsRef.current = {
      adult,
      nickname,
      avatarColor,
      equipped,
      hasBike,
      classmates, myId, messages, muted,
      showNpcs,
      discoveredSpotIds,
      playerEmote,
      pad,
      oxRoundActive, deadline, meeting,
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
    adult,
    nickname,
    avatarColor,
    equipped,
    hasBike,
    classmates, myId, messages, muted,
    showNpcs,
    discoveredSpotIds,
    playerEmote,
    pad,
    oxRoundActive, deadline, meeting,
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
    const surface = canvasRef.current?.parentElement;
    if (!surface) return;
    const resize = () => {
      if (!surface.clientWidth || !surface.clientHeight) return;
      const view = campusViewport(surface.clientWidth, surface.clientHeight, immersive);
      viewRef.current = view;
      cameraRef.current = computeCameraPosition({
        player: playerRef.current,
        currentCamera: cameraRef.current,
        viewportWidth: view.width,
        viewportHeight: view.height,
        snap: true,
      });
      hoverTargetRef.current = null;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(surface);
    return () => observer.disconnect();
  }, [immersive]);

  useEffect(() => {
    if (disabledInput) {
      keysRef.current.clear();
      targetPointRef.current = null;
      hoverTargetRef.current = null;
    }
  }, [disabledInput]);

  useEffect(() => {
    const resetInput = () => {
      keysRef.current.clear();
      targetPointRef.current = null;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (propsRef.current.disabledInput || e.defaultPrevented || e.isComposing ||
          e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLElement) {
        if (e.target.isContentEditable || e.target.closest("input,textarea,select,dialog")) return;
        if ((e.key === " " || e.key === "Enter") &&
            e.target.closest('button,a,[role="button"],summary')) return;
      }

      const key = campusKey(e);
      if (keysRef.current.pressKey(key)) {
        e.preventDefault();
        targetPointRef.current = null;
      }

      if (key === "shift" && !e.repeat && jumpHeightRef.current === 0) {
        jumpVelRef.current = 215;
        propsRef.current.onJump?.();
      }

      if (!e.repeat && (key === " " || key === "enter" || key === "e") && lastZoneRef.current) {
        e.preventDefault();
        propsRef.current.onZoneActivate(lastZoneRef.current);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.release(campusKey(e));
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", resetInput);
    document.addEventListener("visibilitychange", resetInput);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", resetInput);
      document.removeEventListener("visibilitychange", resetInput);
    };
  }, []);

  useEffect(() => {
    if (!routeRequest) return;
    const {point,openZone} = routeRequest;
    targetPointRef.current = {...planCampusWalk(playerRef.current, point, city), openZone};
    ripplesRef.current.push({...point, age:0});
  }, [routeRequest,city]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    // A covered canvas can reuse its last frame until the viewport changes
    // or a resource arrives. The simulation and O/X rounds keep their timing.
    let coveredView: typeof viewRef.current | null = null;
    const invalidateView = () => { coveredView = null; };
    let boost = new CampusBoost();
    let lastMeeting: TownCanvasProps["meeting"];
    let walkPhase = 0;
    let finishStepAt = 0;
    let playerFacing = 0;
    let targetFacing = 0;
    let trailAccum = 0;
    const scenery = new Image();
    scenery.decoding = "async";
    scenery.onload = invalidateView;
    scenery.fetchPriority = "high";
    scenery.src = city ? "/program/yeouido.webp" : "/campus/finplay-park.webp";
    let depth: Uint8ClampedArray | null = null;
    const releaseDepth = city ? undefined : loadCampusDepth((pixels) => {
      depth = pixels;
      invalidateView();
    });
    const overview = document.createElement("canvas");
    overview.width = MINIMAP_W * 2;
    overview.height = MINIMAP_H * 2;
    let staticLayer: HTMLCanvasElement | HTMLImageElement | null = null;
    let staticLayerScale = 0;
    let disposed = false;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const threeState: {
      ready: boolean;
      renderer: THREE_NS.WebGLRenderer | null;
      scene: THREE_NS.Scene | null;
      camera: THREE_NS.OrthographicCamera | null;
      disposeLighting: (() => void) | null;
      rigs: Map<string, MapActorRig>;
    } = {
      ready: false,
      renderer: null,
      scene: null,
      camera: null,
      disposeLighting: null,
      rigs: new Map(),
    };

    const releaseRigs = () => {
      for (const { rig } of threeState.rigs.values()) {
        if (rig) {
          threeState.scene?.remove(rig.root);
          rig.dispose();
        }
      }
      threeState.rigs.clear();
    };

    const stopOverlay = () => {
      invalidateView();
      threeState.ready = false;
      // Release handles while the lost context is still current. Recreate the
      // player first, then the other actors progressively when WebGL returns.
      releaseRigs();
      threeState.disposeLighting?.();
      threeState.disposeLighting = null;
      if (threeState.renderer) {
        threeState.renderer.domElement.hidden = true;
        threeState.renderer.domElement.style.display = "none";
      }
      if (hudCanvasRef.current) hudCanvasRef.current.hidden = true;
    };

    const previews = new AbortController();
    const sprites = new CrowdPortraits<HTMLCanvasElement | HTMLImageElement>(
      (color, outfit) => {
        const sprite = document.createElement("canvas");
        sprite.width = sprite.height = 144;
        const pen = sprite.getContext("2d");
        if (pen) {
          pen.scale(2, 2);
          drawCharacter(pen, 36, 46, color, "", { equipped: outfit, isClassmate: true });
        }
        return sprite;
      },
      (color, outfit, ready) => {
        void renderCharacterThumbnail3D(color, outfit, previews.signal, "campus").then(url => {
          if (!url || previews.signal.aborted) return;
          const image = new Image();
          image.onload = () => {
            if (!previews.signal.aborted) ready(image);
          };
          image.src = url;
        });
      },
    );

    let removeContextListeners: (() => void) | undefined;
    const initThreeOverlay = async () => {
      const host = threeHostRef.current;
      if (!host) return;
      try {
        const deps = await loadThreeCharacterDeps();
        if (disposed || !threeHostRef.current) return;
        const { THREE } = deps;

        const canvas = document.createElement("canvas");
        const context = canvas.getContext("webgl2", {
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        });
        if (!context) return;
        const renderer = new THREE.WebGLRenderer({ canvas, context });
        threeState.renderer = renderer;
        renderer.setClearColor(0x000000, 0);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        renderer.setPixelRatio(dpr);
        renderer.setSize(viewRef.current.width, viewRef.current.height, false);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        host.appendChild(renderer.domElement);

        const camera = new THREE.OrthographicCamera(
          0,
          viewRef.current.width,
          0,
          -viewRef.current.height,
          -2000,
          2000,
        );
        camera.position.set(0, 0, 1000);
        threeState.camera = camera;
        const startOverlay = () => {
          if (disposed) return;
          try {
            // 컨텍스트 복구 시 GPU에 생성한 조명 텍스처를 다시 만듭니다.
            const scene = new THREE.Scene();
            threeState.disposeLighting = applyStudioLighting3D(
              deps,
              renderer,
              scene,
            );
            threeState.scene = scene;
            renderer.domElement.hidden = false;
            renderer.domElement.style.display = "block";
            if (hudCanvasRef.current) hudCanvasRef.current.hidden = false;
            sprites.restored();
            threeState.ready = true;
            invalidateView();
          } catch {
            stopOverlay();
          }
        };
        renderer.domElement.addEventListener("webglcontextlost", stopOverlay);
        renderer.domElement.addEventListener("webglcontextrestored", startOverlay);
        removeContextListeners = () => {
          renderer.domElement.removeEventListener("webglcontextlost", stopOverlay);
          renderer.domElement.removeEventListener("webglcontextrestored", startOverlay);
        };
        startOverlay();
      } catch {
        stopOverlay();
      }
    };
    void initThreeOverlay();

    let startedOtherRig = false;
    let roster: readonly ClassmatePresenceDto[] | undefined;
    let crowd: readonly ClassmatePresenceDto[] = [];
    let nextLayout = 0;
    let bubbleSource: readonly ClassMessage[] | undefined;
    let bubbleLimit = 0;
    let bubbleExpiry = 0;
    let speech = mapBubbles([], undefined, 0, 0);
    const touchScreen = window.matchMedia("(pointer: coarse)");
    let nextPaint = 0;
    let lastPaint = performance.now();
    let dense = false;
    let compactPlaza = false;
    const detailed = new Set<string>();
    const named = new Set<string>();
    const ensureRig3D = (
      id: string,
      color: string,
      equipped: EquippedCosmetics | undefined,
      hasBike = false,
    ) => {
      if (!threeState.ready || !threeState.scene) {
        return null;
      }
      const existing = threeState.rigs.get(id);
      const appearance = getMapRigAppearance(color, equipped, hasBike, existing?.appearance);
      if (existing && existing.appearance.key === appearance.key) {
        // A fresh presence response can describe the very same outfit.
        existing.appearance = appearance;
        return existing;
      }

      if (existing?.rig) {
        threeState.scene.remove(existing.rig.root);
        existing.rig.dispose();
      }
      if (existing) threeState.rigs.delete(id);
      // 여러 학생이 동시에 입장해도 프레임마다 동료 한 명씩 모델을 구성합니다.
      if (id !== "player") {
        if (startedOtherRig) return null;
        startedOtherRig = true;
      }

      const entry: MapActorRig = {
        appearance,
        rig: null,
        facingY: existing?.facingY ?? 0,
        idleOffset: existing?.idleOffset ?? (id === "player" ? 0 : Math.random() * 4.15),
      };
      threeState.rigs.set(id, entry);

      void createCharacterRig3D({
        color,
        equipped,
        hasBike,
        detail: false,
      })
        .then((nextRig) => {
          const current = threeState.rigs.get(id);
          if (disposed || !threeState.scene || current !== entry) {
            nextRig.dispose();
            return;
          }
          nextRig.root.scale.setScalar(MAP_CHAR_SCALE);
          nextRig.root.rotation.x = 0.12;
          nextRig.root.visible = false;
          threeState.scene.add(nextRig.root);
          entry.rig = nextRig;
          invalidateView();
        })
        .catch(() => {
          // 같은 코디를 매 프레임 재요청하지 않고 해당 인물만 2D로 유지합니다.
        });

      return entry;
    };

    const renderFrame = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      const elapsed = Math.max(0, (now - lastTime) / 1000);
      const dt = Math.min(0.05, elapsed);
      lastTime = now;

      const p = propsRef.current;
      // Seat the whole class without restarting WebGL. A reconnect supplies
      // the last server position, even when the question version is unchanged.
      if (p.meeting && p.meeting !== lastMeeting) {
        const { point, version } = p.meeting;
        keysRef.current.clear();
        p.pad.clear();
        targetPointRef.current = null;
        hoverTargetRef.current = null;
        jumpHeightRef.current = jumpVelRef.current = 0;
        boost = new CampusBoost();
        p.onSpeedBoost?.("idle");
        playerRef.current = { ...point };
        lastReportedPosRef.current = { ...point };
        cameraRef.current = computeCameraPosition({
          player: point, currentCamera: cameraRef.current,
          viewportWidth: viewRef.current.width, viewportHeight: viewRef.current.height, snap: true,
        });
        invalidateView();
        p.onPositionSample?.(lastReportedPosRef.current, version);
      }
      lastMeeting = p.meeting;
      const isBoosted = boost.active(now);
      const speed =
        BASE_PLAYER_SPEED *
        (p.hasBike ? BICYCLE_SPEED_MULTIPLIER : 1) *
        (isBoosted ? SPEED_PAD_MULTIPLIER : 1);

      // Allow 10–20 fps devices to keep pace, but never step across a narrow
      // obstacle or a boost pad in one frame after a long pause.
      let stride = Math.min(28, speed * Math.min(0.1, elapsed));
      let dx = 0;
      let dy = 0;

      const canMove = !p.disabledInput && (!p.deadline || Date.now() < p.deadline);
      if (canMove) {
        const keyboard = keysRef.current.sample(stride);
        // Consume any simultaneous pad tap so it cannot replay on key-up.
        const pad = p.pad.sample(stride, !!keyboard);
        const move = keyboard ?? pad;
        if (move) {
          dx = move.dx;
          dy = move.dy;
          stride = move.stride;
          targetPointRef.current = null;
        }
      }

      const prevPlayer = { ...playerRef.current };
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        playerRef.current = resolvePlayerMovement(playerRef.current, {
          x: (dx / len) * stride,
          y: (dy / len) * stride,
        }, undefined, city ? districtWalls : undefined);
      } else if (targetPointRef.current && canMove) {
        const { position, arrived, blocked } = stepCampusWalk(
          playerRef.current, targetPointRef.current, stride, city,
        );
        playerRef.current = position;
        if (arrived || blocked) {
          const zoneToOpen = targetPointRef.current.openZone;
          const spotToOpen = targetPointRef.current.spot;
          targetPointRef.current = null;
          if (zoneToOpen && activeAt(position) === zoneToOpen) {
            p.onZoneActivate(zoneToOpen);
          } else if (arrived && spotToOpen && !p.oxRoundActive) {
            spawnBurst(spotToOpen.x, spotToOpen.y, 14, [
              "#facc15",
              "#34d399",
              "#60a5fa",
              "#f472b6",
            ]);
            p.onDiscoverySpot?.(spotToOpen);
          }
        }
      }

      const moveDx = playerRef.current.x - prevPlayer.x;
      const moveDy = playerRef.current.y - prevPlayer.y;
      // Last segment of an automatic route counts. Pressing into a wall doesn't.
      const isMoving = moveDx !== 0 || moveDy !== 0;
      if (isMoving) finishStepAt = now + 130;
      const stepping = isMoving || (now < finishStepAt && !reducedMotion.matches);
      // Finish turning through foot contact, even when the tap moved us in one frame.
      if (Math.hypot(moveDx, moveDy) > 0.25) {
        targetFacing = shortestAngleLerp(playerFacing, Math.atan2(moveDx, moveDy), 1);
      } else if (p.myId && now > finishStepAt + 350 && padAt(playerRef.current)) {
        // Face the class once settled on a pad, without changing the player's position.
        targetFacing = shortestAngleLerp(playerFacing, 0, reducedMotion.matches ? 1 : Math.min(1, elapsed * 8));
      }
      playerFacing = stepping && !reducedMotion.matches
        ? playerFacing + (targetFacing - playerFacing) * Math.min(1, elapsed * 22)
        : targetFacing;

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
      const onStairs = !city && detectStaircase(playerRef.current);
      const currentFloor = city ? "1F" : getCampusFloor(playerRef.current.y);
      if (currentFloor !== lastFloorRef.current) {
        lastFloorRef.current = currentFloor;
        p.onFloorChange?.(currentFloor);
      }

      // 걷기 발자국 먼지 / 부스트 스파클
      if (stepping) {
        walkPhase += Math.min(elapsed, 0.1) * (isBoosted || p.hasBike ? 16 : onStairs ? 15 : 12);
      } else {
        walkPhase = 0;
      }
      if (isMoving) {
        trailAccum += dt;
        if (!reducedMotion.matches && trailAccum >= (isBoosted ? 0.05 : 0.14)) {
          trailAccum = 0;
          particlesRef.current.push({
            x: playerRef.current.x + (Math.random() - 0.5) * 10,
            y: playerRef.current.y + (city ? 0 : 15),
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

      }
      if (isMoving) {
        lastReportedPosRef.current = { ...playerRef.current };
        p.onPositionSample?.(lastReportedPosRef.current);
      }

      // 카메라 추적
      const { width: viewWidth, height: viewHeight, density, mini } = viewRef.current;
      cameraRef.current = computeCameraPosition({
        player: playerRef.current,
        currentCamera: cameraRef.current,
        viewportWidth: viewWidth,
        viewportHeight: viewHeight,
        dtSeconds: dt,
      });

      // 스피드 부스트 패드 감지
      const boostChange = boost.update(now, city ? districtBoosts.some(b=>pointInRect(playerRef.current,b.rect)) : !!detectSpeedPad(playerRef.current), p.disabledInput);
      if (boostChange === "ready" && !reducedMotion.matches) {
        spawnBurst(playerRef.current.x, playerRef.current.y + 10, 10, [
          "#facc15",
          "#38bdf8",
          "#34d399",
        ]);
      }
      if (boostChange) p.onSpeedBoost?.(boostChange);

      // 숨겨진 탐험 포인트 자동 발견 감지
      const touchedSpot = !p.oxRoundActive && !p.disabledInput && !city && detectDiscoverySpot(playerRef.current, 32);
      if (touchedSpot) {
        if (lastTriggeredSpotIdRef.current !== touchedSpot.id) {
          lastTriggeredSpotIdRef.current = touchedSpot.id;
          // Explicit taps can reopen a tip. Simply walking past it should not.
          if (!p.discoveredSpotIds.includes(touchedSpot.id) &&
              targetPointRef.current?.spot?.id !== touchedSpot.id) {
            spawnBurst(touchedSpot.x, touchedSpot.y, 16, [
              "#facc15",
              "#34d399",
              "#60a5fa",
              "#f472b6",
            ]);
            p.onDiscoverySpot?.(touchedSpot);
          }
        }
      } else {
        lastTriggeredSpotIdRef.current = null;
      }

      // 구역 및 O/X 발판 감지
      const currentZone = activeAt(playerRef.current);
      if (currentZone !== lastZoneRef.current) {
        lastZoneRef.current = currentZone;
        p.onActiveZoneChange(currentZone);
      }

      // Use the exact integer coordinates sent to the room at pad edges.
      const currentPad = padAt({ x: Math.round(playerRef.current.x), y: Math.round(playerRef.current.y) });
      if (currentPad !== lastOxPadRef.current) {
        lastOxPadRef.current = currentPad;
        p.onOxPadChange(currentPad, { ...playerRef.current });
      }

      // NPC 이동 업데이트
      const npcs = npcsRef.current;
      for (let idx = 0; p.showNpcs && idx < npcs.length; idx += 1) {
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

      const covered = p.disabledInput && !p.oxRoundActive;
      if (covered && coveredView === viewRef.current) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      coveredView = covered ? viewRef.current : null;
      // Sample controls and the answer pad every tick. On high-refresh touch
      // screens a full class only needs 60 scene paints per second.
      if (touchScreen.matches && p.classmates.length > 12) {
        if (now < nextPaint - 1) {
          rafId = requestAnimationFrame(renderFrame);
          return;
        }
        const period = 1000 / 60;
        nextPaint = (now - nextPaint >= period ? now : nextPaint) + period;
      } else nextPaint = 0;
      const paintElapsed = Math.min(0.1, (now - lastPaint) / 1000);
      lastPaint = now;
      // 캔버스 렌더링
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const dpr = Math.min((window.devicePixelRatio || 1) * density, 2);
          // 브라우저 확대 시 소수점 픽셀 때문에 매 프레임 캔버스가 초기화되지 않게 합니다.
          const width = Math.floor(viewWidth * dpr);
          const height = Math.floor(viewHeight * dpr);
          if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
          }
          // Use the same world coordinates for both the baked scene and the vector fallback.
          const baked =
            scenery.complete &&
            scenery.naturalWidth > 0 &&
            (city || (scenery.naturalWidth === WORLD_WIDTH * 2 &&
            scenery.naturalHeight === WORLD_HEIGHT * 2));
          const targetLayerScale = baked ? scenery.naturalWidth / WORLD_WIDTH : city ? 1 : Math.min(dpr, 1.5);
          if (!staticLayer || staticLayerScale !== targetLayerScale) {
            staticLayer = baked ? scenery : city ? districtPlan() : buildStaticTownLayer(targetLayerScale, p.adult);
            staticLayerScale = targetLayerScale;
            const mini = overview.getContext("2d");
            if (mini) {
              mini.imageSmoothingQuality = "high";
              mini.drawImage(staticLayer, 0, 0, overview.width, overview.height);
              mini.save();
              mini.scale(overview.width / WORLD_WIDTH, overview.height / WORLD_HEIGHT);
              if (!city) drawCampusArena(mini);
              mini.restore();
            }
          }

          const camX = cameraRef.current.x;
          const camY = cameraRef.current.y;

          ctx.save();
          ctx.scale(dpr, dpr);

          // 1. 오프스크린 대형 캠퍼스 맵의 카메라 뷰포트 슬라이스 고속 복사
          const scaleY = baked ? scenery.naturalHeight / WORLD_HEIGHT : staticLayerScale;
          ctx.drawImage(
            staticLayer,
            camX * staticLayerScale,
            camY * scaleY,
            viewWidth * staticLayerScale,
            viewHeight * scaleY,
            0,
            0,
            viewWidth,
            viewHeight,
          );

          // 2. 월드 좌표계 변환
          ctx.save();
          ctx.translate(-camX, -camY);

          const hovered = hoverTargetRef.current;
          const sceneTime = reducedMotion.matches ? 0 : now;
          if (city) {
            drawDistrict(ctx, sceneTime, currentZone, currentPad, hovered?.kind === "zone" ? hovered.id : null,
              p.discoveredSpotIds, p.oxRoundActive);
          } else drawCampusDetails(
            ctx,
            sceneTime,
            currentZone,
            currentPad,
            hovered?.kind === "zone" ? hovered.id : null,
            baked,
            p.adult,
          );

          // 숨겨진 6개 금융 보물 포인트 렌더링
          const discoveredSet = new Set(p.discoveredSpotIds);
          for (const spot of city ? [] : TOWN_DISCOVERY_SPOTS) {
            const found = discoveredSet.has(spot.id);
            const isHoveredSpot =
              hovered?.kind === "spot" && hovered.spot.id === spot.id;
            const floatY = Math.sin(sceneTime / 420 + spot.x) * 2;
            ctx.save();
            ctx.translate(spot.x, spot.y + floatY);
            const radius = isHoveredSpot ? 19 : 15;
            const coin = ctx.createLinearGradient(0, -radius, 0, radius);
            coin.addColorStop(0, found ? "#b9ffe1" : "#fff7b1");
            coin.addColorStop(1, found ? "#39c18b" : "#ffb626");
            ctx.fillStyle = coin;
            ctx.strokeStyle = "#fff9dc";
            ctx.lineWidth = 2;
            ctx.shadowColor = found ? "#087659" : "#ad5222";
            ctx.shadowOffsetY = 3;
            ctx.beginPath();
            ctx.arc(0, 0, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.shadowColor = "transparent";
            ctx.font = found
              ? "900 18px Arial"
              : "16px Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif";
            ctx.fillStyle = "#075548";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(found ? "✓" : spot.emoji, 0, 1);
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
            const camera = threeState.camera!;
            const renderer = threeState.renderer!;
            if (camera.right !== viewWidth || camera.bottom !== -viewHeight ||
                renderer.getPixelRatio() !== dpr) {
              camera.right = viewWidth;
              camera.bottom = -viewHeight;
              camera.updateProjectionMatrix();
              renderer.setDrawingBufferSize(viewWidth, viewHeight, dpr);
            }
            if (hudCanvas.width !== width || hudCanvas.height !== height) {
              hudCanvas.width = width;
              hudCanvas.height = height;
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

          // Keep high-detail characters close by and reuse small portraits in
          // the stands. A little hysteresis keeps walking from churning GPU resources.
          if (roster !== p.classmates || now > nextLayout) {
            roster = p.classmates;
            compactPlaza = city && crowdedPlaza(roster);
            crowd = p.myId ? spreadCrowd(roster, playerRef.current, city, compactPlaza) : roster;
            const distance = (m: ClassmatePresenceDto) =>
              Math.hypot(m.x - playerRef.current.x, m.y - playerRef.current.y)
                - (detailed.has("mate:" + m.profileId) ? 45 : 0);
            dense = compactPlaza || isDenseCrowd(crowd, playerRef.current, dense);
            const limit = dense ? 0 : viewWidth < 700 ? 7 : 14;
            const sorted = dense ? [] : [...crowd].sort((a, b) => distance(a) - distance(b));
            detailed.clear();
            named.clear();
            sorted.slice(0, limit).forEach((m, i) => {
              detailed.add("mate:" + m.profileId);
              if (crowd.length <= limit || i < (viewWidth < 700 ? 2 : 4)) named.add(m.profileId);
            });
            nextLayout = now + 450;
          }
          const clock = Date.now();
          const smoothMap = classmateSmoothPosRef.current;
          const limit = crowd.length > 12 ? (viewWidth < 700 ? 2 : 5) : 12;
          if (p.messages !== bubbleSource || limit !== bubbleLimit || clock >= bubbleExpiry) {
            bubbleSource = p.messages;
            bubbleLimit = limit;
            speech = mapBubbles(p.messages ?? [], p.myId, clock, limit, crowd.length > 12 ? {
              positions: smoothMap, player: playerRef.current, x: camX,
              y: camY + (city ? MAP_FEET_OFFSET : 0), width: viewWidth, height: viewHeight,
            } : undefined);
            // An empty viewport can still pan to a speaker before the message expires.
            const latest = p.messages?.at(-1);
            bubbleExpiry = latest && clock - latest.at <= 4000 ? clock + 100 : Infinity;
          }
          const bubbles = speech.labels;
          const pokeAge = clock - speech.pokedAt;
          const poke = pokeAge < 560 && !reducedMotion.matches ? Math.sin(pokeAge * Math.PI / 560) * 12 : 0;
          startedOtherRig = false;
          const used3DIds = new Set<string>();
          const animate = !reducedMotion.matches;
          const animationTime = animate ? now : 0;
          const actors: Array<{ y: number; draw: () => void }> = [];

          const drawActor = (
            id: string,
            x: number,
            y: number,
            color: string,
            label: string,
            moving: boolean,
            facingY: number,
            style: MapActorStyle & { frame?: ClassmateFrame },
            stairLift = 0,
          ) => {
            // The Yeouido position is the point of ground contact used for OX grading.
            if (city) y -= MAP_FEET_OFFSET;
            const screenX = x - camX;
            const screenY = y - camY;
            const highDetail = !style.isClassmate || detailed.has(id);
            if (use3D && highDetail) used3DIds.add(id);
            if (
              screenX < -70 ||
              screenX > viewWidth + 70 ||
              screenY < -50 ||
              screenY > viewHeight + 110
            ) {
              if (style.frame) style.frame.radius = 0;
              const rig = threeState.rigs.get(id)?.rig;
              if (rig) rig.root.visible = false;
              return;
            }

            if (style.speechText) {
              style.speechX = bubbleCenter(screenX, viewWidth, style.speechText) - screenX;
            }
            if (!highDetail && style.equipped) {
              const portrait = sprites.get(color, style.equipped, use3D);
              // Anchor compact portraits at the feet. Pad rows are closer than the waiting rows.
              const onPad = compactPlaza && style.frame && financialDistrictPad(style.frame);
              const side = compactPlaza ? (onPad ? 21 : 28) : dense ? (city ? 29 : 38) : 56;
              const top = (compactPlaza ? y + MAP_FEET_OFFSET - side * 0.88 : y - side * 0.74)
                + (style.bobOffset ?? 0);
              if (city && style.frame) setPortraitTarget(style.frame, top, side);
              actors.push({ y, draw: () => {
                const close = compactPlaza
                  ? style.frame && coversPlayer(style.frame, playerRef.current)
                  : dense && Math.hypot(playerRef.current.x - x, playerRef.current.y - y) < 43;
                if (close) ctx.globalAlpha = 0.35;
                ctx.drawImage(portrait, x - side / 2, top, side, side);
                if (close) ctx.globalAlpha = 1;
                if (style.speechText || style.emote) drawActorNameAndBubble(hudCtx ?? ctx, x, y, label, style);
              } });
              return;
            }
            const entry = use3D && highDetail
              ? ensureRig3D(id, color, style.equipped, style.hasBike)
              : null;
            if (!entry?.rig) {
              // 모델을 기다리거나 개별 로드가 실패하면 2D 캐릭터와 이름표를 함께 그립니다.
              actors.push({
                y,
                draw: () => drawCharacter(ctx, x, y, color, label, style),
              });
              return;
            }

            if (style.isPlayer) {
              entry.facingY = facingY;
            } else if (moving) {
              entry.facingY = shortestAngleLerp(
                entry.facingY,
                facingY,
                Math.min(1, dt * 10),
              );
            }
            const { rig } = entry;
            rig.root.visible = true;
            rig.root.position.set(
              screenX,
              -(screenY + MAP_FEET_OFFSET) + stairLift,
              (y / WORLD_HEIGHT) * 800 + (style.isPlayer ? 2 : 0),
            );
            updateCharacterRig3D(rig, {
              dt: animate || style.isPlayer ? paintElapsed : 0,
              timeSec: animate ? animationTime / 1000 + entry.idleOffset : 0,
              isMoving: moving && (animate || Boolean(style.isPlayer)),
              reducedMotion: !animate,
              isSprinting: style.boosted || style.hasBike,
              facingY: entry.facingY,
              jumpUnits: (style.jumpOffset ?? 0) / MAP_CHAR_SCALE,
              emoting: animate && Boolean(style.emote),
            });

            const labels = hudCtx ?? ctx;
            if (style.isPlayer && dense) {
              // Keep the local player identifiable even when a whole class shares one pad.
              const top = y - 77 - (style.jumpOffset ?? 0);
              labels.save();
              labels.beginPath();
              labels.moveTo(x - 7, top);
              labels.lineTo(x + 7, top);
              labels.lineTo(x, top + 8);
              labels.closePath();
              labels.strokeStyle = "#15372e";
              labels.lineWidth = 3;
              labels.lineJoin = "round";
              labels.stroke();
              labels.fillStyle = "#ffdf62";
              labels.fill();
              labels.restore();
            }
            if (baked && depth && hudCtx) {
              entry.foreground = drawCampusForeground(
                hudCtx,
                scenery,
                depth,
                x,
                y + MAP_FEET_OFFSET,
                style.jumpOffset ?? 0,
                !!style.isPlayer,
                entry.foreground,
              );
            }
            if (style.boosted) {
              labels.strokeStyle = "rgba(250, 204, 21, 0.85)";
              labels.lineWidth = 2.4;
              labels.beginPath();
              labels.ellipse(
                x,
                y + MAP_FEET_OFFSET,
                24 + Math.sin(animationTime / 90) * 3,
                8,
                0,
                0,
                Math.PI * 2,
              );
              labels.stroke();
            }
            drawActorNameAndBubble(labels, x, y, label, style);
          };

          if (p.showNpcs) {
            for (let idx = 0; idx < npcs.length; idx += 1) {
              const npc = npcs[idx]!;
              const npcMoving = Math.hypot(npc.vx, npc.vy) > 5;
              const distToPlayer = Math.hypot(
                npc.x - playerRef.current.x,
                npc.y - playerRef.current.y,
              );
              drawActor(
                npc.id,
                npc.x,
                npc.y,
                npc.color,
                npc.name,
                npcMoving,
                Math.atan2(npc.vx, npc.vy),
                {
                  equipped: NPC_STYLES[idx % NPC_STYLES.length],
                  bobOffset: animate && npcMoving ? Math.sin(now / 110 + npc.homeX) * 2 : 0,
                  walkPhase: animate && npcMoving ? now / 95 + npc.homeX : 0,
                  speechText: !p.oxRoundActive && distToPlayer < 110
                    ? (p.adult && adultGreetings[npc.id]) || npc.greeting
                    : null,
                  // When a greeter stands below us, clear both characters' heads.
                  speechLift: Math.max(0, npc.y - playerRef.current.y + jumpHeightRef.current + 15),
                  nowMs: animationTime,
                },
              );
            }
          }

          const activeClassmateIds = new Set<string>();
          for (const mate of crowd) {
            activeClassmateIds.add(mate.profileId);
            const cur = smoothMap.get(mate.profileId) ?? {
              x: mate.x,
              y: mate.y,
            };
            const lerpFactor = Math.min(1, paintElapsed * 4.5);
            const nextX = cur.x + (mate.x - cur.x) * lerpFactor;
            const nextY = cur.y + (mate.y - cur.y) * lerpFactor;
            const mDx = mate.x - cur.x;
            const mDy = mate.y - cur.y;
            const movingMate = Math.hypot(mDx, mDy) > 2;
            const frame = classmateFrame(nextX, nextY, city);
            smoothMap.set(mate.profileId, frame);

            const speechText = bubbles.get(mate.profileId);
            drawActor(
              `mate:${mate.profileId}`,
              nextX,
              nextY,
              mate.avatarColor,
              named.has(mate.profileId) || speechText ? mate.nickname.trim() : "",
              movingMate,
              Math.atan2(mDx, mDy),
              {
                isClassmate: true,
                frame,
                equipped: mate.equipped,
                speechText,
                speechLift: speechText ? speech.lifts.get(mate.profileId) : undefined,
                emote: !p.muted?.has(mate.profileId) && mate.emoteAt && clock - Date.parse(mate.emoteAt) < 6000
                  ? mate.emote : null,
                nowMs: animationTime,
                bobOffset: animate && movingMate ? -Math.abs(Math.sin(now / 90)) * 1.5 : 0,
                walkPhase: animate && movingMate ? now / 90 : 0,
              },
            );
          }
          for (const id of smoothMap.keys()) {
            if (!activeClassmateIds.has(id)) {
              smoothMap.delete(id);
            }
          }

          const stairStepBob =
            animate && onStairs && isMoving ? Math.abs(Math.sin(walkPhase * 1.4)) * 3.8 : 0;

          drawActor(
            "player",
            playerRef.current.x,
            playerRef.current.y,
            p.avatarColor,
            p.nickname.trim(),
            isMoving,
            playerFacing,
            {
              isPlayer: true,
              equipped: p.equipped,
              hasBike: p.hasBike,
              speechText: p.myId ? bubbles.get(p.myId) : null,
              emote: p.playerEmote,
              boosted: isBoosted,
              nowMs: animationTime,
              reducedMotion: !animate,
              bobOffset: animate && stepping ? -Math.abs(Math.sin(walkPhase)) * 1.5 - stairStepBob : 0,
              jumpOffset: jumpHeightRef.current + poke,
              walkPhase: stepping ? walkPhase : 0,
            },
            stairStepBob,
          );

          actors.sort((a, b) => a.y - b.y);
          for (const a of actors) a.draw();

          if (use3D) {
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
            try {
              threeState.renderer!.render(threeState.scene!, threeState.camera!);
            } catch {
              // 그래픽 드라이버 오류가 나도 다음 프레임부터 2D로 게임을 계속합니다.
              stopOverlay();
            }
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
          overlayCtx.translate(mini.x, mini.y);
          overlayCtx.scale(mini.scale, mini.scale);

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

          overlayCtx.save();
          drawRoundedRect(overlayCtx, 2, 2, MINIMAP_W - 4, MINIMAP_H - 4, 10);
          overlayCtx.clip();
          overlayCtx.drawImage(overview, 0, 0, MINIMAP_W, MINIMAP_H);
          overlayCtx.fillStyle = "rgba(18, 41, 58, 0.36)";
          overlayCtx.fillRect(0, 0, MINIMAP_W, MINIMAP_H);
          overlayCtx.restore();

          // 미발견 보물 포인트
          for (const spot of city ? [] : TOWN_DISCOVERY_SPOTS) {
            if (discoveredSet.has(spot.id)) continue;
            overlayCtx.fillStyle = "#facc15";
            overlayCtx.beginPath();
            overlayCtx.arc(spot.x * sx, spot.y * sy, 2.5, 0, Math.PI * 2);
            overlayCtx.fill();
          }

          // 접속 친구
          overlayCtx.fillStyle = crowd.length > 20 ? "#aeffce" : "#5cc192";
          overlayCtx.beginPath();
          const dot = crowd.length > 20 ? 1 : 2.8;
          for (const mate of crowd) {
            overlayCtx.moveTo(mate.x * sx + dot, mate.y * sy);
            overlayCtx.arc(mate.x * sx, mate.y * sy, dot, 0, Math.PI * 2);
          }
          overlayCtx.fill();

          // 카메라 시야 박스
          overlayCtx.strokeStyle = "rgba(255, 255, 255, 0.55)";
          overlayCtx.lineWidth = 1;
          overlayCtx.strokeRect(
            camX * sx,
            camY * sy,
            viewWidth * sx,
            viewHeight * sy,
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
          overlayCtx.shadowColor = "#102939";
          overlayCtx.shadowBlur = 3;
          overlayCtx.fillText(city ? "여의도 금융지구" : "캠퍼스 미니맵", 8, MINIMAP_H - 6);

          overlayCtx.restore();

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
        invalidateView();
        lastTime = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    rafId = requestAnimationFrame(renderFrame);
    return () => {
      disposed = true;
      previews.abort();
      scenery.onload = null;
      releaseDepth?.();
      removeContextListeners?.();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (rafId) cancelAnimationFrame(rafId);
      releaseRigs();
      threeState.disposeLighting?.();
      if (threeState.renderer) {
        threeState.renderer.dispose();
        threeState.renderer.domElement.remove();
      }
    };
  }, [city, activeAt, padAt]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const { vx, vy, mapPoint } = campusCoordinates(viewRef.current, rect, clientX, clientY);
    const wx = vx + cameraRef.current.x;
    const wy = vy + cameraRef.current.y;
    const onSign = city && !mapPoint && !oxRoundActive && isPlazaSign({ x: wx, y: wy });
    const classmate = onClassmate && !mapPoint && !oxRoundActive && !onSign
      ? findClassmateAt(classmateSmoothPosRef.current, wx, wy)
      : undefined;
    return { mapPoint, wx, wy, onSign, classmate };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabledInput) {
      hoverTargetRef.current = null;
      return;
    }
    const coords = toCanvasCoords(e.clientX, e.clientY);
    if (!coords) return;

    if (coords.mapPoint) {
      hoverTargetRef.current = { kind: "minimap" };
      if (cursorMode !== "pointer") setCursorMode("pointer");
      return;
    }

    const spot = !city && detectDiscoverySpot({ x: coords.wx, y: coords.wy }, 24);
    if (spot) {
      hoverTargetRef.current = { kind: "spot", spot: campusDiscovery(spot, adult) };
      if (cursorMode !== "pointer") setCursorMode("pointer");
      return;
    }

    if (coords.onSign || coords.classmate) {
      hoverTargetRef.current = null;
      if (cursorMode !== "pointer") setCursorMode("pointer");
      return;
    }
    const zone = zoneAt(coords.wx, coords.wy, adult);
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
    if (coords.mapPoint) {
      ripplesRef.current.push({ ...coords.mapPoint, age: 0 });
      targetPointRef.current = planCampusWalk(playerRef.current, coords.mapPoint, city);
      return;
    }

    if (onClassmate && coords.classmate) {
      onClassmate(coords.classmate);
      return;
    }

    // 2. 보물 포인트 클릭
    const clickedSpot = !oxRoundActive && !city && detectDiscoverySpot({ x: coords.wx, y: coords.wy }, 26);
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
        ...planCampusWalk(playerRef.current, { x: clickedSpot.x, y: clickedSpot.y }),
        spot: clickedSpot,
      };
      return;
    }

    // 3. 건물 클릭 이동 & 자동 진입
    const clickedZone = zoneAt(coords.wx, coords.wy);
    if (clickedZone && clickedZone.id !== "ox_plaza") {
      if (activeAt(playerRef.current) === clickedZone.id) {
        onZoneActivate(clickedZone.id);
        return;
      }
      const walk = planCampusWalk(playerRef.current, { x: coords.wx, y: coords.wy }, city);
      ripplesRef.current.push({ ...walk.point, age: 0 });
      targetPointRef.current = { ...walk, openZone: clickedZone.id };
      return;
    }

    // 4. 일반 바닥 클릭 이동
    ripplesRef.current.push({ x: coords.wx, y: coords.wy, age: 0 });
    targetPointRef.current = planCampusWalk(playerRef.current, { x: coords.wx, y: coords.wy }, city, !oxRoundActive);
  };

  return (
    <div
      className="relative mx-auto w-full max-w-full overflow-hidden rounded-2xl border-2 border-slate-900/15 bg-slate-100 shadow-lg transition-shadow hover:shadow-xl"
      style={immersive
        ? { width: "100%", height: "100%", border: 0, borderRadius: 0, boxShadow: "none" }
        : { aspectRatio: `${VIEWPORT_WIDTH} / ${VIEWPORT_HEIGHT}` }}
    >
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        aria-label={city ? "여의도 금융지구 지도 (방향키, 건물 또는 미니맵 클릭으로 이동)" : "핀플레이 2F/1F 인터랙티브 캠퍼스 맵 (방향키, 계단 이동, 미니맵 클릭으로 탐험)"}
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
