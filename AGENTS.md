# Games

Lee's personal browser games. They stand alone: do not record them in, or take rules from, any business knowledge base, skill library or project tracker.

- `README.md` covers changing and adding a game; `docs/runbook.md` covers everything else you might do, with fixes for known problems. Follow their steps. Read `docs/how-it-works.md` before editing `worker.js`, `wrangler.jsonc`, `scripts/` or the workflow.
- Keep the docs true: update them in the same commit as a change to how things work, and add a settled choice to `docs/decisions.md`.
- Never list subdomains in `wrangler.jsonc`: the deploy token is limited to the Worker.
- A push to `main` deploys every game at once, so test with `npm run dev` first.
- Renaming a game's folder changes its address and loses players' saves, which are stored per subdomain.
- Keep old saves loading when a game's save format changes.
- Use relative links inside a game. A link starting with `/` still works but spends a Worker request, and those are capped per day across the Cloudflare account.
- This repo is public: commit no secrets or private details.
