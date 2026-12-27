import type * as THREE_NS from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  getAvatarCharacterModelUrl,
  type EquippedCosmetics,
} from "@repo/utils/metaverse";

export type ThreeModule = typeof THREE_NS;

export type CharacterAnimState = "idle" | "walk" | "sprint" | "jump" | "emote";

export interface Character3DRig {
  root: THREE_NS.Group;
  actorGroup: THREE_NS.Group;
  petGroup: THREE_NS.Group;
  shadowDisc: THREE_NS.Mesh;
  auraRing: THREE_NS.Mesh;
  mixer: THREE_NS.AnimationMixer;
  actions: Partial<Record<CharacterAnimState, THREE_NS.AnimationAction>>;
  currentAnim: CharacterAnimState;
  hasPet: boolean;
  petType: string;
  dispose: () => void;
}

type ThreeDeps = {
  THREE: ThreeModule;
  GLTFLoader: typeof import("three/examples/jsm/loaders/GLTFLoader.js").GLTFLoader;
  SkeletonUtils: typeof import("three/examples/jsm/utils/SkeletonUtils.js");
  RoomEnvironment: typeof import("three/examples/jsm/environments/RoomEnvironment.js").RoomEnvironment;
};

let depsPromise: Promise<ThreeDeps> | null = null;

export function loadThreeCharacterDeps(): Promise<ThreeDeps> {
  if (!depsPromise) {
    depsPromise = Promise.all([
      import("three"),
      import("three/examples/jsm/loaders/GLTFLoader.js"),
      import("three/examples/jsm/utils/SkeletonUtils.js"),
      import("three/examples/jsm/environments/RoomEnvironment.js"),
    ]).then(([THREE, gltfMod, skelMod, envMod]) => ({
      THREE,
      GLTFLoader: gltfMod.GLTFLoader,
      SkeletonUtils: skelMod,
      RoomEnvironment: envMod.RoomEnvironment,
    }));
  }
  return depsPromise;
}

const gltfCache = new Map<string, Promise<GLTF>>();

/**
 * CC0 Kenney Mini Characters 2.0 `.gltf` 모델을 브라우저 세션당 1회만 로드·파싱해 캐시합니다.
 */
export function loadCharacterGltfTemplate(modelUrl: string): Promise<GLTF> {
  const existing = gltfCache.get(modelUrl);
  if (existing) return existing;

  const promise = loadThreeCharacterDeps().then(({ GLTFLoader }) => {
    const loader = new GLTFLoader();
    return new Promise<GLTF>((resolve, reject) => {
      loader.load(
        modelUrl,
        (gltf) => {
          // Kenney 2.0 기본 colormap 머티리얼을 닌텐도 스타일 매트-새틴 피니시로 미세 보정
          gltf.scene.traverse((obj) => {
            const mesh = obj as THREE_NS.Mesh;
            if (!mesh.isMesh) return;
            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : [mesh.material];
            for (const m of mats) {
              if (m && "roughness" in m) {
                const std = m as THREE_NS.MeshStandardMaterial;
                std.roughness = 0.72;
                std.metalness = 0.04;
                if (std.map) {
                  std.map.colorSpace = "srgb";
                }
                std.needsUpdate = true;
              }
            }
          });
          resolve(gltf);
        },
        undefined,
        (err) => {
          gltfCache.delete(modelUrl);
          reject(err);
        },
      );
    });
  });

  gltfCache.set(modelUrl, promise);
  return promise;
}

/**
 * RoomEnvironment IBL + 3점 스튜디오 조명을 구성해 GLTF 캐릭터가 선명하고 입체적으로 보이도록 합니다.
 */
export function applyStudioLighting3D(
  deps: Pick<ThreeDeps, "THREE" | "RoomEnvironment">,
  renderer: THREE_NS.WebGLRenderer,
  scene: THREE_NS.Scene,
): () => void {
  const { THREE, RoomEnvironment } = deps;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  scene.environment = envRT.texture;
  if ("environmentIntensity" in scene) {
    (scene as THREE_NS.Scene & { environmentIntensity: number }).environmentIntensity =
      0.68;
  }

  const hemi = new THREE.HemisphereLight(0xf8fffb, 0xd8e2ec, 0.95);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff9ee, 1.35);
  keyLight.position.set(3.2, 5.8, 4.6);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xdff7ec, 0.52);
  fillLight.position.set(-3.6, 2.4, 2.8);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0x7ddbb0, 0.45);
  rimLight.position.set(0.2, 3.4, -4.4);
  scene.add(rimLight);

  return () => {
    scene.environment = null;
    envRT.dispose();
    pmrem.dispose();
  };
}

