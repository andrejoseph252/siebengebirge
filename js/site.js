// Everything the maps in the app know about one spot. Pure functions, tested in test/.
import { KX, KY } from './geo.js';
import { readRock } from './near.js';
import { classAt } from './section.js';

/** Metres in UTM zone 32 north (WGS 84), as printed on German maps. */
export function utm([lon, lat]) {
  const a = 6378137, f = 1 / 298.257223563, e2 = f * (2 - f), k0 = .9996, r = Math.PI / 180, p = lat * r, d = (lon - 9) * r, e1 = e2 / (1 - e2), s = Math.sin(p), c = Math.cos(p), N = a / Math.sqrt(1 - e2 * s * s), T = (s / c) ** 2, C = e1 * c * c, A = d * c;
  const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - 35 * e2 ** 3 / 3072 * Math.sin(6 * p));
  return [Math.round(k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * e1) * A ** 5 / 120) + 5e5), Math.round(k0 * (M + N * (s / c) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * e1) * A ** 6 / 720)))];
}
const WINDS = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];
/** Where a slope faces, from heights 40 m to each side. Gentle ground has no direction worth naming. */
export function facing(dem, [x, y], r = 40) {
  const e = (dem([x + r / KX, y]) - dem([x - r / KX, y])) / (2 * r), n = (dem([x, y + r / KY]) - dem([x, y - r / KY])) / (2 * r); if (Math.hypot(e, n) < .06) return 'Nearly level';
  return WINDS[Math.round(((Math.atan2(-e, -n) * 180 / Math.PI + 360) % 360) / 45) % 8];
}
/** The readings of a spot: rock and forest from the maps, height and slope from the terrain. */
export const readSite = (p, { dem, rock, forest }) => { const r = readRock(rock, p); return { utm: utm(p), z: Math.round(dem(p)), face: facing(dem, p), rock: r.at?.properties.k || null, near: r.near.filter(k => k !== r.at?.properties.k), forest: classAt(forest, p) }; };
/** What an identified rock says about the map: agrees, close (within the map's error), or differs. */
export const verdict = (found, site) => !site.rock && !site.near.length ? 'none' : found === site.rock ? 'agrees' : site.near.includes(found) ? 'close' : 'differs';
