import type * as Three from "three";
import {
  resolveAvatarCharacterId,
  type EquippedCosmetics,
} from "@repo/utils/metaverse";
import type { buildAvatar } from "./avatar/rig";

export type Character3DRig = ReturnType<typeof buildAvatar>;
type ThreeDeps = Awaited<ReturnType<typeof importStudio>>;

async function importStudio() {
  const [THREE, { RoomEnvironment }, { buildAvatar }] = await Promise.all([
    import("three"),
    import("three/examples/jsm/environments/RoomEnvironment.js"),
    import("./avatar/rig"),
  ]);
  return { THREE, RoomEnvironment, buildAvatar };
}
let depsPromise: Promise<ThreeDeps> | undefined;

export function loadThreeCharacterDeps() {
  return (depsPromise ??= importStudio().catch((error) => {
    depsPromise = undefined;
    throw error;
  }));
}

export async function createCharacterRig3D(
  params: Parameters<typeof buildAvatar>[0],
) {
  const deps = await loadThreeCharacterDeps();
  return deps.buildAvatar(params);
}

/** Warm key, cool fill and edge lighting. Only the large preview needs live shadows. */
export function applyStudioLighting3D(
  { THREE, RoomEnvironment }: ThreeDeps,
  renderer: Three.WebGLRenderer,
  scene: Three.Scene,
  shadows = false,
) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  // Three r185 creates this material immediately before rendering the room.
  // GGX always samples along +Z in tangent space. Here s = 1 and the squared
  // disk radius is Xi.x. Reconstructing it from sin/cos causes ANGLE X4122.
  // Specialize only this generator, keeping the full 256 samples and highp.
  room.onBeforeRender = () => {
    const { _ggxMaterial: filter } = pmrem as Three.PMREMGenerator & {
      _ggxMaterial?: Three.ShaderMaterial;
    };
    if (filter?.name !== "PMREMGGXConvolution") return;
    const shader = filter.fragmentShader;
    if (
      !shader.includes(
        "importanceSampleGGX_VNDF(Xi, vec3(0.0, 0.0, 1.0), roughness)",
      )
    )
      return;
    filter.fragmentShader = shader
      .replace("float s = 0.5 * (1.0 + V.z);", "")
      .replace("t2 = (1.0 - s) * sqrt(1.0 - t1 * t1) + s * t2;", "")
      .replace("1.0 - t1 * t1 - t2 * t2", "1.0 - Xi.x");
  };
  const env = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.33;
  const key = new THREE.DirectionalLight(0xffeedc, 2.57);
  key.position.set(-3.7, 4.8, 3.0);
  const fill = new THREE.DirectionalLight(0xe6e9ff, 0.91);
  fill.position.set(3.1, 1.3, 2);
  const rim = new THREE.DirectionalLight(0xffebd9, 4.6);
  rim.position.set(2.5, 2.1, -3.6);
  scene.add(
    key,
    fill,
    rim,
    new THREE.HemisphereLight(0xfffcff, 0xffdbd7, 0.95),
  );
  if (shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    key.castShadow = true;
    key.target.position.set(0, 0.43, 0);
    scene.add(key.target);
    Object.assign(key.shadow.camera, {
      left: -0.68,
      right: 0.68,
      bottom: -0.68,
      top: 0.68,
      near: 3,
      far: 10,
    });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.normalBias = 0.002;
    key.shadow.bias = -0.00025;
    key.shadow.radius = 7;
    key.shadow.intensity = 0.56;
  }
  return () => {
    scene.environment = null;
    key.shadow.dispose();
    env.dispose();
  };
}

