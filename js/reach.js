// How far one gets from a stop in a given time, there and back, on every permitted path. Pure functions, tested in test/.
import { climb, cumulative, dist, pointAt, profile, slice, walkingMinutes } from './geo.js';
import { buildNetwork, Heap, legsToLine, snap } from './net.js';

const STEP = 25, HALL = 40; // heights are read this often along a path, and lines on the map get a time at least this often, in metres
const STREET = 'street';
/** The permitted paths together with the streets that lead to them (data/streets.json). A path is cut where a street joins it. */
export function withStreets(net, { lines, gates, stops }) {
  const cuts = new Map(), moved = new Map(), key = p => p.join();
  for (const g of gates) {
    const s = snap(net, g, 25); if (!s) continue; const e = net.edges[s.e], c = cuts.get(s.e) || []; cuts.set(s.e, c);
    let at = s.at < 4 ? 0 : s.at > e.len - 4 ? e.len : s.at, was = c.find(x => Math.abs(x.at - at) < 4); if (!was) c.push(was = { at, p: at === 0 ? e.pts[0] : at === e.len ? e.pts.at(-1) : s.p.map(v => +v.toFixed(5)) }); moved.set(key(g), was.p);
  }
  const all = [], names = [];
  for (const e of net.edges) {
    const c = [{ at: 0, p: e.pts[0] }, ...(cuts.get(e.i) || []).filter(x => x.at > 0 && x.at < e.len).sort((a, b) => a.at - b.at), { at: e.len, p: e.pts.at(-1) }];
    for (let i = 1; i < c.length; i++) { const l = slice(e.pts, e.cum, c[i - 1].at, c[i].at); l[0] = c[i - 1].p; l[l.length - 1] = c[i].p; all.push(l); names.push(e.id); }
  }
  const to = p => moved.get(key(p)) || p; for (const l of lines) { all.push([to(l[0]), ...l.slice(1, -1), to(l.at(-1))]); names.push(STREET); }
  const G = buildNetwork(all, names), where = new Map(G.nodes.map((n, i) => [n.p.map(v => v.toFixed(5)).join(), i]));
  G.start = id => { const i = stops[id] && where.get(to(stops[id]).map(v => v.toFixed(5)).join()); if (i === undefined) return null; const e = G.edges[G.nodes[i].out[0]]; return { e: e.i, at: e.a === i ? 0 : e.len, p: G.nodes[i].p }; };
  return G;
}
export const isPath = e => e.id !== STREET;

/** Heights along a line as running sums of climb and descent, so that any part of it can be timed in either direction. */
export function slopes(pts, dem) {
  const { len, z } = profile(pts, dem, STEP), n = z.length, up = new Float64Array(n), down = new Float64Array(n);
  for (let i = 1; i < n; i++) { const d = z[i] - z[i - 1]; up[i] = up[i - 1] + Math.max(0, d); down[i] = down[i - 1] + Math.max(0, -d); }
  // Small bumps do not count as climbs, as on the route pages. The threshold is lower here, because pieces of path are shorter than routes; this brings the times closest to those of the route pages. What one gains or loses overall always counts.
  const net = z[n - 1] - z[0], c = climb(z, 1.5), u = Math.max(c.up, net, 0), v = u - net, a = up[n - 1] ? u / up[n - 1] : 0, b = down[n - 1] ? v / down[n - 1] : 0;
  for (let i = 0; i < n; i++) { up[i] *= a; down[i] *= b; }
  const read = (s, d) => { const x = Math.max(0, Math.min(n - 1, d / len * (n - 1))), i = Math.min(n - 2, Math.floor(x)); return s[i] + (s[i + 1] - s[i]) * (x - i); };
  return { len, up: d => read(up, d), down: d => read(down, d) };
}
/** A way so far is its length, climb and descent: the time comes from the sums, as for any route in the app. */
const NONE = [0, 0, 0], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], time = w => walkingMinutes(...w);
/** From one place on a line to another, in walking direction. */
const part = (s, a, b) => { const u = s.up(b) - s.up(a), v = s.down(b) - s.down(a); return b >= a ? [b - a, u, v] : [a - b, -v, -u]; };
const flip = ([l, u, d]) => [l, d, u];

