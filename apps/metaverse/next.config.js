/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@repo/db", "@repo/ui", "@repo/utils", "@repo/brand"],
};

export default nextConfig;