export function frameCharacter(
  camera: Three.PerspectiveCamera,
  rig: Character3DRig,
  equipped: EquippedCosmetics,
  portrait = false,
  closeUp = false,
) {
  const high =
    equipped.hat === "hat-bunny" ||
    equipped.hat === "hat-crown" ||
    equipped.hat === "hat-cat-ears" ||
    (!equipped.hat && equipped.appearance?.hair === "bun");
  // Keep the face and its headwear centred when switching zoom levels.
  const { chin, head } = rig.fit;
  const crown = equipped.hat === "hat-bunny" ? 0.63 : high ? 0.565 : 0.51;
  const top = chin + crown * head;
  const bust = closeUp || (portrait && !rig.hasPet);
  const x = rig.hasPet && !bust ? 0.056 : 0;
  const y = bust ? chin + (crown * 0.5 - 0.067) * head : (top - 0.109) / 2;
  const height = bust
    ? Math.max((crown + 0.255) * head, (0.76 * head) / camera.aspect)
    : Math.max(top + 0.192, (rig.hasPet ? 0.95 : 0.7) / camera.aspect);
  const distance = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
  camera.clearViewOffset();
  camera.zoom = 1;
  camera.position.set(x, y + (bust ? 0.058 : 0.094) * distance, distance);
  camera.lookAt(x, y, 0);
  camera.updateProjectionMatrix();
}

export function updateCharacterRig3D(
  rig: Character3DRig,
  {
    dt,
    timeSec,
    isMoving = false,
    isSprinting = false,
    reducedMotion = false,
    facingY = 0,
    jumpUnits = 0,
    emoting = false,
  }: {
    dt: number;
    timeSec: number;
    isMoving?: boolean;
    isSprinting?: boolean;
    reducedMotion?: boolean;
    facingY?: number;
    jumpUnits?: number;
    emoting?: boolean;
  },
) {
  const delta = Math.min(0.1, Math.max(0, dt));
  // A single pad tap may travel its full distance in one frame. Finish
  // showing that step without moving the player any farther.
  rig.strideTime = jumpUnits > 0 || emoting || reducedMotion ? 0
    : isMoving ? 0.13 : Math.max(0, rig.strideTime - delta);
  let state: Character3DRig["currentAnim"] = "idle";
  if (reducedMotion) {
    if (isMoving && !jumpUnits) state = "step";
  } else if (jumpUnits > 0.04) {
    state = "jump";
  } else if (isMoving || rig.strideTime > 0) {
    state = isSprinting ? "sprint" : "walk";
  } else if (emoting) {
    state = "emote";
  }
  if (state !== rig.currentAnim) {
    const next = rig.actions[state];
    next.reset().setEffectiveTimeScale(1);
    const striding = state === "walk" || state === "sprint";
    if (striding) {
      const previous = rig.actions[rig.currentAnim];
      const phase = rig.currentAnim === "walk" || rig.currentAnim === "sprint"
        ? previous.time / previous.getClip().duration : 0.055;
      next.time = phase * next.getClip().duration;
    }
    next.setEffectiveWeight(1).play();
    if (reducedMotion && state === "idle") {
      rig.mixer.stopAllAction();
      next.play();
    } else {
      rig.actions[rig.currentAnim].crossFadeTo(next, striding ? 0.055 : 0.1, false);
    }
    rig.currentAnim = state;
  }
  rig.mixer.update(reducedMotion && state === "idle" ? 0 : delta);
  rig.actorGroup.rotation.y = facingY;
  rig.actorGroup.position.y = jumpUnits;
  // Keep the contact patch grounded as the player jumps.
  const scale = Math.max(0.65, 1 - jumpUnits * 0.45);
  rig.shadowDisc.rotation.y = facingY;
  rig.shadowDisc.scale.set(scale, scale, 1);
  const motionTime = reducedMotion ? 0 : timeSec;
  const blink = Math.abs((motionTime % 4.15) - 2.93);
  const wave = state === "emote" ? rig.actions.emote : null;
  const joy = wave
    ? Math.sin((Math.PI * wave.time) / wave.getClip().duration) ** 2
    : 0;
  rig.head.rotation.z = -0.092 * joy;
  if (rig.mouth) rig.mouth.scale.set(1 + joy * 0.12, 1 + joy * 0.32, 1);
  rig.eyes.scale.y =
    Math.max(0.08, Math.min(1, blink / 0.094)) * (1 - joy * 0.15);
  if (rig.hasPet) {
    const bounce = rig.groundedPet
      ? (isMoving
          ? Math.sin(motionTime * (isSprinting ? 13 : 9)) ** 2 * 0.026
          : 0) +
        joy * 0.032
      : Math.sin(motionTime * 3.8) * 0.024;
    rig.petGroup.position.y = rig.petRestY + bounce + jumpUnits * 0.4;
    rig.petGroup.rotation.y =
      Math.sin(motionTime * 1.8) * 0.21 + facingY * 0.32 - 0.21;
    rig.petGroup.rotation.z = rig.groundedPet
      ? joy * 0.12
      : Math.sin(motionTime * 2.3) * 0.069;
  }
}

