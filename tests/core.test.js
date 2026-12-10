/* Core tests for the GBL tracker. Plain node, no dependencies. */
const assert = require('assert');
const c = require('./core.js');

let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name); }
}
const section = s => console.log('== ' + s + ' ==');

section('normalizeSet');
{
  const s = c.normalizeSet({ league: 'ultra', rating: 1875, results: [1, 0, 1, 1, 0], notes: 'x'.repeat(900) });
  ok(s.league === 'ultra', 'keeps a valid league');
  ok(s.rating === 1875, 'keeps rating');
  ok(s.results.length === 5, 'always five results');
  ok(s.results.join('') === '10110', 'results preserved');
  ok(s.notes.length === 500, 'notes clamped to 500');
  ok(/^\d{4}-\d{2}-\d{2}$/.test(s.date), 'date defaults to today ISO');

  const bad = c.normalizeSet({ league: 'nonsense', rating: 'abc', results: [1, 1] });
  ok(bad.league === 'great', 'unknown league falls back to great');
  ok(bad.rating === 0, 'non-numeric rating becomes 0');
  ok(bad.results.length === 5 && bad.results[2] === 0, 'short results padded with losses');

  ok(c.normalizeSet({ rating: 99999 }).rating === 9999, 'rating clamped high');
  ok(c.normalizeSet({ rating: -50 }).rating === 0, 'rating clamped low');
  ok(c.normalizeSet({ results: [1, 1, 1, 1, 1, 1, 1] }).results.length === 5, 'extra results dropped');
  ok(c.normalizeSet({ results: [2, 'x', null] }).results.join('') === '00000', 'junk results become losses (padded to five)');
  ok(c.normalizeSet({}).id.startsWith('set_'), 'id generated when missing');
}

section('normalizeTeam');
{
  const t = c.normalizeTeam({ name: '  ABB  ', lead: 'Azumarill', second: 'Medicham', third: 'Lickitung' });
  ok(t.name === 'ABB', 'name trimmed');
  ok(t.lead === 'Azumarill' && t.third === 'Lickitung', 'members kept');
  ok(c.normalizeTeam({}).name === 'Untitled team', 'blank name gets a default');
  ok(c.normalizeTeam({ name: 'z'.repeat(80) }).name.length === 40, 'name clamped to 40');
}

section('addSet / addTeam are pure');
{
  const s0 = { sets: [], teams: [] };
  const s1 = c.addSet(s0, { rating: 1500 });
  ok(s0.sets.length === 0, 'original state untouched');
  ok(s1.sets.length === 1, 'new state has the set');
  const s2 = c.addTeam(s1, { name: 'ABB' });
  ok(s1.teams.length === 0 && s2.teams.length === 1, 'team append is also pure');
}

section('setStats');
{
  ok(JSON.stringify(c.setStats({ results: [1,1,1,0,0] })) ===
     JSON.stringify({ wins: 3, losses: 2, total: 5, rate: 0.6 }), '3-2 set');
  ok(c.setStats({ results: [1,1,1,1,1] }).rate === 1, '5-0 is 100%');
  ok(c.setStats({ results: [0,0,0,0,0] }).wins === 0, '0-5 has no wins');
}

section('seasonStats');
{
  const sets = [
    c.normalizeSet({ date: '2026-12-01', rating: 1500, results: [1,1,1,0,0] }),
    c.normalizeSet({ date: '2026-12-02', rating: 1560, results: [1,1,1,1,1] }),
  ];
  const st = c.seasonStats(sets);
  ok(st.sets === 2 && st.wins === 8 && st.losses === 2, 'totals add up');
  ok(Math.abs(st.rate - 0.8) < 1e-9, 'win rate across sets');
  ok(st.ratingStart === 1500 && st.ratingNow === 1560 && st.ratingDelta === 60, 'rating delta');
  const empty = c.seasonStats([]);
  ok(empty.total === 0 && empty.rate === 0 && empty.ratingDelta === 0, 'empty season is safe');
}

section('ratingSeries');
{
  const sets = [
    c.normalizeSet({ date: '2026-12-03', rating: 1600 }),
    c.normalizeSet({ date: '2026-12-01', rating: 1500 }),
    c.normalizeSet({ date: '2026-12-02', rating: 1550 }),
  ];
  const ser = c.ratingSeries(sets);
  ok(ser.map(p => p.r).join(',') === '1500,1550,1600', 'sorted by date ascending');
}

section('teamStats');
{
  const teams = [c.normalizeTeam({ id: 't1', name: 'ABB' }), c.normalizeTeam({ id: 't2', name: 'APA' })];
  const sets = [
    c.normalizeSet({ teamId: 't1', results: [1,1,1,1,1] }),
    c.normalizeSet({ teamId: 't1', results: [1,1,1,0,0] }),
    c.normalizeSet({ teamId: 't2', results: [0,0,1,0,0] }),
    c.normalizeSet({ results: [1,0,0,0,0] }),           // no team
  ];
  const rows = c.teamStats(sets, teams);
  ok(rows[0].name === 'ABB' && rows[0].rate === 0.8, 'best team first');
  ok(rows[1].name === 'APA' && rows[1].rate === 0.2, 'second team');
  ok(rows.some(r => r.name === '(no team)'), 'untagged sets are grouped');
  ok(rows.every((r, i) => i === 0 || rows[i-1].rate >= r.rate), 'sorted by win rate desc');
}

section('streak');
{
  const win = r => c.normalizeSet({ date: '2026-12-0' + r, results: [1,1,1,1,1] });
  const loss = r => c.normalizeSet({ date: '2026-12-0' + r, results: [0,0,0,0,0] });
  ok(c.streak([]).type === 'none', 'no sets, no streak');
  const s = c.streak([win(1), win(2), loss(3), win(4), win(5), win(6)]);
  ok(s.type === 'set-win' && s.length === 3, 'counts the trailing run');
  const l = c.streak([win(1), loss(2), loss(3)]);
  ok(l.type === 'set-loss' && l.length === 2, 'loss streak too');
  const three = c.streak([c.normalizeSet({ date: '2026-12-01', results: [1,1,1,0,0] })]);
  ok(three.type === 'set-win', '3-2 counts as a set win');
}

section('export / import round-trip');
{
  let state = { sets: [], teams: [] };
  state = c.addTeam(state, { id: 't1', name: 'ABB', lead: 'Azumarill' });
  state = c.addSet(state, { date: '2026-12-01', rating: 1520, teamId: 't1', results: [1,1,0,1,0] });
  const text = c.exportJSON(state);
  const back = c.importJSON(text);
  ok(back.sets.length === 1 && back.teams.length === 1, 'counts survive');
  ok(back.sets[0].rating === 1520 && back.sets[0].results.join('') === '11010', 'set fields survive');
  ok(back.teams[0].name === 'ABB', 'team survives');
  ok(JSON.parse(text).v === 1, 'export is versioned');
  ok(c.importJSON('{"sets":"nope"}').sets.length === 0, 'bad shapes import as empty');
  let threw = false; try { c.importJSON('not json'); } catch (e) { threw = true; }
  ok(threw, 'invalid JSON throws');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
