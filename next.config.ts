import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Posters and backdrops load straight from TMDB's CDN; no Vercel image optimization (see SPEC.md).
  images: { unoptimized: true },
  partialPrefetching: true,
  experimental: {
    // Profile pictures and banners are resized in the browser first; this leaves room for a large banner.
    serverActions: { bodySizeLimit: "3mb" },
  },
  turbopack: {
    // Pin the project root (a stray package-lock.json in the home folder confuses root detection).
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
