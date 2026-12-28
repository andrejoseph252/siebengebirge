// The timetable in data/times.json (written by tools/timetable.py): departures at a stop, and rides between stops with changes.
// Pure functions, tested in test/. Times are minutes after midnight in German time; a trip after midnight belongs to the evening before.
import { dist } from './geo.js';

const DAY = 1440, CHANGE = 3, FOOT = 450; // minutes to change at a stop, metres to walk between two stops
const between = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);

/** places maps the id of a stop to where it is, for changes that need a short walk. */
export function makeTimes(file, places) {
  const index = new Map(file.stops.map((id, i) => [id, i])), bits = file.days.map(d => Uint8Array.from(atob(d), c => c.charCodeAt(0)));
  const runs = (d, n) => n >= 0 && (bits[d][n >> 3] >> (n & 7) & 1) === 1, covers = day => day >= file.from && day <= file.to;
  const foot = file.stops.map((a, i) => file.stops.flatMap((b, j) => { const m = i !== j && places.get(a) && places.get(b) ? dist(places.get(a), places.get(b)) : 1e9; return m < FOOT ? [[j, Math.ceil(m * 1.3 / 75)]] : []; }));

  /** Every trip of a day as { line, kind, head, ends, s stops, t minutes }, with those still under way from the evening before. */
  const kept = new Map();
  function trips(day) {
    let all = kept.get(day); if (all) return all; all = []; const n = between(file.from, day);
    for (const [l, h, ends, stops, starts] of file.trips) {
      const s = stops.filter((_, i) => i % 2 === 0), off = stops.filter((_, i) => i % 2), [line, kind] = file.lines[l], head = file.heads[h];
      for (let i = 0; i < starts.length; i += 2) {
        if (runs(starts[i + 1], n)) all.push({ line, kind, head, ends, s, t: off.map(o => o + starts[i]) });
        if (starts[i] + off.at(-1) >= DAY && runs(starts[i + 1], n - 1)) all.push({ line, kind, head, ends, s, t: off.map(o => o + starts[i] - DAY) });
      }
    }
    kept.set(day, all); if (kept.size > 4) kept.delete(kept.keys().next().value); return all;
  }

  /** What leaves a stop on a day from a time on, in order. */
  function departures(id, day, after = 0) {
    const k = index.get(id), out = [], seen = new Set(); if (k == null || !covers(day)) return out;
    for (const t of trips(day)) t.s.forEach((s, i) => {
      if (s !== k || t.t[i] < after || (t.ends && i === t.s.length - 1)) return;
      const key = `${t.t[i]}|${t.line}|${t.head}`; if (!seen.has(key)) { seen.add(key); out.push({ at: t.t[i], line: t.line, kind: t.kind, head: t.head }); }
    });
    return out.sort((a, b) => a.at - b.at);
  }

  /** Earliest arrival with one ride, two rides, and so on; the best one weighs a change like ten minutes. */
  function search(all, from, to, start) {
    let last = new Map([[from, { t: start }]]); const best = new Map(last), ends = [];
    const walkOn = (now, first) => { for (const [s, l] of [...now]) if (!l.foot) for (const [o, m] of foot[s]) { const t = l.t + m; if (t < (best.get(o)?.t ?? Infinity)) { const v = { t, foot: s, min: m, from: l, first }; now.set(o, v); best.set(o, v); } } };
    walkOn(last, true);
    for (let round = 0; round < 4 && last.size; round++) {
      const now = new Map();
      for (const trip of all) {
        let on = -1, by = null;
        for (let i = 0; i < trip.s.length; i++) {
          const s = trip.s[i], t = trip.t[i];
          if (on >= 0 && t < (best.get(s)?.t ?? Infinity)) { const v = { t, trip, on, off: i, from: by }; now.set(s, v); best.set(s, v); }
          const l = last.get(s); if (l && (on < 0 || (by.foot && !l.foot)) && l.t + (round && !l.foot ? CHANGE : 0) <= t) { on = i; by = l; } // rather change where you stand than walk to another stop
        }
      }
      walkOn(now); if (now.has(to)) ends.push({ l: now.get(to), cost: now.get(to).t + round * 10 }); last = now;
    }
    return ends.sort((a, b) => a.cost - b.cost)[0]?.l;
  }
  const turned = new Map(); // the same day run backwards, to find the latest way of arriving on time
  function backwards(day) {
    let all = turned.get(day); if (!all) { all = trips(day).map(t => ({ of: t, s: [...t.s].reverse(), t: t.t.map(x => -x).reverse() })); turned.set(day, all); if (turned.size > 2) turned.delete(turned.keys().next().value); } return all;
  }
  const id = i => file.stops[i];
  /** A ride from one stop to another: leaving at a time or later (after), or arriving by one (by). Legs are rides or short walks; null when there is none. */
  const known = new Map(); // a screen asks for the same few rides each time it is drawn
  function ride(a, b, day, o) { const k = [a, b, day, o.after, o.by, o.least].join(); if (!known.has(k)) { if (known.size > 200) known.clear(); known.set(k, find(a, b, day, o)); } return known.get(k); }
  function find(a, b, day, { after, by, least }) {
    const from = index.get(a), to = index.get(b); if (from == null || to == null || from === to || !covers(day)) return null;
    const legs = [];
    if (by == null) {
      for (let l = search(trips(day), from, to, after); l?.from; l = l.from) legs.unshift(l.trip ? { line: l.trip.line, kind: l.trip.kind, head: l.trip.head, from: id(l.trip.s[l.on]), to: id(l.trip.s[l.off]), at: l.trip.t[l.on], end: l.trip.t[l.off] } : { walk: l.min, from: id(l.foot), to: null });
      legs.forEach((g, i) => { if (g.walk) { g.to = legs[i + 1]?.from ?? b; g.at = legs[i - 1]?.end ?? legs[i + 1].at - g.walk; g.end = g.at + g.walk; } });
    } else {
      for (let l = search(backwards(day), to, from, -by); l?.from; l = l.from) if (l.trip) { const t = l.trip.of, n = t.s.length - 1; legs.push({ line: t.line, kind: t.kind, head: t.head, from: id(t.s[n - l.off]), to: id(t.s[n - l.on]), at: t.t[n - l.off], end: t.t[n - l.on] }); } else legs.push({ walk: l.min, to: id(l.foot), from: null });
      legs.forEach((g, i) => { if (g.walk) { g.from = legs[i - 1]?.to ?? a; g.at = legs[i - 1]?.end ?? legs[i + 1].at - g.walk; g.end = g.at + g.walk; } });
    }
    if (by == null && legs.some(g => g.line)) return ride(a, b, day, { by: legs.at(-1).end, least: after }); // the same arrival, without leaving earlier than needed
    return legs.some(g => g.line) && legs[0].at >= (least ?? 0) ? { legs, at: legs[0].at, end: legs.at(-1).end, changes: legs.filter(g => g.line).length - 1 } : null;
  }
  return { from: file.from, to: file.to, made: file.made, hubs: file.hubs, has: id => index.has(id), covers, departures, ride };
}
