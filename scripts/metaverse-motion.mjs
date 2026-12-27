// Extract only the shared Kenney Mini Characters 2.0 (CC0) skeleton and used
// tracks. Run with node scripts/metaverse-motion.mjs after updating the source.
import { readFileSync, writeFileSync } from "node:fs";
const app = new URL("../apps/metaverse/", import.meta.url);
const source = new URL("public/models/characters/character-female-b.gltf", app);
const gltf = JSON.parse(readFileSync(source, "utf8"));
const data = Buffer.from(gltf.buffers[0].uri.split(",")[1], "base64");
const clips = new Set(["idle", "walk", "sprint", "jump", "emote-yes"]);

function decode(index) {
  const a = gltf.accessors[index];
  const view = gltf.bufferViews[a.bufferView];
  const count = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
  if (!count || a.componentType !== 5126 || view.byteStride) {
    throw Error("Expected packed float tracks");
  }
  const offset = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  return Array.from({ length: a.count * count }, (_, i) =>
    Number(data.readFloatLE(offset + i * 4).toFixed(6)),
  );
}

const joints = gltf.skins[0].joints.map((index) => {
  const node = gltf.nodes[index];
  const parent = gltf.nodes.find((n) => n.children?.includes(index));
  return { name: node.name, parent: parent.name, position: node.translation ?? [0, 0, 0] };
});
const animations = gltf.animations
  .filter((a) => clips.has(a.name))
  .map((a) => ({
    name: a.name,
    tracks: a.channels.map(({ target, sampler }) => {
      const track = a.samplers[sampler];
      if (track.interpolation !== "LINEAR") throw Error("Expected linear tracks");
      return {
        joint: gltf.nodes[target.node].name,
        path: target.path,
        times: decode(track.input),
        values: decode(track.output),
      };
    }),
  }));
writeFileSync(
  new URL("lib/avatar/motion.json", app),
  JSON.stringify({ joints, animations }) + "\n",
);