/** Quickest ways from a place to every junction, or with `home` from every junction to the place. slow(e) makes a segment count for more than it takes. */
function spread(net, S, from, before, blocked, home, slow = () => 1) {
  const n = net.nodes.length, D = new Float64Array(n).fill(Infinity), way = new Array(n), via = new Int32Array(n).fill(-1), prev = new Int32Array(n).fill(-1), h = new Heap(), dir = home ? flip : w => w;
  const offer = (v, i, u, d, w0, w) => { const t = add(w0, w), nd = d + (time(t) - time(w0)) * slow(net.edges[i]); if (nd < D[v] - 1e-9) { D[v] = nd; way[v] = t; via[v] = i; prev[v] = u; h.push(nd, v); } };
  const e0 = net.edges[from.e], d0 = time(before); offer(e0.a, e0.i, -1, d0, before, dir(part(S[e0.i], from.at, 0))); offer(e0.b, e0.i, -1, d0, before, dir(part(S[e0.i], from.at, e0.len)));
  while (h.a.length) {
    const [d, u] = h.pop(); if (d > D[u]) continue;
    for (const i of net.nodes[u].out) { const e = net.edges[i]; if (blocked.has(e.id)) continue; const fwd = e.a === u; offer(fwd ? e.b : e.a, i, u, d, way[u], dir(fwd ? part(S[i], 0, e.len) : part(S[i], e.len, 0))); }
  }
  return { way, via, prev, from, before, dir };
}
/** The quickest way from a spread's origin to a place: [{ end, way }], end being the junction it comes in by, or -1 along the first segment itself. */
function ends(net, S, t, e, at) {
  const out = [], s = S[e.i]; if (t.from.e === e.i) out.push({ end: -1, d0: t.from.at, way: add(t.before, t.dir(part(s, t.from.at, at))) });
  if (t.way[e.a]) out.push({ end: e.a, d0: 0, way: add(t.way[e.a], t.dir(part(s, 0, at))) }); if (t.way[e.b]) out.push({ end: e.b, d0: e.len, way: add(t.way[e.b], t.dir(part(s, e.len, at))) });
  return out;
}
const quickest = l => l.reduce((a, b) => !a || time(b.way) < time(a.way) ? b : a, null);
/** The segments from a spread's origin to a place, in walking order. */
function trail(net, t, to, { end, d0 }) {
  const out = [{ e: to.e, d0, d1: to.at }]; let u = end;
  while (u >= 0) {
    const g = net.edges[t.via[u]], v = t.prev[u];
    if (v >= 0) { const fwd = g.a === v && g.b === u; out.push({ e: g.i, d0: fwd ? 0 : g.len, d1: fwd ? g.len : 0 }); } else { const f = t.from.at; out.push({ e: g.i, d0: f, d1: g.a === g.b ? (f < g.len - f ? 0 : g.len) : u === g.a ? 0 : g.len }); }
    u = v;
  }
  return out.reverse().filter(l => Math.abs(l.d1 - l.d0) > .01);
}
const turned = ls => ls.map(l => ({ e: l.e, d0: l.d1, d1: l.d0 })).reverse();

