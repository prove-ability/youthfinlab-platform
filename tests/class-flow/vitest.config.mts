import base from "../../vitest.config.mts";
import { resolve } from "node:path";

export default {
  ...base,
  resolve: {
    alias: base.resolve.alias
      .map((rule) =>
        ["@/lib/session", "@/lib/with-auth"].includes(rule.find)
          ? {
              ...rule,
              replacement: resolve(
                "apps/stock-sim",
                rule.find.slice(2) + ".ts",
              ),
            }
          : rule,
      )
      .concat({
        find: "next/headers",
        replacement: resolve("tests/class-flow/cookies.ts"),
      }),
  },
  test: {
    include: ["tests/class-flow/mobile.flow.ts"],
    hookTimeout: 90000,
    testTimeout: 90000,
  },
};
