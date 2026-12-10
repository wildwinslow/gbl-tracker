# ⚔️ GO Battle League Tracker

A local-first tracker for Pokémon GO Battle League. Log each set, watch your rating
climb, and find out which of your teams is actually winning.

**Status: M0 — bench open.** The core logic and its tests are in place; the app shell
is empty and waiting for M1.

## Why

GBL shows you a rating and a win count, then forgets everything. This keeps the
history so you can answer: *is my rating climbing, is my team the problem, and what
beats me?*

## Run it

```bash
npm test        # core logic, no browser, no dependencies
```

Then open `index.html` in a browser. No build step, no server, no accounts.

## How it's built

- **Single-file app.** All HTML/CSS/JS lives in `index.html`. No framework, no runtime
  dependencies.
- **Local-first.** Your data lives in `localStorage` (`gbl.tracker.v1`). Export a JSON
  backup whenever you want one.
- **Pure core, tested.** All the logic lives in plain functions in `tests/core.js` so it
  can be tested without a browser. `index.html` inlines the same code until M1.

See [SPEC.md](SPEC.md) for the data shape, the function list, and the milestone plan.

## Milestones

| # | What | Who |
|---|---|---|
| M0 | repo, spec, core + tests, empty shell | ✅ done |
| M1 | log a set (date, league, rating, team, 5 results) | Winslow |
| M2 | save and pick teams | Winslow |
| M3 | rating chart + season stats | Winslow |
| M4 | per-team win rates | Winslow |
| M5 | export/import backup | Winslow |

## Provenance

Started December 2026 by Winslow and Rook. Same shape as
[The Numismatist's Archive](https://github.com/wildwinslow/archive) — single file,
local-first, no server — because that pattern already works.
