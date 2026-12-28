// What the rock map says at a spot, and which other rocks could be there because a border is close. Pure, tested in test/.
import { KX, KY } from './geo.js';
export const UNSURE = 150; // metres; borders on the map can be 100 to 200 m off
const BAND = .0004; // degrees of latitude, about 45 m
/** Whether a feature holds a point. Its edges are sorted into bands of latitude once, so that a check only looks at the few beside the point. */
export function holds(f, p) {
  const b = f.box ||= f.geometry.coordinates[0].reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
  if (p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3]) return false; const at = y => Math.floor((y - b[1]) / BAND);
  if (!f.bands) {
    f.bands = Array.from({ length: at(b[3]) + 1 }, () => []);
    for (const r of f.geometry.coordinates) for (let i = 0, j = r.length - 1; i < r.length; j = i++) for (let k = Math.max(0, at(Math.min(r[i][1], r[j][1]))), n = Math.min(f.bands.length - 1, at(Math.max(r[i][1], r[j][1]))); k <= n; k++) f.bands[k].push(r[i][0], r[i][1], r[j][0], r[j][1]);
  }
  const e = f.bands[at(p[1])]; let on = false; for (let i = 0; i < e.length; i += 4) if (e[i + 1] > p[1] !== e[i + 3] > p[1] && p[0] < (e[i + 2] - e[i]) * (p[1] - e[i + 1]) / (e[i + 3] - e[i + 1]) + e[i]) on = !on;
  return on;
}
const SPOTS = [[0, 0], ...[.25, .5, .75, 1].flatMap((d, i) => Array.from({ length: 8 * (i + 1) }, (_, n) => { const a = n * Math.PI / (4 * (i + 1)); return [d * Math.cos(a), d * Math.sin(a)]; }))]; // evenly spread over a disc
/** { at: the feature at the spot or null, near: the classes within reach, the most common first }. A class that only just touches the disc is left out. */
export function readRock(features, p, reach = UNSURE) {
  const w = reach / KX, h = reach / KY, close = features.filter(f => (f.box || holds(f, p), f.box[0] < p[0] + w && f.box[2] > p[0] - w && f.box[1] < p[1] + h && f.box[3] > p[1] - h));
  const find = q => close.find(f => holds(f, q)), n = {}, at = find(p) || null;
  for (const [x, y] of SPOTS) { const k = find([p[0] + x * w, p[1] + y * h])?.properties.k; if (k) n[k] = (n[k] || 0) + 1; }
  return { at, near: Object.keys(n).filter(k => n[k] >= SPOTS.length * .04 || k === at?.properties.k).sort((a, b) => n[b] - n[a]) };
}
