# Block Arcade

Four endless puzzle games in one web app. No ads, no real money, no accounts, works offline, with an optional cloud save.

- **Water Sort**: pour until every jar holds one color. Later levels add cloudy layers, paper bags and a tall jar.
- **Slide Out**: slide blocks out through gates of their own color. Later levels add frozen blocks and one-way blocks.
- **Block Fit**: fill rows and columns on an 8 by 8 board to collect gems and crack stones.
- **Nut Sort**: get each color onto one bolt. Later levels add painted bolts and padlocks.

## Install on iPhone

Open the site in Safari, tap Share, then Add to Home Screen. Open it once from the new icon while online. After that it runs offline.

## How it works

Plain HTML, CSS and JavaScript. No build step and no dependencies.

| Path | What it holds |
| --- | --- |
| `js/core/sort.js`, `slide.js`, `fit.js` | Rules, solvers and level generators |
| `js/core/economy.js` | Coin payouts and booster prices |
| `js/core/store.js` | Save data, kept in the browser on this device |
| `js/core/cloud.js` | Copies the save to a Supabase database, found by a secret save code |
| `db/cloud_saves.sql` | The database side: two tables and two functions |
| `js/games/` | Drawing and touch input |
| `sw.js` | Offline cache |

Levels are built from their number, so your first try at level 37 is the same for everyone. Restarting deals a new layout of similar length, except in Slide Out, where you can never get stuck for good. A level is only accepted once the solver (or, in Block Fit, a test player) has finished it.

**After changing any file, raise `V` in `sw.js`** or installed copies will keep the old version.

Fonts: Dela Gothic One and Figtree, both under the SIL Open Font License (see `fonts/`).
