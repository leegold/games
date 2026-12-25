# Games

Browser games, each on its own subdomain of `games.leegold.com`.

| Game | Folder | Play |
|-|-|-|
| Ninth Salvo | `games/ninth-salvo` | https://ninth-salvo.games.leegold.com |

## Change a game

```sh
npm install
npm run dev
```

Open `http://<name>.localhost:8787`, for example http://ninth-salvo.localhost:8787. Every push to `main` deploys all the games.

## Add a game

1. `npm run new-game <name> [folder]` creates `games/<name>/`, copying the game from a folder if you give one.
2. `npm run domains` deploys it and creates its subdomain and certificate. This needs a Cloudflare login (`npx wrangler login`).
3. Add it to the table above, then commit and push.

A game is static files with an `index.html`, and `<name>` becomes its subdomain. Link to its files with relative paths (`js/main.js`, not `/js/main.js`).

## How it works

One Cloudflare Worker, `worker.js`, serves every game and redirects `games.leegold.com` to `leegold.com`. GitHub deploys it with two repo secrets: `CLOUDFLARE_API_TOKEN`, which can deploy only this Worker, and `CLOUDFLARE_ACCOUNT_ID`.

## Third-party code

Ninth Salvo includes [three.js](https://threejs.org), MIT licensed, and loads its fonts from Google Fonts.
