# Decisions

Why the project is built this way, and what would change each choice. Made on 2026-12-25 unless noted.

## One repo for all the games

The aim is 5 to 10 personal games, each on its own subdomain. One repo means one set of tooling to maintain, and adding a game is just adding a folder.

- **Instead of:** a repo per game, which would mean 5 to 10 copies of the same setup.
- **Think again if:** a game needs its own collaborators, its own licence, or a private repo.

## One shared Worker, deployed on push

Every push to `main` deploys all the games through one Worker, so a single token covers every game.

- **Accepted cost:** a bad release can affect every game at once.
- **Instead of:** a Worker per game, deployed by command. That keeps games apart and needs no token, but a push wouldn't deploy.
- **Think again if:** a release of one game breaks another.

## GitHub Actions, not Cloudflare's own builds

Cloudflare's built-in Git builds create a token that can edit every Worker, storage service and Worker route in the account. GitHub Actions can use a token limited to this one Worker, which matters because the repo is public and the account also runs other sites.

- **Accepted cost:** the token is created and renewed by hand.
- **Think again if:** Cloudflare's builds can use a token limited to one Worker.

## Subdomains attached from a computer, not by the push

The limited deploy token isn't meant to manage the domain name. Adding a game therefore takes one extra command, `npm run domains`. That suits something done a few times a year.

## The page's base address is rewritten

The Worker adds a `<base>` tag so that a game's files are served without using Worker requests. [How it works](how-it-works.md) has the detail.

- **Instead of:** sending every file through the Worker, which is simpler but uses a dozen requests per visit from an allowance shared with other sites.
- **Think again if:** the account moves to the paid plan, or the tag breaks a game.

## Subdomains, not folders on one address

`ninth-salvo.games.leegold.com`, not `games.leegold.com/ninth-salvo`. Each game gets its own browser storage, so saves can't collide, and `games.leegold.com` is free for the landing page.

`ninth-salvo` was chosen over `ninthsalvo` and `salvo` because it matches the title and reads clearly.

## No build step

Games are plain files, served as they are in the repo. A game that needs a build can have its built files committed, until there are enough of them to justify building in the workflow.

## A public repo with no licence

The source can be read, but nobody else has permission to reuse it. Adding a licence later is easy; taking one back isn't.

## The landing page is a folder in games/

Golden Games, the landing page, sits beside the games in `games/golden-games/` and is served at `games.leegold.com`. It gets the same local testing, deploys and free static files as a game, and needs only its name set as `HOME` in two places. Decided on 2026-12-26.

- **Instead of:** a separate Worker or folder, which would mean a second setup for one page.

## Cinderwire and Roar Deal share a live service

Phones and a shared screen need something to pass messages between them, so Cinderwire has server code. It is a small Durable Object inside the `games` Worker. Decided on 2026-12-29. Roar Deal uses the same rooms, so there is one service to look after; the file keeps its first name, `cinderwire-live.js`.

- **Instead of:** a separate Worker, which would need its own deploy and token, or direct connections between devices, which some networks block.
- **Accepted cost:** `wrangler rollback` can't go back past the release that added it, and undoing that release takes care. The [runbook](runbook.md#undo-a-bad-release) says how.
- **Think again if:** shared wars use up the free allowance.

## Share pictures are files

The games draw everything in code, but the apps that show link previews don't run a page, so each page has a real picture for them, taken from its own 3D scene. Decided on 2026-12-29.

- **Instead of:** drawing pictures on request in the Worker, which would use up its daily requests.
- **Accepted cost:** a picture doesn't change when its game does. It has to be made again.

# History

- Until 2026-12-26, `games.leegold.com` redirected to `https://leegold.com/`.
- Ninth Salvo began as a Claude artifact, "Ninth Salvo: Depth Update", and was copied here on 2026-12-25. The only change was turning its `claude:search` tag into a standard page description. The artifact is now a separate copy.
- The repo was called `ninth-salvo` for its first commit. GitHub redirects the old name. Don't create another `leegold/ninth-salvo` repo, because that would break the redirect.
- That first commit also holds the original setup: one Worker for the game and another, `games-redirect`, for the redirect. The `games` Worker replaced both, and they were deleted.
