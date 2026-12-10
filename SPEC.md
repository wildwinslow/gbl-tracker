# GO Battle League Tracker — Spec v0.1

**What:** a local-first tracker for Pokémon GO Battle League. Log each set (W/L per
battle), track rating over a season, and see which teams are actually winning.

**Why:** GBL gives you a rating and a win/loss count, but no memory. You finish a
set, the app forgets it. This keeps the history so you can answer the questions that
matter: *is my rating climbing, is my team the problem, and what beats me.*

## Core ideas

1. **A set is 5 battles.** Logging one set = one row: date, league, team, 5 results.
2. **Rating is a time series.** One snapshot per set, so we can draw the climb.
3. **Teams are reusable.** Pick a saved team instead of retyping three Pokémon.
4. **Local-first, no server.** Data lives in `localStorage`; export/import JSON.

## Data shape (`localStorage["gbl.tracker.v1"]`)

```js
{
  sets: [
    { id, date, league, rating, teamId, results: [1,0,1,1,0], notes, created, updated }
  ],
  teams: [
    { id, name, lead, second, third, notes, created, updated }
  ]
}
```

`results` is an array of five 1/0 values (1 = win). `rating` is the rating *after*
the set. `league` is one of `great|ultra|master`.

## Pure functions (testable without a browser)

| fn | does |
|---|---|
| `normalizeSet(raw)` | validate/clamp a set, default missing fields |
| `normalizeTeam(raw)` | validate/clamp a team |
| `addSet(state, set)` | append a set, return new state |
| `addTeam(state, team)` | append a team |
| `setStats(set)` | wins, losses, win rate for one set |
| `seasonStats(sets)` | totals + win rate across sets |
| `ratingSeries(sets)` | `[{d, r}]` sorted by date, for the chart |
| `teamStats(sets, teams)` | per-team wins/losses/rate, sorted by win rate |
| `streak(sets)` | current win/loss streak (last set's direction) |
| `exportJSON(state)` / `importJSON(text)` | backup round-trip |

## Requirements from Winslow (2026-12-10)

1. **Shared usage meta** — multiple people collaborate on "what is everyone using
   most" by entering their team. ⚠️ **Needs a backend.** Local-first cannot do this;
   see Architecture fork below.
2. **Multiple graphs** — battles, wins, losses, and ELO over time. Local, no problem.
3. **Shareable but not public** — teams, win rates, and ELO can be shared without being
   world-readable. ✅ Solved pattern: port the archive's passcode-encrypted snapshot
   (AES-GCM + PBKDF2, ciphertext published, plaintext only with the passcode).

### Separate metas (2026-12-10)

A meta is **not one global pool** — it is scoped. Partition along three axes:

| Axis | Why |
|---|---|
| **League** | Great / Ultra / Master are different games |
| **Season** | Meta shifts each season; ratings reset, so mixing seasons is garbage data |
| **Group** | Your friends' meta ≠ a Discord's meta ≠ yours alone |

Local cost: **small.** A meta is a scope key on each set (`league + season + group`);
every chart and team report filters by it. Touches `normalizeSet` and the stats
functions, not a rewrite.

Collaboration cost: **higher, not lower.** Multiple pools means multiple shared write
targets, so the "one JSON in the repo" shortcut gets ugly. This is now clearly a v2
problem with real infrastructure behind it.

## Architecture fork

The M0 design is **local-first, no server**: data lives in one browser. Requirement 1
needs a shared write target, which contradicts that. Options, cheapest first:

| Option | Cost | Notes |
|---|---|---|
| Defer #1 to v2 | none | Ship local tracker + graphs + encrypted sharing first |
| GitHub as database | low | Contributors commit JSON, an Action rebuilds the aggregate. Needs git literacy |
| Form → Sheet → JSON | lowest code | Validates whether people actually contribute before building infra |
| Real backend (Supabase/Firebase/Workers) | high | Proper, scales, has auth. A different project |

**Recommendation:** defer #1. The usage meta is a different product (different users,
different stakes) from a personal tracker. Bolting it on doubles M1's difficulty.
Note: public GBL meta is already crowded (PvPoke, GoBattleLog) — the edge is a private
circle's data, not a public aggregate.

## Milestones

**Scope decided 2026-12-10:** collaboration is deferred to v2. Everything below stays
local-first, no server.

- **M0 — bench open** ✅ (this commit): repo, spec, working core + tests, empty app shell.
- **M1 — log a set.** Form for date/league/season/rating/team/5 results. *Winslow writes this.*
- **M2 — teams.** Save/edit teams, pick one when logging. *Winslow writes this.*
- **M3 — scoped metas.** Add `season` + `group` to sets; a scope picker filters every
  view. Charts and reports must never mix scopes. *Winslow writes this.*
- **M4 — the graphs.** ELO line, plus battles/wins/losses over time, per scope.
  *Winslow writes this.*
- **M5 — team report.** Per-team win rates within a scope, best/worst matchups.
  *Winslow writes this.*
- **M6 — encrypted share.** Port the archive's passcode snapshot: publish ciphertext,
  decrypt in-browser with the passcode. Read-only for friends. *Winslow writes this.*

**Deferred to v2:** multi-person collaboration on a shared usage meta. Needs a backend;
see the architecture fork above.

## Rules for contributors (including future Rook)

- Single-file app. All HTML/CSS/JS in `index.html`. No build step, no deps at runtime.
- Pure functions go in the script block and must be exported at the bottom via
  `module.exports` or `tests/core.test.js` can't reach them.
- Every milestone ships with tests. `npm test` green or it doesn't land.
- Never put real account data in the repo. Tests use fake sets.
