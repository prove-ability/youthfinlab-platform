import {
  AnimationClip, Bone, Euler, Float32BufferAttribute, type Object3D, Mesh, Quaternion,
  QuaternionKeyframeTrack, Skeleton, SkinnedMesh, Uint16BufferAttribute, VectorKeyframeTrack,
} from "three";
import { HIP_HEIGHT } from "./proportions";

const ankleHeight = 0.063;
const length = HIP_HEIGHT - ankleHeight;
const sides = ["left", "right"] as const;

// Bend trousers and shoes in their existing material batches. One skeleton
// serves both legs, including pockets, socks and the soles of every outfit.
export function articulateLegs(bones: Map<string, Object3D>) {
  const chain: Bone[] = [];
  for (const side of sides) {
    const hip = bones.get("leg-" + side)! as Bone;
    const knee = new Bone(), ankle = new Bone();
    knee.name = "knee-" + side;
    ankle.name = "ankle-" + side;
    knee.position.y = ankle.position.y = -length / 2;
    hip.add(knee);
    knee.add(ankle);
    hip.updateWorldMatrix(true, true);
    chain.push(hip, knee, ankle);
  }
  const skeleton = new Skeleton(chain);
  for (const first of [0, 3]) {
    const hip = chain[first]!;
    for (const mesh of [...hip.children]) {
      if (!(mesh instanceof Mesh)) continue;
      const geo = mesh.geometry;
      const pos = geo.getAttribute("position");
      const indices = new Uint16Array(pos.count * 4);
      const weights = new Float32Array(pos.count * 4);
      for (let i = 0; i < pos.count; i++) {
        const down = -pos.getY(i);
        const lower = down > length * 0.72 ? 1 : 0;
        const pivot = lower ? length - 0.015 : length / 2;
        const range = lower ? 0.025 : 0.048;
        const amount = Math.max(0, Math.min(1, (down - pivot) / range + 0.5));
        indices[4 * i] = first + lower;
        indices[4 * i + 1] = first + lower + 1;
        weights[4 * i] = 1 - amount;
        weights[4 * i + 1] = amount;
      }
      geo.setAttribute("skinIndex", new Uint16BufferAttribute(indices, 4));
      geo.setAttribute("skinWeight", new Float32BufferAttribute(weights, 4));
      const part = new SkinnedMesh(geo, mesh.material);
      part.name = mesh.name;
      part.castShadow = mesh.castShadow;
      part.receiveShadow = mesh.receiveShadow;
      hip.remove(mesh);
      hip.add(part);
      part.bind(skeleton, mesh.matrixWorld);
    }
  }
  return skeleton;
}

// Bake hip, knee and ankle angles once. At runtime the regular Three.js
// mixer interpolates these shared tracks, including jump and stop transitions.
function stride(name: "walk" | "sprint" | "step", duration: number) {
  const fast = name === "sprint", reduced = name === "step";
  const times: number[] = [], root: number[] = [];
  const rotations = new Map<string, number[]>();
  const q = new Quaternion(), e = new Euler();
  function rotate(joint: string, x: number, y = 0, z = 0) {
    const values = rotations.get(joint) ?? [];
    q.setFromEuler(e.set(x, y, z));
    values.push(q.x, q.y, q.z, q.w);
    rotations.set(joint, values);
  }
  for (let i = 0; i <= 32; i++) {
    const t = i / 32, phase = 2 * Math.PI * t;
    const sway = Math.sin(phase), reach = Math.cos(phase);
    // Lower the hips at heel strike, then rise above the planted foot.
    const height = reduced ? -0.004 : -0.006 - (fast ? 0.046 : 0.031) * reach ** 2;
    root.push(reduced ? 0 : sway * 0.01, height, 0);
    times.push(t * duration);
    const turn = reduced ? 0 : reach * (fast ? 0.21 : 0.14);
    rotate("torso", reduced ? 0 : fast ? 0.132 : 0.04, turn, reduced ? 0 : -0.035 * sway);
    rotate("head", reduced ? 0 : fast ? -0.109 : -0.04, -turn * 0.91, reduced ? 0 : 0.052 * sway);
    for (const side of sides) {
      const sign = side === "left" ? 1 : -1;
      const forward = sign * reach;
      const swing = Math.max(0, -sign * sway);
      const z = forward * (reduced ? 0.034 : fast ? 0.116 : 0.101);
      const lift = swing ** 1.4 * (reduced ? 0.019 : fast ? 0.092 : 0.066);
      const pitch = reduced ? 0 : -forward * swing * 0.38;
      // Two equal links reach the ankle. Roll the shoe back to level
      // through the support phase so the trailing toe doesn't dig in.
      const y = length + height - lift;
      const bend = Math.acos(Math.min(1, Math.hypot(y, z) / length));
      const thigh = -Math.atan2(z, y) - bend;
      rotate("leg-" + side, thigh);
      rotate("knee-" + side, 2 * bend);
      rotate("ankle-" + side, pitch - thigh - 2 * bend);
      // The costume has a 45° bind angle. Swing opposite the forward leg.
      rotate("arm-" + side, forward * (reduced ? 0 : fast ? 1.04 : 0.82), 0, -sign * Math.PI / 4);
    }
  }
  return new AnimationClip(name, duration, [
    new VectorKeyframeTrack("root.position", times, root),
    ...Array.from(rotations, ([joint, values]) =>
      new QuaternionKeyframeTrack(joint + ".quaternion", times, values)),
  ]);
}

export const strides = {
  walk: stride("walk", 0.54),
  sprint: stride("sprint", 0.4),
  step: stride("step", 0.68),
};
