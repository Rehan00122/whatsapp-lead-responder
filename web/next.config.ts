import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false, // keep the Next.js badge out of recordings
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