/**
 * Kenney 2.0 `head` 본 로컬 좌표계(y: 0.00 턱 ~ 0.43 정수리, x: ±0.22, 정면 +Z: +0.20)에
 * 맞춰 모자·헤드셋·안경을 본에 직접 마운트합니다.
 */
function buildHeadAttachments(
  THREE: ThreeModule,
  equipped: EquippedCosmetics,
  trackGeo: <T extends { dispose: () => void }>(g: T) => T,
  trackMat: <T extends { dispose: () => void }>(m: T) => T,
): THREE_NS.Group {
  const group = new THREE.Group();
  const hat = equipped.hat ?? "";
  const eyewear = equipped.eyewear ?? "";

  const satinMat = (hex: string | number, roughness = 0.56) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness,
        metalness: 0.05,
      }),
    );

  const metalMat = (hex: string | number, roughness = 0.24) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness,
        metalness: 0.72,
      }),
    );

  // ---------------- 안경 / 선글라스 / 별빛 스티커 ----------------
  if (eyewear === "eye-glasses") {
    const frameM = metalMat("#1E293B", 0.22);
    const lensM = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: "#ECFEFF",
        transparent: true,
        opacity: 0.26,
        roughness: 0.05,
        clearcoat: 1,
      }),
    );
    const rimGeo = trackGeo(new THREE.TorusGeometry(0.058, 0.009, 10, 22));
    const lensGeo = trackGeo(new THREE.CircleGeometry(0.053, 18));
    for (const gx of [-0.072, 0.072]) {
      const rim = new THREE.Mesh(rimGeo, frameM);
      rim.position.set(gx, 0.195, 0.215);
      group.add(rim);

      const lens = new THREE.Mesh(lensGeo, lensM);
      lens.position.set(gx, 0.195, 0.213);
      group.add(lens);
    }
    const bridge = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.036, 8)),
      frameM,
    );
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.20, 0.215);
    group.add(bridge);
  } else if (eyewear === "eye-sunglasses") {
    const shadeM = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: "#0F172A",
        roughness: 0.08,
        metalness: 0.25,
        clearcoat: 1,
      }),
    );
    const lensGeo = trackGeo(new THREE.BoxGeometry(0.115, 0.072, 0.022));
    for (const gx of [-0.074, 0.074]) {
      const lens = new THREE.Mesh(lensGeo, shadeM);
      lens.position.set(gx, 0.195, 0.218);
      group.add(lens);
    }
    const bar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.055, 0.018, 0.018)),
      shadeM,
    );
    bar.position.set(0, 0.212, 0.218);
    group.add(bar);
  } else if (eyewear === "eye-blush-star") {
    const starM = metalMat("#FACC15", 0.28);
    const starGeo = trackGeo(new THREE.OctahedronGeometry(0.026, 0));
    for (const gx of [-0.115, 0.115]) {
      const star = new THREE.Mesh(starGeo, starM);
      star.scale.set(1, 1, 0.35);
      star.position.set(gx, 0.135, 0.212);
      group.add(star);
    }
  }

  // ---------------- 6종 3D 모자 / 헤드웨어 (Kenney 머리 상단에 밀착 정렬) ----------------
  if (hat === "hat-crown") {
    const goldM = metalMat("#FACC15", 0.2);
    const band = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.132, 0.125, 0.068, 16)),
      goldM,
    );
    band.position.set(0, 0.382, -0.01);
    group.add(band);

    const tipGeo = trackGeo(new THREE.ConeGeometry(0.036, 0.085, 6));
    const gemGeo = trackGeo(new THREE.SphereGeometry(0.019, 10, 10));
    const gemColors = ["#EF4444", "#10B981", "#3B82F6", "#F97316", "#A855F7"];
    for (let i = 0; i < 5; i += 1) {
      const ang = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(tipGeo, goldM);
      tip.position.set(
        Math.sin(ang) * 0.112,
        0.442,
        Math.cos(ang) * 0.112 - 0.01,
      );
      group.add(tip);

      const gem = new THREE.Mesh(gemGeo, satinMat(gemColors[i]!, 0.2));
      gem.position.set(
        Math.sin(ang) * 0.132,
        0.382,
        Math.cos(ang) * 0.132 - 0.01,
      );
      group.add(gem);
    }
  } else if (hat === "hat-headset") {
    const darkM = satinMat("#1E293B", 0.38);
    const glowM = satinMat("#5CC192", 0.25);
    const band = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.238, 0.022, 10, 26, Math.PI)),
      darkM,
    );
    band.position.set(0, 0.195, -0.005);
    group.add(band);

    const cupGeo = trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.055, 16));
    const ringGeo = trackGeo(new THREE.TorusGeometry(0.056, 0.01, 8, 16));
    for (const dir of [-1, 1]) {
      const cup = new THREE.Mesh(cupGeo, darkM);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(dir * 0.232, 0.185, -0.005);
      group.add(cup);

      const ring = new THREE.Mesh(ringGeo, glowM);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(dir * 0.262, 0.185, -0.005);
      group.add(ring);
    }
  } else if (hat === "hat-beret") {
    const beret = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.225, 22, 16)),
      satinMat("#BE123C", 0.72),
    );
    beret.scale.set(1.12, 0.36, 1.06);
    beret.position.set(0.028, 0.382, -0.015);
    beret.rotation.z = -0.18;
    group.add(beret);

    const stem = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.014, 0.04, 6, 8)),
      satinMat("#881337", 0.72),
    );
    stem.position.set(0.048, 0.468, -0.015);
    stem.rotation.z = -0.22;
    group.add(stem);
  } else if (hat === "hat-bunny") {
    const whiteM = satinMat("#FFF5F7", 0.72);
    const pinkM = satinMat("#F9A8D4", 0.68);
    const earOutGeo = trackGeo(new THREE.CapsuleGeometry(0.048, 0.175, 10, 14));
    const earInGeo = trackGeo(new THREE.CapsuleGeometry(0.025, 0.115, 8, 10));
    const band = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.202, 0.022, 8, 22, Math.PI)),
      whiteM,
    );
    band.position.set(0, 0.215, 0);
    group.add(band);

    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(earOutGeo, whiteM);
      ear.position.set(dir * 0.095, 0.505, 0.0);
      ear.rotation.z = dir * -0.15;
      group.add(ear);

      const inner = new THREE.Mesh(earInGeo, pinkM);
      inner.position.set(dir * 0.095, 0.498, 0.036);
      inner.rotation.z = dir * -0.15;
      group.add(inner);
    }
  } else if (hat === "hat-cat-ears") {
    const band = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.21, 0.016, 8, 22, Math.PI)),
      satinMat("#DB2777", 0.45),
    );
    band.position.set(0, 0.2, 0.01);
    group.add(band);

    const earGeo = trackGeo(new THREE.ConeGeometry(0.072, 0.145, 4));
    const innerGeo = trackGeo(new THREE.ConeGeometry(0.04, 0.09, 4));
    const outerM = satinMat("#F472B6", 0.52);
    const innerM = satinMat("#FBCFE8", 0.62);
    for (const dir of [-1, 1]) {
      const e = new THREE.Mesh(earGeo, outerM);
      e.position.set(dir * 0.132, 0.428, 0.01);
      e.rotation.z = dir * -0.24;
      e.rotation.y = Math.PI / 4;
      group.add(e);

      const ei = new THREE.Mesh(innerGeo, innerM);
      ei.position.set(dir * 0.13, 0.422, 0.034);
      ei.rotation.z = dir * -0.24;
      ei.rotation.y = Math.PI / 4;
      group.add(ei);
    }
  } else if (hat === "hat-cap") {
    const capM = satinMat("#1C8254", 0.62);
    const dome = new THREE.Mesh(
      trackGeo(
        new THREE.SphereGeometry(0.228, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.46),
      ),
      capM,
    );
    dome.position.set(0, 0.25, -0.01);
    group.add(dome);

    const brim = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          0.21,
          0.22,
          0.025,
          18,
          1,
          false,
          -Math.PI * 0.42,
          Math.PI * 0.84,
        ),
      ),
      satinMat("#156A45", 0.62),
    );
    brim.position.set(0, 0.295, 0.115);
    brim.rotation.x = 0.08;
    group.add(brim);

    const emblem = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.03, 10, 10)),
      satinMat("#FFFFFF", 0.4),
    );
    emblem.scale.set(1, 1, 0.35);
    emblem.position.set(0, 0.37, 0.205);
    group.add(emblem);
  }

  return group;
}

