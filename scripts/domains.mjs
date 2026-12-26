// Deploys the games and gives each one its subdomain. Run it after adding a game.
// It always sends the full list. Removing a game also needs a check in Cloudflare: docs/runbook.md.
import { spawnSync } from "node:child_process";
import { HOME, listGames, root } from "./games.mjs";

const domains = ["games.leegold.com", ...listGames().filter((name) => name !== HOME).map((name) => `${name}.games.leegold.com`)];
const { status } = spawnSync(
  process.execPath,
  ["node_modules/wrangler/bin/wrangler.js", "deploy", ...domains.flatMap((d) => ["--domain", d]), ...process.argv.slice(2)],
  { cwd: root, stdio: "inherit" },
);
process.exit(status ?? 1);