export type ThumbnailFocus = "portrait" | "costume" | "pet" | "campus";

export function getCharacterThumbnailCacheKey(
  color: string,
  equipped?: EquippedCosmetics,
  focus: ThumbnailFocus = "portrait",
) {
  if (focus === "pet") return `pet|${equipped?.pet ?? ""}`;
  return [
    focus,
    resolveAvatarCharacterId(equipped),
    color,
    equipped?.hat,
    equipped?.eyewear,
    equipped?.pet,
    equipped?.appearance?.gender,
    equipped?.appearance?.face,
    equipped?.appearance?.hair,
    equipped?.appearance?.hairColor,
    equipped?.appearance?.skin,
    equipped?.appearance?.eyes,
    equipped?.appearance?.eyeColor,
    equipped?.appearance?.costume,
  ].join("|");
}

export interface MapRigAppearance {
  color: string;
  equipped: EquippedCosmetics | undefined;
  hasBike: boolean;
  key: string;
}

// Wardrobe changes and presence updates replace the equipment object. Between
// those updates, reuse the last key instead of joining all fields every frame.
export function getMapRigAppearance(
  color: string,
  equipped: EquippedCosmetics | undefined,
  hasBike: boolean,
  previous?: MapRigAppearance,
): MapRigAppearance {
  if (
    previous &&
    previous.color === color &&
    previous.equipped === equipped &&
    previous.hasBike === hasBike
  ) return previous;
  return {
    color,
    equipped,
    hasBike,
    key: `${getCharacterThumbnailCacheKey(color, equipped)}|${hasBike ? 1 : 0}`,
  };
}

function createThumbnailCache(limit: number) {
  const urls = new Map<string, string>();
  return {
    get(key: string) {
      const url = urls.get(key);
      if (url) {
        urls.delete(key);
        urls.set(key, url);
      }
      return url ?? null;
    },
    set(key: string, url: string) {
      if (urls.size >= limit) urls.delete(urls.keys().next().value!);
      urls.set(key, url);
    },
  };
}

// One full class plus outfit changes, independent of the wardrobe cards.
const campusThumbnails = createThumbnailCache(112);
const cardThumbnails = createThumbnailCache(96);
let snapshotQueue = Promise.resolve();
let queuedSnapshots = 0;

export function getCachedCharacterThumbnail(
  color: string,
  equipped?: EquippedCosmetics,
  focus?: ThumbnailFocus,
) {
  const cache = focus === "campus" ? campusThumbnails : cardThumbnails;
  return cache.get(getCharacterThumbnailCacheKey(color, equipped, focus));
}

// Frame the item in the shared studio before rasterizing, so the thumbnail
// gets all 160 pixels instead of scaling up a small region of a portrait.
function frameItem(
  camera: Three.PerspectiveCamera,
  rig: Character3DRig,
  pet: boolean,
) {
  rig.actorGroup.visible = !pet;
  rig.petGroup.visible = pet;
  rig.shadowDisc.visible = !pet;
  if (!pet) {
    rig.actorGroup.traverse((part) => {
      if (part.name === "head" || part.name === "skin") part.visible = false;
      // Keep the full mannequin's draw order for overlapping seams. Skipping
      // the head changes the material IDs that Three normally sorts by.
      if (part.name === "satin") part.renderOrder = -2;
      if (part.name === "metal") part.renderOrder = -1;
    });
  }
  const x = pet ? rig.petGroup.position.x : 0;
  const y = pet ? rig.petGroup.position.y + 0.018 : rig.fit.chin / 2;
  camera.position.set(x, y + 0.18, 2.1);
  camera.lookAt(x, y, 0);
  // Costume cards show the centre 1 / 1.16 of the square texture.
  camera.zoom = pet ? 2.6 : 0.84 / (rig.fit.chin + 0.07);
  camera.clearViewOffset();
}

