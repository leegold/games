# Ninth Salvo

Lee's personal browser game. It stands alone: do not record it in, or take rules from, any business knowledge base, skill library or project tracker.

- `public/` is the whole game: static files, no build step. Scripts are plain globals, loaded in the order in `public/index.html`.
- A push to `main` goes live at https://ninth-salvo.games.leegold.com. Try changes with `npm run dev` first.
- `games-redirect/` is a separate Worker for `games.leegold.com`, deployed only by `npm run deploy:redirect`.
- Saves live in the player's `localStorage`. Keep old saves loading when their shape changes.
- This repo is public: commit no secrets or private details.
