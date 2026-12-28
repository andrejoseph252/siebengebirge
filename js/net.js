// The permitted path network: coverage, routing and loop suggestions. Pure functions, tested in test/.
import { bounds, cumulative, dist, nearestOnLine, resample, slice, KX, KY } from './geo.js';

const key = p => p[0].toFixed(5) + ',' + p[1].toFixed(5);

/** Cut lines wherever they share an end point; each input line is one segment between junctions. names are their lasting ids. */
export function buildNetwork(lines, names) {
  const nodes = [], byKey = new Map(), edges = [], ids = new Map();
  const node = p => { const k = key(p); if (!byKey.has(k)) { byKey.set(k, nodes.length); nodes.push({ p, out: [] }); } return byKey.get(k); };
  for (const [i, pts] of lines.entries()) {
    const cum = cumulative(pts), len = cum[cum.length - 1]; if (len < 1) continue;
    const a = node(pts[0]), b = node(pts[pts.length - 1]);
    let id = [key(pts[0]), key(pts[pts.length - 1]), Math.round(len)].join('|');
    const n = ids.get(id) || 0; ids.set(id, n + 1); if (n) id += '#' + n;
    const e = { i: edges.length, id: names?.[i] ?? id, a, b, pts, cum, len, box: bounds(pts).flat() };
    edges.push(e); nodes[a].out.push(e.i); if (b !== a) nodes[b].out.push(e.i);
  }
  // connected parts, so start points can avoid small islands
  const part = new Int32Array(nodes.length).fill(-1), size = [];
  nodes.forEach((_, s) => {
    if (part[s] >= 0) return; const c = size.length; size.push(0); const st = [s]; part[s] = c;
    while (st.length) { const u = st.pop(); for (const i of nodes[u].out) { const e = edges[i], v = e.a === u ? e.b : e.a; size[c] += e.len / 2; if (part[v] < 0) { part[v] = c; st.push(v); } } }
  });
  const main = size.indexOf(Math.max(...size));
  return { nodes, edges, part, main, total: edges.reduce((s, e) => s + e.len, 0), grid: lineGrid(edges) };
}

const C = 200, EVERY = 50; // grid cell, and how far apart lines are entered in it, in metres
const cell = p => [Math.floor(p[0] * KX / C), Math.floor(p[1] * KY / C)], at = (x, y) => x * 1e5 + y;
function lineGrid(edges) {
  const g = new Map();
  for (const e of edges) for (const p of resample(e.pts, EVERY)) { const [x, y] = cell(p), k = at(x, y); let s = g.get(k); if (!s) g.set(k, s = new Set()); s.add(e.i); }
  return g;
}
/** Nearest place on the network, or null when it is further than `max` metres. */
export function snap(net, p, max = 400, ok = () => true) {
  const [x, y] = cell(p), r = Math.ceil((max + EVERY) / C), seen = new Set(); let best = null;
  for (let i = x - r; i <= x + r; i++) for (let j = y - r; j <= y + r; j++) for (const k of net.grid.get(at(i, j)) || []) {
    if (seen.has(k)) continue; seen.add(k); const e = net.edges[k]; if (!ok(e)) continue;
    const [w, s, o, u] = e.box, far = best ? best.d : max; if ((w - p[0]) * KX > far || (p[0] - o) * KX > far || (s - p[1]) * KY > far || (p[1] - u) * KY > far) continue;
    const n = nearestOnLine(e.pts, e.cum, p); if (n.d <= max && (!best || n.d < best.d)) best = { e: k, at: n.at, d: n.d, p: n.p };
  }
  return best;
}

