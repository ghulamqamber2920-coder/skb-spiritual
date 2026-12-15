import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  devIndicators: false,
  // Only the public Web SDK key is bundled. Never spread process.env here.
  env: {
    NEXT_PUBLIC_FIREBASE_WEB_API_KEY: process.env.FIREBASE_WEB_API_KEY ?? "",
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};
export default nextConfig;
