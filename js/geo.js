// Geometry, elevation and GPX helpers. No DOM access except DOMParser in parseGpx.
export const KX = 70550, KY = 111230; // metres per degree at 50.67° N
export const AREA = [7.10, 50.565, 7.40, 50.77]; // west, south, east, north of the detailed map
export const WIDE = [6.95, 50.38, 7.51, 50.87]; // the plainer map around it
export const RESERVE = [[7.1485, 50.6244], [7.3061, 50.7424]]; // corners of the nature reserve
export const dist = (a, b) => Math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY);

export function cumulative(pts) {
  const c = new Float64Array(pts.length);
  for (let i = 1; i < pts.length; i++) c[i] = c[i - 1] + dist(pts[i - 1], pts[i]);
  return c;
}

export function pointAt(pts, cum, d) {
  if (d <= 0) return pts[0];
  const L = cum[cum.length - 1];
  if (d >= L) return pts[pts.length - 1];
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
  const t = (d - cum[lo]) / (cum[hi] - cum[lo] || 1);
  return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * t, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * t];
}

/** Points every `step` metres along a line, always including both ends. */
export function resample(pts, step) {
  const cum = cumulative(pts), L = cum[cum.length - 1], n = Math.max(1, Math.round(L / step)), out = [];
  for (let i = 0; i <= n; i++) out.push(pointAt(pts, cum, L * i / n));
  return out;
}

/** The part of a line between two distances, in walking order (d0 may exceed d1). */
export function slice(pts, cum, d0, d1) {
  if (d0 > d1) return slice(pts, cum, d1, d0).reverse();
  const out = [pointAt(pts, cum, d0)];
  for (let i = 0; i < pts.length; i++) if (cum[i] > d0 + .01 && cum[i] < d1 - .01) out.push(pts[i]);
  out.push(pointAt(pts, cum, d1));
  return out;
}

/** Nearest place on a line: { d: metres away, at: metres along, p } */
export function nearestOnLine(pts, cum, p) {
  let best = { d: Infinity, at: 0, p: pts[0] };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], ux = (b[0] - a[0]) * KX, uy = (b[1] - a[1]) * KY;
    const vx = (p[0] - a[0]) * KX, vy = (p[1] - a[1]) * KY, L2 = ux * ux + uy * uy;
    const t = L2 ? Math.max(0, Math.min(1, (ux * vx + uy * vy) / L2)) : 0;
    const d = Math.hypot(vx - ux * t, vy - uy * t);
    if (d < best.d) best = { d, at: cum[i - 1] + (cum[i] - cum[i - 1]) * t, p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] };
  }
  return best;
}

export function bounds(pts) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of pts) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
  return [[b[0], b[1]], [b[2], b[3]]];
}

/** Elevation lookup from the grid made by tools/build_basemap.py. */
export function makeDem(meta, buffer) {
  const g = new Int16Array(buffer), { west, north, step, cols, rows, scale } = meta;
  return ([lon, lat]) => {
    const x = (lon - west) / step, y = (north - lat) / step;
    if (!(x >= 0 && y >= 0 && x < cols - 1 && y < rows - 1)) return null;
    const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * cols + i;
    return ((g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + cols] * (1 - u) + g[k + cols + 1] * u) * v) * scale;
  };
}

/** Height profile, smoothed over about 100 m, with ascent and descent that ignore bumps under 5 m. */
export function profile(pts, dem, step = 25) {
  const cum = cumulative(pts), len = cum[cum.length - 1], p = resample(pts, step);
  let z = p.map(dem); let last = z.find(v => v != null) ?? 0;
  z = z.map(v => (last = v ?? last));
  for (let k = 0; k < 2; k++) z = z.map((v, i) => (z[Math.max(0, i - 1)] + 2 * v + z[Math.min(z.length - 1, i + 1)]) / 4);
  const { up, down } = climb(z);
  return { len, z, d: z.map((_, i) => len * i / (z.length - 1)), up, down };
}
export function climb(z, bump = 5) {
  // turning points that stand out by at least `bump`, then sum between them
  let up = 0, down = 0, ref = z[0], lo = z[0], hi = z[0], dir = 0;
  for (const v of z) {
    lo = Math.min(lo, v); hi = Math.max(hi, v);
    if (dir <= 0 && v - lo >= bump) { down += ref - lo; ref = lo; hi = v; dir = 1; }
    else if (dir >= 0 && hi - v >= bump) { up += hi - ref; ref = hi; lo = v; dir = -1; }
  }
  if (dir > 0) up += hi - ref; else if (dir < 0) down += ref - lo;
  return { up, down };
}
/** Walking minutes by the German standard DIN 33466: 4 km/h, 300 m/h up, 500 m/h down. */
export function walkingMinutes(len, up, down) {
  const flat = len / 4000, vert = up / 300 + down / 500;
  return 60 * (Math.max(flat, vert) + Math.min(flat, vert) / 2);
}

export function parseGpx(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror') || !doc.querySelector('gpx')) throw new Error('This is not a GPX file.');
  const kids = (el, n) => [...el.children].filter(c => c.localName === n);
  const root = doc.documentElement, meta = kids(root, 'metadata')[0];
  const txt = (el, n) => (el && kids(el, n)[0]?.textContent.trim()) || '';
  const pts = (el, n) => kids(el, n).map(p => [+p.getAttribute('lon'), +p.getAttribute('lat')]).filter(p => isFinite(p[0]) && isFinite(p[1]) && (p[0] || p[1]));
  const trks = kids(root, 'trk'), rtes = kids(root, 'rte');
  const segs = [...trks.flatMap(t => kids(t, 'trkseg').map(s => pts(s, 'trkpt'))), ...rtes.map(r => pts(r, 'rtept'))].filter(s => s.length > 1);
  if (!segs.length) throw new Error('This GPX file has no track in it.');
  const time = doc.getElementsByTagNameNS('*', 'time')[0]?.textContent.trim() || '';
  const timed = trks.some(t => t.getElementsByTagNameNS('*', 'trkpt')[0]?.getElementsByTagNameNS('*', 'time').length);
  return { name: txt(meta, 'name') || txt(trks[0], 'name') || txt(rtes[0], 'name'), desc: txt(meta, 'desc'), segs, time, timed };
}
export function toGpx(name, pts, dem) {
  const x = s => s.replace(/[<>&"]/g, c => `&#${c.charCodeAt(0)};`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Siebengebirge" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>${x(name)}</name><trkseg>\n` +
    pts.map(p => { const e = dem?.(p); return `<trkpt lat="${p[1].toFixed(6)}" lon="${p[0].toFixed(6)}">${e != null ? `<ele>${e.toFixed(1)}</ele>` : ''}</trkpt>`; }).join('\n') + '\n</trkseg></trk>\n</gpx>\n';
}

/** Some official files hold a loop two or three times. Keep the first lap only. */
export function oneLap(pts) {
  const s = resample(pts, 20), n = s.length;
  for (let i = 40; i < n - 20; i++) {
    if (dist(s[i], s[0]) > 40) continue;
    // i is a lap end if everything after it repeats the start, in order
    const m = Math.min(i, n - i); let bad = 0, j = 0;
    for (let k = 0; k < m; k++) {
      let b = Infinity, bj = j;
      for (let q = Math.max(0, j - 2); q <= Math.min(n - 1, j + 6); q++) { const d = dist(s[i + k], s[q]); if (d < b) { b = d; bj = q; } }
      j = bj; if (b > 45) bad++;
    }
    if (m > 40 && bad < m * .05) return s.slice(0, i + 1);
  }
  return pts;
}
