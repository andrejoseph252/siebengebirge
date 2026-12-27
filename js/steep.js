// How steep a path is, worked out from heights measured every STEP metres along it. Pure functions, tested in test/.
export const STEP = 10;
const SPAN = 4; // a slope is measured over 40 m: shorter would mostly show noise, longer would hide short climbs
/** Slope in percent at every point, always positive. NaN where the terrain is unknown. */
export function slopes(z, step = STEP) {
  const n = z.length, h = SPAN / 2;
  return z.map((_, i) => { const a = Math.max(0, Math.min(i - h, n - 1 - SPAN)), b = Math.min(n - 1, a + SPAN); return b > a ? Math.abs(z[b] - z[a]) / ((b - a) * step) * 100 : 0; });
}
/** Stretches of one class: [{ k, a, b, max }] with a and b in metres. limits are the lower ends of the classes above 0. */
export function stretches(z, limits, step = STEP) {
  const s = slopes(z, step), k = s.map(v => Number.isNaN(v) ? -1 : limits.filter(l => v >= l).length), out = [];
  for (let i = 0; i < z.length - 1; i++) { const c = Math.max(k[i], k[i + 1]), m = Math.max(s[i], s[i + 1]), l = out.at(-1); if (l?.k === c) { l.b = (i + 1) * step; l.max = Math.max(l.max, m); } else out.push({ k: c, a: i * step, b: (i + 1) * step, max: m }); }
  return out;
}
/** Heights are stored as whole decimetres, each as the difference from the one before. null marks unknown terrain. */
export const unpack = d => { let v = 0; return d.map(x => x === null ? NaN : (v += x) / 10); };
