// Cloudflare Pages "advanced mode" worker. Serves the static export, and forwards
// the API and short-link requests to the Go API (env.API_URL, e.g. https://x.onrender.com).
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
