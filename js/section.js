// A walk or route as a measured cross-section: height of the ground, the mapped rock at the surface and the mapped forest.
// Pure functions, tested in test/. Nothing below the ground is drawn, because no map in the app knows what is there.
import { pointAt } from './geo.js';
import { ROCK_COLOR } from './colors.js';
import { readRock } from './near.js';

const STEP = 25, BLUR = 150;
/** The class of the shape around a point. The bounds of every shape are kept, so that a long walk stays quick. */
export function classAt(features, p) {
  const f = features.find(f => (f.box ||= f.geometry.coordinates[0].reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity])) && f.box[0] <= p[0] && f.box[2] >= p[0] && f.box[1] <= p[1] && f.box[3] >= p[1] && within(p, f.geometry.coordinates));
  return f?.properties.k || null;
}
const within = (p, rings) => { let on = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };

/** Readings every 25 m. near names every rock within reach of the map's error. */
export function measure(pts, f, rock, forest) {
  const n = Math.max(2, Math.round(f.len / STEP)), out = [];
  for (let i = 0; i <= n; i++) { const d = f.len * i / n, p = pointAt(pts, f.cum, d), r = readRock(rock, p); out.push({ d, p, z: heightAt(f, d), rock: r.at?.properties.k || null, near: r.near, forest: classAt(forest, p) }); }
  return out;
}
export const heightAt = (f, m) => { const q = Math.max(0, Math.min(1, m / f.len)) * (f.z.length - 1), i = Math.floor(q); return f.z[i] + ((f.z[i + 1] ?? f.z[i]) - f.z[i]) * (q - i); };
/** Neighbouring readings of one kind as stretches of the walk. */
export function runs(m, key) {
  const out = []; m.forEach((q, i) => { const k = q[key], a = i ? (m[i - 1].d + q.d) / 2 : 0, b = i < m.length - 1 ? (q.d + m[i + 1].d) / 2 : q.d, l = out.at(-1); if (l && l.k === k) l.b = b; else out.push({ k, a, b }); }); return out;
}
/** How much of the walk lies on each kind, longest first. */
export const shares = (m, key) => { const by = new Map(), all = m.at(-1).d; for (const r of runs(m, key)) by.set(r.k, (by.get(r.k) || 0) + r.b - r.a); return [...by].map(([k, len]) => ({ k, len, share: len / all })).sort((a, b) => b.len - a.len); };

const nice = (span, most) => [10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000, 10000].find(s => span / s <= most) || 20000;
/** The drawing. marks: numbered finds [{no, at, id}]. hills: [{name, at, h}]. */
export function drawSection(m, { w, marks = [], hills = [], colors, h = 214 }) {
  const L = 38, R = 14, T = 40, B = h - 62, len = m.at(-1).d, zs = m.map(q => q.z), dz = nice(Math.max(...zs) - Math.min(...zs) + 20, 4), lo = Math.floor((Math.min(...zs) - 8) / dz) * dz, hi = Math.max(lo + dz * 2, Math.ceil((Math.max(...zs) + 2) / dz) * dz);
  const X = d => L + d / len * (w - L - R), Y = z => B - (z - lo) / (hi - lo) * (B - T), f1 = v => +v.toFixed(1), at = d => { const i = Math.min(m.length - 2, Math.floor(d / len * (m.length - 1))), a = m[i], b = m[i + 1]; return a.z + (b.z - a.z) * Math.max(0, Math.min(1, (d - a.d) / (b.d - a.d))); };
  const ve = (B - T) / (hi - lo) / ((w - L - R) / len), dx = nice(len, 6), line = m.map(q => `${f1(X(q.d))},${f1(Y(q.z))}`), band = 12;
  let s = ''; for (let z = lo; z <= hi; z += dz) s += `<path d="M${L},${f1(Y(z))}H${w - R}" class="gl"/><text x="${L - 6}" y="${f1(Y(z) + 3.500)}" text-anchor="end">${z}</text>`;
  for (let d = 0; d <= len; d += dx) s += `<path d="M${f1(X(d))},${B}v4" class="ax"/><text x="${f1(X(d))}" y="${B + 15}" text-anchor="middle">${d / 1000}${d ? '' : ' km'}</text>`;
  s += `<path d="M${L},${B}H${w - R}" class="ax"/>`;
  s += `<path d="M${line.join('L')}L${f1(X(len))},${B}L${L},${B}Z" class="land"/>`;
  // Borders on the map can be 150 m off, so the colors run into each other over that distance, as they do on the map.
  const rk = runs(m, 'rock'), stops = rk.flatMap((r, i) => { const soft = Math.min(BLUR, (r.b - r.a) / 2), c = colors.rock[r.k] || '#C9CEC6'; return [[i ? r.a + soft : 0, c], [i < rk.length - 1 ? r.b - soft : len, c]]; });
  s += `<path d="M${line.join('L')}L${[...line].reverse().map(q => { const [x, y] = q.split(','); return `${x},${f1(Math.min(B, +y + band))}`; }).join('L')}Z" fill="url(#rocks)"/>`;
  s += `<path d="M${line.join('L')}" class="gd"/>`;
  s += runs(m, 'forest').map(r => `<rect x="${f1(X(r.a))}" y="${B + 24}" width="${f1(Math.max(.6, X(r.b) - X(r.a)))}" height="10" fill="${colors.forest[r.k] || '#EDEFEA'}"/>`).join('') + `<text x="${L - 6}" y="${B + 33}" text-anchor="end">Trees</text>`;
  const seen = []; for (const q of [...hills].sort((a, b) => b.h - a.h)) { const t = q.name.replace('Großer ', 'Gr. ').replace('Kleiner ', 'Kl. ').replace('Dollendorfer ', 'Doll. '), half = (t.length + 4) * 3.1 + 4, x = Math.max(L + half - 4, Math.min(w - R - half + 4, X(q.at))); if (seen.some(o => Math.abs(o.x - x) < o.half + half)) continue; seen.push({ x, half }); s += `<path d="M${f1(X(q.at))},${f1(Y(at(q.at)) - 3)}L${f1(X(q.at))},19" class="ld"/><text x="${f1(x)}" y="14" text-anchor="middle" class="nm">${t} <tspan class="ht">${q.h}</tspan></text>`; }
  let last = -99; for (const k of [...marks].sort((a, b) => a.at - b.at)) { const x = Math.max(L + 10, X(k.at)), y = Y(at(k.at)), up = x - last < 19 ? 27 : 10; last = up === 10 ? x : last; s += `<g class="mk" data-find="${k.id}"><path d="M${f1(x)},${f1(y)}V${f1(y - up + 8)}" class="ld"/><circle cx="${f1(x)}" cy="${f1(y - up)}" r="8.500"/><text x="${f1(x)}" y="${f1(y - up + 3.500)}" text-anchor="middle">${k.no}</text></g>`; }
  return { ve, w, X, Y, at: x => Math.max(0, Math.min(len, (x - L) / (w - L - R) * len)), top: T, base: B, html: `<svg class="fig sec" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><linearGradient id="rocks" gradientUnits="userSpaceOnUse" x1="${L}" x2="${w - R}" y1="0" y2="0">${stops.map(([d, c]) => `<stop offset="${(d / len).toFixed(4)}" stop-color="${c}"/>`).join('')}</linearGradient></defs>${s}<g id="hair"><path d="M0,${T - 8}V${B + 34}" class="hr"/><circle r="4.500"/></g></svg>` };
}
