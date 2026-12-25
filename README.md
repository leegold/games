# Games

Browser games, each on its own subdomain of `games.leegold.com`.

| Game | Folder | Play |
|-|-|-|
| Ninth Salvo, a futuristic roguelike deck builder | [`games/ninth-salvo`](games/ninth-salvo) | https://ninth-salvo.games.leegold.com |

## Change a game

```sh
npm install
npm run dev
```

Open `http://<name>.localhost:8787`, for example http://ninth-salvo.localhost:8787, and edit the files in `games/<name>/`. When it works, commit and push to `main`. The push deploys every game, usually within a minute.

## Add a game

A game is a folder of static files with an `index.html`. The folder's name becomes its subdomain.

1. `npm run new-game <name> [folder]` creates `games/<name>/`, copying the game from a folder if you give one.
2. Try it with `npm run dev`.
3. `npm run domains` deploys it and creates its subdomain and certificate. It needs a Cloudflare login on this computer (`npx wrangler login`).
4. Add it to the table above, then commit and push.

Later changes need only a push. Bringing in a Claude artifact, and what makes a game work here, are in the [runbook](docs/runbook.md#add-a-game).

## Commands

| Command | What it does | Changes the live site |
|-|-|-|
| `npm run dev` | Runs every game locally | No |
| `npm run check` | Checks each folder in `games/` has a valid name and an `index.html` | No |
| `npm run new-game <name> [folder]` | Creates a game's folder | No |
| `npm run domains` | Deploys, and gives every game its subdomain | Yes |

## More

- [How it works](docs/how-it-works.md): what serves a request, how deploys run, and the limits.
- [Runbook](docs/runbook.md): add, remove, rename or roll back a game, renew the token, and fix common problems.
- [Decisions](docs/decisions.md): why it is built this way, and when to think again.

## Third-party code

Ninth Salvo includes [three.js](https://threejs.org) 0.160.0, MIT licensed, and loads its fonts from Google Fonts. The repo has no licence of its own, so others have no permission to reuse the games.
