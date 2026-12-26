import { createNextConfig } from "@repo/next-config";

/** @type {import('next').NextConfig} */
const nextConfig = createNextConfig(
  {
    transpilePackages: ["@repo/db", "@repo/ui", "@repo/utils", "@repo/brand"],
  },
  { reactCompiler: true },
);

export default nextConfig;