/**
 * 4종 3D 플로팅 반려 펫 (유스핀 새싹 / 코기 강아지 / 치즈 고양이 / 미니 드론).
 */
function buildCompanionPet(
  THREE: ThreeModule,
  petType: string,
  trackGeo: <T extends { dispose: () => void }>(g: T) => T,
  trackMat: <T extends { dispose: () => void }>(m: T) => T,
): THREE_NS.Group {
  const petGroup = new THREE.Group();
  petGroup.position.set(0.42, 0.22, 0.06);

  const satinMat = (hex: string | number, roughness = 0.52) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness,
        metalness: 0.05,
      }),
    );
  const eyeM = satinMat("#1B1624", 0.12);

  if (petType === "pet-sprout") {
    const body = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.105, 18, 16)),
      satinMat("#7AE0A8", 0.46),
    );
    body.scale.set(1.06, 0.94, 1);
    petGroup.add(body);

    const leafGeo = trackGeo(new THREE.SphereGeometry(0.052, 12, 10));
    const leafM = satinMat("#1C8254", 0.48);
    for (const dir of [-1, 1]) {
      const leaf = new THREE.Mesh(leafGeo, leafM);
      leaf.scale.set(1.3, 0.48, 0.72);
      leaf.position.set(dir * 0.052, 0.115, 0);
      leaf.rotation.z = dir * -0.45;
      petGroup.add(leaf);
    }
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.016, 10, 10));
    for (const ex of [-0.036, 0.036]) {
      const pe = new THREE.Mesh(eyeGeo, eyeM);
      pe.position.set(ex, 0.008, 0.098);
      petGroup.add(pe);
    }
  } else if (petType === "pet-shiba" || petType === "pet-cat") {
    const furM = satinMat(petType === "pet-shiba" ? "#F59E0B" : "#FB923C", 0.6);
    const body = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.102, 16, 14)),
      furM,
    );
    petGroup.add(body);

    const earGeo = trackGeo(new THREE.ConeGeometry(0.036, 0.075, 4));
    for (const dir of [-1, 1]) {
      const pe = new THREE.Mesh(earGeo, furM);
      pe.position.set(dir * 0.06, 0.1, 0);
      pe.rotation.z = dir * -0.25;
      petGroup.add(pe);
    }
    const snout = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.048, 12, 10)),
      satinMat("#FFFBEB", 0.65),
    );
    snout.scale.set(1.15, 0.78, 0.72);
    snout.position.set(0, -0.022, 0.085);
    petGroup.add(snout);

    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.015, 8, 8));
    for (const ex of [-0.036, 0.036]) {
      const pe = new THREE.Mesh(eyeGeo, eyeM);
      pe.position.set(ex, 0.018, 0.095);
      petGroup.add(pe);
    }
  } else if (petType === "pet-drone") {
    const hull = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.068, 0.065, 10, 14)),
      satinMat("#1E293B", 0.28),
    );
    hull.rotation.z = Math.PI / 2;
    petGroup.add(hull);

    const visor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.042, 0.025)),
      satinMat("#5CC192", 0.2),
    );
    visor.position.set(0, 0, 0.062);
    petGroup.add(visor);

    const antenna = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 8)),
      satinMat("#38BDF8", 0.3),
    );
    antenna.position.set(0, 0.095, 0);
    petGroup.add(antenna);
  }

  return petGroup;
}

