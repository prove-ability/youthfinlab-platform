import { defineConfig } from "vite";
import { resolve } from "node:path";
import events from "../events/vite.config.mts";
const client = resolve("tests/class-flow/client.ts");
const aliases = {
  ...events.resolve.alias,
  ...Object.fromEntries(
    [
      "ClassGuidance",
      "InfoBanner",
      "EmptyState",
      "PageLoading",
      "StockNewsSheet",
      "StockListSkeleton",
      "TransactionListSkeleton",
    ].map((name) => [
      "@/components/" + name,
      resolve("apps/stock-sim/components/" + name + ".tsx"),
    ]),
  ),
  "@/components/TradeBottomSheet": resolve(
    "apps/stock-sim/src/components/TradeBottomSheet.tsx",
  ),
  "@/hooks": resolve("apps/stock-sim/hooks"),
  "@/actions/transactions": client,
  "@/actions/stockHistory": client,

  "next/navigation": resolve("tests/class-flow/navigation.ts"),
  "@/actions/auth": client,
  "@/actions/trades": client,
  "@/actions/stocks": client,
  "@/actions/marketScenario": client,
  "@/actions/marketScenarioActions": client,
  "@/actions/classActions": client,
  "@/actions/gameActions": client,
  "@/contexts/ToastContext": resolve(
    "apps/stock-sim/contexts/ToastContext.tsx",
  ),
  "@/components/Toast": resolve("apps/stock-sim/components/Toast.tsx"),
  "@/components/BottomSheet": resolve(
    "apps/stock-sim/components/BottomSheet.tsx",
  ),
  "@repo/ui/brand-intro": resolve("packages/ui/src/brand-intro.tsx"),
};
export default defineConfig({
  ...events,
  optimizeDeps: { entries: ["tests/class-flow/index.html"] },
  resolve: {
    ...events.resolve,
    alias: Object.entries(aliases)
      .sort(([a], [b]) => b.length - a.length)
      .map(([find, replacement]) => ({ find, replacement })),
  },
});
