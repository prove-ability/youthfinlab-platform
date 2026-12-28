import { describe, expect, it } from "vitest";
import { avatarInputSchema } from "../apps/metaverse/lib/avatar-input";
import {
  applyAvatarPreset,
  AVATAR_AGES,
  AVATAR_COSTUMES,
  AVATAR_EYES,
  AVATAR_FACES,
  AVATAR_HAIRCUTS,
  createInitialNpcs,
  customizeAvatar,
  FREE_AVATAR_CHARACTERS,
  FREE_AVATAR_EYEWEAR,
  FREE_AVATAR_HATS,
  FREE_AVATAR_PETS,
  resolveAvatarAppearance,
  resolveAvatarCharacterId,
  sanitizeFreeAvatarEquipped,
  type EquippedCosmetics,
} from "@repo/utils/metaverse";
import {
  frameCharacter,
  getCharacterThumbnailCacheKey,
  getMapRigAppearance,
  loadThreeCharacterDeps,
  updateCharacterRig3D,
  type Character3DRig,
} from "../apps/metaverse/lib/character-3d";

const color = "#1C8254";

describe("Finplay character rendering", () => {
  it("reuses a map rig across idle frames and equivalent presence updates", () => {
    const equipped: EquippedCosmetics = { hat: "hat-cap" };
    const current = getMapRigAppearance(color, equipped, false);
    expect(getMapRigAppearance(color, equipped, false, current)).toBe(current);
    const refreshed = { ...equipped };
    const updated = getMapRigAppearance(color, refreshed, false, current);
    expect(updated.key).toBe(current.key);
    expect(getMapRigAppearance(color, refreshed, false, updated)).toBe(updated);
    expect(getMapRigAppearance("#123456", refreshed, false, updated).key).not.toBe(updated.key);
    expect(getMapRigAppearance(color, refreshed, true, updated).key).not.toBe(updated.key);
    expect(getMapRigAppearance(color, {}, false, updated).key).not.toBe(updated.key);
  });

  it("assigns names only to NPCs, never to player models", () => {
    for (const model of FREE_AVATAR_CHARACTERS) {
      expect(model).not.toHaveProperty("name");
    }
    expect(createInitialNpcs().map((npc) => npc.name)).toEqual([
      "Owen",
      "Lily",
      "Mia",
      "Jay",
      "Zoe",
      "Ella",
      "Noah",
      "Pip",
    ]);
  });

  it("keeps old implicit hair slots separate from user choices", () => {
    const legacy = {
      character: "char-female-b",
      hair: "hair-bob",
      hairColor: "#3B2822",
      outfit: "outfit-uniform",
      hat: "hat-cap",
      pet: "pet-cat",
    };
    expect(resolveAvatarAppearance(legacy)).toEqual(
      resolveAvatarAppearance({ character: legacy.character }),
    );
    const edits = {
      gender: "male",
      face: "heart",
      hair: "waves",
      skin: "#AE6547",
      hairColor: "#765FA8",
      eyes: "sparkle",
      eyeColor: "#238275",
      costume: "char-male-c",
    } as const;
    let look: EquippedCosmetics = legacy;
    for (const [key, value] of Object.entries(edits)) {
      const before = getCharacterThumbnailCacheKey(color, look);
      look = customizeAvatar(look, { [key]: value });
      expect(getCharacterThumbnailCacheKey(color, look)).not.toBe(before);
    }
    expect(
      resolveAvatarAppearance(sanitizeFreeAvatarEquipped(look)),
    ).toMatchObject(edits);
    const next = applyAvatarPreset(look, "char-female-c");
    expect(next).toMatchObject({ hat: "hat-cap", pet: "pet-cat" });
    expect(next.appearance).toBeUndefined();
    expect(resolveAvatarAppearance(next)).toMatchObject({
      gender: "female",
      face: "classic",
      hair: "bob",
      costume: "char-female-c",
    });
    const robot = applyAvatarPreset(look, "char-robot");
    expect(customizeAvatar(robot, edits)).toEqual(robot);
    expect(
      sanitizeFreeAvatarEquipped({ ...robot, appearance: edits }).appearance,
    ).toBeUndefined();
  });

  it("round-trips each face and eye combination through entry and wardrobe validation", () => {
    expect(AVATAR_FACES).toHaveLength(5);
    expect(AVATAR_EYES).toHaveLength(8);
    for (const { id: face } of AVATAR_FACES) {
      for (const { id: eyes } of AVATAR_EYES) {
        const appearance = { face, eyes };
        const { equipped } = avatarInputSchema.parse({ equipped: { appearance } });
        expect(resolveAvatarAppearance(sanitizeFreeAvatarEquipped(equipped))).toMatchObject(appearance);
      }
    }
    for (const appearance of [{ face: "unknown" }, { eyes: "unknown" }]) {
      expect(avatarInputSchema.safeParse({ equipped: { appearance } }).success).toBe(false);
    }
    // Presence may come from a newer client than the current renderer.
    const remote = JSON.parse('{"appearance":{"face":"new-face","eyes":"new-eye"}}');
    expect(resolveAvatarAppearance(remote)).toMatchObject({ face: "classic", eyes: "round" });
  });

  it("renders distinct faces, hair, eyes and clothing geometry at both detail levels", async () => {
    const { buildAvatar, THREE } = await loadThreeCharacterDeps();
    for (const detail of [true, false]) {
      const fingerprint = (
        appearance: EquippedCosmetics["appearance"],
        attribute: "color" | "position",
      ) => {
        const rig = buildAvatar({
          color,
          detail,
          equipped: { character: "char-female-b", appearance },
        });
        try {
          let sum = 0;
          rig.root.traverseVisible((obj) => {
            if (!(obj instanceof THREE.Mesh)) return;
            const data = obj.geometry.getAttribute(attribute)?.array;
            if (!data) return;
            for (let i = 0; i < data.length; i++)
              sum += data[i]! * ((i % 17) + 1);
          });
          expect(Number.isFinite(sum)).toBe(true);
          return sum;
        } finally {
          rig.dispose();
        }
      };
      const cuts = AVATAR_HAIRCUTS.map((c) =>
        fingerprint({ hair: c.id }, "position"),
      );
      const eyes = AVATAR_EYES.map((c) =>
        fingerprint({ eyes: c.id }, "position"),
      );
      const faces = AVATAR_FACES.map((c) =>
        fingerprint({ face: c.id }, "position"),
      );
      const costumes = AVATAR_COSTUMES.map((c) =>
        fingerprint({ costume: c.id }, "position"),
      );
      for (const group of [cuts, eyes, faces, costumes])
        expect(new Set(group).size).toBe(group.length);
      for (const patch of [
        { skin: "#AE6547" },
        { hairColor: "#765FA8" },
        { eyeColor: "#238275" },
      ]) {
        expect(fingerprint(patch, "color")).not.toBe(fingerprint({}, "color"));
      }
      expect(fingerprint({ gender: "male" }, "position")).not.toBe(
        fingerprint({ gender: "female" }, "position"),
      );
    }
  });

  it("changes face geometry and body proportions without changing the floor or map budget", async () => {
    const { buildAvatar, THREE } = await loadThreeCharacterDeps();
    for (const detail of [true, false]) {
      const silhouettes = new Set<number>();
      const jawlines = new Set<number>();
      const cadence: number[] = [];
      const keys = new Set<string>();
      let lastHeight = 0;
      for (const { id: age } of AVATAR_AGES) {
        const equipped = { character: "char-male-d", appearance: { age } };
        const rig = buildAvatar({ color, equipped, detail });
        try {
          keys.add(getMapRigAppearance(color, equipped, false).key);
          const actor = new THREE.Box3().setFromObject(rig.actorGroup, true);
          const face = new THREE.Box3().setFromObject(rig.head, true);
          expect(actor.min.y).toBeCloseTo(0, 3);
          expect(actor.max.y).toBeGreaterThan(lastHeight);
          lastHeight = actor.max.y;
          silhouettes.add(Math.round(100 * (face.max.y - face.min.y) / actor.max.y));
          // Measure mesh space so scaling the same head four times cannot pass.
          const skin = rig.head.getObjectByName(detail ? "skin" : "satin")!;
          expect(skin).toBeInstanceOf(THREE.Mesh);
          const geometry = (skin as InstanceType<typeof THREE.Mesh>).geometry;
          geometry.computeBoundingBox();
          jawlines.add(geometry.boundingBox!.min.y);
          if (!detail) {
            let draws = 0;
            rig.root.traverseVisible((obj) => { if (obj instanceof THREE.Mesh) draws++; });
            expect(draws).toBeLessThanOrEqual(11);
            for (let i = 0; i < 24; i++) {
              updateCharacterRig3D(rig, { dt: 1 / 30, timeSec: i / 30, isMoving: true });
              const feet = new THREE.Box3().setFromObject(rig.actorGroup, true).min.y;
              expect(Math.abs(feet), age).toBeLessThan(0.025);
            }
            cadence.push(rig.actions.walk.getEffectiveTimeScale());
          }
        } finally {
          rig.dispose();
        }
      }
      for (const group of [silhouettes, jawlines, keys]) expect(group.size).toBe(4);
      if (!detail) {
        expect(new Set(cadence).size).toBe(4);
        expect(cadence).toEqual([...cadence].sort((a, b) => b - a));
      }
    }
  });

  it("builds every preset at studio and map detail with finite geometry and bounded map draws", async () => {
    const { buildAvatar, THREE } = await loadThreeCharacterDeps();
    function inspect(rig: Character3DRig) {
      let meshes = 0,
        triangles = 0;
      rig.root.traverseVisible((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        meshes++;
        triangles += obj.geometry.index.count / 3;
        for (const attr of ["position", "normal", "color", "uv"]) {
          const data = obj.geometry.getAttribute(attr);
          if (data) expect(data.array.every(Number.isFinite)).toBe(true);
        }
      });
      return { meshes, triangles };
    }
    for (const [i, option] of FREE_AVATAR_CHARACTERS.entries()) {
      const equipped = {
        character: option.id,
        hat: FREE_AVATAR_HATS[i % FREE_AVATAR_HATS.length]!.id,
        pet: FREE_AVATAR_PETS[i % FREE_AVATAR_PETS.length]!.id,
        eyewear: FREE_AVATAR_EYEWEAR[i % FREE_AVATAR_EYEWEAR.length]!.id,
      };
      const studio = buildAvatar({ color, equipped, display: true });
      const map = buildAvatar({ color, equipped, detail: false });
      try {
        const full = inspect(studio),
          compact = inspect(map);
        expect(compact.meshes).toBeLessThanOrEqual(11);
        expect(compact.triangles).toBeLessThan(full.triangles * 0.5);
        expect(map.hasPet && studio.hasPet).toBe(true);
        expect(studio.actorGroup.getObjectByName("head")).toBeDefined();
      } finally {
        map.dispose();
        studio.dispose();
      }
    }
  });

  it("batches the studio fabric in one texture and releases it when changing styles", async () => {
    const { buildAvatar, THREE } = await loadThreeCharacterDeps();
    const equipped = { character: "char-female-b", hat: "hat-bunny" };
    const studio = buildAvatar({ color, equipped, display: true });
    const compact = buildAvatar({ color, equipped, detail: false });
    const fabrics = new Set();
    let disposed = 0;
    try {
      studio.root.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh) || !obj.material.bumpMap) return;
        expect(obj.geometry.getAttribute("uv").count).toBe(
          obj.geometry.getAttribute("position").count,
        );
        if (!fabrics.has(obj.material.bumpMap)) {
          obj.material.bumpMap.addEventListener("dispose", () => {
            disposed++;
          });
          fabrics.add(obj.material.bumpMap);
        }
      });
      expect(fabrics.size).toBe(1);
      compact.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) expect(obj.material.bumpMap).toBeFalsy();
      });
    } finally {
      studio.dispose();
      compact.dispose();
    }
    expect(disposed).toBe(1);
  });

  it("keeps tall headwear, pets and the podium in the rotating studio frame", async () => {
    const { buildAvatar, THREE } = await loadThreeCharacterDeps();
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
    const point = new THREE.Vector3();
    for (const { id: age } of AVATAR_AGES) {
      for (const hat of [undefined, "hat-bunny", "hat-crown", "hat-cat-ears", "hat-headset"]) {
        const equipped = { character: "char-female-b", pet: "pet-sprout", hat, appearance: { age } };
        const rig = buildAvatar({ color, equipped, display: true });
        frameCharacter(camera, rig, equipped);
        camera.updateMatrixWorld();
        try {
          for (const facingY of [-0.23, 1.57, Math.PI]) {
            updateCharacterRig3D(rig, { dt: 0.016, timeSec: 0.2, facingY });
            rig.root.updateMatrixWorld();
            let extent = 0;
            rig.root.traverseVisible((obj) => {
              if (!(obj instanceof THREE.Mesh) || obj === rig.shadowDisc) return;
              const positions = obj.geometry.getAttribute("position");
              for (let i = 0; i < positions.count; i++) {
                point
                  .fromBufferAttribute(positions, i)
                  .applyMatrix4(obj.matrixWorld)
                  .project(camera);
                extent = Math.max(extent, Math.abs(point.x), Math.abs(point.y));
              }
            });
            expect(extent, hat).toBeLessThan(1);
          }
        } finally {
          rig.dispose();
        }
      }
    }
  });

  it("plants the animal paws on the podium and returns to rest after a greeting", async () => {
    const { buildAvatar, THREE } = await loadThreeCharacterDeps();
    for (const pet of ["pet-cat", "pet-shiba"]) {
      const rig = buildAvatar({
        color,
        equipped: { character: "char-female-b", pet },
        display: true,
      });
      try {
        const feet = () =>
          new THREE.Box3().setFromObject(rig.petGroup, true).min.y;
        updateCharacterRig3D(rig, { dt: 0, timeSec: 0 });
        expect(feet()).toBeCloseTo(0.022, 2);
        for (let i = 0; i < 8; i++) {
          updateCharacterRig3D(rig, {
            dt: 0.04,
            timeSec: i * 0.04,
            emoting: true,
          });
        }
        expect(rig.mouth?.scale.y).toBeGreaterThan(1.2);
        expect(rig.head.rotation.z).toBeLessThan(-0.05);
        expect(feet()).toBeGreaterThan(0.04);
        updateCharacterRig3D(rig, { dt: 0.02, timeSec: 1 });
        expect(feet()).toBeCloseTo(0.022, 2);
        expect(rig.mouth?.scale.y).toBe(1);
        expect(Math.abs(rig.head.rotation.z)).toBe(0);
      } finally {
        rig.dispose();
      }
    }
  });

  it("retains legacy selection, isolated motion and accessory-aware portraits", async () => {
    const legacy = { hair: "hair-bob", outfit: "outfit-uniform" };
    const key = getCharacterThumbnailCacheKey(color, legacy);
    expect(
      getCharacterThumbnailCacheKey(color, {
        character: resolveAvatarCharacterId(legacy),
      }),
    ).toBe(key);
    expect(
      getCharacterThumbnailCacheKey(color, { ...legacy, hat: "hat-cap" }),
    ).not.toBe(key);
    const { buildAvatar } = await loadThreeCharacterDeps();
    const a = buildAvatar({ color, equipped: legacy, detail: false }),
      b = buildAvatar({ color, equipped: legacy, detail: false });
    try {
      for (const [state, params] of [
        ["walk", { isMoving: true }],
        ["sprint", { isMoving: true, isSprinting: true }],
        ["jump", { jumpUnits: 0.32 }],
        ["emote", { emoting: true }],
        ["idle", {}],
      ] as const) {
        for (let i = 0; i < 6; i++)
          updateCharacterRig3D(a, { dt: 0.04, timeSec: i * 0.04, ...params });
        expect(a.currentAnim).toBe(state);
        expect(a.actions[state].isRunning()).toBe(true);
        expect(b.currentAnim).toBe("idle");
        expect(b.mixer.time).toBe(0);
      }
    } finally {
      a.dispose();
      b.dispose();
    }
  });
});
