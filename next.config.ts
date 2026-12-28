import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: {
    "/api/youtube/publish-first": ["./public/first-shorts/**/*", "./src/app/api/youtube/publish-first/media/**/*"],
    "/src/app/api/youtube/publish-first/route": [
      "./public/first-shorts/**/*",
      "./src/app/api/youtube/publish-first/media/**/*",
    ],
  },
};

export default nextConfig;
