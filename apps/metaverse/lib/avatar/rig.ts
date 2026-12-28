import {
  AnimationClip,
  AnimationMixer,
  DataTexture,
  Group,
  LinearFilter,
  LoopOnce,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  QuaternionKeyframeTrack,
  RingGeometry,
  VectorKeyframeTrack,
} from "three";
import {
  resolveAvatarAppearance,
  resolveAvatarCharacterId,
  type EquippedCosmetics,
} from "@repo/utils/metaverse";
import { proportions } from "./proportions";
import { Model } from "./model";
import { sculptPortrait } from "./portrait";
import { dressAvatar } from "./costume";
import { accessorize, makePet } from "./accessories";
import motion from "./motion.json";

// Extracted by scripts/metaverse-motion.mjs from the shared CC0 Kenney rig.
// A single set of immutable clips, with independent transforms and mixers per actor.
const clips = motion.animations.map(
  ({ name, tracks }) =>
    new AnimationClip(
      name,
      -1,
      tracks.map(({ joint, path, times, values }) => {
        // Keep the nod and lift the free hand for a short two-beat greeting.
        if (name === "emote-yes" && joint === "arm-right") {
          const angles = [0.785, -0.89, -0.46, -0.97, -0.53, 0.785];
          return new QuaternionKeyframeTrack(
            "arm-right.quaternion",
            [0, 0.15, 0.26, 0.38, 0.49, 0.666667],
            angles.flatMap((a) => [0, 0, Math.sin(a / 2), Math.cos(a / 2)]),
          );
        }
        return path === "rotation"
          ? new QuaternionKeyframeTrack(joint + ".quaternion", times, values)
          : new VectorKeyframeTrack(joint + ".position", times, values);
      }),
    ),
);

// The short robot rig can swing a leg through 60° in a step. On the
// longer human legs, keep the same foot travel with a shallower arc.
// Reuse the adjusted tracks across all players without per-frame IK.
const humanClips = clips.map((clip) => {
  if (clip.name !== "walk" && clip.name !== "sprint") return clip;
  const walk = clip.name === "walk";
  const tracks = clip.tracks.map((track) => {
    if (track.name === "root.position") {
      const lift = track.clone();
      for (let i = 1; i < lift.values.length; i += 3)
        lift.values[i] = lift.values[i]! * (walk ? 0.095 : 0.27);
      return lift;
    }
    if (!track.name.startsWith("leg-")) return track;
    // Both source clips rotate the hips about X only.
    const leg = track.clone();
    for (let i = 0; i < leg.values.length; i += 4) {
      const halfAngle = Math.asin(leg.values[i]!) * (walk ? 0.42 : 0.55);
      leg.values[i] = Math.sin(halfAngle);
      leg.values[i + 3] = -Math.cos(halfAngle);
    }
    return leg;
  });
  return new AnimationClip(clip.name, clip.duration, tracks);
});

// Share the small alpha mask across avatars, keeping texture disposal independent.
function shadowPixels(size: number) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < data.length; i += 4) {
    const x = (((i / 4) % size) + 0.5) / size - 0.5;
    const y = (Math.floor(i / 4 / size) + 0.5) / size - 0.5;
    const r2 = x * x + y * y;
    const shoe =
      ((Math.abs(x) - 0.103) / 0.105) ** 2 + ((y + 0.042) / 0.165) ** 2;
    data[i + 3] = Math.min(
      250,
      104 * Math.exp(-21 * r2) + 166 * Math.exp(-shoe),
    );
  }
  return data;
}
const size = 128;
const mask = shadowPixels(size);
function contactShadow() {
  const texture = new DataTexture(mask, size, size);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  const material = new MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  const shadow = new Mesh(new PlaneGeometry(0.71, 0.53), material);
  shadow.rotation.set(-Math.PI / 2, 0, 0, "YXZ");
  shadow.position.y = 0.003;
  return shadow;
}