/** Ids of segments a set of tracks covers: within `tol` metres for at least `share` of the segment. */
export function coverage(net, tracks, tol = 40, share = .8) {
  const g = new Map(), T = tol;
  const ck = (x, y) => x + ':' + y;
  for (const t of tracks) for (const s of t) for (let i = 0; i < s.length; i++) {
    // recorded gaps over 250 m are not walked ground
    const q = i && dist(s[i - 1], s[i]) < 250 ? resample([s[i - 1], s[i]], 10) : [s[i]];
    for (const p of q) { const k = ck(Math.floor(p[0] * KX / T), Math.floor(p[1] * KY / T)); let a = g.get(k); if (!a) g.set(k, a = []); if (a.length < 40) a.push(p); }
  }
  const near = p => {
    const x = Math.floor(p[0] * KX / T), y = Math.floor(p[1] * KY / T);
    for (let i = x - 1; i <= x + 1; i++) for (let j = y - 1; j <= y + 1; j++) for (const q of g.get(ck(i, j)) || []) if (dist(p, q) <= T) return true;
    return false;
  };
  const out = new Set();
  if (g.size) for (const e of net.edges) { const s = resample(e.pts, 10); let n = 0; for (const p of s) if (near(p)) n++; if (n / s.length >= share) out.add(e.id); }
  return out;
}

export class Heap {
  constructor() { this.a = []; }
  push(k, v) { const a = this.a; let i = a.length; a.push([k, v]); while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a, r = a[0], l = a.pop(); if (a.length) { a[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break;[a[i], a[c]] = [a[c], a[i]]; i = c; } } return r; }
}
/** Dijkstra from any place on the network. weight(e) multiplies length; Infinity blocks a segment. */
function tree(net, from, weight) {
  const n = net.nodes.length, D = new Float64Array(n).fill(Infinity), via = new Int32Array(n).fill(-1), prev = new Int32Array(n).fill(-1), h = new Heap();
  const e0 = net.edges[from.e], w0 = weight(e0);
  const seed = (u, d) => { if (d < D[u]) { D[u] = d; via[u] = from.e; h.push(d, u); } };
  if (w0 < Infinity) { seed(e0.a, from.at * w0); seed(e0.b, (e0.len - from.at) * w0); }
  while (h.a.length) {
    const [d, u] = h.pop(); if (d > D[u]) continue;
    for (const i of net.nodes[u].out) { const e = net.edges[i], w = weight(e); if (w === Infinity) continue; const v = e.a === u ? e.b : e.a, nd = d + e.len * w; if (nd < D[v] - 1e-9) { D[v] = nd; via[v] = i; prev[v] = u; h.push(nd, v); } }
  }
  return { D, via, prev, from };
}
/** Legs from the tree's origin to a place: [{ e, d0, d1 }] in walking order, or null. */
function legs(net, t, to, weight) {
  const e = net.edges[to.e], w = weight(e), f = t.from, opt = [];
  if (w === Infinity) return null;
  if (f.e === to.e) opt.push([Math.abs(f.at - to.at) * w, null, 0]);
  opt.push([t.D[e.a] + to.at * w, e.a, 0], [t.D[e.b] + (e.len - to.at) * w, e.b, e.len]);
  opt.sort((a, b) => a[0] - b[0]); const [c, end, side] = opt[0];
  if (c === Infinity) return null;
  if (end === null) return [{ e: to.e, d0: f.at, d1: to.at }];
  const out = [{ e: to.e, d0: side, d1: to.at }]; let u = end;
  while (t.prev[u] >= 0) { const g = net.edges[t.via[u]], v = t.prev[u]; const fwd = g.a === v && g.b === u; out.push({ e: g.i, d0: fwd ? 0 : g.len, d1: fwd ? g.len : 0 }); u = v; }
  const g = net.edges[f.e];
  // for a segment that starts and ends at the same junction, leave by the shorter side
  const endD = g.a === g.b ? (f.at < g.len - f.at ? 0 : g.len) : u === g.a ? 0 : g.len;
  out.push({ e: f.e, d0: f.at, d1: endD });
  return out.reverse().filter(l => Math.abs(l.d1 - l.d0) > .01);
}
export function legsToLine(net, ls) {
  const pts = [];
  for (const l of ls) { const e = net.edges[l.e], s = slice(e.pts, e.cum, l.d0, l.d1); pts.push(...(pts.length ? s.slice(1) : s)); }
  return pts;
}
export const legsLength = ls => ls.reduce((s, l) => s + Math.abs(l.d1 - l.d0), 0);