/** Everything one can reach from a stop. access is the line from the stop to the paths, at the place on the network where it joins them. */
export function reachFrom(net, dem, access, at, blocked = new Set()) {
  const S = net.slopes ||= net.edges.map(e => slopes(e.pts, dem)), join = [...access, at.p], ways = dist(access.at(-1), at.p) > 1 ? join : access, A = slopes(ways, dem), first = part(A, 0, A.len);
  const out = spread(net, S, at, first, blocked, false), home = spread(net, S, at, flip(first), blocked, true), open = e => out.way[e.a] && !blocked.has(e.id);
  /** The quickest way there and the quickest way back, in minutes, for a place on the network. */
  const trip = to => { const e = net.edges[to.e]; if (!open(e)) return null; const a = quickest(ends(net, S, out, e, to.at)), b = quickest(ends(net, S, home, e, to.at)); return { a, b, there: time(a.way), back: time(b.way), all: time(add(a.way, b.way)), len: a.way[0] + b.way[0] }; };
  // Lines for the map: each stretch with the minutes it takes to be at its two ends and home again.
  const lines = [], put = (pts, t, path) => { for (let i = 1; i < pts.length; i++) lines.push([pts[i - 1], pts[i], t[i - 1], t[i], path]); };
  const dense = (pts, cum) => { const d = []; for (let i = 0; i < pts.length; i++) { d.push(cum[i]); const g = i + 1 < pts.length ? cum[i + 1] - cum[i] : 0; for (let k = 1, n = Math.ceil(g / HALL); k < n; k++) d.push(cum[i] + g * k / n); } return d; };
  { const cum = cumulative(ways), d = dense(ways, cum); put(d.map(x => pointAt(ways, cum, x)), d.map(x => { const p = part(A, 0, x); return time(add(p, flip(p))); }), false); }
  const bits = [];
  for (const e of net.edges) { if (!open(e)) continue; const d = dense(e.pts, e.cum), t = d.map(x => trip({ e: e.i, at: x }).all); put(d.map(x => pointAt(e.pts, e.cum, x)), t, isPath(e)); if (isPath(e)) for (let i = 1; i < d.length; i++) bits.push([Math.max(t[i], t[i - 1]), d[i] - d[i - 1]]); }
  /** The quickest walk to a place and back, and longer ones that repeat less and less of it. */
  const homeward = to => {
    const q = trip(to); if (!q) return null; const go = trail(net, out, to, q.a), used = new Set(go.map(l => l.e)), all = [], put = (back, way) => all.push({ way, back, min: time(way), len: way[0], again: shared(net, back, used), there: q.there }); put(turned(trail(net, home, to, q.b)), add(q.a.way, q.b.way));
    for (const more of [1.5, 2.5, 5]) {
      const t = spread(net, S, to, NONE, blocked, false, e => (used.has(e.i) ? more : 1) * (isPath(e) ? 1 : 1.4) /* rather on a path than along a street */), b = quickest(ends(net, S, t, net.edges[at.e], at.at)); if (!b) break;
      const l = trail(net, t, at, b); if (shared(net, l, used) < all.at(-1).again * .8) put(l, add(add(q.a.way, b.way), flip(first)));
    }
    return all.sort((a, b) => a.min - b.min).map(({ way, back, ...w }) => ({ ...w, pts: [...ways, ...legsToLine(net, go).slice(1), ...legsToLine(net, back).slice(1), ...[...ways].reverse().slice(1)] }));
  };
  let known = null; bits.sort((a, b) => a[0] - b[0]); let sum = 0; for (const b of bits) b[1] = sum += b[1];
  return {
    lines, trip, max: bits.at(-1)?.[0] ?? 0,
    /** Metres of path within reach of a walk of so many minutes. */
    metres(min) { let lo = 0, hi = bits.length; while (lo < hi) { const m = (lo + hi) >> 1; if (bits[m][0] <= min) lo = m + 1; else hi = m; } return lo ? bits[lo - 1][1] : 0; },
    /** A walk to a place and back. If the time allows, it comes home on other paths than it went out on. */
    walk(to, min) {
      if (known?.to.e !== to.e || known.to.at !== to.at) known = { to, all: homeward(to) }; const l = known.all; return l && (l.findLast(w => w.min <= min) || l[0]);
    },
  };
}
const shared = (net, ls, used) => ls.reduce((s, l) => s + (used.has(l.e) ? Math.abs(l.d1 - l.d0) : 0), 0);
