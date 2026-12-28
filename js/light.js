// Where the sun reaches at a moment, worked out from the terrain. It runs beside the app (a worker), so that a finger can pull through the day smoothly.
// Every cell of the heights looks towards the sun: a hill in between puts it in the shade. Slopes that face the sun are lit more, those that turn away less. Trees are not known here.
import { readDem } from './geo.js';
import { sunAt } from './sun.js';

const R = Math.PI / 180;
/** Every k-th cell of the heights, in meters. */
export function thin(g, { cols, rows, step, scale }, k) { const w = Math.floor(cols / k), h = Math.floor(rows / k), z = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) z[j * w + i] = g[j * k * cols + i * k] * scale; let top = 0; for (const v of z) if (v > top) top = v; return { w, h, z, top, dx: step * k * 70550, dy: step * k * 111230 }; }
/** Is there land between a cell and the sun? */
export function hidden({ w, h, z, top, dx, dy }, i, j, sun) {
  const ux = Math.sin(sun.az * R) * dy / dx, uy = -Math.cos(sun.az * R), rise = Math.tan(sun.alt * R) * dy; let x = i, y = j, e = z[j * w + i] + 1.6; // the eyes of a walker
  for (;;) { x += ux; y += uy; e += rise; if (e > top || !(x >= 0 && y >= 0 && x < w - 1 && y < h - 1)) return false; const a = x | 0, b = y | 0, u = x - a, v = y - b, q = b * w + a; if ((z[q] * (1 - u) + z[q + 1] * u) * (1 - v) + (z[q + w] * (1 - u) + z[q + w + 1] * u) * v > e) return true; }
}
/** From -1, in the shade of a hill, over 0, as bright as level ground, to 1, a slope that faces the sun. */
export function lit(D, sun) {
  const { w, h, z, dx, dy } = D, out = new Float32Array(w * h); if (sun.alt <= 0) return out.fill(-1);
  const sx = Math.sin(sun.az * R) * Math.cos(sun.alt * R), sy = Math.cos(sun.az * R) * Math.cos(sun.alt * R), sz = Math.sin(sun.alt * R);
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i, gx = (z[k + 1] - z[k - 1]) / (2 * dx), gy = (z[k - w] - z[k + w]) / (2 * dy), s = (sz - gx * sx - gy * sy) / Math.hypot(gx, gy, 1); out[k] = s <= 0 || hidden(D, i, j, sun) ? -1 : Math.max(-.6, Math.min(1, (s - sz) / (s > sz ? .22 : .34))); }
  return out;
}
/** The picture that lies over the map: dark blue in the shade, warm in the sun. It fades out towards the edge of the known heights. */
export function paint(D, v) {
  const { w, h } = D, px = new Uint8ClampedArray(w * h * 4), rim = 80 * D.w / 1081;
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const k = j * w + i, o = k * 4, a = (4 * v[k] + 2 * (v[k - 1] + v[k + 1] + v[k - w] + v[k + w]) + v[k - w - 1] + v[k - w + 1] + v[k + w - 1] + v[k + w + 1]) / 16, warm = a > 0, edge = Math.min(1, Math.min(i, j, w - 1 - i, h - 1 - j) / rim);
    px[o] = warm ? 255 : 22; px[o + 1] = warm ? 205 : 32; px[o + 2] = warm ? 96 : 98; px[o + 3] = edge * (warm ? a * 88 : a > -.6 ? -a * 62 : 37 + (-a - .6) * 238);
  }
  return px;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const D = Promise.all([fetch(new URL('../data/dem.json', import.meta.url)).then(r => r.json()), fetch(new URL('../data/dem.bin', import.meta.url)).then(r => r.arrayBuffer())]).then(([m, b]) => { const g = readDem(m, b); return { 1: thin(g, m, 1), 2: thin(g, m, 2) }; });
  self.onmessage = async ({ data: { t, k } }) => { try { const d = (await D)[k], px = paint(d, lit(d, sunAt(t))); self.postMessage({ t, k, w: d.w, h: d.h, px }, [px.buffer]); } catch { self.postMessage({ t, k }); } };
}
