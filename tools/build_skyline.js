// The range on the Explore screen (data/skyline.json): looking southeast from above the Rhine, drawn from the terrain in the app. Heights are stretched.
// Each layer is a slice of land from front to back. There is room for the names above the summits.
import { readFileSync, writeFileSync } from 'node:fs'; import { makeDem } from '../js/geo.js'; import { HILLS } from '../js/content.js';
const at0 = f => new URL('../data/' + f, import.meta.url), b = readFileSync(at0('dem.bin')), dem = makeDem(JSON.parse(readFileSync(at0('dem.json'))), b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
const az = 145 * Math.PI / 180, R = [Math.cos(az), -Math.sin(az)], F = [Math.sin(az), Math.cos(az)], C = [7.2297, 50.6738], KX = 70.55, KY = 111.2;
const at = (x, d) => [C[0] + (x * R[0] + d * F[0]) / KX, C[1] + (x * R[1] + d * F[1]) / KY];
const W = 402, S = 82, X0 = 2.12, Z = .3, H = 173, FOOT = 279, y = (z, d) => FOOT - 48 - (z - 60) * Z - (d + 2.6) * 7; // farther is a little higher
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), shade = t => `rgb(${t < .5 ? mix([31, 92, 62], [104, 151, 118], t * 2) : mix([104, 151, 118], [196, 214, 208], t * 2 - 1)})`;
const edges = [-3.2, -2.5, -2, -1.55, -1.15, -.75, -.35, .05, .45, .85, 1.3, 1.9, 2.8, 4], layers = [];
for (let i = edges.length - 2; i >= 0; i--) {
  const pts = []; for (let px = -2; px <= W + 2; px += 3) { let best = 1e9; for (let d = edges[i]; d < edges[i + 1]; d += .03) { const z = dem(at(px / S - X0, d)); if (z != null) best = Math.min(best, y(z, d)); } pts.push([px, best]); }
  const sm = pts.map((p, k) => [p[0], (pts[k - 1]?.[1] ?? p[1]) * .2 + p[1] * .6 + (pts[k + 1]?.[1] ?? p[1]) * .2]);
  layers.push({ d: 'M' + sm.map(p => p[0] + ',' + Math.min(H, p[1]).toFixed(1)).join('L') + `V${H}H-2Z`, c: shade(i / (edges.length - 2)) });
}
const hills = HILLS.filter(h => h.seven).map(h => { const e = (h.p[0] - C[0]) * KX, n = (h.p[1] - C[1]) * KY, x = e * R[0] + n * R[1], d = e * F[0] + n * F[1]; let z = 0; for (let a = -.08; a <= .08; a += .02) for (let c = -.08; c <= .08; c += .02) z = Math.max(z, dem(at(x + a, d + c))); return { id: h.id, x: +((x + X0) * S).toFixed(1), y: +y(z, d).toFixed(1) }; }).sort((a, b) => a.x - b.x);
writeFileSync(at0('skyline.json'), JSON.stringify({ W, H, layers, hills }) + '\n');
