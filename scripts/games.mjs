import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("..", import.meta.url));
export const gamesDir = fileURLToPath(new URL("../games", import.meta.url));

// The landing page's folder, served at games.leegold.com instead of a subdomain. Also in worker.js.
export const HOME = "golden-games";

// A folder name becomes a subdomain, so it has to be a valid one.
export const validName = (name) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(name);

export function listGames() {
  const entries = readdirSync(gamesDir, { withFileTypes: true });
  const problems = entries.flatMap((entry) => {
    if (!entry.isDirectory()) return [`games/${entry.name} is not inside a game's folder`];
    if (!validName(entry.name)) return [`games/${entry.name} is not a valid subdomain name`];
    if (!existsSync(`${gamesDir}/${entry.name}/index.html`)) return [`games/${entry.name} has no index.html`];
    return [];
  });
  if (!entries.length) problems.push("games/ is empty");
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  return entries.map((entry) => entry.name);
}
