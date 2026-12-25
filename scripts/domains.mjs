// Deploys the games and gives each one its subdomain. Run it after adding or removing a game.
// Wrangler makes the Worker's subdomains match this list exactly, so it always sends every one.
import { spawnSync } from "node:child_process";
import { listGames, root } from "./games.mjs";

const domains = ["games.leegold.com", ...listGames().map((name) => `${name}.games.leegold.com`)];
const { status } = spawnSync(
  process.execPath,
  ["node_modules/wrangler/bin/wrangler.js", "deploy", ...domains.flatMap((d) => ["--domain", d]), ...process.argv.slice(2)],
  { cwd: root, stdio: "inherit" },
);
process.exit(status ?? 1);
