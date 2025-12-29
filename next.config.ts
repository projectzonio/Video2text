import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // @ts-expect-error - specific to Next.js 16+ turbopack
    turbopack: {
      root: __dirname,
    },
  },
};

export default nextConfig;
