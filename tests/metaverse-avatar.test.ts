import { describe, expect, it } from "vitest";
import { avatarInputSchema } from "../apps/metaverse/lib/avatar-input";
import {
  applyAvatarPreset,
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

  describe.each([true, false])("avatar rendering at detail=%s", (detail) => {
    it("covers the nape under hats and keeps the ponytail behind the head", async () => {
      const { THREE } = await loadThreeCharacterDeps();
      const { Model } = await import("../apps/metaverse/lib/avatar/model");
      const { hairStyle } = await import("../apps/metaverse/lib/avatar/hair");
      // Isolate the hair before the map batches it together with skin and accessories.
      for (const hat of [undefined, "hat-cap", "hat-beret", "hat-bunny"]) {
        for (const hair of ["crop", "part", "side", "curls", "bun", "buns", "pony"] as const) {
          const model = new Model(detail);
          const head = new THREE.Group();
          try {
            hairStyle(model, head, resolveAvatarAppearance({ appearance: { hair } }), hat);
            model.build();
            let nape = Infinity;
            const tail = new THREE.Box3();
            const point = new THREE.Vector3();
            head.traverse((obj) => {
              if (!(obj instanceof THREE.Mesh)) return;
              const positions = obj.geometry.getAttribute("position");
              for (let i = 0; i < positions.count; i++) {
                point.fromBufferAttribute(positions, i);
                if (Math.abs(point.x) < 0.095 && point.z < -0.138) nape = Math.min(nape, point.y);
                // Beyond the back of the skull, both sides of the tie should have volume.
                if (point.z < -0.29) tail.expandByPoint(point);
              }
            });
            const label = hair + " / " + (hat ?? "bare");
            if (hair === "pony") {
              expect(tail.min.x, label).toBeLessThan(-0.08);
              expect(tail.max.x, label).toBeGreaterThan(0.08);
              expect(Math.abs(tail.getCenter(point).x), label).toBeLessThan(0.04);
            } else {
              expect(nape, label).toBeLessThan(0.06);
            }
          } finally {
            model.dispose();
          }
        }
      }
    });

    async function createFingerprint() {
      const { buildAvatar, THREE } = await loadThreeCharacterDeps();
      return (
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
    }

    it.each([
      { feature: "hair", appearances: AVATAR_HAIRCUTS.map(({ id }) => ({ hair: id })) },
      { feature: "eyes", appearances: AVATAR_EYES.map(({ id }) => ({ eyes: id })) },
      { feature: "faces", appearances: AVATAR_FACES.map(({ id }) => ({ face: id })) },
      { feature: "clothing", appearances: AVATAR_COSTUMES.map(({ id }) => ({ costume: id })) },
    ])("renders distinct $feature geometry", async ({ appearances }) => {
      const fingerprint = await createFingerprint();
      const shapes = appearances.map((appearance) => fingerprint(appearance, "position"));
      expect(new Set(shapes).size).toBe(shapes.length);
    });

    it("renders the selected colors and body shape", async () => {
      const fingerprint = await createFingerprint();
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
    });
  });

  it("keeps each face recognizable by cheek width, chin height and jaw taper", async () => {
    const { buildAvatar, THREE } = await loadThreeCharacterDeps();
    for (const gender of ["female", "male"] as const) {
      const measure = (face: (typeof AVATAR_FACES)[number]["id"]) => {
        // A bob covers the ears, so the bounds below only measure facial skin.
        const rig = buildAvatar({ color, equipped: { appearance: { face, gender, hair: "bob" } } });
        try {
          const skin = rig.head.getObjectByName("skin");
          if (!(skin instanceof THREE.Mesh)) throw new Error("Missing portrait mesh");
          const position = skin.geometry.getAttribute("position");
          let chin = Infinity, cheek = 0, jaw = 0;
          for (let i = 0; i < position.count; i++) {
            const y = position.getY(i);
            const x = Math.abs(position.getX(i)) * rig.head.scale.x;
            chin = Math.min(chin, y);
            if (y <= 0.16) cheek = Math.max(cheek, x);
            if (y <= 0.07) jaw = Math.max(jaw, x);
          }
          return { chin, cheek, taper: jaw / cheek };
        } finally {
          rig.dispose();
        }
      };
      const oval = measure("classic"), round = measure("round"), long = measure("long");
      expect(round.cheek).toBeGreaterThan(oval.cheek * 1.08);
      expect(round.chin).toBeGreaterThan(oval.chin + 0.02);
      expect(long.cheek).toBeLessThan(oval.cheek * 0.9);
      expect(long.chin).toBeLessThan(oval.chin - 0.015);
      expect(measure("heart").taper).toBeLessThan(oval.taper - 0.1);
      expect(measure("square").taper).toBeGreaterThan(oval.taper + 0.1);
    }
  });

  it("keeps the same 2.3-head silhouette for both body styles and legacy saves", async () => {
    const { buildAvatar, THREE } = await loadThreeCharacterDeps();
    for (const gender of ["male", "female"] as const) {
      const equipped = { character: "char-male-d", appearance: { gender, hair: "side" as const } };
      for (const age of ["child", "teen", "young", "mature"]) {
        const old = { ...equipped, appearance: { ...equipped.appearance, age } };
        expect(getMapRigAppearance(color, old, false).key).toBe(getMapRigAppearance(color, equipped, false).key);
        const rig = buildAvatar({ color, equipped: old, detail: false });
        try {
          const actor = new THREE.Box3().setFromObject(rig.actorGroup, true);
          const face = new THREE.Box3().setFromObject(rig.head, true);
          expect(actor.min.y).toBeCloseTo(0, 3);
          const ratio = actor.max.y / (face.max.y - face.min.y);
          expect(ratio).toBeGreaterThan(2.18);
          expect(ratio).toBeLessThan(2.42);
        } finally {
          rig.dispose();
        }
      }
    }
  });

  it("retains the high bun through validation and keeps its knot inside both camera frames", async () => {
    const { buildAvatar, THREE } = await loadThreeCharacterDeps();
    const { equipped } = avatarInputSchema.parse({
      equipped: { character: "char-female-a", appearance: { hair: "bun", face: "round" } },
    });
    expect(resolveAvatarAppearance(equipped).hair).toBe("bun");
    const rig = buildAvatar({ color, equipped, display: true });
    const point = new THREE.Vector3();
    try {
      for (const aspect of [0.7, 1, 1.6]) {
        const camera = new THREE.PerspectiveCamera(26, aspect, 0.1, 20);
        for (const zoom of [true, false]) {
          frameCharacter(camera, rig, equipped!, false, zoom);
          camera.updateMatrixWorld();
          for (const facingY of [0, Math.PI, Math.PI / 2]) {
            updateCharacterRig3D(rig, { dt: 0.02, timeSec: 0.1, facingY });
            rig.root.updateMatrixWorld();
            const knot = rig.head.getObjectByName("hair");
            if (!(knot instanceof THREE.Mesh)) throw new Error("Missing hairstyle");
            const pos = knot.geometry.getAttribute("position");
            let extent = 0;
            for (let i = 0; i < pos.count; i++) {
              point.fromBufferAttribute(pos, i).applyMatrix4(knot.matrixWorld).project(camera);
              extent = Math.max(extent, Math.abs(point.x), Math.abs(point.y));
            }
            expect(extent).toBeLessThan(1);
          }
        }
      }
    } finally {
      rig.dispose();
    }
  });

  it("alternates the loaded foot and opposite arm without losing ground contact", async () => {
    const { buildAvatar, THREE } = await loadThreeCharacterDeps();
    const rig = buildAvatar({ color, detail: false });
    const joint = (name: string) => rig.actorGroup.getObjectByName(name)!;
    const ankle = (side: string) => joint("ankle-" + side).getWorldPosition(new THREE.Vector3());
    const hand = (side: string) => joint("arm-" + side).localToWorld(
      new THREE.Vector3(side === "left" ? 0.13 : -0.13, -0.09, 0.009),
    );
    try {
      for (const sprint of [false, true]) {
        const lifts = [0, 0];
        let strides = 0;
        for (let i = 0; i < 36; i++) {
          updateCharacterRig3D(rig, { dt: 1 / 30, timeSec: i / 30, isMoving: true, isSprinting: sprint });
          // Match WebGLRenderer's update of the skin's inverse bind matrix.
          rig.root.updateMatrixWorld(true);
          const l = ankle("left"), r = ankle("right");
          lifts[0] = Math.max(lifts[0]!, l.y - r.y);
          lifts[1] = Math.max(lifts[1]!, r.y - l.y);
          if (Math.abs(l.z - r.z) > 0.15) {
            expect((l.z - r.z) * (hand("left").z - hand("right").z)).toBeLessThan(0);
            strides++;
          }
          const feet = new THREE.Box3().setFromObject(rig.actorGroup, true).min.y;
          expect(Math.abs(feet)).toBeLessThan(0.018);
        }
        expect(strides).toBeGreaterThan(10);
        expect(Math.min(...lifts)).toBeGreaterThan(sprint ? 0.085 : 0.06);
      }
    } finally {
      rig.dispose();
    }
  });

  it("finishes a single tap and softens steps when reduced motion is selected", async () => {
    const { buildAvatar, THREE } = await loadThreeCharacterDeps();
    const rig = buildAvatar({ color, detail: false });
    const footHeight = () => rig.root.getObjectByName("ankle-right")!.getWorldPosition(new THREE.Vector3()).y;
    try {
      const rest = footHeight();
      for (let i = 0; i < 6; i++) updateCharacterRig3D(rig, { dt: 1 / 60, timeSec: i / 60, isMoving: i === 0 });
      expect(footHeight() - rest).toBeGreaterThan(0.045);
      for (let i = 0; i < 16; i++) updateCharacterRig3D(rig, { dt: 1 / 60, timeSec: i / 60 });
      expect(rig.currentAnim).toBe("idle");
      expect(footHeight()).toBeCloseTo(rest, 3);
      for (let i = 0; i < 6; i++)
        updateCharacterRig3D(rig, { dt: 1 / 30, timeSec: 0, isMoving: true, reducedMotion: true });
      expect(footHeight() - rest).toBeGreaterThan(0.006);
      expect(footHeight() - rest).toBeLessThan(0.024);
    } finally {
      rig.dispose();
    }
  });

  it("keeps the portrait still while the player turns with reduced motion", async () => {
    const { buildAvatar } = await loadThreeCharacterDeps();
    const rig = buildAvatar({ color, equipped: { pet: "pet-sprout" }, display: true });
    try {
      updateCharacterRig3D(rig, { dt: 0.04, timeSec: 2.93, facingY: 0.65, reducedMotion: true });
      expect(rig.eyes.scale.y).toBe(1);
      expect(rig.petGroup.position.y).toBe(rig.petRestY);
      expect(Math.abs(rig.petGroup.rotation.z)).toBe(0);
      expect(rig.actorGroup.rotation.y).toBe(0.65);
    } finally {
      rig.dispose();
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
    for (const gender of ["male", "female"] as const) {
      for (const hat of [undefined, "hat-bunny", "hat-crown", "hat-cat-ears", "hat-headset"]) {
        const equipped = { character: "char-female-b", pet: "pet-sprout", hat, appearance: { gender } };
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