function createSnapshotStudio(deps: ThreeDeps) {
  const { THREE } = deps;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setSize(160, 160, false);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
  const disposeLighting = applyStudioLighting3D(deps, renderer, scene);
  // Keep Three's shared shader programs alive until the next rig renders.
  // Only one detached rig is retained, never a scene full of classmates.
  let previous: { rig: Character3DRig; signal?: AbortSignal } | undefined;
  function release() {
    if (!previous) return;
    const { rig, signal } = previous;
    previous = undefined;
    signal?.removeEventListener("abort", release);
    document.removeEventListener("visibilitychange", release);
    rig.dispose();
  }
  function retire(rig: Character3DRig, reuse: boolean, signal?: AbortSignal) {
    release();
    if (!reuse || signal?.aborted || document.hidden || renderer.getContext().isContextLost()) {
      rig.dispose();
      return;
    }
    previous = { rig, signal };
    signal?.addEventListener("abort", release, { once: true });
    document.addEventListener("visibilitychange", release, { once: true });
  }
  canvas.addEventListener(
    "webglcontextlost",
    () => {
      release();
      disposeLighting();
      renderer.dispose();
      snapshotStudio = undefined;
    },
    { once: true },
  );
  return { renderer, scene, camera, retire, release };
}
let snapshotStudio: ReturnType<typeof createSnapshotStudio> | undefined;

/** One context for all cards. Yield between uncached renders so taps can interrupt the queue. */
export function renderCharacterThumbnail3D(
  color: string,
  equipped: EquippedCosmetics = {},
  signal?: AbortSignal,
  focus: ThumbnailFocus = "portrait",
) {
  const key = getCharacterThumbnailCacheKey(color, equipped, focus);
  const campus = focus === "campus";
  const cache = campus ? campusThumbnails : cardThumbnails;
  queuedSnapshots++;
  const task = snapshotQueue
    .then(async () => {
      const cached = cache.get(key);
      if (cached) return cached;
      if (signal?.aborted || typeof document === "undefined") return null;
      const deps = await loadThreeCharacterDeps();
      if (signal?.aborted) return null;
      const studio = (snapshotStudio ??= createSnapshotStudio(deps));
      if (!studio) return null;
      await new Promise<void>((resolve) => {
        // An aborted class should drain even if animation frames are suspended.
        const frame = requestAnimationFrame(() => {
          signal?.removeEventListener("abort", cancel);
          resolve();
        });
        function cancel() {
          cancelAnimationFrame(frame);
          resolve();
        }
        signal?.addEventListener("abort", cancel, { once: true });
      });
      if (
        signal?.aborted ||
        studio !== snapshotStudio ||
        studio.renderer.getContext().isContextLost()
      )
        return null;
      const rig = deps.buildAvatar({
        color,
        equipped,
        detail: !campus,
        thumbnail: focus === "portrait" || focus === "campus" ? undefined : focus,
      });
      let reuse = false;
      try {
        const { scene, camera, renderer } = studio;
        updateCharacterRig3D(rig, { dt: 0.016, timeSec: 0.4, facingY: -0.22 });
        if (focus === "portrait" || focus === "campus") frameCharacter(camera, rig, equipped, focus === "portrait");
        else frameItem(camera, rig, focus === "pet");
        rig.auraRing.visible = false;
        scene.add(rig.root);
        renderer.render(scene, camera);
        if (renderer.getContext().isContextLost()) return null;
        const url = renderer.domElement.toDataURL("image/png");
        cache.set(key, url);
        reuse = campus && queuedSnapshots > 1;
        return url;
      } finally {
        studio.scene.remove(rig.root);
        studio.retire(rig, reuse, signal);
      }
    })
    .catch(() => null)
    .finally(() => {
      // The last requests may be cache hits, aborted or fail before rendering.
      if (--queuedSnapshots === 0) snapshotStudio?.release();
    });
  snapshotQueue = task.then(() => undefined);
  return task;
}
