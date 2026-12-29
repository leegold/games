// Serves each folder in games/ on its own subdomain: games/<name>/ at <name>.games.leegold.com.
// The landing page, games/golden-games/, is served at games.leegold.com itself.
//
// Only pages come through this Worker. It points each page's relative links at /<name>/, so
// Cloudflare serves the scripts, styles and images directly, without a Worker request. Worker
// requests are capped per day across the whole Cloudflare account.

import { live } from "./cinderwire-live.js";

// The live rooms for games played on several screens, a Durable Object. Cloudflare needs the class exported from here.
export { Room } from "./cinderwire-live.js";

const HOME = "golden-games"; // also in scripts/games.mjs
const SHARED = ["cinderwire", "roar-deal"]; // games with live rooms
const NAME = /^([a-z0-9-]+)\.(?:games\.leegold\.com|localhost)$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const name = url.hostname.match(NAME)?.[1] ?? HOME;

    const room = SHARED.includes(name) && live(request, env, name);
    if (room) return room;

    const path = `/${name}${url.pathname}${url.pathname.endsWith("/") ? "index.html" : ""}`;
    const response = await env.ASSETS.fetch(new Request(new URL(path + url.search, url), request));
    // A page in a folder needs its closing slash, so send /guide to /guide/.
    if (response.status === 404 && /\/[a-z0-9-]+$/.test(url.pathname)) {
      const page = await env.ASSETS.fetch(new URL(`${path}/index.html`, url));
      if (page.ok) return Response.redirect(`${url.origin}${url.pathname}/${url.search}`, 301);
    }
    if (!response.headers.get("Content-Type")?.startsWith("text/html")) return response;

    const base = path.slice(0, path.lastIndexOf("/") + 1);
    return new HTMLRewriter()
      .on("head", { element: (head) => void head.prepend(`<base href="${base}">`, { html: true }) })
      // The base tag would point a link like #news at another page, so spell out this one.
      .on('a[href^="#"]', { element: (a) => void a.setAttribute("href", url.pathname + url.search + a.getAttribute("href")) })
      .transform(response);
  },
};
