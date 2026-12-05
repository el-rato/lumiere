import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Posters and backdrops load straight from TMDB's CDN; no Vercel image optimization (see SPEC.md).
  images: { unoptimized: true },
  partialPrefetching: true,
  async headers() {
    return [
      {
        // The Android app, built by .github/workflows/android.yml (see android/README.md).
        source: "/downloads/lumiere.apk",
        headers: [
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
          { key: "Content-Disposition", value: 'attachment; filename="Lumiere.apk"' },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
      {
        // The service worker must never be cached, so app users get updates on their next visit.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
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
