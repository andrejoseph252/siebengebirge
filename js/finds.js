// Facts about finds: where, when, and what is missing. Pure functions, tested in test/.
import { HILLS, SPOTS } from './content.js';
import { dist, AREA } from './geo.js';
import { germanDay } from './plan.js';
import { ITEMS, inSeason, belongs } from './guide.js';

export const monthOf = iso => +germanDay(new Date(iso)).slice(5, 7);
export const inside = p => !!p && p[0] > AREA[0] && p[0] < AREA[2] && p[1] > AREA[1] && p[1] < AREA[3];
/** A name for a place: the closest hill or sight, if there is one near. */
export function nameOf(p) { if (!p) return ''; const b = [...HILLS, ...SPOTS.filter(s => s.kind !== 'Bar')].map(h => ({ n: h.name, d: dist(h.p, p) })).sort((a, b) => a.d - b.d)[0]; return b.d < 180 ? b.n : b.d < 1200 ? `Near ${b.n}` : 'Siebengebirge'; }
/** One entry per spot: photos of the same place share one, shown by the newest. */
export function spots(notes) { const by = new Map(); for (const n of notes) { const k = n.spot || n.id; if (!by.has(k)) by.set(k, []); by.get(k).push(n); } return [...by.values()].map(a => a.sort((x, y) => x.date < y.date ? -1 : 1)); }
/** What can still be found on the hills close by, at this time of the year. */
export const missingNear = (p, found, month, reach = 550) => HILLS.filter(h => h.rock && dist(h.p, p) < Math.max(reach, h.reach || 0)).map(h => ({ h, items: ITEMS.filter(i => belongs(i, h.rock) && !found.has(i.id) && inSeason(i, month)) })).filter(x => x.items.length);
const cell = v => v == null ? '' : /[",;\r\n]/.test(v = String(v)) ? `"${v.replace(/"/g, '""')}"` : v;
/** Records as lines of a table (CSV): site is what the maps say about the spot, item the entry in the field guide. */
export const table = {
  head: 'number,date,latitude,longitude,utm32_east,utm32_north,height_m,slope_faces,rock_map,rock_possible,forest_map,subject,identified_as,scientific_name,features_seen,text,link,source,photo',
  line: (n, s, i) => [n.no, n.date, n.p?.[1], n.p?.[0], s?.utm[0], s?.utm[1], s?.z, s?.face, s?.rock, s?.near.join(' '), s?.forest, n.topic, i?.name, i && i.topic !== 'rock' ? i.latin : '', i ? (n.seen || []).map(k => i.look[k]).join('; ') : '', n.text, n.url, n.by, n.photo ? `photos/${n.photo.id}.jpg` : ''].map(cell).join(','),
};