export function buildAvatar({
  color,
  equipped = {},
  hasBike = false,
  detail = true,
  display = false,
  thumbnail,
}: {
  color: string;
  equipped?: EquippedCosmetics;
  hasBike?: boolean;
  detail?: boolean;
  display?: boolean;
  thumbnail?: "costume" | "pet";
}) {
  const id = resolveAvatarCharacterId(equipped);
  const model = new Model(detail);
  const root = new Group();
  const actorGroup = new Group();
  const skeleton = new Group();
  const bones = new Map<string, Group>();
  for (const joint of motion.joints) {
    const bone = new Group();
    bone.name = joint.name;
    bone.position.fromArray(joint.position);
    bones.set(bone.name, bone);
    (bones.get(joint.parent) ?? skeleton).add(bone);
  }
  actorGroup.add(skeleton);
  root.add(actorGroup);
  const head = new Group();
  bones.get("head")!.add(head);
  const appearance = resolveAvatarAppearance(equipped);
  const fit = id === "char-robot" ? null : proportions(appearance);
  if (fit) {
    // Shift the entire bind pose so the hip pivots and the jump clip move
    // together. Only scale the meshes, never a parent of a rotating joint.
    const torso = bones.get("torso")!;
    skeleton.position.y = fit.hip - torso.position.y;
    bones.get("head")!.position.y = fit.body + fit.neck;
    head.scale.setScalar(fit.head);
    for (const side of ["left", "right"]) {
      const arm = bones.get("arm-" + side)!;
      arm.position.x *= fit.shoulder * (1 + fit.taper);
      arm.position.y *= (fit.body / 0.167) * (1 + fit.taper * 0.48);
    }
  }
  // Item cards hide the entire head or actor in frameItem. Keep the same
  // animated joints, but don't generate geometry for those hidden subtrees.
  const { eyes, mouth, skin } = thumbnail
    ? { eyes: new Group(), mouth: null, skin: appearance.skin }
    : sculptPortrait(model, head, id, equipped);
  if (thumbnail !== "pet")
    dressAvatar(model, skeleton, appearance.costume, color, skin, fit);
  if (!thumbnail) accessorize(model, head, { ...equipped, character: id });
  const petType = thumbnail === "costume" ? "" : (equipped.pet ?? "");
  const petGroup = new Group();
  const groundedPet = petType === "pet-cat" || petType === "pet-shiba";
  const ledge = display && groundedPet ? 0.022 : 0;
  // Paw centers sit 0.11 below the pivot, with a 0.021 radius.
  const petRestY = groundedPet
    ? ledge + 0.131
    : petType === "pet-drone"
      ? 0.39
      : 0.206;
  petGroup.position.set(0.373, petRestY, 0.014);
  makePet(model, petGroup, petType);
  if (display) {
    if (groundedPet) {
      const seat = model.group(root, [
        petGroup.position.x,
        ledge,
        petGroup.position.z,
      ]);
      model.loft(seat, color, [
        [-0.06, 0.12, 0.12],
        [-0.055, 0.13, 0.13],
        [-0.048, 0.135, 0.135],
        [-0.02, 0.135, 0.135],
        [-0.014, 0.132, 0.132],
      ]);
      model.loft(seat, { color: "#efbd75", finish: "metal" }, [
        [-0.022, 0.135, 0.135],
        [-0.019, 0.137, 0.137],
        [-0.013, 0.137, 0.137],
      ]);
      model.loft(seat, "#eaf8ee", [
        [-0.014, 0.136, 0.136],
        [-0.009, 0.139, 0.139],
        [-0.003, 0.136, 0.136],
        [0, 0.127, 0.127],
      ]);
    }
    // Stepped enamel plinth with a rounded accent lip and brushed gold reveal.
    model.loft(root, color, [
      [-0.039, 0.285, 0.285],
      [-0.038, 0.3, 0.3],
      [-0.034, 0.309, 0.309],
      [-0.027, 0.313, 0.313],
      [-0.02, 0.313, 0.313],
      [-0.014, 0.308, 0.308],
      [-0.012, 0.298, 0.298],
    ]);
    model.loft(root, { color: "#efbd75", finish: "metal" }, [
      [-0.025, 0.312, 0.312],
      [-0.024, 0.314, 0.314],
      [-0.021, 0.314, 0.314],
      [-0.02, 0.312, 0.312],
    ]);
    model.loft(root, "#eaf8ee", [
      [-0.018, 0.306, 0.306],
      [-0.016, 0.315, 0.315],
      [-0.012, 0.319, 0.319],
      [-0.009, 0.319, 0.319],
      [-0.004, 0.314, 0.314],
      [-0.002, 0.31, 0.31],
      [-0.001, 0.302, 0.302],
      [0, 0.292, 0.292],
    ]);
    if (detail)
      model.loft(root, { color: "#efc883", finish: "metal" }, [
        [-0.001, 0.281, 0.281],
        [0.0006, 0.281, 0.281],
        [0.0006, 0.278, 0.278],
        [-0.001, 0.278, 0.278],
      ]);
  }
  model.build();
  if (fit?.taper) {
    // Shape all layers together, including the piping, lapels and pockets.
    // The derivative corrects normals for the change in width along the seam.
    const torso = bones.get("torso")!;
    for (const mesh of torso.children) {
      if (!(mesh instanceof Mesh)) continue;
      const p = mesh.geometry.getAttribute("position");
      const n = mesh.geometry.getAttribute("normal");
      for (let i = 0; i < p.count; i++) {
        const h = p.getY(i) / fit.body;
        const t = Math.max(0, Math.min(1, (h - 0.12) / 0.62));
        const width = 1 + fit.taper * (2 * t * t * (3 - 2 * t) - 1);
        const slope = fit.taper * 12 * t * (1 - t) / (0.62 * fit.body);
        const x = p.getX(i);
        const nx = n.getX(i) / width;
        n.setXY(i, nx, n.getY(i) - slope * x * nx);
        p.setX(i, x * width);
      }
      mesh.geometry.normalizeNormals();
    }
  }
  const hasPet = petGroup.children.length > 0;
  if (hasPet) root.add(petGroup);

  const shadowDisc = contactShadow();
  if (groundedPet && display) {
    // The clone shares the geometry and texture already owned by shadowDisc.
    const pawShadow = shadowDisc.clone();
    pawShadow.position.set(
      petGroup.position.x,
      ledge + 0.002,
      petGroup.position.z + 0.017,
    );
    pawShadow.scale.set(0.39, 0.39, 1);
    root.add(pawShadow);
  }
  const auraRing = new Mesh(
    new RingGeometry(0.239, hasBike ? 0.28 : 0.257, 64),
    new MeshBasicMaterial({
      color: hasBike ? "#10b981" : color,
      transparent: true,
      opacity: hasBike ? 0.85 : 0.65,
      depthWrite: false,
    }),
  );
  auraRing.visible = !display;
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.005;
  root.add(shadowDisc, auraRing);
  const mixer = new AnimationMixer(skeleton);
  const action = (name: string) =>
    mixer.clipAction((fit ? humanClips : clips).find((c) => c.name === name)!);
  const actions = {
    idle: action("idle"),
    walk: action("walk"),
    sprint: action("sprint"),
    jump: action("jump"),
    emote: action("emote-yes"),
  };
  for (const a of [actions.jump, actions.emote]) {
    a.setLoop(LoopOnce, 1);
    a.clampWhenFinished = true;
  }
  actions.idle.play();
  mixer.update(0);
  return {
    root,
    actorGroup,
    fit,
    head,
    eyes,
    mouth,
    petGroup,
    petRestY,
    groundedPet,
    shadowDisc,
    auraRing,
    mixer,
    actions,
    currentAnim: "idle" as keyof typeof actions,
    hasPet,
    petType,
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(skeleton);
      model.dispose();
      shadowDisc.material.map?.dispose();
      for (const item of [shadowDisc, auraRing]) {
        item.geometry.dispose();
        item.material.dispose();
      }
    },
  };
}
