# Ninth Salvo

A futuristic roguelike deck builder played in the browser: lead a squad of four across three sectors, playing up to five cards at a time to make patterns that multiply attack and shield.

Play it at https://ninth-salvo.games.leegold.com

## Work on it

Plain HTML, CSS and JavaScript in `public/`, with no build step.

```sh
npm install
npm run dev
```

## Release it

Every push to `main` deploys to production through Cloudflare Workers Builds. `npm run deploy` does the same from this folder.

`games-redirect/` is a separate Worker that sends `games.leegold.com` to `leegold.com`. A push does not deploy it; run `npm run deploy:redirect` after changing it.

## Third-party code

`public/lib/three-0.160.0.min.js` is [three.js](https://threejs.org), MIT licensed. Fonts load from Google Fonts.
