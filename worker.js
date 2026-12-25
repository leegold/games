// Serves each folder in games/ on its own subdomain: games/<name>/ at <name>.games.leegold.com.
//
// Only pages come through this Worker. It points each page's relative links at /<name>/, so
// Cloudflare serves the scripts, styles and images directly, without a Worker request. Worker
// requests are capped per day across the whole Cloudflare account.

const HOME = "https://leegold.com/";
const NAME = /^([a-z0-9-]+)\.(?:games\.leegold\.com|localhost)$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const name = url.hostname.match(NAME)?.[1];

    // games.leegold.com has no page yet. The one-hour cache lets a games index replace this.
    if (!name) {
      return new Response(null, {
        status: 301,
        headers: { Location: HOME, "Cache-Control": "public, max-age=3600" },
      });
    }

    const path = `/${name}${url.pathname}${url.pathname.endsWith("/") ? "index.html" : ""}`;
    const response = await env.ASSETS.fetch(new Request(new URL(path + url.search, url), request));
    if (!response.headers.get("Content-Type")?.startsWith("text/html")) return response;

    const base = path.slice(0, path.lastIndexOf("/") + 1);
    return new HTMLRewriter()
      .on("head", { element: (head) => void head.prepend(`<base href="${base}">`, { html: true }) })
      .transform(response);
  },
};
