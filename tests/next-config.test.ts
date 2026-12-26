import { describe, expect, it } from "vitest";
import {
  createNextConfig,
  DEFAULT_REACT_COMPILER,
} from "../packages/next-config/index.js";

describe("@repo/next-config", () => {
  it("defaults reactCompiler to DEFAULT_REACT_COMPILER (false)", () => {
    expect(DEFAULT_REACT_COMPILER).toBe(false);
    const cfg = createNextConfig();
    expect(cfg.reactCompiler).toBeUndefined();
  });

  it("enables reactCompiler when option is true and preserves app overrides", () => {
    const cfg = createNextConfig(
      { transpilePackages: ["@repo/ui"] },
      { reactCompiler: true },
    );
    expect(cfg.reactCompiler).toBe(true);
    expect(cfg.transpilePackages).toEqual(["@repo/ui"]);
  });

  it("lets explicit config.reactCompiler override options", () => {
    const disabled = createNextConfig(
      { reactCompiler: false },
      { reactCompiler: true },
    );
    expect(disabled.reactCompiler).toBe(false);

    const enabled = createNextConfig(
      { reactCompiler: true },
      { reactCompiler: false },
    );
    expect(enabled.reactCompiler).toBe(true);
  });
});
