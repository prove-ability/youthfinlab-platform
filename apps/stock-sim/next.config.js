import { createNextConfig } from "@repo/next-config";

/** @type {import('next').NextConfig} */
const nextConfig = createNextConfig({
  async headers() {
    return [
      {
        source: '/manifest.webmanifest',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/manifest+json',
          },
        ],
      },
    ];
  },
});

export default nextConfig;
