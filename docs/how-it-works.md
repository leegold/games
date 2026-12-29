# How it works

One Cloudflare Worker, named `games`, serves every game and the landing page at `games.leegold.com`.

## What each address does

| Address | Result |
|-|-|
| `<name>.games.leegold.com` | The game in `games/<name>/` |
| `games.leegold.com` | The landing page in `games/golden-games/` |
| `games.leegold.com/guide/` | The guide in `games/golden-games/guide/`. `/guide` redirects to it |
| `<name>.games.leegold.com/live/<CODE>` | The live room for a shared game of Cinderwire or Roar Deal (WebSocket only) |
| A path that doesn't exist in a game or the landing page | 404 |

## What happens when someone opens a game

1. The browser asks for `https://ninth-salvo.games.leegold.com/`.
2. `worker.js` takes `ninth-salvo` from the address and reads `games/ninth-salvo/index.html`.
3. It adds `<base href="/ninth-salvo/">` to the page's `<head>`, so the page's relative links point at `/ninth-salvo/...`. Links to a place in the same page, such as `#news`, get the page's own address in front so the tag doesn't redirect them.
4. The browser asks for `/ninth-salvo/js/main.js` and the rest. Cloudflare serves those files directly, without running the Worker.

Step 3 is there because of a limit. Cloudflare's free plan allows [100,000 Worker requests a day](https://developers.cloudflare.com/workers/platform/limits/#daily-requests) across the whole account, while [static files are free and unlimited](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/). With the added tag, opening a game costs about one Worker request instead of one per file.

These also cost a Worker request:

- a link that starts with `/`, such as `/js/main.js`, which still works
- any missing file
- `/favicon.ico` asked for without its folder, as some apps do. Browsers use the page's own icon link, which is free

The landing page works the same way: opening it costs about one Worker request.

Every game's files can be reached from every game's subdomain, for example `/ninth-salvo/js/main.js` on another game's address. That is harmless, because they are all public.

## Shared games

Cinderwire and Roar Deal can be played on several screens. One device, the shared screen, runs the game and others join it with a four-letter code: up to four phones in Cinderwire, and up to six players in Roar Deal, whose shared screen can also be one of the players. `SHARED` in `worker.js` lists these games, and each game has its own set of codes. [`cinderwire-live.js`](../cinderwire-live.js) passes the messages between them. Each code has its own `Room`, a [Durable Object](https://developers.cloudflare.com/durable-objects/), which works on the free plan.

- A room only passes messages on. The rules run in the shared screen's browser, and phones can reach nobody but the shared screen.
- A room keeps one thing: the random id of the shared screen that opened it, so nobody else can take the code. It clears itself about a day after the shared screen leaves.
- Each joining device costs one Worker request. Messages count towards the separate Durable Objects allowance.

## Saved games

Ninth Salvo keeps its save in the browser's `localStorage`, under the key `ninth-salvo-1`. Browsers keep that storage separate for each address, so:

- games can't read or overwrite each other's saves
- changing a game's subdomain loses its players' saves
- saves made in the original Claude artifact, or on `localhost`, don't appear on the live site

## How a deploy runs

A push to `main` starts [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml):

1. Installs the exact packages in `package-lock.json`, without running their install scripts.
2. Runs `npm run check`, which stops the deploy if a game's folder is badly named or has no `index.html`.
3. Runs `wrangler deploy`, which uploads changed files and switches the live site to the new version.

Every game goes out together. You can also start the workflow by hand from the repo's **Actions** tab.

A push doesn't touch subdomains. `wrangler.jsonc` deliberately lists none, and Wrangler leaves existing ones alone when it is given none. Only `npm run domains`, run with your own Cloudflare login, attaches them.

## Access

| What | Where it lives | What it can do |
|-|-|-|
| `CLOUDFLARE_API_TOKEN` | GitHub repo secret | Deploy the `games` Worker only |
| `CLOUDFLARE_ACCOUNT_ID` | GitHub repo secret | Nothing by itself; it tells Wrangler which account to use |
| Your Wrangler login | Your computer | Everything Wrangler can do in the account, including subdomains |

The repo and its Actions logs are public. GitHub hides secret values in the logs, but never print them on purpose. The workflow runs only for pushes to `main` and manual starts, so a pull request from someone else can't use the token.

## Files

| Path | Purpose |
|-|-|
| `games/<name>/` | One game: its whole site, with its [icons and share picture](runbook.md#icons-and-share-previews) |
| `games/golden-games/` | The landing page |
| `cinderwire-live.js` | The live rooms for shared games of Cinderwire and Roar Deal |
| `worker.js` | Matches an address to a game or the landing page |
| `wrangler.jsonc` | The Worker's Cloudflare settings |
| `scripts/games.mjs` | Lists and checks the games; the other scripts use it |
| `scripts/check.mjs`, `new-game.mjs`, `domains.mjs` | The npm commands |
| `.github/workflows/deploy.yml` | Deploys on push |

## Limits

| Limit | Free plan |
|-|-|
| Worker requests | 100,000 a day for the whole account, reset at midnight UTC |
| Files across all the games | 20,000 |
| Size of one file | 25 MiB |

Past the daily limit, visitors get an error until the reset. Other Workers in the same Cloudflare account share the allowance and would be affected too.
