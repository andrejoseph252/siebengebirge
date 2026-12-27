// Gives every official route a color (c), a side to run on where routes share a path (o: -1, 0 or 1) and a place for its
// badge (b), and writes them into data/routes.json. Routes that meet get colors that are easy to tell apart.
// Usage: node tools/color_routes.js   (run again after changing data/route-lines.json or the palette)
import { readFileSync, writeFileSync } from 'node:fs';
import { resample, dist } from '../js/geo.js';
import { PALETTE } from '../js/colors.js';
const file = new URL('../data/routes.json', import.meta.url), routes = JSON.parse(readFileSync(file)), lines = JSON.parse(readFileSync(new URL('../data/route-lines.json', import.meta.url)));
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

// ---- how different two colors look: OKLab distance, the worst of normal, red-blind and green-blind sight
const lin = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const lab = ([r, g, b]) => { const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const SIM = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]], [[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.01182, .04294, .968881]]];
const seen = PALETTE.map(h => SIM.map(M => lab(M.map(r => Math.max(0, r.reduce((s, v, i) => s + v * lin(h)[i], 0))))));
const alike = PALETTE.map((_, i) => PALETTE.map((_, j) => i === j ? 1 : Math.exp(-Math.min(...SIM.map((_, k) => 100 * Math.hypot(...seen[i][k].map((v, n) => v - seen[j][k][n])) * (k ? 1.4 : 1))) / 9)));

// ---- where routes run on the same path (about 60 m), and whether in the same direction
const on = routes.filter(r => lines[r.id]), P = on.map(r => resample(lines[r.id], 60));
const near = P.map((a, i) => P.map((b, j) => {
  let same = 0, against = 0; if (i !== j) a.forEach((p, k) => {
    let m = -1, d = 60; b.forEach((q, n) => { const e = dist(p, q); if (e < d) { d = e; m = n; } }); if (m < 0) return;
    const u = a[Math.min(k + 1, a.length - 1)], v = a[Math.max(k - 1, 0)], x = b[Math.min(m + 1, b.length - 1)], y = b[Math.max(m - 1, 0)];
    (u[0] - v[0]) * (x[0] - y[0]) * .4 + (u[1] - v[1]) * (x[1] - y[1]) >= 0 ? same++ : against++;
  }); return { same, against };
}));
const close = P.map((a, i) => P.map((b, j) => { if (i === j) return 0; const d = Math.min(...a.map(p => Math.min(...b.map(q => dist(p, q))))); return d < 500 ? 12 : d < 1500 ? 5 : 0; })), kin = (i, j) => on[i].g === on[j].g ? 4 : 1;
function settle(n, cost) {
  let best = null; for (let run = 0; run < 40; run++) {
    const s = on.map(() => Math.floor(rnd() * n)); for (let moved = true, k = 0; moved && k < 60; k++) { moved = false; for (let i = 0; i < s.length; i++) { const c = Array.from({ length: n }, (_, v) => cost(i, v, s)), m = c.indexOf(Math.min(...c)); if (c[m] < c[s[i]] - 1e-9) { s[i] = m; moved = true; } } }
    const total = s.reduce((t, v, i) => t + cost(i, v, s), 0); if (!best || total < best.total) best = { total, s };
  } return best.s;
}
const color = settle(PALETTE.length, (i, v, s) => s.reduce((t, w, j) => i === j ? t : t + kin(i, j) * (near[i][j].same + near[i][j].against + close[i][j] + 1) * alike[v][w], 0));
const side = settle(3, (i, v, s) => s.reduce((t, w, j) => i === j ? t : t + kin(i, j) * ((v === w ? near[i][j].same : 0) + (v - 1 === 1 - w ? near[i][j].against : 0)), v === 1 ? 0 : .5));

// ---- badges sit on a stretch the route has for itself, away from the other badges of its group
const badge = []; on.forEach((r, i) => {
  const kinN = on.map((_, j) => j).filter(j => j !== i && on[j].g === r.g); let best = null;
  P[i].forEach((p, k) => { if (k % 3) return; const free = Math.min(600, ...kinN.flatMap(j => P[j].map(q => dist(p, q)))), room = Math.min(2500, ...kinN.filter(j => badge[j]).map(j => dist(p, badge[j]))), v = room + free * 1.5; if (!best || v > best.v) best = { v, p }; }); badge[i] = best.p;
});
on.forEach((r, i) => Object.assign(r, { c: color[i], o: side[i] - 1, b: badge[i].map(v => +v.toFixed(5)) }));
const used = PALETTE.map((_, c) => on.filter(r => r.c === c).length); for (const r of routes) if (!lines[r.id]) { const c = used.indexOf(Math.min(...used)); used[c]++; r.c = c; }
writeFileSync(file, JSON.stringify(routes, null, 1).replace(/^ +/gm, ''));
console.log('routes per color', used.join(' ')); for (const g of new Set(on.map(r => r.g))) console.log(g, on.filter(r => r.g === g).map(r => r.c).join(' '));