/**
 * 스튜디오 3D 뷰어와 실시간 2D 캠퍼스 맵 3D 오버레이가 100% 동일하게 사용하는
 * CC0 Kenney Mini Characters 2.0 리깅 GLTF 3D 캐릭터 인스턴스 빌더.
 */
export async function createCharacterRig3D(params: {
  color: string;
  equipped?: EquippedCosmetics;
  hasBike?: boolean;
}): Promise<Character3DRig> {
  const { color, equipped = {}, hasBike = false } = params;
  const modelUrl = getAvatarCharacterModelUrl(equipped);
  const [deps, gltf] = await Promise.all([
    loadThreeCharacterDeps(),
    loadCharacterGltfTemplate(modelUrl),
  ]);
  const { THREE, SkeletonUtils } = deps;

  const ownedGeometries: Array<{ dispose: () => void }> = [];
  const ownedMaterials: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends { dispose: () => void }>(g: T): T => {
    ownedGeometries.push(g);
    return g;
  };
  const trackMat = <T extends { dispose: () => void }>(m: T): T => {
    ownedMaterials.push(m);
    return m;
  };

  const root = new THREE.Group();
  const actorGroup = new THREE.Group();
  root.add(actorGroup);

  // 바닥 소프트 그림자
  const shadowDisc = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.28, 28)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: "#0F172A",
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      }),
    ),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.004;
  root.add(shadowDisc);

  // 선택 포인트 컬러 바닥 아우라 링 (자전거 보유 시 더 선명한 민트 링 강조)
  const auraRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.24, hasBike ? 0.31 : 0.285, 32)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: hasBike ? "#10B981" : color,
        transparent: true,
        opacity: hasBike ? 0.62 : 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.008;
  root.add(auraRing);

  // SkeletonUtils.clone으로 스켈레톤·본을 독립 복제
  const clonedScene = SkeletonUtils.clone(gltf.scene);
  clonedScene.traverse((obj) => {
    const mesh = obj as THREE_NS.Mesh;
    if (mesh.isMesh) {
      // SkinnedMesh가 오소그래픽 카메라 경계에서 깜빡이지 않도록 frustumCulled 해제
      mesh.frustumCulled = false;
    }
  });
  actorGroup.add(clonedScene);

  // `head` 본을 찾아 모자·안경·헤드셋 부착 (본 애니메이션에 자동 연동!)
  const headBone = clonedScene.getObjectByName("head");
  const headAttachments = buildHeadAttachments(
    THREE,
    equipped,
    trackGeo,
    trackMat,
  );
  if (headBone) {
    headBone.add(headAttachments);
  } else {
    headAttachments.position.set(0, 0.343, 0);
    actorGroup.add(headAttachments);
  }

  // 반려 펫
  const petType = equipped.pet ?? "";
  const petGroup = buildCompanionPet(THREE, petType, trackGeo, trackMat);
  const hasPet = petGroup.children.length > 0;
  if (hasPet) {
    root.add(petGroup);
  }

  // AnimationMixer & 핵심 스켈레탈 클립 등록
  const mixer = new THREE.AnimationMixer(clonedScene);
  const findClip = (names: readonly string[]) => {
    for (const name of names) {
      const c = gltf.animations.find((clip) => clip.name === name);
      if (c) return c;
    }
    return undefined;
  };

  const actions: Partial<Record<CharacterAnimState, THREE_NS.AnimationAction>> =
    {};
  const clipMap: Record<CharacterAnimState, readonly string[]> = {
    idle: ["idle", "static"],
    walk: ["walk", "sprint"],
    sprint: ["sprint", "walk"],
    jump: ["jump", "fall"],
    emote: ["emote-yes", "interact-right", "idle"],
  };

  for (const state of Object.keys(clipMap) as CharacterAnimState[]) {
    const clip = findClip(clipMap[state]);
    if (!clip) continue;
    const action = mixer.clipAction(clip);
    if (state === "jump" || state === "emote") {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = false;
    }
    actions[state] = action;
  }

  // 기본 idle 즉시 재생
  const initialAction = actions.idle;
  if (initialAction) {
    initialAction.reset().play();
  }

  return {
    root,
    actorGroup,
    petGroup,
    shadowDisc,
    auraRing,
    mixer,
    actions,
    currentAnim: "idle",
    hasPet,
    petType,
    dispose: () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedScene);
      for (const g of ownedGeometries) g.dispose();
      for (const m of ownedMaterials) m.dispose();
    },
  };
}