/** Shortest way through a list of snapped places. blocked is a Set of segment ids. */
export function routeThrough(net, stops, { blocked = new Set(), prefer = null } = {}) {
  const w = e => blocked.has(e.id) ? Infinity : prefer && prefer.has(e.id) ? 1.35 : 1, all = [];
  for (let i = 1; i < stops.length; i++) { const ls = legs(net, tree(net, stops[i - 1], w), stops[i], w); if (!ls) return null; all.push(...ls); }
  return all;
}

function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** How much of a walk is new ground, and how much repeats itself. Metres. */
export function novelty(net, ls, walked) {
  const seen = new Map(); let total = 0, fresh = 0, repeat = 0;
  for (const l of ls) {
    const e = net.edges[l.e], a = Math.min(l.d0, l.d1), b = Math.max(l.d0, l.d1); total += b - a;
    const parts = seen.get(l.e) || []; let dup = 0; for (const [x, y] of parts) dup += Math.max(0, Math.min(b, y) - Math.max(a, x));
    dup = Math.min(dup, b - a); parts.push([a, b]); seen.set(l.e, parts); repeat += dup; if (!walked.has(e.id)) fresh += b - a - dup;
  }
  return { total, fresh, repeat };
}

/** A round walk of about `target` metres from a place, with as much new path as it can find.
 *  treats maps junctions worth visiting, such as summits not climbed yet, to a bonus in metres. */
export function suggestLoop(net, from, target, { walked = new Set(), blocked = new Set(), treats = new Map(), seed = 1, tries = 140 } = {}) {
  const R = rng(seed), base = e => blocked.has(e.id) ? Infinity : walked.has(e.id) ? 1.7 : 1, t0 = tree(net, from, base);
  const plain = tree(net, from, e => blocked.has(e.id) ? Infinity : 1);
  const ring = net.nodes.map((_, i) => i).filter(i => plain.D[i] > target * .15 && plain.D[i] < target * .45 && (net.nodes[i].out.length > 1 || treats.has(i)));
  const sweet = ring.filter(i => treats.has(i)); let best = null;
  for (let k = 0; k < tries && ring.length > 1; k++) {
    const place = i => { const e = net.edges[net.nodes[i].out[0]]; return { e: e.i, at: e.a === i ? 0 : e.len }; };
    const from1 = sweet.length && k % 2 ? sweet : ring, a = from1[R() * from1.length | 0], b = ring[R() * ring.length | 0]; if (a === b) continue;
    const l1 = legs(net, t0, place(a), base); if (!l1) continue;
    const used = new Set(l1.map(l => l.e)), w = e => base(e) * (used.has(e.i) ? 4 : 1);
    const l2 = legs(net, tree(net, place(a), w), place(b), w); if (!l2) continue;
    if (legsLength(l1) + legsLength(l2) > target * 1.15) continue;
    l2.forEach(l => used.add(l.e));
    const l3 = legs(net, tree(net, place(b), w), from, w); if (!l3) continue;
    const ls = [...l1, ...l2, ...l3], n = novelty(net, ls, walked), off = Math.abs(n.total - target);
    if (off > target * .2) continue;
    const seen = new Set(ls.flatMap(l => [net.edges[l.e].a, net.edges[l.e].b])); let bonus = 0; for (const [i, v] of treats) if (seen.has(i)) bonus += v;
    const score = n.fresh + bonus - 1.2 * n.repeat - 1.3 * off;
    if (!best || score > best.score) best = { legs: ls, score, ...n };
  }
  return best;
}
