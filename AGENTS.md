# Games

Lee's personal browser games. They stand alone: do not record them in, or take rules from, any business knowledge base, skill library or project tracker.

- `README.md` covers changing and adding a game. Follow its steps; there is no other setup per game.
- A push to `main` deploys every game at once, so test with `npm run dev` first.
- Renaming a game's folder changes its address and loses players' saves, which are stored per subdomain.
- Keep old saves loading when a game's save format changes.
- Use relative links inside a game. A link starting with `/` still works but spends a Worker request, and those are capped per day across the Cloudflare account.
- This repo is public: commit no secrets or private details.