/**
 * 스튜디오 뷰어와 2D 캠퍼스 맵 오버레이가 공유하는 리깅 스켈레탈 애니메이션 업데이터.
 */
export function updateCharacterRig3D(
  rig: Character3DRig,
  params: {
    dt: number;
    timeSec: number;
    isMoving?: boolean;
    isSprinting?: boolean;
    facingY?: number;
    jumpUnits?: number;
    emoting?: boolean;
  },
): void {
  const {
    dt,
    timeSec,
    isMoving = false,
    isSprinting = false,
    facingY = 0,
    jumpUnits = 0,
    emoting = false,
  } = params;

  const targetAnim: CharacterAnimState =
    jumpUnits > 0.04
      ? "jump"
      : isMoving
        ? isSprinting
          ? "sprint"
          : "walk"
        : emoting
          ? "emote"
          : "idle";

  if (targetAnim !== rig.currentAnim) {
    const prevAction = rig.actions[rig.currentAnim];
    const nextAction = rig.actions[targetAnim] ?? rig.actions.idle;
    if (nextAction && nextAction !== prevAction) {
      nextAction.reset();
      nextAction.setEffectiveTimeScale(
        targetAnim === "sprint" ? 1.25 : targetAnim === "walk" ? 1.15 : 1.0,
      );
      nextAction.setEffectiveWeight(1);
      nextAction.play();
      if (prevAction) {
        prevAction.crossFadeTo(nextAction, 0.14, false);
      }
    }
    rig.currentAnim = targetAnim;
  }

  rig.mixer.update(Math.min(0.05, Math.max(0, dt)));

  rig.actorGroup.rotation.y = facingY;
  rig.actorGroup.position.y = jumpUnits;

  const shadowScale = Math.max(0.65, 1 - jumpUnits * 0.45);
  rig.shadowDisc.scale.set(shadowScale, shadowScale, 1);

  if (rig.hasPet) {
    const hoverBase = rig.petType === "pet-drone" ? 0.44 : 0.2;
    rig.petGroup.position.y =
      hoverBase + Math.sin(timeSec * 3.8) * 0.045 + jumpUnits * 0.4;
    rig.petGroup.rotation.y = Math.sin(timeSec * 1.8) * 0.24 + facingY * 0.35;
  }
}

