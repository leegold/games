// npm run new-game <name> [folder to copy the game from]
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { gamesDir, validName } from "./games.mjs";

const [name, source] = process.argv.slice(2);
const target = `${gamesDir}/${name}`;
const stop = (message) => {
  console.error(message);
  process.exit(1);
};

if (!name || !validName(name)) stop("Usage: npm run new-game <name> [folder]. Use lower-case letters, numbers and hyphens.");
if (existsSync(target)) stop(`games/${name} already exists.`);
if (source && !existsSync(`${source}/index.html`)) stop(`${source} has no index.html.`);

if (source) {
  cpSync(source, target, { recursive: true });
} else {
  mkdirSync(target);
  writeFileSync(
    `${target}/index.html`,
    `<!DOCTYPE html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name}</title>
</head>
<body>
<h1>${name}</h1>
</body>
</html>
`,
  );
}

console.log(`Created games/${name}.
Try it:      npm run dev, then http://${name}.localhost:8787
Put it live: npm run domains, then commit and push`);
