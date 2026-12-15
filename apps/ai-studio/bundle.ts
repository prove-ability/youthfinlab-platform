import { build } from "vite";
export async function bundle(
  entry: string,
  format: "iife" | "es",
  define: Record<string, string> = {},
) {
  const output = await build({
    configFile: false,
    envFile: false,
    publicDir: false,
    define,
    build: {
      write: false,
      target: "es2022",
      minify: format === "iife" ? "esbuild" : false,
      lib: { entry, formats: [format], name: "Prove" },
    },
  });
  const result = Array.isArray(output) ? output[0] : output;
  if (!("output" in result)) throw Error("Unexpected watch build");
  const [chunk, ...other] = result.output;
  if (chunk.type !== "chunk" || other.length || chunk.imports.length)
    throw Error("Expected one standalone bundle for " + entry);
  return chunk.code;
}
