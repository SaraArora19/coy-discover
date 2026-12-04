import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Placeholder profile photos from the seed data.
    remotePatterns: [{ protocol: "https", hostname: "randomuser.me", pathname: "/api/portraits/**" }],
  },
  // The brief's API paths. Handlers live under /api; these make /feed, /swipe
  // and /matches hit them directly. beforeFiles: these paths are API-only and
  // must never resolve to a page.
  async rewrites() {
    return {
      beforeFiles: ["feed", "swipe", "matches"].map((path) => ({
        source: `/${path}`,
        destination: `/api/${path}`,
      })),
      afterFiles: [],
      fallback: [],
    };
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
