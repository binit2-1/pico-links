import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  // Production is a static export, so short-link redirects must be forwarded by the host.
  // Rewrites aren't supported with `output: "export"`, hence dev only.
  ...(isProd
    ? { output: "export" }
    : { rewrites: async () => ({ beforeFiles: [], afterFiles: [], fallback: [{ source: "/:code", destination: `${apiUrl}/:code` }] }) }),
  experimental: {
    agentFeedback: true,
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
