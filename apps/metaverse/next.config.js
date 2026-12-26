/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,
  transpilePackages: ["@repo/db", "@repo/ui", "@repo/utils", "@repo/brand"],
};

export default nextConfig;
