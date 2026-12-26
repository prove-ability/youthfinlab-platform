import { createNextConfig } from "@repo/next-config";

/** @type {import('next').NextConfig} */
const nextConfig = createNextConfig(
  {
    transpilePackages: ["@repo/db", "@repo/ui", "@repo/utils", "@repo/brand"],
    async headers() {
      return [
        {
          source: "/manifest.webmanifest",
          headers: [
            {
              key: "Content-Type",
              value: "application/manifest+json",
            },
          ],
        },
        {
          source: "/(.*)",
          headers: [
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            { key: "X-Frame-Options", value: "SAMEORIGIN" },
          ],
        },
      ];
    },
  },
  { reactCompiler: true },
);

export default nextConfig;
