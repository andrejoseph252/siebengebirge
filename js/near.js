// What the rock map says at a spot, and which other rocks could be there because a border is close. Pure, tested in test/.
import { KX, KY } from './geo.js';
export const UNSURE = 150; // metres; borders on the map can be 100 to 200 m off
const inside = (p, rings) => { let on = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
const SPOTS = [[0, 0], ...[.25, .5, .75, 1].flatMap((d, i) => Array.from({ length: 8 * (i + 1) }, (_, n) => { const a = n * Math.PI / (4 * (i + 1)); return [d * Math.cos(a), d * Math.sin(a)]; }))]; // evenly spread over a disc
/** { at: the feature at the spot or null, near: the classes within reach, the most common first }. A class that only just touches the disc is left out. */
export function readRock(features, p, reach = UNSURE) {
  const w = reach / KX, h = reach / KY, close = features.filter(f => (f.box ||= f.geometry.coordinates[0].reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity])) && f.box[0] < p[0] + w && f.box[2] > p[0] - w && f.box[1] < p[1] + h && f.box[3] > p[1] - h);
  const find = q => close.find(f => inside(q, f.geometry.coordinates)), n = {}, at = find(p) || null;
  for (const [x, y] of SPOTS) { const k = find([p[0] + x * w, p[1] + y * h])?.properties.k; if (k) n[k] = (n[k] || 0) + 1; }
  return { at, near: Object.keys(n).filter(k => n[k] >= SPOTS.length * .04 || k === at?.properties.k).sort((a, b) => n[b] - n[a]) };
}
