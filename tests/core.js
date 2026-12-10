/* Pure core for the GBL tracker. No DOM, no browser — so tests can require it.
   index.html inlines this same code; keep the two in sync until M1 restructures. */

const LEAGUES = ['great', 'ultra', 'master'];
const SET_SIZE = 5;

function clampInt(n, lo, hi, fallback) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(hi, Math.max(lo, Math.trunc(v)));
}

function normalizeSet(raw = {}) {
  const now = Date.now();
  const results = Array.isArray(raw.results) ? raw.results.slice(0, SET_SIZE) : [];
  const filled = [];
  for (let i = 0; i < SET_SIZE; i++) filled.push(results[i] === 1 ? 1 : 0);
  const league = LEAGUES.includes(raw.league) ? raw.league : 'great';
  return {
    id: String(raw.id || 'set_' + now + '_' + Math.random().toString(36).slice(2, 7)),
    date: typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)
      ? raw.date : new Date(now).toISOString().slice(0, 10),
    league,
    rating: clampInt(raw.rating, 0, 9999, 0),
    teamId: raw.teamId ? String(raw.teamId) : '',
    results: filled,
    notes: String(raw.notes || '').slice(0, 500),
    created: Number(raw.created) || now,
    updated: Number(raw.updated) || now,
  };
}

function normalizeTeam(raw = {}) {
  const now = Date.now();
  const clean = s => String(s || '').trim().slice(0, 40);
  return {
    id: String(raw.id || 'team_' + now + '_' + Math.random().toString(36).slice(2, 7)),
    name: clean(raw.name) || 'Untitled team',
    lead: clean(raw.lead),
    second: clean(raw.second),
    third: clean(raw.third),
    notes: String(raw.notes || '').slice(0, 500),
    created: Number(raw.created) || now,
    updated: Number(raw.updated) || now,
  };
}

function addSet(state, set) {
  const s = normalizeSet(set);
  return { ...state, sets: [...state.sets, s] };
}

function addTeam(state, team) {
  const t = normalizeTeam(team);
  return { ...state, teams: [...state.teams, t] };
}

function setStats(set) {
  const wins = set.results.reduce((a, r) => a + (r === 1 ? 1 : 0), 0);
  return { wins, losses: set.results.length - wins, total: set.results.length,
           rate: set.results.length ? wins / set.results.length : 0 };
}

function seasonStats(sets) {
  let wins = 0, total = 0;
  for (const s of sets) { const st = setStats(s); wins += st.wins; total += st.total; }
  const first = sets.length ? sets[0].rating : 0;
  const last = sets.length ? sets[sets.length - 1].rating : 0;
  return { sets: sets.length, wins, losses: total - wins, total,
           rate: total ? wins / total : 0, ratingStart: first, ratingNow: last,
           ratingDelta: last - first };
}

function ratingSeries(sets) {
  return [...sets]
    .sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created)
    .map(s => ({ d: s.date, r: s.rating }));
}

function teamStats(sets, teams) {
  const byId = new Map(teams.map(t => [t.id, t]));
  const acc = new Map();
  for (const s of sets) {
    const key = s.teamId || '(no team)';
    if (!acc.has(key)) acc.set(key, { teamId: key, name: byId.get(key)?.name || '(no team)',
                                       sets: 0, wins: 0, total: 0 });
    const row = acc.get(key);
    const st = setStats(s);
    row.sets += 1; row.wins += st.wins; row.total += st.total;
  }
  return [...acc.values()]
    .map(r => ({ ...r, losses: r.total - r.wins, rate: r.total ? r.wins / r.total : 0 }))
    .sort((a, b) => b.rate - a.rate || b.total - a.total);
}

function streak(sets) {
  if (!sets.length) return { type: 'none', length: 0 };
  const ordered = [...sets].sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);
  const last = ordered[ordered.length - 1];
  const won = setStats(last).wins >= 3;   // a set is "won" at 3+ wins
  let length = 0;
  for (let i = ordered.length - 1; i >= 0; i--) {
    if ((setStats(ordered[i]).wins >= 3) === won) length++; else break;
  }
  return { type: won ? 'set-win' : 'set-loss', length };
}

function exportJSON(state) {
  return JSON.stringify({ v: 1, sets: state.sets, teams: state.teams }, null, 2);
}

function importJSON(text) {
  const raw = JSON.parse(text);
  if (!raw || typeof raw !== 'object') throw new Error('not an object');
  return {
    sets: (Array.isArray(raw.sets) ? raw.sets : []).map(normalizeSet),
    teams: (Array.isArray(raw.teams) ? raw.teams : []).map(normalizeTeam),
  };
}

module.exports = { LEAGUES, SET_SIZE, normalizeSet, normalizeTeam, addSet, addTeam,
                   setStats, seasonStats, ratingSeries, teamStats, streak,
                   exportJSON, importJSON };