// ---------------- 공용 오프스크린 3D 썸네일 스냅샷 렌더러 ----------------
// 단일 WebGL 컨텍스트를 재사용해 아바타 꾸미기 카드·좌하단 버튼에 실제 3D 포트레이트 이미지를 제공합니다.

const thumbnailCache = new Map<string, string>();
let snapshotQueue: Promise<void> = Promise.resolve();

interface SharedSnapshotRenderer {
  deps: ThreeDeps;
  renderer: THREE_NS.WebGLRenderer;
  scene: THREE_NS.Scene;
  camera: THREE_NS.PerspectiveCamera;
}

let sharedSnapshotPromise: Promise<SharedSnapshotRenderer | null> | null = null;

function getSharedSnapshotRenderer(): Promise<SharedSnapshotRenderer | null> {
  if (!sharedSnapshotPromise) {
    sharedSnapshotPromise = loadThreeCharacterDeps()
      .then((deps) => {
        if (typeof document === "undefined") return null;
        const { THREE } = deps;
        let renderer: THREE_NS.WebGLRenderer;
        try {
          renderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: true,
            preserveDrawingBuffer: true,
            powerPreference: "default",
          });
        } catch {
          return null;
        }
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.06;
        renderer.setPixelRatio(2);
        renderer.setSize(128, 128, false);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(27, 1, 0.1, 20);
        camera.position.set(0.28, 0.62, 2.05);
        camera.lookAt(0, 0.42, 0);

        applyStudioLighting3D(deps, renderer, scene);
        return { deps, renderer, scene, camera };
      })
      .catch(() => null);
  }
  return sharedSnapshotPromise;
}

export function getCharacterThumbnailCacheKey(
  color: string,
  equipped?: EquippedCosmetics,
): string {
  const modelUrl = getAvatarCharacterModelUrl(equipped);
  return `${modelUrl}|${color}|${equipped?.hat ?? ""}|${equipped?.eyewear ?? ""}|${equipped?.pet ?? ""}`;
}

export function getCachedCharacterThumbnail(
  color: string,
  equipped?: EquippedCosmetics,
): string | null {
  return thumbnailCache.get(getCharacterThumbnailCacheKey(color, equipped)) ?? null;
}

export function renderCharacterThumbnail3D(
  color: string,
  equipped?: EquippedCosmetics,
): Promise<string | null> {
  const key = getCharacterThumbnailCacheKey(color, equipped);
  const cached = thumbnailCache.get(key);
  if (cached) return Promise.resolve(cached);

  const task = snapshotQueue.then(async () => {
    const again = thumbnailCache.get(key);
    if (again) return again;

    const ctx = await getSharedSnapshotRenderer();
    if (!ctx) return null;

    let rig: Character3DRig | null = null;
    try {
      rig = await createCharacterRig3D({ color, equipped });
      // 살짝 비스듬한 3/4 정면 앵글로 입체감 극대화
      updateCharacterRig3D(rig, {
        dt: 0.016,
        timeSec: 0.4,
        facingY: -0.24,
      });
      ctx.scene.add(rig.root);
      ctx.renderer.render(ctx.scene, ctx.camera);
      const dataUrl = ctx.renderer.domElement.toDataURL("image/png");
      thumbnailCache.set(key, dataUrl);
      return dataUrl;
    } catch {
      return null;
    } finally {
      if (rig) {
        ctx.scene.remove(rig.root);
        rig.dispose();
      }
    }
  });

  snapshotQueue = task.then(
    () => undefined,
    () => undefined,
  );
  return task;
}
