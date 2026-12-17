// Exercise the actual bundled Worker without requiring dist during type checking.
const artifact: typeof import("../src/server/worker") = await import(
  new URL("../dist/_worker.js", import.meta.url).href
);
export const { handle } = artifact;
export default artifact.default;
