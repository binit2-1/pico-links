// Cloudflare Worker in front of the static export (apps/web/out). Real files are served
// by the assets binding; /api/* and short-link paths (/{code}) are forwarded to the Go API.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (!url.pathname.startsWith("/api/")) {
      const asset = await env.ASSETS.fetch(request);
      // Anything that isn't a real file and isn't a single-segment path (/{code}) stays a 404.
      if (asset.status !== 404 || !/^\/[^/]+$/.test(url.pathname)) return asset;
    }

    if (!env.API_URL) return new Response("API_URL is not configured", { status: 500 });

    // redirect: "manual" hands the API's 302 straight to the browser instead of following it here.
    const target = env.API_URL.replace(/\/$/, "") + url.pathname + url.search;
    return fetch(new Request(target, request), { redirect: "manual" });
  },
};
