import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
// Where the dev server forwards API calls. Separate from NEXT_PUBLIC_API_URL, which the browser uses
// and which points back at this dev server so cookies stay same-origin, as in production.
const apiProxyTarget = process.env.API_PROXY_TARGET ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  // Production is a static export, so the host (see worker/index.js) forwards /api/* and short-link
  // paths to the API. Rewrites aren't supported with `output: "export"`, hence dev only.
  ...(isProd
    ? { output: "export" }
    : {
        rewrites: async () => ({
          beforeFiles: [],
          afterFiles: [],
          fallback: [
            { source: "/api/:path*", destination: `${apiProxyTarget}/api/:path*` },
            { source: "/:code", destination: `${apiProxyTarget}/:code` },
          ],
        }),
      }),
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
