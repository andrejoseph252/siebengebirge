// Directions: where to turn on a line, worked out from the forks and crossings it passes. No DOM access.
import { cumulative, pointAt, nearestOnLine, slice, dist, KX, KY } from './geo.js';

const KIND = ['road', 'track', 'path', 'steps'], CELL = .001;
const heading = (a, b) => (Math.atan2((b[0] - a[0]) * KX, (b[1] - a[1]) * KY) * 180 / Math.PI + 360) % 360;
/** From one heading to another: negative is left, positive is right. */
const bend = (a, b) => (b - a + 540) % 360 - 180;
const KEYS = p => `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`;

/** The file data/junctions.json as a grid that finds the junctions near a point. */
export function readJunctions({ names, nodes }) {
  const grid = new Map();
  for (const n of nodes) {
    const arms = []; for (let i = 2; i < n.length; i += 3) arms.push({ b: n[i], kind: KIND[n[i + 1]], name: names[n[i + 2]] || '' });
    const o = { p: [n[0], n[1]], arms }, k = KEYS(o.p); if (grid.has(k)) grid.get(k).push(o); else grid.set(k, [o]);
  }
  return grid;
}

/** Every junction the line goes through, in walking order. A place passed twice comes up twice. */
function passed(pts, cum, grid, reach) {
  const L = cum.at(-1), out = [], open = new Map(), done = o => { open.delete(o.n); out.push(o); };
  for (let d = 0; d <= L; d += 6) {
    const p = pointAt(pts, cum, d), x = Math.floor(p[0] / CELL), y = Math.floor(p[1] / CELL);
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const n of grid.get(`${x + i},${y + j}`) || []) {
      const q = dist(n.p, p); if (q > reach) continue; const o = open.get(n);
      if (!o) open.set(n, { n, at: d, d: q, seen: d }); else { o.seen = d; if (q < o.d) { o.d = q; o.at = d; } }
    }
    for (const o of [...open.values()]) if (d - o.seen > 30) done(o);
  }
  [...open.values()].forEach(done); return out.sort((a, b) => a.at - b.at);
}

/**
 * The turns on a line: { at: metres along, p, turn: degrees, go: left, right, keep-left, keep-right or back, kind, name, still: the way keeps its name }.
 * A turn is only named where there is a choice: a bend without a junction needs no directions.
 */
export function directions(pts, grid) {
  const cum = cumulative(pts), L = cum.at(-1), all = passed(pts, cum, grid, 16), out = [];
  const way = (a, b) => heading(pointAt(pts, cum, Math.max(0, a)), pointAt(pts, cum, Math.min(L, b)));
  for (let i = 0; i < all.length; i++) {
    // Junctions a few steps apart are one decision for a walker.
    let j = i; while (all[j + 1] && all[j + 1].at - all[j].at < 22 && all[j + 1].at - all[i].at < 45) j++;
    const a = all[i].at, b = all[j].at, group = all.slice(i, j + 1), at = group.reduce((m, g) => g.d < m.d ? g : m).at; i = j;
    if (a < 12 || b > L - 12) continue;
    const from = way(a - 26, a - 5), to = way(b + 5, b + 26), turn = bend(from, to), size = Math.abs(turn);
    // The ways out, seen from the direction of arrival. Ours is the one that fits the line best.
    const arms = group.flatMap(g => g.n.arms).map(m => ({ ...m, t: bend(from, m.b), off: Math.abs(bend(to, m.b)) })).sort((x, y) => x.off - y.off), own = arms[0]; if (own.off > 60) continue;
    const rest = arms.filter(m => m.off > 28 && Math.abs(m.t) < 150);
    let go = null;
    if (size > 150) go = 'back'; else if (size > 42) go = turn < 0 ? 'left' : 'right';
    else { const rival = rest.filter(m => Math.abs(m.t) < 40 && Math.abs(m.t) < size + 22).sort((x, y) => Math.abs(x.t) - Math.abs(y.t))[0]; if (rival && (size > 14 || Math.abs(rival.t) < 24)) go = turn < rival.t ? 'keep-left' : 'keep-right'; }
    if (!go || (go !== 'back' && !rest.length)) continue;
    const still = !!own.name && arms.some(m => m !== own && m.name === own.name && Math.abs(m.t) > 130);
    if (still && go !== 'back' && !rest.some(m => Math.abs(m.t) < size && Math.abs(m.t) < 60)) continue; // the street bends and nothing leads straight on
    const last = out.at(-1); if (last && at - last.at < 18) continue;
    out.push({ at, p: pointAt(pts, cum, at), turn, go, kind: own.kind, name: own.name, still });
  }
  // A way up to a top and back down the same path turns around where there may be no junction at all.
  for (let d = 40, was = -99; d < L - 40; d += 8) if (d - was > 60 && Math.abs(bend(way(d - 30, d), way(d, d + 30))) > 158 && dist(pointAt(pts, cum, d - 30), pointAt(pts, cum, d + 30)) < 12) {
    was = d; const near = out.findIndex(t => Math.abs(t.at - d) < 40), t = { at: d, p: pointAt(pts, cum, d), turn: 180, go: 'back', kind: 'path', name: '', still: false }; near < 0 ? out.push(t) : out.splice(near, 1, t);
  }
  return out.sort((a, b) => a.at - b.at);
}

const SAY = { left: 'Left', right: 'Right', 'keep-left': 'Keep left', 'keep-right': 'Keep right' };
/** "Left onto Eselsweg", "Keep right on the path". */
export const sayTurn = t => t.go === 'back' ? 'Turn around, back the same way' : t.still ? `${SAY[t.go]}, still on ${t.name}` : `${SAY[t.go]} ${/^keep/.test(t.go) ? 'on' : 'onto'} ${t.name || (t.kind === 'steps' ? 'the steps' : `the ${t.kind}`)}`;
const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** The compass word for the way from one place to another. */
export const towards = (a, b) => POINTS[Math.round(heading(a, b) / 45) % 8];

/** The walk cut at the places it passes: from each one to the next, with the climb and the turns between them. */
export function stages(len, places, turns) {
  const cuts = [{ at: 0 }, ...places, { at: len, end: true }];
  return cuts.slice(0, -1).map((c, i) => ({ from: c, to: cuts[i + 1], len: cuts[i + 1].at - c.at, turns: turns.filter(t => t.at >= c.at && t.at < cuts[i + 1].at) }));
}
