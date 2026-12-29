# Runbook

## Set up a computer

You need Node.js, Git, and access to this repo.

```sh
git clone git@github.com:leegold/games.git
cd games
npm install
```

To run `npm run domains`, also sign in to Cloudflare with `npx wrangler login`, using a login that can manage `leegold.com`. Changing games needs only the push.

npm may warn that it skipped install scripts for `esbuild` and `workerd`. Everything here works without them.

## Add a game

1. Get the game's files into a folder with `index.html` at the top. For a Claude artifact, give Claude its link and ask for its files.
2. Create it: `npm run new-game <name> <folder>`. Use lower-case letters, numbers and hyphens. Choose the name carefully, because changing it later changes the address and loses saves.
3. Check the points below.
4. Run `npm run dev` and play it at `http://<name>.localhost:8787`.
5. Put it live: `npm run domains`.
6. Give it its [icon and share preview](#icons-and-share-previews).
7. Add it to the table in `README.md` and to the [landing page](#change-the-landing-page), then commit and push.
8. Open `https://<name>.games.leegold.com`. A new certificate can take a few minutes.

What a game needs to work here:

- **Relative links:** `js/main.js`, not `/js/main.js`. A link starting with `/` works but uses up Worker requests.
- **No `<base>` tag of its own.** The Worker adds one, and the first in the page wins.
- **No SVG `url(#name)` references, or `#name` links added by JavaScript.** The added `<base>` makes them point at `/<name>/#name`. `#name` links written in the HTML are fine, because the Worker corrects them.
- **No server code.** Games are static files. The exceptions are Cinderwire and Roar Deal, whose [shared games](how-it-works.md#shared-games) use a small live service.
- **Nothing that only works inside claude.ai**, such as `window.claude`, unless the game copes without it. Ninth Salvo does.

## Change a game

Edit `games/<name>/`, test with `npm run dev`, then commit and push. Follow the deploy in the repo's **Actions** tab.

If you change what a game saves, make sure it still loads old saves. Ninth Salvo does this with `NS.migrate`.

## Icons and share previews

Every page has a tab icon, a home-screen icon and a picture with a title and description for when its link is shared. Each game's folder holds:

| File | Size | Used for |
|-|-|-|
| `favicon.ico` | 16, 32 and 48 px | Browser tabs |
| `icon.png` | 192 px | Browsers and search results that want a larger icon |
| `apple-touch-icon.png` | 180 px, square corners | Phone home screens |
| `share.jpg` | 1200 by 630 px, under 300 KB | The preview in messages and social posts. The guide has its own, in `guide/` |

The tags are in each page's `<head>`, between `icons and share preview` and `end of share preview`. For a new game, copy that block from another game and change every address, the title, the description, the colour and the picture's `alt` text.

- The picture's address must be complete, because the apps that show previews don't work out relative links. It includes the folder, as in `https://ninth-salvo.games.leegold.com/ninth-salvo/share.jpg`, so that it doesn't cost a Worker request.
- Apps keep old previews for days. After changing a picture, add `?v=2` to its address in the tag, then `?v=3` next time.
- The pictures are made from the games' own 3D scenes. The games themselves still use no image files.

## Undo a bad release

Undo the change in Git, so the repo and the live site stay the same:

```sh
git revert <commit>
git push
```

If the site is badly broken, `npx wrangler rollback` returns to the previous version sooner. It rolls back every game. Then revert the commit as well, or the next push will bring the problem back.

Neither way can go back past the release that added Cinderwire's shared wars (2026-12-29). Cloudflare won't roll back past it, and refuses a deploy that drops the `Room` class. To undo that release, bring back the old game files but keep `cinderwire-live.js`, its lines in `worker.js` and the settings in `wrangler.jsonc`.

## Remove a game

1. Delete `games/<name>/`, its row in `README.md` and its entry on the [landing page](#change-the-landing-page), then commit and push. Its address now returns a 404.
2. In Cloudflare, open **Workers & Pages → games → Domains** and remove `<name>.games.leegold.com`.
3. Optionally delete its certificate under **leegold.com → SSL/TLS → Edge Certificates**. Cloudflare [doesn't remove it for you](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).

## Rename a game

Treat it as adding the new name and removing the old one. Players lose their saves, and old links stop working.

## Change the landing page

It is a page like any game, in `games/golden-games/`. Try it at `http://localhost:8787`, then commit and push.

- **Add news:** put a line at the top of `NEWS` in `js/games.js`, dated the day of the release.
- **Add a game:** add it to `GAMES` in `js/games.js`, with `Players` as its first fact (such as `Single player` or `1 to 4`), and give it an island in `js/islands.js`. `MIST` there is how many misty islands stand in for games to come. It is 0 now, so there is nothing to lower.
- **Ninth Salvo's models:** `js/ninth-salvo-models.js` is a copy of that game's `voxels.js`. Copy it again if those models change.
- **The guide:** `guide/index.html`, at https://games.leegold.com/guide/. It is based on William Foster's guide, retold with permission, so keep the credit and links to William's sites. Links between the two pages start with `/`, because the Worker's `<base>` tag would misdirect a relative one; `data-file` is only for the claude.ai preview.

The folder's name is set as `HOME` in both `worker.js` and `scripts/games.mjs`.

## Renew the deploy token

Deploys fail when `CLOUDFLARE_API_TOKEN` expires or is deleted. The live games are not affected.

1. In Cloudflare, open **Workers & Pages → games → Settings → Builds → API token for external CI/CD** and select **Create token**.
2. Copy only the token, not the example command Cloudflare shows with it.
3. Save it from PowerShell. This reads the clipboard and refuses anything but a bare token:

   ```powershell
   $t = "$(Get-Clipboard -Raw)".Trim(); if ($t -match '^[\w-]{30,}$') { $t | gh secret set CLOUDFLARE_API_TOKEN -R leegold/games } else { 'Not saved: the clipboard does not hold just a token' }
   ```

   Type it, or paste it before copying the token, because copying the command replaces what is on the clipboard.
4. Re-run the failed deploy from the **Actions** tab.
5. Delete the old token in Cloudflare.

## Update Wrangler

The version is fixed in `package.json`, so it changes only when you choose.

```sh
npm install --save-dev --save-exact wrangler@latest
npx wrangler deploy --dry-run
npm run dev
```

Check a game locally before pushing.

## Problems

| What you see | Likely cause | What to do |
|-|-|-|
| Deploy fails with `Headers.set ... is an invalid header value` | The token secret holds more than the token | [Save it again](#renew-the-deploy-token) |
| Deploy fails with an authentication error | The token expired or was deleted | [Renew it](#renew-the-deploy-token) |
| Deploy log says `No targets deployed for games` | Normal: a push doesn't change subdomains | Nothing |
| A new address "can't be found" on one network only | That network saved a "no such address" answer from before the address existed | Wait up to 30 minutes, or try mobile data |
| A new address fails with a security or TLS error | Its certificate is still being issued | Wait a few minutes |
| Errors just after `npm run domains` moves an address between Workers | The change is still spreading | Wait a minute and reload |
| Every game shows a Cloudflare error, 1027 or 429 | The account's daily Worker requests ran out | Wait for midnight UTC, or move the account to the paid plan |
| A game loads but its files return 404 | A link is wrong, or its upper and lower case don't match the file | Fix the link; names are case-sensitive once live |
| On Windows, the folder can't be moved or renamed | `npm run dev` is still running | Stop it, along with any leftover `workerd` process |
