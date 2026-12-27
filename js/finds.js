// Facts about finds: where, when, and what is missing. Pure functions, tested in test/.
import { HILLS, SPOTS } from './content.js';
import { dist, AREA } from './geo.js';
import { germanDay } from './plan.js';
import { ITEMS, inSeason } from './guide.js';

export const monthOf = iso => +germanDay(new Date(iso)).slice(5, 7);
export const inside = p => !!p && p[0] > AREA[0] && p[0] < AREA[2] && p[1] > AREA[1] && p[1] < AREA[3];
/** A name for a place: the closest hill or sight, if there is one near. */
export function nameOf(p) { if (!p) return ''; const b = [...HILLS, ...SPOTS].map(h => ({ n: h.name, d: dist(h.p, p) })).sort((a, b) => a.d - b.d)[0]; return b.d < 180 ? b.n : b.d < 1200 ? `Near ${b.n}` : 'Siebengebirge'; }
/** One entry per spot: photos of the same place share one, shown by the newest. */
export function spots(notes) { const by = new Map(); for (const n of notes) { const k = n.spot || n.id; if (!by.has(k)) by.set(k, []); by.get(k).push(n); } return [...by.values()].map(a => a.sort((x, y) => x.date < y.date ? -1 : 1)); }
/** Which way the evidence leans: below 0 to the first answer, above 0 to the second. */
export const lean = sides => sides.reduce((s, x) => s + (x === 'a' ? -1 : x === 'b' ? 1 : 0), 0);
/** What can still be found on the hills close by, at this time of the year. */
export const missingNear = (p, found, month, reach = 550) => HILLS.filter(h => h.rock && dist(h.p, p) < Math.max(reach, h.reach || 0)).map(h => ({ h, items: ITEMS.filter(i => i.rock === h.rock && !found.has(i.id) && inSeason(i, month)) })).filter(x => x.items.length);
