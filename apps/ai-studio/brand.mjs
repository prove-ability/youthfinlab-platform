// Older workspace Node versions need the root devDependency to load TypeScript.
if (!process.features.typescript) await import("tsx");
export const { COMPANY } = await import("../../packages/brand/src/index.ts");
