import { cumulative, pointAt, nearestOnLine, slice, resample, bounds, makeDem, profile, climb, walkingMinutes, parseGpx, toGpx, oneLap, dist, AREA, RESERVE } from './geo.js';
import { buildNetwork, coverage, snap, routeThrough, legsToLine, suggestLoop } from './net.js';
import { data, load, save, backup, restore } from './store.js';
import { HILLS, RANGE, SPOTS, STARTS, ROCKS, THEMES, RULES } from './content.js';
import { sunset } from './sun.js';
import { ASK, WET, KIND as SAY, readSky, hourOf, isWet, kindOf, light, dayHours, dayTemps, outlook, nextDay, glance, days, at, onTheWay, clockAt } from './sky.js';
import { germanDay, germanTime, moment, toMin, toTime, weekday, plusDays, startAt, fromStop, minutesTo, toIcs } from './plan.js';
import { makeTimes } from './times.js';
import { watch as stayCurrent, bring, reload } from './update.js';
import { BUILT } from './version.js';
import { createMap, line, point, C } from './map.js';
import { grab } from './tiles.js';
import { PALETTE, ROCK_COLOR } from './colors.js';
import { heightAt } from './section.js';
import { slide } from './scrub.js';
import { reachFrom, withStreets, isPath } from './reach.js';
import { GROUND } from './ground.js';
import { readRock } from './near.js';
import { about as bareInfo, kept as keptBare, keepAll } from './bare.js';
import { chooser, TIMES, WISHES, say } from './pick.js';
import { readJunctions, directions, sayTurn, towards, stages } from './ways.js';
import { createSheet, morph } from './sheet.js';
import { createFly } from './fly.js';
import { createNotebook } from './notebook.js';
import { createPins } from './pins.js';
import { loadSmall, dropPhotos, photoIds, getBoth, putPhoto } from './photos.js';
import { zip, unzip } from './zip.js';
import { busy as photoOpen } from './camera.js';

const $ = s => document.querySelector(s), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[<>&"']/g, c => `&#${c.charCodeAt(0)};`);
const km = m => m < 995 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
const hm = t => { t = Math.round(t / 5) * 5; return t < 60 ? `${t} min` : `${Math.floor(t / 60)} h${t % 60 ? ' ' + String(t % 60).padStart(2, '0') : ''}`; };
const clock = germanTime, TZ = { timeZone: 'Europe/Berlin' };
const format = o => { const f = new Intl.DateTimeFormat('en-GB', { ...o, ...TZ }); return d => f.format(d); };
const dayF = format({ day: 'numeric', month: 'short', year: 'numeric' }), day = d => dayF(new Date(d));
const nameF = format({ weekday: 'short', day: 'numeric', month: 'short' }), dayName = d => nameF(new Date(d + 'T12:00:00Z'));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------- icons
const ico = (n, s = 24, w = 2) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;
const I = {
  map: '<path d="M9 4 3.6 6.3a1 1 0 0 0-.6.9v11.6a.8.8 0 0 0 1.1.7L9 17.5l6 2.5 5.4-2.3a1 1 0 0 0 .6-.9V5.2a.8.8 0 0 0-1.1-.7L15 6.5z M9 4v13.5 M15 6.5V20"/>',
  route: '<circle cx="6" cy="19" r="2.4"/><circle cx="18" cy="5" r="2.4"/><path d="M8.4 19H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.6"/>',
  leaf: '<path d="M5 19c-2-7 2-14 15-14 .6 9-4 15-11 14.5-1.600-.1-3-.8-4-2 M4 21c2-5 5-8 9.5-10.2"/>',
  compass: '<circle cx="12" cy="12" r="8.500"/><path d="M15.500 8.500l-2 5-5 2 2-5z"/>', gear: '<path d="M4 7.500h8.500 M18.500 7.500H20 M4 16.500h1.500 M11.500 16.500H20"/><circle cx="15.500" cy="7.500" r="2.700"/><circle cx="8.500" cy="16.500" r="2.700"/>',
  view: '<path d="M2.500 12.500C5 8.300 8.200 6.200 12 6.200s7 2.100 9.500 6.300c-2.500 4.200-5.700 6.300-9.500 6.300s-7-2.100-9.500-6.300z"/><circle cx="12" cy="12.500" r="2.800"/>', castle: '<path d="M5 20V5h3v2.500h2.500V5h3v2.500H16V5h3v15z M10 20v-4a2 2 0 0 1 4 0v4"/>', drop: '<path d="M12 3.500c4 4.500 6 7.500 6 10.500a6 6 0 0 1-12 0c0-3 2-6 6-10.500z"/>', home: '<path d="M4 11.500 12 4.500l8 7 M6 10v9.500h12V10"/>', shoe: '<path d="M5.500 20.500 9 15l-1-5 4-2.500 2.500 4 3.500 1 M12.500 14.500l2.500 6 M8 10l-2.500 2.500 M13 4.500v.01" stroke-width="2.400"/>', edit: '<path d="M4 20l1-4.500L16.500 4a2 2 0 0 1 2.900 0l.6.6a2 2 0 0 1 0 2.900L8.500 19z"/>',
  layers: '<path d="M12 3.5 21 8.3 12 13 3 8.3z M3.5 12.4 12 16.9l8.500-4.5 M3.5 16.4 12 20.9l8.5-4.5"/>',
  hill: '<path d="M3 19 9.500 7l4 7 2.500-3.500L21 19z"/>', time: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
  bat: '<path d="M12 9.500l-1.500-2.500v3C8 9.500 5 9 2.500 7c.8 3.500 0 5 .5 8 1.800-1.500 3.500-1 4.500.5 1.500-.8 3.200 0 4.500 2.500 1.300-2.500 3-3.300 4.500-2.500 1-1.500 2.700-2 4.500-.5.500-3-.3-4.500.5-8-2.500 2-5.500 2.500-8 3v-3z"/>', bird: '<path d="M15 4.500a3.500 3.500 0 0 1 3.500 3.500L21 9.500l-2.500 1c0 5.500-3.500 8.500-8 8.500H4l5-3.500C8 12 9 9.500 11.500 8c.3-2 1.500-3.500 3.500-3.500z M15.500 8v.01 M10.500 19v2.500"/>',
  dog: '<path d="M12 12.500c2.600 0 5 2.800 5 5 0 1.700-1.300 2.500-2.600 2.300-1.600-.3-3.200-.3-4.800 0C8.300 20 7 19.200 7 17.500c0-2.200 2.400-5 5-5z M5 10.500v1.500 M9.500 5.500V7.500 M14.500 5.500V7.500 M19 10.500v1.500" stroke-width="2.400"/>', moon: '<path d="M19.500 14A8 8 0 0 1 10 4.500 8 8 0 1 0 19.500 14z"/>', tri: '<path d="M12 4.500 20.500 19h-17z"/>', ban: '<circle cx="12" cy="12" r="8.500"/><path d="M6 6l12 12"/>',
  tram: '<path d="M9 3.500h6 M12 3.500v3 M5 20.500h14"/><rect x="6" y="6.500" width="12" height="11" rx="2.500"/><path d="M6 12.500h12 M9 15h.01 M15 15h.01"/>',
  train: '<rect x="5.500" y="3.500" width="13" height="13.500" rx="3"/><path d="M5.500 11h13 M8.500 14h.01 M15.500 14h.01 M8.500 17l-2 3.500 M15.500 17l2 3.500"/>',
  out: '<path d="M9 5H6.500A2.500 2.500 0 0 0 4 7.500v10A2.500 2.500 0 0 0 6.500 20h10a2.500 2.500 0 0 0 2.500-2.500V15 M13 4h7v7 M20 4l-9 9"/>', cal: '<rect x="4" y="5.500" width="16" height="14.500" rx="3"/><path d="M4 10.500h16 M8.500 3.500v4 M15.500 3.500v4"/>', glass: '<path d="M7.500 3.500h9l-.6 5.200a3.930 3.930 0 0 1-7.800 0z M12 12.300V20 M8.500 20.200h7 M7.900 7h8.200"/>', cup: '<path d="M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z M16 10.500h1.500a2.500 2.500 0 0 1 0 5H16 M8.500 6V4 M12.500 6V4"/>', set: '<path d="M3.500 18.500h17 M6.500 18.500a5.500 5.500 0 0 1 11 0 M12 4v5 M9.500 6.800 12 9.300l2.500-2.500 M4.500 11.500l1.500 1.300 M19.500 11.500l-1.500 1.300"/>',
  whole: '<path d="M4 9V5.500A1.500 1.500 0 0 1 5.500 4H9 M15 4h3.500A1.500 1.500 0 0 1 20 5.500V9 M20 15v3.500a1.500 1.500 0 0 1-1.500 1.500H15 M9 20H5.500A1.500 1.500 0 0 1 4 18.500V15"/>', fold: '<path d="M5 9l7 7 7-7"/>',
  loc: '<path d="M20.5 3.5 3.8 10.2l7.200 2.8 2.8 7.2z"/>', back: '<path d="M15 4.5 7.5 12l7.5 7.5"/>', x: '<path d="M6 6l12 12 M18 6 6 18"/>',
  down: '<path d="M12 4v11.5 M7 11l5 5 5-5 M5 20.5h14"/>', up: '<path d="M12 20V4.5 M5.5 11 12 4.5l6.500 6.5"/>', chev: '<path d="M9 5l7 7-7 7"/>',
  note: '<path d="M4 20l1-4.500L16.5 4a2 2 0 0 1 2.9 0l.6.6a2 2 0 0 1 0 2.900L8.500 19z"/>', check: '<path d="M5 12.5l4.5 4.500L19 7.500"/>', plus: '<path d="M12 5v14 M5 12h14"/>',
  undo: '<path d="M9 14 4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3"/>', trash: '<path d="M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13"/>', again: '<path d="M20 11a8 8 0 1 0-2 6 M20 4v7h-7"/>', stop: '<rect x="6.500" y="6.500" width="11" height="11" rx="2"/>',
  rock: '<path d="M3.500 18.500 7 9.500l5-4 5.500 3 3 6.500-2 3.500z M7 9.500l4.500 3.500 6-4.500 M11.500 13l-1 5.500"/>',
  tree: '<path d="M12 21v-9 M12 16l3.200-2.800 M12 14l-2.600-2.200 M12 3a5 5 0 0 1 4.700 3.400A4.700 4.700 0 0 1 16 15.500H8a4.700 4.700 0 0 1-.7-9.100A5 5 0 0 1 12 3z"/>',
  book: '<path d="M6.5 3.800h10a1.700 1.700 0 0 1 1.700 1.700v13a1.700 1.700 0 0 1-1.700 1.700h-10a1.700 1.700 0 0 1-1.700-1.700v-13a1.700 1.700 0 0 1 1.700-1.700z M8.800 3.800v16.400 M12 8.200h3.200"/>', cam: '<path d="M4 8.500a1.800 1.800 0 0 1 1.800-1.800h2.100l1.400-2.200h5.400l1.400 2.200h2.100A1.800 1.800 0 0 1 20 8.500v9a1.800 1.800 0 0 1-1.800 1.800H5.800A1.800 1.800 0 0 1 4 17.500z"/><circle cx="12" cy="12.800" r="3.400"/>', pen: '<path d="M4 20l1-4.500L16.500 4a2 2 0 0 1 2.900 0l.6.600a2 2 0 0 1 0 2.900L8.500 19z"/>', ask: '<path d="M8.600 9a3.400 3.400 0 1 1 5 3c-1.100.600-1.600 1.300-1.600 2.500 M12 18.200v.010"/>', link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1 M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>', doc: '<path d="M7 3.800h6.500L18 8.300v10.200a1.700 1.700 0 0 1-1.700 1.700H7a1.700 1.700 0 0 1-1.700-1.700v-13A1.700 1.700 0 0 1 7 3.800z M13.200 3.800v4.800H18 M8.700 12.800h6 M8.700 16h4"/>', search: '<circle cx="10.800" cy="10.800" r="6.300"/><path d="M15.500 15.500 20.500 20.500"/>', pinned: '<path d="M12 21c4.500-4.800 6.800-8.300 6.800-11.200a6.800 6.800 0 0 0-13.600 0C5.200 12.700 7.500 16.200 12 21z"/><circle cx="12" cy="9.800" r="2.400"/>', nopin: '<path d="M12 21c4.500-4.800 6.800-8.300 6.800-11.200a6.800 6.800 0 0 0-10.800-5.500 M5.500 8.200C4.600 12 7.200 15.900 12 21 M4 4l16 16"/>',
  traces: '<path d="M2.500 7h3.500c3 0 2.500 9.500 6 9.500S15 7 18 7h3.500 M7.500 20.500h9"/>', way: '<path d="M5 20.500C5 14 9 10 9 3.500 M15 20.500c0-6.500 4-10.500 4-17"/>', house: '<path d="M3.500 11.500 12 4.500l8.500 7 M6 10v9.500h12V10"/>',
  chapel: '<path d="M12 2.800v5 M10 4.600h4 M6 20v-7.500l6-4.700 6 4.700V20z M10.300 20v-3.600a1.700 1.700 0 0 1 3.400 0V20"/>', flag: '<path d="M6 21V4 M6 4.800c4-2 8 2 12.500 0v8.400c-4.500 2-8.500-2-12.500 0"/>',
  left: '<path d="M18.500 20v-6.500a4.500 4.500 0 0 0-4.500-4.500H5 M10 4 5 9l5 5"/>', right: '<path d="M5.500 20v-6.500A4.500 4.500 0 0 1 10 9h9 M14 4l5 5-5 5"/>', 'keep-left': '<path d="M14.500 20.500v-4.500c0-4-5.500-5-7-10.500 M4 9.500l3-5 5 3"/>', 'keep-right': '<path d="M9.500 20.500v-4.500c0-4 5.500-5 7-10.500 M20 9.500l-3-5-5 3"/>', turn: '<path d="M6.500 20V9.500a5 5 0 0 1 10 0V16 M12 12l4.500 4.500L21 12"/>',
  lines: '<path d="M12 4.500c5 0 8.500 3 8.500 7.200S17 19.500 12 19.500s-8.500-3.300-8.500-7.800S7 4.500 12 4.500z M12.300 8.500c2.400 0 4 1.300 4 3.200s-1.700 3.500-4.200 3.500-4.300-1.500-4.300-3.500 2-3.200 4.500-3.200z"/>', edge: '<path d="M6.500 4.500l7-1 6 5-1 7.500-6.500 4.500-7-3.500-.5-7z" stroke-dasharray="3.400 3.200"/>',
  trail: '<path d="M6 20.500c0-5.500 12-5 12-11 0-3-3.500-3.500-3.500-6.500" stroke-dasharray="3 3.400"/>', pic: '<rect x="3.500" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.600"/><path d="M4 17.500l5-4 3 2 4-4 4.500 4"/>',
  grass: '<path d="M12 21C12 14 12.500 9 15 4 M12 21c-.5-5-2-9-5.500-12 M12 21c.8-4 3-7 7.500-8.500 M12 21c-1.500-3-4-4.500-7.500-5"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5 M12 8v.01"/>',
};
const chev = `<span class="chev">${ico('chev', 18, 2.4)}</span>`;
const TILE = { Rock: ['rock', '#EDEAE3', '#6B5F4C'], Forest: ['tree', '#E3EFE3', C.green], 'Look for': ['grass', '#EEF2D9', '#5C6B14'], Note: ['info', '#E4ECF3', '#3B5F7E'] };
const tint = c => [`color-mix(in srgb, ${c} 16%, #fff)`, c];
const nat = (kind, title, text, look) => { const [i, bg, fg] = look ? [look[0], ...tint(look[1])] : TILE[kind] || TILE.Note; return `<div class="nat"><span class="tile" style="background:${bg};color:${fg}">${ico(i, 24, 1.8)}</span><div style="flex:1">${TILE[kind] && kind !== 'Note' ? `<span class="kind">${kind}</span>` : ''}<span class="t">${esc(title)}</span><p>${esc(text)}</p></div></div>`; };

// ---------- state
let M, dem, official = [], lines = {}, net = null, walked = new Set(), climbed = new Set(), version = 0, blocked = new Set();
let STOPS = { stops: [], routes: {}, net: {} }, stopById = new Map();
const ui = { view: 'map', arg: null, draw: null, seed: 1, loop: null, home: null, walk: null, follow: false, me: null, free: false, legs: null, busy: null, newer: false };

function recompute() {
  version++; ui.home = null;
  const segs = data.tracks.map(t => t.segs);
  if (net) {
    walked = coverage(net, segs);
    for (const [id, v] of Object.entries(data.marks)) v ? walked.add(id) : walked.delete(id);
  } else walked = new Set();
  blocked = new Set(Object.keys(data.closed));
  climbed = new Set();
  for (const h of HILLS) {
    const r = h.reach || 90, m = data.hills[h.id];
    if (m ?? segs.some(t => t.some(s => s.some((p, i) => dist(p, h.p) < r || (i && dist(s[i - 1], p) < 250 && dist(p, h.p) < 400 && nearestOnLine([s[i - 1], p], cumulative([s[i - 1], p]), h.p).d < r))))) climbed.add(h.id);
  }
  if (M) { drawNet(); drawHills(); }
}
const drawNet = () => M.set('net', net ? net.edges.map(e => line(e.pts, { i: e.i, w: walked.has(e.id), c: blocked.has(e.id) })) : []);
const drawHills = () => M.hills(climbed, ui.view === 'place' ? ui.arg : nb.lit(), stack[0]?.path === 'explore' && ['', 'hills', 'rock'].includes(topic()) || stack[0]?.path === 'notebook'); // Explore colors hills by their rock
const stats = () => { const d = net ? net.edges.reduce((s, e) => s + (walked.has(e.id) ? e.len : 0), 0) : 0, all = HILLS.filter(h => h.seven); return { done: d, total: net?.total || 0, pc: net ? d / net.total * 100 : 0, hills: all.filter(h => climbed.has(h.id)).length, of: all.length }; };
const pct = p => p > 0 && p < 1 ? '<1%' : p < 100 && p > 99 ? '99%' : Math.round(p) + '%';

// ---------- routes
const routeCache = new Map();
/** Everything the screens need to know about a line: profile, hills passed, new and walked parts. */
function facts(r) {
  const k = `${r.id}:${version}:${r.pts.length}:${r.pts[0]}`; if (routeCache.has(k)) return routeCache.get(k);
  const pr = profile(r.pts, dem), cum = cumulative(r.pts), step = 20, pts = resample(r.pts, step), L = pr.len, u = L / (pts.length - 1);
  const seen = new Set(), kinds = []; let fresh = 0, old = 0, off = 0, shut = false;
  for (const p of pts.slice(1)) {
    const s = net && snap(net, p, 45); if (!s) { off += u; kinds.push('new'); continue; }
    const e = net.edges[s.e], b = s.e + ':' + Math.floor(s.at / step); if (blocked.has(e.id)) shut = true;
    if (walked.has(e.id)) { old += u; kinds.push('old'); } else { kinds.push('new'); if (!seen.has(b)) { seen.add(b); fresh += u; } }
  }
  for (let i = 1; i < kinds.length - 1; i++) if (kinds[i - 1] === kinds[i + 1]) kinds[i] = kinds[i - 1];
  const spans = []; kinds.forEach((q, i) => { const l = spans.at(-1); if (l && l.k === q) l.b = (i + 1) * u; else spans.push({ k: q, a: i * u, b: (i + 1) * u }); });
  const hills = HILLS.map(h => ({ h, n: nearestOnLine(r.pts, cum, h.p) })).filter(x => x.n.d < (x.h.reach || 90)).map(x => ({ ...x.h, at: x.n.at })).sort((a, b) => a.at - b.at);
  const f = { ...pr, cum, spans, hills, fresh, old, off, shut, min: walkingMinutes(L, pr.up, pr.down), loop: isLoop(r) };
  routeCache.set(k, f); if (routeCache.size > 150) routeCache.delete(routeCache.keys().next().value); return f;
}
/** Whether a line ends where it began. Lists ask this of every route, so it does without the rest of the facts. */
const loops = new WeakMap(), isLoop = r => { let v = loops.get(r.pts); if (v === undefined) loops.set(r.pts, v = dist(r.pts[0], r.pts.at(-1)) < Math.max(120, cumulative(r.pts).at(-1) * .05)); return v; };
const nameFor = (pts, from) => { const hs = facts({ id: 'n' + uid(), pts }).hills.sort((a, b) => b.h - a.h).slice(0, 2).sort((a, b) => a.at - b.at).map(h => h.name); return hs.length > 1 ? `${hs[0]} and ${hs[1]}` : hs.length ? `Over the ${hs[0]}` : from ? `Around ${from}` : 'My route'; };
const startOf = id => STOPS.net[id] ? id : STARTS[0];
/** A round walk from a stop and back to it. The length counts the way between the stop and the paths. */
function makeLoop(stopId, length, seed, past) {
  const id = startOf(stopId), stop = stopById.get(id), way = STOPS.net[id]; if (!net || !way) return null; const at = snap(net, way.w.at(-1), 900, e => net.part[e.a] === net.main); if (!at) return null;
  const treats = new Map();
  for (const h of HILLS) if (!climbed.has(h.id)) { let b = null; net.nodes.forEach((n, i) => { const d = dist(n.p, h.p); if (d < 120 && (!b || d < b.d)) b = { i, d }; }); if (b) treats.set(b.i, h.seven ? 1200 : 700); }
  if (past) { let b = null; net.nodes.forEach((n, i) => { const d = dist(n.p, past); if (net.part[i] === net.main && (!b || d < b.d)) b = { i, d }; }); treats.clear(); treats.set(b.i, 9000); }
  const l = suggestLoop(net, at, Math.max(2500, length * 1000 - 2 * way.d), { walked, blocked, treats, seed }); if (!l) return null;
  const pts = [...way.w, ...legsToLine(net, l.legs), ...[...way.w].reverse()]; return { id: `loop-${id}-${length}-${seed}-${version}${past ? '-' + past.join() : ''}`, name: nameFor(pts, stop.n), stop: id, pts };
}

// ---------- bus, tram and train stops
const KIND = { bus: 'Bus', tram: 'Tram', train: 'Train' };
/** "Bus 521 and 561", or just what kind of stop it is where the lines are not known. */
const serves = t => { if (!t.l) return `${KIND[t.m]} ${t.m === 'train' ? 'station' : 'stop'}`; const of = l => /^R/.test(l) ? 'Train' : /^6\d$/.test(l) ? 'Tram' : 'Bus', by = {}; for (const l of t.l) (by[of(l)] ||= []).push(l); return Object.entries(by).map(([k, v], i) => `${i ? k.toLowerCase() : k} ${v.length > 1 ? v.slice(0, -1).join(', ') + ' and ' + v.at(-1) : v[0]}`).join(', '); };
const vrs = t => /^5[5-7]\d{3}$/.test(t.id) ? `https://www.vrs.de/en/his/haltestelle/de:05382:${t.id}` : /^6[5-8]\d{3}$/.test(t.id) ? `https://www.vrs.de/en/his/haltestelle/de:05314:${t.id}` : null;
const getThere = t => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(stopName(data.settings.home))}&destination=${t.p[1]},${t.p[0]}&travelmode=transit`;
const sign = (t, z = 40) => t.m !== 'bus' ? `<span class="halt rail" style="--z:${z}px">${ico(t.m, z * .64, 2)}</span>` : `<span class="halt" style="--z:${z}px" aria-hidden="true">H</span>`;

// ---------- rides from the timetable in the app
let T = null; // the timetable, once it has loaded
const spot = id => stopById.get(id) || T?.hubs.find(h => h.id === id), stopName = id => spot(id)?.n || '', rareStop = t => t.f && !t.f[2] ? t.f[1] ? 'no service on Sundays' : 'no service at weekends' : '';
const nowMin = () => toMin(clock(new Date())), changes = n => n ? `${n} change${n > 1 ? 's' : ''}` : 'direct', span = m => m < 60 ? `${m}\u00a0min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;
const tag = g => `<b class="ln ${g.kind}">${esc(g.line)}</b>`, KINDS = { bus: 'Bus', tram: 'Tram', train: 'Train', ferry: 'Ferry' };
const vehicle = g => g.kind === 'bus' && /^R/.test(g.line) ? `Replacement bus ${g.line}` : `${KINDS[g.kind]} ${g.line}`;
/** The next way from home to a stop: today if there is one, else tomorrow morning. */
function nextRide(id, from = data.settings.home) {
  if (!T || from === id) return null; const d = germanDay(), r = T.ride(from, id, d, { after: nowMin() }); if (r) return { ...r, day: d }; const e = plusDays(d, 1), m = T.ride(from, id, e, { by: 600 }) || T.ride(from, id, e, { after: 600 }); return m && { ...m, day: e, tomorrow: true };
}
const when = (time, icon, t, s, off) => `<div class="when${off ? ' off' : ''}"><time>${time}</time>${icon}<div><span class="t">${esc(t)}</span>${s ? `<p>${esc(s)}</p>` : ''}</div></div>`, dot = i => `<span class="dot">${ico(i, 18, 2.2)}</span>`;
/** Every step of a ride, one line each. */
const steps = r => r.legs.map(g => g.walk ? when(toTime(g.at), dot('shoe'), `Walk to ${stopName(g.to)}`, `${g.walk} min`) : when(toTime(g.at), tag(g), stopName(g.from), `${/^Rep/.test(vehicle(g)) ? 'Replacement bus towards' : 'Towards'} ${g.head}, ${span(g.end - g.at)}`)).join('');
/** One ride as a row that opens to show its steps. */
function rideRow(r, key, name, last) {
  const open = ui.legs === key; return `<button class="row" data-act="legs" data-arg="${esc(key)}" aria-expanded="${open}"><span class="grow"><strong>${esc(name)}</strong><span class="s legs">${r.legs.map(g => g.walk ? ico('shoe', 16, 2.2) : tag(g)).join('')}<span>${span(r.end - r.at)}, ${changes(r.changes)}</span></span></span><span class="chev turn">${ico('chev', 18, 2.4)}</span></button>${open ? steps(r) + when(toTime(r.end), sign(spot(last), 32), stopName(last), 'Arrival') : ''}`;
}
/** Departures at a stop, by line and direction. */
function board(t) {
  const d = germanDay(), m = nowMin(); let day = d, list = T.departures(t.id, d, m); if (!list.length) { day = plusDays(d, 1); list = T.departures(t.id, day); }
  const by = new Map(); for (const x of list) { const k = x.line + '|' + x.head; if (!by.has(k)) by.set(k, { ...x, at: [] }); by.get(k).at.push(x.at); }
  return { day, today: day === d, rows: [...by.values()].sort((a, b) => a.at[0] - b.at[0]) };
}
/** The closest stop to a place that is served all week. */
const stopNear = p => Object.keys(STOPS.net).map(id => stopById.get(id)).filter(t => t && t.f?.[2] >= 8).map(t => ({ t, d: dist(t.p, p) })).sort((a, b) => a.d - b.d)[0];

/** The closest stops to a route: a for its start, and b for its end when it is no loop. */
const stopCache = new Map();
function stopsOf(r) {
  const key = r.id + ':' + r.pts.length, had = stopCache.get(key); if (had) return had; const id = r.info?.id || r.official, own = id && STOPS.routes[id], loop = isLoop(r);
  const o = own ? Array.isArray(own) ? { a: own } : own : loop ? { a: reach3(r.pts, r.stop) } : { a: reach3(slice(r.pts, facts(r).cum, 0, 30)), b: reach3(slice(r.pts, facts(r).cum, facts(r).len - 30, facts(r).len)) };
  stopCache.set(key, o); if (stopCache.size > 80) stopCache.delete(stopCache.keys().next().value); return o;
}
function reach3(pts, first) {
  if (!net) return []; const cum = cumulative(pts), out = [];
  const near = Object.entries(STOPS.net).map(([s, n]) => ({ s, w: n.w, rough: n.d + nearestOnLine(pts, cum, n.w.at(-1)).d })).sort((a, b) => a.rough - b.rough).slice(0, 14);
  if (first) { const i = near.findIndex(n => n.s === first), n = i >= 0 ? near.splice(i, 1)[0] : { s: first, w: STOPS.net[first]?.w || [pts[0]] }; near.unshift({ ...n, rough: 0 }); }
  for (const n of near) {
    const rail = stopById.get(n.s).m !== 'bus'; if (n.rough > 4000 || (out.length > 1 && !rail) || (out.length > 1 && out.some(o => stopById.get(o.s).m !== 'bus'))) continue;
    const e = n.w.at(-1), p = nearestOnLine(pts, cum, e), a = snap(net, e), b = snap(net, p.p, 600); let way = n.w;
    if (p.d > 25) { const l = a && b && routeThrough(net, [a, b], { blocked }); if (!l) continue; way = [...n.w, ...legsToLine(net, l)]; }
    const w = [way[0]]; for (const q of resample(way, 12).slice(1)) { w.push(q); const m = nearestOnLine(pts, cum, q); if (m.d < 18) { w.push(m.p); break; } } if (w.length < 2) w.push(p.p);
    out.push({ s: n.s, d: Math.round(cumulative(w).at(-1)), w });
  }
  return first ? out : out.sort((a, b) => a.d - b.d);
}
/** The stops in use for a route: the closest, or the ones picked by hand. */
function picked(r) {
  const o = stopsOf(r), p = data.settings.from[r.id] || {}, of = k => o[k]?.find(x => x.s === p[k]) || o[k]?.[0]; return { a: of('a'), b: isLoop(r) ? null : of('b') };
}
/** The whole walk, from stop to stop. */
function door(r) {
  const { a, b } = picked(r), loop = isLoop(r); if (!a && !b) return r;
  return { id: `${r.id}@${a?.s}-${b?.s}`, name: r.name, tint: colorOf(r), pts: r.stop && a?.s === r.stop ? r.pts : fromStop(r.pts, loop, a?.w, b?.w) };
}
/** The route as walked from the chosen stop: a loop begins where the way from the stop meets it. */
const begun = r => { const { a } = picked(r); if (!a || !isLoop(r) || r.stop === a.s) return r; const pts = startAt(r.pts, a.w.at(-1)); return pts === r.pts ? r : { id: r.id, name: r.name, tint: colorOf(r), pts }; };
const away = w => w.d < 25 ? 'at the route' : `${km(w.d)} away`;
const halfRow = (r, w, k) => { const t = stopById.get(w.s); return row('go', 'stops/' + r.id, sign(t), t.n, `${serves(t)}, ${away(w)}`, `${k ? `<span class="sub">${k}</span>` : ''}${chev}`); };

// ---------- the way: places, turns and pictures along a walk
let J = null, ABOUT = {}, PICS = [], WALKS = {}; // forks and crossings, descriptions, and pictures
const allPlaces = () => [...HILLS, ...SPOTS], picOf = id => PICS.find(p => p.at === id);
const wayCache = new Map();
/** What a walk from stop to stop passes: its places in order, its turns, and both cut into stages. */
function theWay(D) {
  const key = `${D.id}:${D.pts.length}:${D.pts[0]}`; if (wayCache.has(key)) return wayCache.get(key); const f = facts(D);
  const by = [...f.hills.map(h => ({ ...h, hill: true })), ...SPOTS.map(s => ({ s, n: nearestOnLine(D.pts, f.cum, s.p) })).filter(x => x.n.d < ({ Inn: 100, Bar: 100, Building: 145, Ruin: 145 }[x.s.kind] || 55)).map(x => ({ ...x.s, at: x.n.at }))].sort((a, b) => a.at - b.at);
  const rank = p => (p.kind === 'Bar' ? -1 : 0) + (p.seven ? 3 : 0) + (p.hill || ['Inn', 'Ruin'].includes(p.kind) ? 2 : 0) + (picOf(p.id) ? 1 : 0), main = []; // places close together would only repeat each other
  for (const p of [...by].sort((a, b) => rank(b) - rank(a))) if (p.at > 150 && p.at < f.len - 150 && main.every(q => Math.abs(q.at - p.at) > 220)) main.push(p);
  main.sort((a, b) => a.at - b.at); const turns = J ? directions(D.pts, J) : [], o = { by, main, turns, stages: J ? stages(f.len, main, turns) : [] };
  if (J) { wayCache.set(key, o); if (wayCache.size > 90) wayCache.delete(wayCache.keys().next().value); } return o;
}
/** "80 m up", or "level" for a stretch of a walk. */
const slope = (f, a, b) => { const i = d => Math.round(d / f.len * (f.z.length - 1)), c = climb(f.z.slice(i(a), i(b) + 1)), r = m => Math.round(m / 10) * 10, u = r(c.up), d = r(c.down); return [u > 9 && (u >= d || u > 39 && u * 3 > d) ? `${u}\u00a0m up` : '', d > 9 && (d > u || d > 39 && d * 3 > u) ? `${d}\u00a0m down` : ''].filter(Boolean).join(', ') || 'level'; };
const face = p => picOf(p.id) ? `<img class="face" src="pics/${picOf(p.id).f}-s.webp" alt="" loading="lazy">` : p.hill ? pinIcon(p.rock) : look1(p.kind);
const step = (t, from = 0, act = 'show', arg = t.p) => `<button class="row step" data-act="${act}" data-arg="${esc(arg)}"><span class="dot">${ico(t.go === 'back' ? 'turn' : t.go, 19, 2.3)}</span><span class="grow">${esc(sayTurn(t))}</span><span class="sub">${km(t.at - from)}</span></button>`;
/** Turns and places in one row, to go through a walk on the map before setting off. */
const tour = D => { const w = theWay(D); return w.tour ||= [{ at: 0, start: true, p: D.pts[0] }, ...w.turns, ...w.main, { at: facts(D).len, end: true, p: D.pts.at(-1) }].sort((a, b) => a.at - b.at); };
/** The walk as a list of stages. Each one opens to show its turns. */
function wayList(r, D) {
  const w = theWay(D), f = facts(D), { a, b } = picked(r), end = stopById.get((b || a)?.s); if (!w.stages.length) return '';
  return `<h2>The way</h2><div class="group">${w.stages.map((s, i) => { const open = ui.leg === `${r.id}:${i}`, n = s.turns.length, name = s.to.end ? end ? `${facts(r).loop ? 'Back to' : 'To'} ${end.n}` : facts(r).loop ? 'Back to the start' : 'To the end' : s.to.name;
    return `<button class="row" data-act="leg" data-arg="${esc(r.id)}:${i}" aria-expanded="${open}">${s.to.end ? end ? sign(end) : dot('flag') : face(s.to)}<span class="grow"><strong>${esc(name)}</strong><span class="s">${[km(s.len), slope(f, s.from.at, s.to.end ? f.len : s.to.at), n ? `${n}\u00a0turn${n > 1 ? 's' : ''}` : 'no turns'].join(', ')}</span></span><span class="chev turn">${ico('chev', 18, 2.4)}</span></button>${open ? `<div class="steps">${s.turns.map(t => step(t, 0, 'go', `step/${r.id}/${tour(D).indexOf(t)}`)).join('') || '<p class="sub">No turns. Stay on the way.</p>'}${s.to.end ? '' : `<button class="row step" data-act="go" data-arg="step/${esc(r.id)}/${tour(D).indexOf(s.to)}"><span class="dot">${ico(s.to.hill ? 'hill' : KIND_ICON[s.to.kind][0], 19, 2)}</span><span class="grow"><b>${esc(s.to.name)}</b></span><span class="sub">${km(s.to.at)}</span></button>`}</div>` : ''}`; }).join('')}</div>
    <div class="btns small"><button class="btn" data-act="go" data-arg="step/${esc(r.id)}/0">${ico('map', 19)}Go through it on the map</button></div>
    <p class="note">When you press Start walk, the app shows each turn as you come to it and tells you when you leave the route. It works without a signal.</p>`;
}
/** Pictures of what a walk passes, in walking order. */
const picCard = p => `<button data-act="go" data-arg="pic/${p.id}"><img src="pics/${p.f}.webp" alt="${esc(p.t)}" loading="lazy" width="${p.w}" height="${p.h}"><span>${esc(p.t)}</span></button>`;
const strip = list => list.length ? `<div class="strip${list.length === 1 ? ' one' : ''}">${list.map(picCard).join('')}</div>` : '';
/** Pictures along a walk, in walking order: places on the way, hills it passes close by, and the hill it is named after. */
const picsOn = D => {
  const by = theWay(D).by, cum = facts(D).cum, near = p => { const h = HILLS.find(h => h.id === p.at), n = h && nearestOnLine(D.pts, cum, h.p); return n && (n.d < (h.seven ? 350 : 250) || D.name?.includes(h.name)) ? n.at : null; };
  return PICS.map(p => ({ p, at: by.find(b => b.id === p.at)?.at ?? near(p) })).filter(x => x.at != null).sort((a, b) => a.at - b.at).map(x => x.p);
};
/** Pictures of the places on the map. Only those whose spot was recorded get a pin with a point. */
const picPins = list => list.map(p => ({ id: p.id, p: p.p, name: p.t, about: !p.x, many: 'photos', key: '', art: `<i style="background-image:url(pics/${p.f}-s.webp)"></i>` }));
const PICS_FROM = 13; // on the plain map they wait until someone looks closer, so that the overview stays calm
function picsNow() {
  const v = ui.view, root = stack[0]?.path;
  if (v === 'map') return data.settings.layers.pics !== false && ground !== 'bare' && M.map.getZoom() >= PICS_FROM ? PICS : [];
  if (v === 'topic' || v === 'explore') return topic() === 'photos' ? PICS : [];
  if (v === 'route') return picsOn(door(findRoute(ui.arg)));
  if (v === 'place') return PICS.filter(p => p.at === ui.arg);
  if (v === 'pic') { const r = stack.findLast(e => e.r)?.r, all = topic() === 'photos' ? PICS : r ? picsOn(door(r)) : [], own = PICS.find(p => p.id === ui.arg); return own && !all.includes(own) ? [...all, own] : all; }
  return [];
}
const pinRoom = () => { const q = room(); return { ...q, right: q.right + 24, top: q.top + 24 }; }; // pins stand above their place
/** A stack opens by going closer. Pictures that share one spot open the page of their place. */
function openPics(g) {
  const pts = g.map(o => o.p), again = ui.view === 'pic'; if (g.length === 1) return go('pic/' + g[0].id, again, true);
  if (pts.some(p => dist(p, pts[0]) > 12) && M.map.getZoom() < 16.8) { ui.free = true; M.fit(bounds(pts), pinRoom(), { maxZoom: 17 }); return wholeBtn(); }
  go('place/' + PICS.find(p => p.id === g[0].id).at, again);
}
/** What the banner says while walking: the way to the start, back to the route, or the next turn. */
function nextMove(w) {
  const f = facts(w.r), me = ui.me, start = w.r.pts[0];
  if (w.off && w.at < 20 && me) return { icon: 'loc', big: km(dist(me, start)), small: `to the start, ${towards(me, start)}` };
  if (w.off) return { icon: 'info', off: true, big: km(w.off), small: `off the route${me ? `, it is ${towards(me, nearestOnLine(w.r.pts, f.cum, me).p)} of you` : ''}` };
  const t = theWay(w.r).turns.find(t => t.at > w.at - 8), d = t ? t.at - w.at : f.len - w.at;
  if (!t) return { icon: 'flag', big: km(d), small: 'to the finish' };
  const say = sayTurn(t); return { icon: t.go === 'back' ? 'turn' : t.go, big: d < 20 ? 'Now' : km(d), small: d < 20 ? say : `then ${say[0].toLowerCase()}${say.slice(1)}` };
}
/** The next few turns and places of a walk. */
function comingUp(w) {
  const o = theWay(w.r), next = [...o.turns.filter(t => t.at > w.at + 5), ...o.main.filter(p => p.at > w.at + 20)].sort((a, b) => a.at - b.at).slice(0, 4);
  return next.length ? `<div class="group ahead">${next.map(x => x.go ? step(x, w.at) : `<button class="row step" data-act="go" data-arg="place/${x.id}"><span class="dot">${ico(x.hill ? 'hill' : KIND_ICON[x.kind][0], 19, 2)}</span><span class="grow"><b>${esc(x.name)}</b></span><span class="sub">${km(x.at - w.at)}</span></button>`).join('')}</div>` : '';
}

/** A past walk as a line on the map. */
const walkLine = id => { const t = data.tracks.find(t => t.id === id); return t && { id: 'walk-' + t.id, name: t.name, tint: C.walked, pts: t.segs.flat() }; };
function findRoute(id) {
  if (ui.loop?.id === id) return ui.loop; if (ui.home?.id === id) return ui.home; if (ui.far?.walk?.id === id) return ui.far.walk;
  const o = lines[id] && official.find(o => o.id === id); if (o) return o.route ||= { id, name: o.name, pts: lines[id], info: o };
  return data.routes.find(r => r.id === id) || stack.findLast(e => e.r?.id === id)?.r || (ui.walk?.r.id === id ? ui.walk.r : null);
}
/** A route keeps one color everywhere: on the map, in lists, in its chart. Suggested loops are green until they are saved. */
const colorOf = r => { if (r?.tint) return r.tint; const c = r?.info?.c ?? r?.c ?? official.find(o => o.id === r?.official)?.c; return c != null ? PALETTE[c] : r && data.routes.includes(r) ? PALETTE[data.routes.indexOf(r) % PALETTE.length] : C.green; };
const leastUsed = () => { const n = PALETTE.map((_, c) => data.routes.filter(r => r.c === c).length); return n.indexOf(Math.min(...n)); };
/** The way from the stop to the route, dotted, with the stop at its end. */
function drawWay(r) {
  const o = r && stopsOf(r), now = r && picked(r), all = r ? ['a', 'b'].flatMap(k => (ui.view === 'stops' ? o[k] || [] : now[k] ? [now[k]] : []).map(w => ({ w, on: now[k]?.s === w.s }))) : [];
  M.set('access', all.filter(x => x.on && x.w.d > 25).map(x => line(x.w.w))); M.set('from', all.map(({ w, on }) => { const t = stopById.get(w.s); return point(t.p, { id: t.id, n: t.n, rank: on ? 0 : 1, icon: (t.m === 'bus' ? 'halt' : t.m) + (on ? '-big' : '') }); }));
}
let routeId = null;
function drawRoute(r, upto) {
  if ((r?.id ?? null) !== routeId) { routeId = r?.id ?? null; M.fade(!!r); }
  if (!r) return;
  const f = facts(r); let sp = f.spans.map(s => ({ ...s }));
  if (upto != null) sp = [{ k: 'done', a: 0, b: upto }, { k: 'new', a: upto, b: f.len }].filter(s => s.b - s.a > 1);
  M.set('route', sp.map(s => line(slice(r.pts, f.cum, s.a, s.b), { k: s.k, c: colorOf(r) })));
}
function thumb(r) {
  const [[w, s], [e, n]] = bounds(r.pts), my = la => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) * 180 / Math.PI;
  const cx = (w + e) / 2, cy = (my(s) + my(n)) / 2, span = Math.max(e - w, my(n) - my(s)) * 1.35, k = 64 / span;
  const T = my(AREA[3]), B = my(AREA[1]), W = (AREA[2] - AREA[0]) * k, H = (T - B) * k, x = p => 32 + (p[0] - cx) * k, y = p => 32 - (my(p[1]) - cy) * k;
  const d = 'M' + resample(r.pts, 60).map(p => x(p).toFixed(1) + ',' + y(p).toFixed(1)).join('L');
  return `<span class="thumb" style="background:#DDEBC4 url(data/relief-small.webp) ${x([AREA[0]]).toFixed(1)}px ${(32 - (T - cy) * k).toFixed(1)}px / ${W.toFixed(1)}px ${H.toFixed(1)}px no-repeat"><svg width="64" height="64" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" stroke="#fff" stroke-width="5"/><path d="${d}" stroke="${C.green}" stroke-width="2.6"/></svg></span>`;
}
function chart(r, at, small) {
  const f = facts(r), w = 362, h = small ? 46 : 108, top = small ? 4 : 44, lo = Math.min(...f.z), hi = Math.max(...f.z), a = Math.floor((lo - 15) / 50) * 50, b = Math.max(hi + 12, a + 120);
  const X = d => d / f.len * w, Y = z => top + h - (z - a) / (b - a) * h, zat = d => { const i = Math.min(f.z.length - 1, d / f.len * (f.z.length - 1)), j = Math.floor(i); return f.z[j] + ((f.z[j + 1] ?? f.z[j]) - f.z[j]) * (i - j); };
  const spans = at != null ? [{ k: 'old', a: 0, b: at }, { k: 'new', a: at, b: f.len }] : f.spans;
  const path = (s, close) => { const ds = [s.a, ...f.d.filter(d => d > s.a && d < s.b), s.b]; return 'M' + ds.map(d => X(d).toFixed(1) + ',' + Y(zat(d)).toFixed(1)).join('L') + (close ? `L${X(s.b).toFixed(1)},${top + h}L${X(s.a).toFixed(1)},${top + h}Z` : ''); };
  const own = colorOf(r), col = k => k === 'new' ? own : C.walked; let g = '';
  if (!small) for (const e of [100, 200, 300, 400]) if (e > a + 30 && e < b - 5 && ((b - a) < 260 || e % 200 === 0)) g += `<path d="M0,${Y(e)}H${w}" stroke="#DCE3DA"/><text x="${w}" y="${Y(e) - 5}" text-anchor="end">${e} m</text>`;
  for (const s of spans) if (s.b > s.a) g += `<path d="${path(s, 1)}" fill="${col(s.k)}" opacity=".14"/><path d="${path(s)}" fill="none" stroke="${col(s.k)}" stroke-width="${small ? 2.6 : 3}" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (at != null) g += `<circle cx="${X(at)}" cy="${Y(zat(at))}" r="6.500" fill="${C.blue}" stroke="#fff" stroke-width="2.5"/>`;
  if (!small) {
    for (const p of f.hills) g += `<circle cx="${X(p.at)}" cy="${Y(zat(p.at))}" r="4" fill="${own}" stroke="#fff" stroke-width="2"/>`;
    const p = [...f.hills].sort((m, n) => n.h - m.h)[0], on = along(), d = on != null ? Math.min(f.len, on) : p ? p.at : f.d[f.z.indexOf(hi)];
    g += `<g id="mark">${mark(X(d), Y(zat(d)), on != null ? `${km(d)}, ${Math.round(zat(d))} m` : p ? `${p.name}, ${p.h} m` : `${Math.round(hi)} m`, w, top + h, on != null ? C.ink : own)}</g><text x="0" y="${top + h + 18}">Start</text><text x="${w}" y="${top + h + 18}" text-anchor="end">${km(f.len)}</text>`;
  }
  return `<div class="chart" ${small ? '' : 'id="chart"'}><svg viewBox="0 0 ${w} ${top + h + (small ? 0 : 22)}" width="100%" style="overflow:visible" role="img" aria-label="Height profile, from ${Math.round(lo)} to ${Math.round(hi)} metres">${g}</svg></div>`;
}
function mark(x, y, t, w, base, own) { const tw = t.length * 7 + 22, l = Math.max(0, Math.min(w - tw, x - tw / 2)); return `<path d="M${x},26V${base}" stroke="${C.ink}" opacity=".35"/><circle cx="${x}" cy="${y}" r="5.500" fill="${own}" stroke="#fff" stroke-width="2.500"/><rect x="${l}" width="${tw}" height="27" rx="13.500" fill="${C.ink}"/><text x="${l + tw / 2}" y="18" text-anchor="middle" style="stroke:none;fill:#fff;font-size:13px;font-weight:600">${esc(t)}</text>`; }
/** How far along the open route the finger last was, in meters. */
const along = () => ui.along?.path === stack.at(-1)?.path ? ui.along?.d : null;
/** A finger on the height profile shows the same spot on the map. */
function scrub(r) {
  const el = drawer.body.querySelector('#chart'), f = facts(r); if (along() != null) M.spot(pointAt(r.pts, f.cum, along())); if (!el) return;
  const svg = el.querySelector('svg'), lo = Math.min(...f.z), hi = Math.max(...f.z), a = Math.floor((lo - 15) / 50) * 50, b = Math.max(hi + 12, a + 120);
  slide(el, { start: uncover, move: x => {
    const q = svg.getBoundingClientRect(), t = Math.max(0, Math.min(1, (x - q.left) / q.width)), z = heightAt(f, t * f.len); ui.along = { path: stack.at(-1).path, d: t * f.len };
    el.querySelector('#mark').innerHTML = mark(t * 362, 152 - (z - a) / (b - a) * 108, `${km(t * f.len)}, ${Math.round(z)} m`, 362, 152, C.ink); spotAt(pointAt(r.pts, f.cum, t * f.len));
  } });
}
/** The open drawer covers the map, so it comes down to where both can be seen. */
function uncover() { if (!drawer.wide && drawer.snap === 'full') drawer.set('half'); }
let chase = 0;
/** Mark a spot of the route on the map. When the map was moved away from it, the map comes along. */
function spotAt(p) {
  M.spot(p); cancelAnimationFrame(chase); let n = 0; const q = room(), over = (v, a, b) => v < a ? v - a : v > b ? v - b : 0;
  const step = () => {
    if (M.map.isMoving()) { if (++n < 90) chase = requestAnimationFrame(step); return; } // the route is just being brought into view
    const { x, y } = M.map.project(p), dx = over(x, q.left - 20, innerWidth - q.right + 20), dy = over(y, q.top - 20, innerHeight - q.bottom + 10); if (Math.hypot(dx, dy) < 1 || ++n > 90) return;
    if (ui.follow) { ui.follow = false; $('#locateBtn').setAttribute('aria-pressed', 'false'); }
    const k = Math.hypot(dx, dy) < 3 || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : .22; M.map.panBy([dx * k, dy * k], { duration: 0 }); chase = requestAnimationFrame(step);
  };
  step();
}

// ---------- weather and sun
/* A forecast for the hills as a whole. It is fetched for two fixed spots, never for where the phone is, and the last one stays on the phone. */
let SKY = null; try { SKY = JSON.parse(localStorage.sky || 'null'); } catch { /* none yet */ }
const WX = (() => {
  const cloud = (y = 0, c = '#8E9C94') => `<path d="M7.200 ${17.6 + y}a4.100 4.100 0 0 1-.5-8.150 5.500 5.500 0 0 1 10.500-1A4.600 4.600 0 0 1 16.900 ${17.6 + y}Z" fill="${c}"/>`, drops = `<path d="M8.600 17.300l-1.200 3.200M12.600 17.300l-1.200 3.200M16.600 17.300l-1.200 3.200" stroke="#2178A8" stroke-width="2" stroke-linecap="round"/>`, rays = [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M12 2.300v2.300" transform="rotate(${a} 12 12)"/>`).join('');
  return { sun: `<circle cx="12" cy="12" r="4.700" fill="#E9A400"/><g stroke="#E9A400" stroke-width="2" stroke-linecap="round">${rays}</g>`, part: `<circle cx="15.800" cy="8.200" r="4.500" fill="#E9A400"/><path d="M6.600 19.200a3.800 3.800 0 0 1-.4-7.550 5.100 5.100 0 0 1 9.700-.9 4.250 4.250 0 0 1-.3 8.450Z" fill="#8E9C94" stroke="#FCFDFA" stroke-width="1.600"/>`, cloud: cloud(1), drizzle: cloud(-2.6) + '<path d="M9.900 17.300l-1.200 3.200M14.900 17.300l-1.200 3.200" stroke="#2178A8" stroke-width="2" stroke-linecap="round"/>', rain: cloud(-2.6, '#74827B') + drops, snow: cloud(-2.6) + '<g fill="#5FA3C4"><circle cx="8" cy="18" r="1.400"/><circle cx="12" cy="20.500" r="1.400"/><circle cx="16" cy="18" r="1.400"/></g>', fog: '<g stroke="#8E9C94" stroke-width="2.200" stroke-linecap="round"><path d="M6 8h12M4 12.500h13M7 17h12"/></g>', storm: cloud(-2.6, '#74827B') + '<path d="M12.800 14l-3.300 4.500h3l-1.300 4 4.300-5.500h-3l1.300-3Z" fill="#E9A400"/>' };
})();
const wx = (k, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${WX[k]}</svg>`;
const SKY_COLOR = { sun: '#F0B429', part: '#F6DC9A', cloud: '#C6CEC8', fog: '#DADFD9', drizzle: '#7FB3D0', rain: '#2178A8', snow: '#9CCBE0', storm: '#4A5296' };
let asking = 0;
async function fetchSky() {
  if (asking > Date.now() - 2e4 || SKY && Date.now() - SKY.at < 27e5 || document.hidden) return drawSky(); asking = Date.now();
  try { const r = await fetch(ASK, { signal: AbortSignal.timeout?.(15000), referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw 0; SKY = readSky(await r.json()); try { localStorage.sky = JSON.stringify(SKY); } catch { /* no room: it is asked again next time */ } } catch { /* the last one stays */ }
  drawSky(); if (stack.length && !stack.at(-1).menu && ['sky', 'route', 'plan'].includes(ui.view)) render();
}
/** The glance at the weather on the opening screen. */
function drawSky() {
  const el = $('#sky'), g = SKY && glance(SKY), on = !!g && ui.view === 'map' && !stack.at(-1)?.menu && !ui.walk; el.classList.toggle('away', !on); el.inert = !on; if (!g) return;
  const t = `${wx(g.kind, 30)}<span><b>${g.t}</b>${g.said}</span>`; if (el.was !== t) { el.innerHTML = el.was = t; el.setAttribute('aria-label', `Weather. ${g.t} ${g.said}`); }
}
const skyDay = () => ui.arg || nextDay().day, sayDay = d => d === germanDay() ? 'Today' : d === plusDays(germanDay(), 1) ? 'Tomorrow' : longDay(d);
const longF = format({ weekday: 'long', day: 'numeric', month: 'long' }), longDay = d => longF(new Date(d + 'T12:00:00Z'));
/** The minute the finger is at. A day opens at the present, or at noon. */
function skyMin(day) { if (ui.sky?.day !== day) { const m = nowMin(), { rise, set } = light(day); ui.sky = { day, min: ui.sky && !(day === germanDay() && ui.sky.day !== day) ? Math.max(rise, Math.min(set, ui.sky.min)) : day === germanDay() && m > rise && m < set ? Math.round(m / 5) * 5 : 720 }; } return ui.sky.min; }
const span24 = day => { const { rise, set } = light(day); return { rise, set, a: Math.floor(rise / 60), b: Math.ceil(set / 60) }; };
/** The hours of a day: the sky, the temperature by the Rhine, the rain, and the daylight that a finger moves through. */
function ribbon(day, min) {
  const { rise, set, a, b } = span24(day), w = 353, n = b - a, cw = w / n, X = m => (m / 60 - a) * cw, k = Math.ceil(n / 11), hs = Array.from({ length: n }, (_, i) => hourOf(SKY, day, a + i)), any = hs.some(Boolean), top = any ? 34 : 34, base = any ? 117 : 40; let s = '';
  for (let i = 0; i < n; i += k) { const g = hs.slice(i, i + k).filter(Boolean); if (!g.length) continue; const c = (i + Math.min(k, n - i) / 2) * cw, worst = g.reduce((m, h) => h.rain > m.rain ? h : m); s += `<g transform="translate(${(c - 12).toFixed(1)},${top})">${WX[kindOf(worst)]}</g><text x="${c.toFixed(1)}" y="77" text-anchor="middle" class="tp">${Math.round(g[0].lo)}°</text>`; }
  hs.forEach((h, i) => { if (h && isWet(h)) { const H = Math.max(2.5, Math.min(30, h.rain * 10)), W = Math.min(18, cw - 2); s += `<rect x="${((i + .5) * cw - W / 2).toFixed(1)}" y="${(base - 1 - H).toFixed(1)}" width="${W.toFixed(1)}" height="${H.toFixed(1)}" rx="${Math.min(4, H / 2)}" fill="#2178A8"/>`; } });
  if (any) s += `<path d="M0,${base}H${w}" stroke="#DCE3DA"/>${hs.some(h => h && isWet(h)) ? hs[0] && isWet(hs[0]) ? '' : `<text x="0" y="${base - 7}">Rain</text>` : `<text x="0" y="${base - 7}">No rain</text>`}`;
  const y = base + 9; s += `<rect y="${y}" width="${w}" height="14" rx="7" fill="#5A6196"/><rect x="${X(rise).toFixed(1)}" y="${y}" width="${(X(set) - X(rise)).toFixed(1)}" height="14" fill="url(#daylight)"/>`;
  const lab = n > 11 ? 3 : 2; for (let h = a; h <= b; h++) if (h % lab === 0) { const x = X(h * 60); s += `<text x="${x.toFixed(1)}" y="${y + 31}" text-anchor="${x < 8 ? 'start' : x > w - 8 ? 'end' : 'middle'}">${h}</text>`; }
  const x = X(min), t = clockAt(min), tw = t.length * 7 + 22, l = Math.max(0, Math.min(w - tw, x - tw / 2));
  return `<svg viewBox="0 0 ${w} ${y + 35}" width="100%" style="overflow:visible" aria-hidden="true"><defs><linearGradient id="daylight"><stop offset="0" stop-color="#F0A35A"/><stop offset=".2" stop-color="#F8D98A"/><stop offset=".8" stop-color="#F8D98A"/><stop offset="1" stop-color="#F0A35A"/></linearGradient></defs><path id="hand" d="M${x.toFixed(1)},${any ? 84 : 26}V${y}" stroke="${C.ink}" opacity=".3"/>${s}<g id="knob"><circle cx="${x.toFixed(1)}" cy="${y + 7}" r="9" fill="${C.ink}" stroke="#fff" stroke-width="3"/><rect x="${l.toFixed(1)}" width="${tw}" height="27" rx="13.500" fill="${C.ink}"/><text x="${(l + tw / 2).toFixed(1)}" y="18" text-anchor="middle" class="on">${t}</text></g></svg>`;
}
/** The weather at the minute under the finger. */
function reading(day, min) {
  const q = SKY && at(SKY, day, min); if (!q) return ''; const mm = q.rain >= WET ? `, ${q.rain < 1 ? q.rain.toFixed(1) : Math.round(q.rain)} mm` : '';
  return `${metrics([[`${Math.round(q.lo)}°`, 'By the Rhine'], [`${Math.round(q.hi)}°`, 'Großer Ölberg'], [q.gust, 'Gusts, km/h']])}<p class="sub said">${wx(kindOf(q), 20)}${SAY[kindOf(q)]}${mm}</p>`;
}
/** The hours of daylight of a day as a strip of colors. All days of the list share one scale. */
const strip24 = (d, a, b) => `<svg class="hrs" width="92" height="12" viewBox="0 0 ${b - a} 12" preserveAspectRatio="none" aria-hidden="true">${dayHours(SKY, d).map(h => `<rect x="${h.h - a + .04}" width=".92" height="12" fill="${SKY_COLOR[kindOf(h)]}"/>`).join('')}</svg>`;
const beam = { busy: false, want: null, shown: '', rest: 0 };
/** Light the map as the sun does at a minute of a day. A quick, coarser picture follows the finger, and the full one comes when it rests. */
function shine(day, min) {
  const t = +moment(day, toTime(min)); clearTimeout(beam.rest); if (beam.shown === t + '/1') return; const send = q => { if (beam.busy) { beam.want = q; return; } beam.busy = true; beam.w.postMessage(q); };
  if (!beam.w) { beam.w = new Worker(new URL('./light.js', import.meta.url), { type: 'module' }); beam.w.onmessage = ({ data: f }) => { beam.busy = false; if (f.px && ui.view === 'sky') { M.sun({ ...f, box: AREA }); beam.shown = f.t + '/' + f.k; } if (beam.want) { const q = beam.want; beam.want = null; send(q); } }; beam.w.onerror = () => { beam.busy = false; }; }
  send({ t, k: 2 }); beam.rest = setTimeout(() => { if (ui.view === 'sky') send({ t, k: 1 }); }, 180);
}
function skyBind() {
  const el = drawer.body.querySelector('#daybar'); if (!el) return; const day = skyDay(), { rise, set, a, b } = span24(day); shine(day, skyMin(day));
  slide(el, { start: uncover, move: x => {
    const q = el.getBoundingClientRect(), m = Math.max(rise, Math.min(set, Math.round((a * 60 + (x - q.left) / q.width * (b - a) * 60) / 5) * 5)); if (m === ui.sky.min) return; ui.sky.min = m;
    const d = document.createElement('div'); d.innerHTML = ribbon(day, m); for (const id of ['#hand', '#knob']) el.querySelector(id).replaceWith(d.querySelector(id)); el.setAttribute('aria-valuetext', clockAt(m)); const r = drawer.body.querySelector('#read'), h = reading(day, m); if (r && r.was !== h) r.innerHTML = r.was = h; shine(day, m);
  } });
  el.onkeydown = e => { const s = { ArrowRight: 15, ArrowLeft: -15 }[e.key]; if (s) { e.preventDefault(); ui.sky.min = Math.max(rise, Math.min(set, ui.sky.min + s)); render(); } };
}
// ---------- how far one gets
const FAR = { G: null, id: null, R: null, loading: null }, SUMMIT = 180; // metres: closer than this, a path counts as leading up a hill
/** The streets are only needed here, so they are fetched when someone asks how far they get. */
async function farReady(id) {
  await heights; FAR.streets ||= await getJson('streets'); if (FAR.G?.of !== net) { FAR.G = withStreets(net, FAR.streets); FAR.G.of = net; FAR.id = null; }
  const way = STOPS.net[id], start = FAR.G.start(id), at = start || way && snap(FAR.G, way.w.at(-1), 100, isPath), key = `${id}:${[...blocked].join()}`; if (!at) return false; if (FAR.id === key) return true;
  const R = reachFrom(FAR.G, dem, start ? [stopById.get(id).p] : way.w, at, blocked), on = e => isPath(e) && !blocked.has(e.id);
  R.hills = HILLS.map(h => { const s = snap(FAR.G, h.p, SUMMIT, on), t = s && R.trip(s); return t && { ...h, at: s, off: s.d, min: t.all, there: t.there }; }).filter(Boolean).sort((a, b) => a.min - b.min);
  Object.assign(FAR, { id: key, R, stop: id }); return true;
}
/** What is chosen on that screen: how long, when one leaves, and the place tapped. */
function far() {
  const id = startOf(data.settings.start), f = ui.far ||= { T: 180 }; if (f.id !== id) Object.assign(f, { id, pick: null, walk: null, shown: 0 });
  if (!f.own) { const day = germanDay(), m = Math.ceil(nowMin() / 5) * 5, { rise, set } = light(day), go = m > rise && m < set - 90; Object.assign(f, go ? { day, t0: m } : { day: m < 600 ? day : plusDays(day, 1), t0: 600 }); }
  f.dusk = light(f.day).set - f.t0; return f;
}
const FAR_STEP = 5, FAR_LOW = 30, farTop = () => Math.max(4, Math.min(10, Math.ceil(FAR.R.max / 60))) * 60;
/** The time one has, from none to the hours it takes to get everywhere. The bar turns dark where the sun has set. */
function farBar(f) {
  const w = 353, top = farTop(), X = m => m / top * w, y = 36, x = X(f.T), t = span(f.T), tw = t.length * 7.4 + 24, l = Math.max(0, Math.min(w - tw, x - tw / 2)), d = Math.max(0, Math.min(w, X(f.dusk))), n = top / 60;
  let s = `<defs><clipPath id="farEnds"><rect y="${y}" width="${w}" height="14" rx="7"/></clipPath><linearGradient id="farLight"><stop offset="0" stop-color="#F0A53A"/><stop offset="1" stop-color="#F8D98A"/></linearGradient></defs><g clip-path="url(#farEnds)"><rect y="${y}" width="${w}" height="14" fill="#5A6196"/><rect y="${y}" width="${d.toFixed(1)}" height="14" fill="url(#farLight)"/><rect id="farRest" x="${x.toFixed(1)}" y="${y}" width="${(w - x).toFixed(1)}" height="14" fill="#fff" opacity=".52"/></g>`;
  for (let h = 1; h <= n; h++) s += `<text x="${X(h * 60).toFixed(1)}" y="${y + 31}" text-anchor="${h === n ? 'end' : 'middle'}">${h} h</text>`;
  return `<svg viewBox="0 0 ${w} ${y + 35}" width="100%" style="overflow:visible" aria-hidden="true">${s}<g id="farKnob"><circle cx="${x.toFixed(1)}" cy="${y + 7}" r="9" fill="${C.ink}" stroke="#fff" stroke-width="3"/><rect x="${l.toFixed(1)}" width="${tw.toFixed(1)}" height="27" rx="13.500" fill="${C.ink}"/><text x="${(l + tw / 2).toFixed(1)}" y="18" text-anchor="middle" class="on">${t}</text></g></svg>`;
}
/** What the chosen time gives: paths, hills, when one is back, and whether it is still light then. */
function farRead(f) {
  const n = FAR.R.hills.filter(h => h.min <= f.T).length, over = f.T - f.dusk, sun = clockAt(f.t0 + f.dusk);
  return `${metrics([[km(FAR.R.metres(f.T)), 'Paths in reach'], [`${n} of ${FAR.R.hills.length}`, 'Hills'], [toTime(f.t0 + f.T), 'Back by']])}<p class="sub said">${over > 0 ? `<i class="dusk"></i>${over >= f.T ? 'All of it is after sunset' : `The last ${span(Math.ceil(over / 5) * 5)} ${over > 5 ? 'are' : 'is'} after sunset`} (${sun})` : `<i class="day"></i>Light until ${sun}, enough for ${span(Math.floor(f.dusk / 5) * 5)}`}</p>`;
}
/** The walk to the tapped place and home again, on other paths if the time allows. */
function farWalk(f) {
  if (!f.pick) return null; const q = FAR.R.walk(f.pick.at, f.T), k = q.pts.length + ':' + Math.round(q.len); if (f.walk?.k !== k) f.walk = { k, id: `far-${f.id}-${f.pick.at.e}-${Math.round(f.pick.at.at)}-${k}`, name: f.pick.hill ? f.pick.name : nameFor(q.pts, stopById.get(f.id).n), stop: f.id, pts: q.pts }; return f.walk;
}
function farCard(f) {
  const r = farWalk(f); if (!r) return `<p class="note">Tap a lit path on the map, or a hill below, to see the walk there and back.</p>`; const q = facts(r), t = FAR.R.trip(f.pick.at);
  return `<div class="group">${row('go', 'route/' + r.id, thumb(r), f.pick.name, `${hm(q.min)} there and back, ${km(q.len)}, ${Math.round(q.up / 10) * 10} m climb`, chev, `<br>${hm(t.there)} to get there${f.pick.note}`)}</div>`;
}
const topNote = h => h.off > 80 ? `, path passes ${Math.round(h.off / 10) * 10} m from the top` : '';
const farHills = () => `<h2>Hills, by time there and back</h2><div class="group" id="farHills">${FAR.R.hills.map(h => row('farHill', h.id, pinIcon(h.rock), h.name, `${hm(h.there)} to get there${topNote(h)}`, `<b class="tt">${hm(h.min)}</b>`)).join('')}</div>`;
/** Only what depends on the time changes while a finger moves. */
function farTime(m) {
  const f = far(), t = Math.max(FAR_LOW, Math.min(farTop(), Math.round(m / FAR_STEP) * FAR_STEP)); if (t === f.T && f.shown === t) return; f.T = t; farDraw(f); const b = drawer.body, el = b.querySelector('#farbar'); if (!el) return;
  const d = document.createElement('div'); d.innerHTML = farBar(f); for (const id of ['#farRest', '#farKnob']) el.querySelector(id).replaceWith(d.querySelector(id)); el.setAttribute('aria-valuetext', span(t)); b.querySelector('#farRead').innerHTML = farRead(f);
  if (f.pick) { const was = f.walk?.k; farWalk(f); if (f.walk.k !== was) { drawRoute(f.walk); b.querySelector('#farCard').innerHTML = farCard(f); $('#acts').querySelector('.main')?.setAttribute('data-arg', 'route/' + f.walk.id); } } farReach(f);
}
const farReach = f => drawer.body.querySelectorAll('#farHills .row').forEach((e, i) => e.classList.toggle('later', FAR.R.hills[i].min > f.T));
let farRun = 0;
/** Light the paths. On opening, the light runs out from the stop. */
function farDraw(f) {
  cancelAnimationFrame(farRun); if (f.shown || matchMedia('(prefers-reduced-motion: reduce)').matches) { f.shown = f.T; return M.glowTo({ time: f.T, dusk: f.dusk, calm: +!!f.pick }); }
  const t0 = performance.now(), step = t => { const k = Math.min(1, Math.max(0, t - t0) / 1100), e = 1 - (1 - k) ** 3; M.glowTo({ time: f.T * e, dusk: f.dusk, calm: 0 }); if (k < 1) farRun = requestAnimationFrame(step); else f.shown = f.T; }; farRun = requestAnimationFrame(step);
}
function farBind() {
  const f = far(); if (FAR.stop !== f.id || !FAR.R) return; if (FAR.on !== FAR.id) { FAR.on = FAR.id; M.glow(FAR.R.lines); f.shown = 0; } farDraw(f); farReach(f);
  const el = drawer.body.querySelector('#farbar'); if (!el) return; slide(el, { start: uncover, move: x => { const q = el.getBoundingClientRect(); farTime((x - q.left) / q.width * farTop()); } });
  el.onkeydown = e => { const s = { ArrowRight: 15, ArrowLeft: -15 }[e.key]; if (s) { e.preventDefault(); farTime(f.T + s); } };
}
function farOff() { if (!FAR.on) return; FAR.on = null; cancelAnimationFrame(farRun); M.glow(null); }
/** A place someone tapped, on the map or in the list. If it takes longer than the time chosen, the time grows to fit. */
function farPick(at, hill) {
  const f = far(), t = FAR.R.trip(at); if (!t) return toast('No open path leads there from this stop.'); const near = hill || [...HILLS, ...SPOTS].map(p => ({ p, d: dist(p.p, at.p) })).filter(x => x.d < 120).sort((a, b) => a.d - b.d)[0]?.p;
  f.pick = { at, name: near ? near.name : 'This spot', hill: !!near, note: hill ? topNote(hill) : '' }; if (t.all > f.T) f.T = Math.min(farTop(), Math.ceil(t.all / FAR_STEP) * FAR_STEP); farWalk(f); f.shown ||= f.T; uncover(); render(); drawer.body.scrollTo({ top: 0, behavior: 'smooth' }); M.fit(bounds(f.walk.pts), room(), { duration: 650 });
}

/** When a route would be walked: as planned, right now if the light lasts, or on the next morning. */
function setOff(id, f) {
  const p = plans().find(p => p.route === id); if (p) return { day: p.date, t0: toMin(p.time), how: 'as planned' }; const day = germanDay(), m = Math.ceil(nowMin() / 5) * 5, { rise, set } = light(day);
  return m >= rise && m + f.min <= set ? { day, t0: m, how: 'if you start now' } : m < 600 ? { day, t0: 600, how: 'if you start today at 10:00' } : { day: plusDays(day, 1), t0: 600, how: 'if you start tomorrow at 10:00' };
}
/** The weather along a route, under its height profile: the sky at each full hour where one would be then, and the stretches with rain. */
function wayWeather(f, day, t0) {
  if (!SKY) return null; const where = m => { let lo = 0, hi = f.len; if (m >= f.min) return f.len; for (let i = 0; i < 24; i++) { const c = (lo + hi) / 2; if (minutesTo(f, c) < m) lo = c; else hi = c; } return (lo + hi) / 2; }, o = onTheWay(SKY, day, t0, f.min, where, f.len); if (!o) return null;
  const w = 362, X = d => d / f.len * w; let last = -99, s = `<rect width="${w}" height="4" rx="2" fill="#E3E8E0"/>`; for (const q of o.wet) s += `<rect x="${X(q.a).toFixed(1)}" width="${Math.max(4, X(q.b) - X(q.a)).toFixed(1)}" height="4" rx="2" fill="${q.snow ? '#7DB6D2' : '#2178A8'}"/>`;
  for (const q of o.marks.length ? o.marks : [{ h: t0 / 60, at: 0 }]) { const x = Math.max(28, Math.min(w - 28, X(q.at))); if (x - last < 62) continue; last = x; const h = at(SKY, day, q.h * 60, heightAt(f, q.at)); if (h) s += `<path d="M${X(q.at).toFixed(1)},0v8" stroke="#7F8B83"/><g transform="translate(${(x - 12).toFixed(1)},9)">${WX[kindOf(h)]}</g><text x="${x.toFixed(1)}" y="47" text-anchor="middle">${clockAt(q.h * 60)}, ${Math.round(h.t)}°</text>`; }
  return { ...o, svg: `<svg viewBox="0 0 ${w} 50" width="100%" style="overflow:visible" aria-hidden="true">${s}</svg>` };
}

// ---------- screens
const ring = (p, s = 64) => { const r = 27, c = 2 * Math.PI * r; return `<svg role="img" aria-label="${pct(p)} walked" width="${s}" height="${s}" viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}" fill="none" stroke="#DDE4DB" stroke-width="7"/>${p > 0 ? `<circle cx="32" cy="32" r="${r}" fill="none" stroke="${C.walked}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${Math.max(1, c * p / 100)} ${c}" transform="rotate(-90 32 32)"/>` : ''}<text x="32" y="37" text-anchor="middle" font-size="15" font-weight="700" fill="${C.ink}" letter-spacing="-.3">${pct(p)}</text></svg>`; };
const row = (act, arg, a, title, sub, end = chev, more = '') => `<button class="row" data-act="${act}" data-arg="${esc(arg)}">${a}<span class="grow"><strong>${esc(title)}</strong><span class="s">${esc(sub)}${more}</span></span>${end}</button>`;
/** Figures of routes on the map are measured by the app, so lists and pages agree. The others are the publisher's own. */
const officialLine = o => { if (o.m) return `${km(o.m[0])}, ${hm(o.m[2])}`; const r = data.routes.find(r => r.official === o.id); return [(o.lenText || '').replace(/ \(.*/, ''), o.climb ? `${o.climbText.replace(/ \(.*/, '')} climb` : '', o.time].filter(Boolean).join(', ') + (r ? ', on the map' : ''); };
const ready = new Set(), fresh = new Map(), freshText = id => { const f = fresh.get(id); return f?.v === version && f.m > 100 ? `, <span class="new">${km(f.m)} new</span>` : ''; };
const stopLine = r => { const { a } = picked(r); if (!a) return ''; const t = stopById.get(a.s); return `<span class="from">${sign(t, 16)}<span>${esc(t.n)}${a.d < 25 ? '' : `, ${km(a.d)}`}</span></span>`; };
/** Fill in how much of each official route is new, a few at a time so scrolling stays smooth. After that, work out the page behind each one, so that it opens at once. */
const freshKnown = () => official.every(o => !lines[o.id] || fresh.get(o.id)?.v === version);
function fillFresh() {
  const todo = official.filter(o => lines[o.id] && fresh.get(o.id)?.v !== version), v = version; let all = todo.length;
  const step = () => { const t = performance.now(); while (todo.length && performance.now() - t < 6) { const o = todo.shift(); fresh.set(o.id, { v, m: facts(findRoute(o.id)).fresh }); drawer.body.querySelector(`[data-arg="route/${o.id}"] .fr`)?.insertAdjacentHTML('beforeend', freshText(o.id)); } if (v !== version) return; const here = ['routes', 'group', 'all', 'wish'].includes(ui.view); if (todo.length) return here || walked.size ? setTimeout(step, 30) : undefined; if (all && walked.size && (ui.view === 'routes' || ui.view === 'wish')) { all = 0; render(); } if (!here) return; if (!J) return; const o = next.shift(); if (!o) return; if (!M.map.isMoving() && !document.querySelector('.dragging')) { const D = door(findRoute(o.id)); facts(D); theWay(D); } else next.push(o); setTimeout(step, 60); };
  const next = (ui.view === 'routes' ? picks().cards.map(x => x.r) : ui.view === 'all' ? official : ui.view === 'group' ? listed() : []).filter(o => lines[o.id] && !ready.has(o.id + v)); for (const o of next) ready.add(o.id + v);
  if (todo.length || next.length) setTimeout(step, 450); // after the screen has moved in
}

const groupName = o => [o.g === 'East of the hills' ? o.g : o.g.replace(/s$/, ''), o.no].filter(Boolean).join(' ');

/* Each screen fills the three parts of the drawer: the head stays in view, the body scrolls, the bar holds tabs or the main actions. */
const close = (label = 'Close', icon = 'x') => `<button class="shut" data-act="back" aria-label="${label}"><i>${ico(icon, 18, 2.6)}</i></button>`;
const title = (name, sub, end = close()) => `<div class="title"><div><h1>${name}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${end}</div>`;
const MET = { Distance: 'route', Climb: 'hill', Walking: 'time', Time: 'time' };
const stopLinks = t => `<div class="btns small">${vrs(t) ? `<a class="btn" href="${vrs(t)}" target="_blank" rel="noopener">${ico('time', 18)}Live times</a>` : ''}<a class="btn" href="${getThere(t)}" target="_blank" rel="noopener">${ico('out', 17)}Google Maps</a></div>`;
const metrics = a => `<div class="metrics">${a.map(([v, t, st]) => `<div><b${st ? ` style="${st}"` : ''}>${v}</b><span>${MET[t] ? ico(MET[t], 15, 2.4) : ''}${t}</span></div>`).join('')}</div>`;
const routeMetrics = f => metrics([[km(f.len), 'Distance'], [`${Math.round(f.up / 10) * 10} m`, 'Climb'], [hm(f.min), 'Walking']]);
const newOld = (f, own = C.green) => `${f.fresh > 50 ? `<span style="--c:${own}">${km(f.fresh)} new</span>` : ''}${f.old > 50 ? `<span style="--c:${C.walked}">${km(f.old)} walked</span>` : ''}`;
/** Other people's reports of the same walk: their photos may not be shown here, so the page links to them. */
const reports = a => a?.p?.length ? `<h2>Photos on other sites</h2><div class="group">${a.p.map(x => `<a class="row" href="${esc(x.u)}" target="_blank" rel="noopener">${dot('cam')}<span class="grow"><strong>${esc(x.w)}</strong><span class="s">${esc(x.n)}</span></span><span class="chev">${ico('out', 18, 2.2)}</span></a>`).join('')}</div><p class="note">These open in the browser. The pages are in German.</p>` : '';
const link = (url, t) => `<a href="${url}" target="_blank" rel="noopener">${t}</a>`;
/** The shape of a route, small enough to recognise it in a list. */
const shapes = new Map();
function shape(r, no) {
  let d = shapes.get(r.id); if (!d) {
    const [[w, s], [e, n]] = bounds(r.pts), k = Math.cos(50.67 * Math.PI / 180), span = Math.max((e - w) * k, n - s) || 1, z = 36 / span, cx = (w + e) / 2, cy = (s + n) / 2;
    d = 'M' + resample(r.pts, Math.max(60, cumulative(r.pts).at(-1) / 70)).map(p => `${(26 + (p[0] - cx) * k * z).toFixed(1)},${(26 - (p[1] - cy) * z).toFixed(1)}`).join('L'); shapes.set(r.id, d);
  }
  return `<span class="shape" style="--c:${colorOf(r)}"><svg width="52" height="52" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>${no ? `<b>${no}</b>` : ''}</span>`;
}
const groups = () => [...new Set(official.map(o => o.g))];
/* Routes and Explore open on an overview. Each collection and each topic has a page of its own, one step further in. */
const LISTS = new Set(['all', 'group', 'topic', 'records', 'guide', 'questions', 'sources', 'choose']), listing = v => !!TAB[v] || LISTS.has(v);
/** What Explore is about right now: the topic that is open, or the word that is chosen on the overview. */
const topic = () => stack.findLast(e => e.path.startsWith('topic/'))?.path.slice(6) || (stack[0]?.path === 'explore' && ui.pick) || '';
/** The collection on the map: one of them, 'saved', or 'all' on the overview. */
const group = () => ui.view === 'group' ? ui.arg : 'all';
const listed = () => group() === 'saved' ? [] : official.filter(o => group() === 'all' || o.g === group());
const mapped = () => [...listed().filter(o => lines[o.id]).map(o => lines[o.id]), ...(group() === 'saved' ? data.routes.map(r => r.pts) : [])];
/** A door to a list: what it holds, and one fact about it. */
const card = (path, art, name, sub, cls = '') => `<button class="card ${cls}" data-act="go" data-arg="${esc(path)}">${art}<span class="grow"><strong>${esc(name)}</strong><span class="s">${esc(sub)}</span></span></button>`;
const badge = (icon, c = C.green) => { const [bg, fg] = tint(c); return `<span class="tile" style="background:${bg};color:${fg}">${ico(icon, 21, 1.9)}</span>`; };
const GROUPS = { 'Numbered loops': ['Numbered', 'route'], 'Signature day walks': ['Day walks', 'hill'], 'Wilderness paths': ['Wilderness', 'tree'], 'Geology walks': ['Geology', 'rock'], 'Short walks': ['Short walks', 'shoe'], 'East of the hills': ['Eastern side', 'chapel'] };
const reachOf = g => { const l = official.filter(o => o.g === g).map(o => o.m ? o.m[0] / 1000 : o.len).filter(Boolean); return `${Math.round(Math.min(...l))} to ${Math.round(Math.max(...l))} km`; };
const routeRow = o => row('go', (lines[o.id] ? 'route/' : 'official/') + o.id, lines[o.id] ? shape(findRoute(o.id), o.no) : `<span class="shape none">${ico('info', 22, 1.8)}</span>`, o.name, officialLine(o), chev, `<span class="fr">${freshText(o.id)}</span>${lines[o.id] ? stopLine(findRoute(o.id)) : ''}`);
const SOURCES = `<p class="fine">Rock, forest and plant notes: ${link('https://www.wald-und-holz.nrw.de/fileadmin/Naturschutz/Dokumente/Naturwaldzellen/Exkursionsfuehrer_Siebengebirge_50_Jahre_NWZ_in_NRW_red.pdf', 'Wald und Holz NRW excursion guide')}. Forest types follow the rock in general, so a single slope can differ. History: ${link('https://de.wikipedia.org/wiki/Siebengebirge', 'Wikipedia')}.</p>`;
const HOURS = [['Up to 2 hours', 120], ['2 to 3 hours', 180], ['3 to 4 hours', 240], ['Over 4 hours', Infinity]];
const credits = () => `<p class="fine">Routes and times by ${link('https://www.siebengebirge.com/index.php/wandern', 'Tourismus Siebengebirge')}. Wilderness paths by the ${link('https://www.vv-siebengebirge.de/wege-zur-wildnis/', 'VVS')}. The app measures lengths and times itself, without breaks.</p>`;
const SIGHTS = { 'Castles and history': ['Ruin', 'Building', 'Chapel', 'Landmark'], 'Trees, rocks and water': ['Tree', 'Rock', 'Valley', 'Spring', 'Water'] };
const spotsOf = (...k) => SPOTS.filter(s => k.includes(s.kind)), TOPIC_SPOTS = { inns: ['Inn'], bars: ['Bar'], views: ['Viewpoint'], sights: Object.values(SIGHTS).flat() };
const halt = (t, more) => row('go', 'stop/' + t.id, sign(t), t.n, [serves(t), rareStop(t), more].filter(Boolean).join(', '));
const goodStarts = () => STARTS.map(id => stopById.get(id)).filter(Boolean);
const moreStarts = () => STOPS.stops.filter(t => STOPS.net[t.id] && !STARTS.includes(t.id) && t.f?.[2] >= 8).sort((a, b) => a.n.localeCompare(b.n, 'de'));
const pinIcon = rock => `<svg class="pin ${rock ? 'on' : ''}" style="--c:${ROCK_COLOR[rock] || C.green}" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17"/><path d="M11.500 25.500l6-10.500 3.200 4.800 1.800-2.200 6 7.900z"/></svg>`;

/** Photos taken from a height, with what they look at. They lead the Explore screen. */
const VIEWS = [['geisberg-1', 'Geisberg', 'South to the Breiberg'], ['leyberg-1', 'Leyberg', 'North over the Rhine valley'], ['breiberg-1', 'Großer Breiberg', 'North over the range'], ['petersberg-1', 'Petersberg', 'Dawn over the Drachenfels'], ['drachenburg-3', 'Schloss Drachenburg', 'The Rhine from the tower']];
const PICKED = { views: 'Named viewpoints', inns: 'Food and drink on the way', bars: 'In the towns, and one on a summit', sights: 'Castles, chapels, old trees', stops: 'Good places to start', photos: 'Pictures of the area' };
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], restDays = s => s.shut ? 'Closed ' + (s.shut.length > 2 ? `${WEEK[s.shut[0]]} to ${WEEK[s.shut.at(-1)]}` : s.shut.map(d => WEEK[d]).join(' and ')) : s.kind === 'Bar' ? 'April to September' : '';
/** The seven hills from the north-northwest (a picture of the model in js/flight.js). A name or a summit opens its hill, and a climbed one has a green dot. */
const RANGE_PIC = 'icons/range.webp';
function range() {
  return `<img src="${RANGE_PIC}" alt="" width="1206" height="564"><svg viewBox="0 0 402 188">${RANGE.map(({ id, x, y, row, mid }) => { const name = HILLS.find(h => h.id === id).name, b = row ? 36 : 19, half = name.length * 3.6 + 2, pin = `M${x},${y - 3}V${b + 5}`;
    return `<g data-act="go" data-arg="place/${id}" role="button" tabindex="0" aria-label="${esc(name)}" class="${climbed.has(id) ? 'up' : ''}"><rect x="${mid - half}" y="${row ? 24 : -2}" width="${half * 2}" height="26"/><path class="hit" d="${pin}"/><circle class="hit" cx="${x}" cy="${y + 6}" r="15"/><path class="halo" d="${pin}"/><path d="${pin}"/><circle class="top" cx="${x}" cy="${y - 1}" r="2.300"/><text x="${mid}" y="${b}">${esc(name)}</text></g>`; }).join('')}</svg>`;
}
const KIND_ICON = { Inn: ['cup', '#A8571A'], Bar: ['glass', '#9A2F5B'], Viewpoint: ['view', '#7A4B9E'], Ruin: ['castle', '#5B6470'], Building: ['castle', '#5B6470'], Tree: ['tree', '#2E7D3A'], Rock: ['rock', '#6E5C46'], Spring: ['drop', '#2178A8'], Valley: ['leaf', '#0F6B45'], Water: ['drop', '#2178A8'], Chapel: ['chapel', '#5B6470'], Landmark: ['flag', '#5B6470'] };
const look1 = kind => { const [i, c] = KIND_ICON[kind], [bg, fg] = tint(c); return `<span class="tile" style="background:${bg};color:${fg};align-self:center">${ico(i, 22, 1.9)}</span>`; };
/** Places that show in the bare ground, each from a heritage record. A dashed tile, like the marker on the map, means we matched the spot. */
let TRACES = [];
const TRACE_ICON = { quarry: 'rock', way: 'way', castle: 'castle', lost: 'house' }, TRACE_SETS = { quarry: 'Quarries and mines', way: 'Old roads and railways', castle: 'Castles and ramparts', lost: 'Lost buildings' };
const traceTile = t => { const c = GROUND.bare.classes[t.k][0], [bg, fg] = tint(c); return `<span class="tile${t.s === 'match' ? ' match' : ''}" style="background:${bg};color:${fg};align-self:center">${ico(TRACE_ICON[t.k], 22, 1.9)}</span>`; };
const traceRow = t => row('go', 'trace/' + t.id, traceTile(t), t.name, t.x ? `${t.when}, closed` : t.when);
const tracesNear = (p, reach) => TRACES.map(t => ({ t, d: dist(t.p, p) - t.r })).filter(x => x.d < reach).sort((a, b) => a.d - b.d).map(x => x.t);
/** The bare ground shows while its places are open, and otherwise when it was chosen. */
const tracing = () => ui.view === 'trace' || topic() === 'traces', wanted = () => tracing() ? 'bare' : GROUND[data.settings.paint] ? data.settings.paint : '';
/** The menu of the map. It opens in the drawer over any screen, so what is on the map stays there and changes as you choose.
    One look at a time, because two would hide each other. The pictures show the same hills in every look (tools/build_looks.cjs). */
function menu() {
  const on = wanted(), g = GROUND[on], look = (k, name) => `<button data-act="look" data-arg="${k}" aria-pressed="${on === k}"><i style="background-image:url(icons/look-${k || 'plain'}.webp)"></i>${name}</button>`;
  return { drop: true, whole: true, head: title('Map layers', ''), body: `<div class="looks" role="group" aria-label="What the map shows">${look('', 'Plain')}${Object.entries(GROUND).map(([k, g]) => look(k, g.name)).join('')}</div>
    <${g ? `button data-act="go" data-arg="ground/${on}"` : 'div'} class="look"><span class="grow"><strong>${g ? g.sub : 'Woods, hills, streams and paths'}</strong><span class="s">${g ? g.more : 'No extra colors'}</span></span>${g ? chev : ''}</${g ? 'button' : 'div'}>
    <div class="shows" role="group" aria-label="Also show">${LAYERS.map(([k, name, icon]) => `<button data-act="extra" data-arg="${k}" aria-pressed="${data.settings.layers[k] !== false && !aside(k)}" ${aside(k) ? 'disabled' : ''}><i>${ico(icon, 23, 1.9)}</i>${name}</button>`).join('')}</div>
    <p class="note">${on === 'bare' ? 'The gray ones step aside to keep the ground clear.' : 'Other tracks may be off limits. Follow the red triangles.'}</p>` };
}
/** Official routes that come by a place, the numbered loops first. */
const passing = (p, reach = 90) => official.filter(o => { const l = lines[o.id]; if (!l) return false; const [[w, s], [e, n]] = bounds(l); return p[0] > w - .002 && p[0] < e + .002 && p[1] > s - .002 && p[1] < n + .002 && nearestOnLine(l, cumulative(l), p).d < reach; }).sort((a, b) => !a.no - !b.no);
/** New path a walk added at its time: what it covers that no earlier walk did. */
const gains = new Map(); function gained(t) { const k = t.id + ':' + data.tracks.length; if (!gains.has(k)) { const before = coverage(net, data.tracks.filter(q => q.date < t.date).map(q => q.segs)); gains.set(k, [...coverage(net, [t.segs])].reduce((n, id) => n + (before.has(id) ? 0 : net.edges.find(e => e.id === id).len), 0)); } return gains.get(k); }
/** On the way: the first ride home after the finish. */
function rideHome(w, min) {
  const home = data.settings.home, at = nowMin() + min + 5, a = w.to && w.to !== home && T?.ride(w.to, home, germanDay(), { after: at }); if (!a) return ''; const b = T.ride(w.to, home, germanDay(), { after: a.at + 1 }), g = a.legs.find(g => g.line);
  return `<button class="row" data-act="go" data-arg="stop/${w.to}" style="min-height:52px;gap:12px;margin-top:8px">${tag(g)}<span class="grow"><b style="font-weight:600">${toTime(a.at)} back to ${esc(stopName(home))}</b> <span class="sub">${b ? `then ${toTime(b.at)}` : 'the last one today'}</span></span>${chev}</button>`;
}
/** Both rides of a plan in words, for the calendar. */
function rideText(p, r, f) {
  const { a, b } = picked(r), end = b || a, home = data.settings.home, t0 = toMin(p.time), say = q => q.legs.map(g => g.walk ? `walk to ${stopName(g.to)}` : `${toTime(g.at)} ${vehicle(g)} from ${stopName(g.from)}`).join(', ');
  const to = a && T?.ride(home, a.s, p.date, { by: t0 }), back = end && T?.ride(end.s, home, p.date, { after: t0 + f.min + 5 }); return `${to ? `. There: ${say(to)}` : a ? `. From ${stopName(a.s)}` : ''}${back ? `. Back: ${say(back)}` : ''}`;
}
/** Set off when a ride arrives: the last one before ten in the morning, or the first of the day after that. */
function onArrival(r) {
  const p = ui.plan, { a } = picked(r), home = data.settings.home; if (!a || !T) return; const q = T.ride(home, a.s, p.date, { by: 600 }) || T.ride(home, a.s, p.date, { after: 420 }); if (q) p.time = toTime(Math.ceil(q.end / 5) * 5);
}
/** Plans for today and later whose route still exists. */
const plans = () => data.plans.filter(p => p.date >= germanDay() && findRoute(p.route)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
// ---------- choosing a walk
const choice = () => ({ h: 3, w: 'views', ...data.settings.pick });
/** The squares of about 100 m that a route touches, to tell two walks apart. */
const cellCache = new Map(), cellsOf = id => { let c = cellCache.get(id); if (!c) cellCache.set(id, c = new Set(resample(lines[id], 60).map(p => `${Math.round(p[0] * 700)} ${Math.round(p[1] * 1100)}`))); return c; };
function walkChooser() {
  const wd = weekday(germanDay()), any = walked.size > 0, known = freshKnown(), key = `${version} ${wd} ${any && known}`; if (walkChooser.key === key) return walkChooser.c; walkChooser.key = key;
  const inns = Object.fromEntries(SPOTS.filter(s => s.kind === 'Inn').map(s => [s.id, { name: s.name, open: !s.shut?.includes(wd) }])), size = new Map(official.map(o => [o.id, o.m?.[0]]));
  const walks = official.filter(o => WALKS[o.id] && lines[o.id]).map(o => ({ id: o.id, ...WALKS[o.id], get cells() { return cellsOf(o.id); } }));
  return walkChooser.c = chooser({ walks, inns, walked: any, fresh: id => { const f = known && fresh.get(id); return f ? Math.min(1, f.m / size.get(id)) : null; } });
}
/** The three walks on the cards. They stay the same until the time, the wish or the walks behind them change. */
function picks() { const { h, w } = choice(), c = walkChooser(), key = `${walkChooser.key} ${h} ${w}`; if (picks.key !== key) { picks.key = key; picks.now = c.choose(h, w); } return picks.now; }
const pickIds = () => ui.view === 'wish' ? walkChooser().all(choice().h, choice().w).map(r => r.id) : picks().cards.map(x => x.r.id);
/** Which card is in front. */
const front = () => { const w = drawer.page?.querySelector('.walks'), c = w?.firstElementChild; return c && w.scrollLeft ? Math.min(w.children.length - 1, w.scrollLeft + w.clientWidth > w.scrollWidth - 4 ? 9 : Math.round(w.scrollLeft / (c.offsetWidth + 12))) : 0; };
function walkCard({ r: { id, why }, tag }) {
  const r = findRoute(id), o = r.info, f = facts(door(r)), { a, b } = picked(r), s = a && stopById.get(a.s), e = b && stopById.get(b.s);
  return `<button class="walk" data-act="go" data-arg="route/${id}"><span class="pic"><img src="pics/walk-${id.slice(2)}.webp" alt="" width="768" height="379">${tag ? `<em>${esc(tag)}</em>` : ''}</span><span class="in"><strong>${o.no ? `<i class="sign" style="--own:${colorOf(r)}">${o.no}</i>` : ''}${esc(o.name)}</strong><span class="nums"><b>${hm(f.min)}</b>${km(f.len)}, ${Math.round(f.up / 10) * 10} m up</span><span class="why">${esc(why)}</span>${s ? `<span class="from">${sign(s, 16)}<span>${e && e !== s ? `${esc(s.n)} to ${esc(e.n)}` : `From ${esc(s.n)}`}</span></span>` : ''}</span></button>`;
}
const views = {
  map() {
    const s = stats(), left = net ? Math.ceil((s.total - s.done) / 10000) : 0, walks = [...data.tracks].sort((a, b) => b.date < a.date ? -1 : 1), since = new Date(data.settings.saved || 0), due = (data.tracks.length && Date.now() - since > 30 * 864e5) || data.notes.filter(n => new Date(n.date) > since).length >= 15;
    if (calm) ui.home ||= makeLoop(data.settings.start, data.settings.km, 1 + plans().length); const h = ui.home, f = h && facts(h);
    return { bar: 'tabs', head: `<div class="homehead"><button class="row home" data-act="raise" aria-label="Your progress">${ring(s.pc, 56)}<span class="grow"><strong>Siebengebirge</strong><span class="s">${s.done ? (s.done / 1000).toFixed(s.done < 1e4 ? 1 : 0) : 0} of ${Math.round(s.total / 1000)} km, ${s.hills} of ${s.of} hills</span></span></button><button class="shut" data-act="go" data-arg="settings" aria-label="Settings"><i>${ico('gear', 20, 2.1)}</i></button></div>`,
      body: `${plans().length ? `<h2>Planned</h2><div class="group">${plans().map(p => { const r = findRoute(p.route), { a } = picked(r), go1 = a && T?.ride(data.settings.home, a.s, p.date, { by: toMin(p.time) }); return row('go', 'plan/' + r.id, shape(r, r.info?.no), r.name, `${dayName(p.date)}, ${go1 ? `leave ${stopName(data.settings.home)} at ${toTime(go1.at)}` : p.time}`, chev, stopLine(r)); }).join('')}</div>` : ''}${h ? `<h2>${plans().length ? 'Another idea' : 'Next walk'}</h2><div class="group">${row('go', 'route/' + h.id, thumb(h), h.name, `${km(f.len)} loop, ${km(f.fresh)} new`, chev, stopLine(h))}</div>` : ''}
    <h2>Walked so far</h2>${walks.length ? `<div class="group">${walks.slice(0, 3).map(t => row('go', 'track/' + t.id, shape(walkLine(t.id)), t.name, `${day(t.date)}, ${km(t.segs.reduce((n, q) => n + cumulative(q).at(-1), 0))}`)).join('')}${walks.length > 3 ? row('go', 'walks', '', `All ${walks.length} walks`, '') : ''}</div>${net && s.pc < 100 ? `<p class="note">${km(s.total - s.done)} to go. At 10 km of new path per walk, that is about ${left} more walk${left === 1 ? '' : 's'}.</p>` : ''}` : `<p class="sub">Nothing yet. Add a hike as a GPX file from your watch or hiking app, or tap a path on the map to mark it.</p>`}
    <div class="btns"><button class="btn" data-act="import">${ico('plus', 20, 2.4)}Add a walk (GPX)</button></div>
    ${due ? `<div class="group" style="margin-top:18px">${row('go', 'settings', dot('down'), 'Save a backup', 'Your walks and records exist only on this device')}</div>` : ''}
    ${data.notes.length ? `<h2>Latest records</h2>${nb.grid(nb.latest())}` : ''}
    ${Object.keys(data.closed).length ? `<h2>Closed paths</h2><p class="sub">${Object.keys(data.closed).length} marked as closed. Suggested loops avoid them. Tap a gray path on the map to open it again.</p>` : ''}` };
  },
  /** Every past walk, by year. */
  walks() {
    const all = [...data.tracks].sort((a, b) => b.date < a.date ? -1 : 1), years = [...new Set(all.map(t => t.date.slice(0, 4)))], len = all.reduce((n, t) => n + t.segs.reduce((m, q) => m + cumulative(q).at(-1), 0), 0);
    return { head: title('Your walks', `${all.length} walk${all.length === 1 ? '' : 's'}, ${km(len)} on foot`), body: years.map(y => `<h2${y === years[0] ? ' class="first"' : ''}>${y}</h2><div class="group">${all.filter(t => t.date.startsWith(y)).map(t => row('go', 'track/' + t.id, shape(walkLine(t.id)), t.name, `${day(t.date)}, ${km(t.segs.reduce((n, q) => n + cumulative(q).at(-1), 0))}`)).join('')}</div>`).join('') || '<p class="sub">Nothing yet.</p>', bar: `<button class="btn main" data-act="import">Add a walk (GPX)</button>` };
  },
  /** One past walk. */
  track(id) {
    const t = data.tracks.find(t => t.id === id), r = t && walkLine(id); if (!r) return views.map(); const f = facts(r), finds = nb.ofWalk(t).map(e => e.n), first = net && Math.min(f.len, gained(t));
    return { see: '#chart', tint: C.walked, head: `${title(esc(t.name), new Date(t.date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', ...TZ }))}${metrics([[km(f.len), 'Distance'], [`${Math.round(f.up / 10) * 10} m`, 'Climb'], [first ? km(first) : '0 km', 'First time']])}`,
      body: `${chart(r)}
    ${f.hills.length ? `<h2>Hills</h2><div class="group">${f.hills.map(h => row('go', 'place/' + h.id, pinIcon(h.rock), h.name, `${h.h} m`)).join('')}</div>` : ''}
    <h2>Records</h2>${finds.length ? nb.grid(finds) : '<p class="sub">Photos and notes from this day will show here.</p>'}
    <div class="btns small"><button class="btn" data-act="cutOpen" data-arg="${id}">${ico('hill', 19)}Cross-section</button></div>
    <div class="btns"><button class="btn" data-act="trackGpx" data-arg="${id}">${ico('down', 20)}GPX file</button><button class="btn warn" data-act="delTrack" data-arg="${id}">${ico('trash', 20)}Delete</button></div>`,
      bar: `<button class="btn" data-act="rename" data-arg="${id}">${ico('edit', 19)}Rename</button><button class="btn main" data-act="repeat" data-arg="${id}">Save as a route</button>` };
  },
  settings() {
    const st = data.settings, items = data.tracks.length + data.routes.length + data.notes.length + data.plans.length, shots = data.notes.filter(n => n.photo).length;
    return { head: title('Settings', ''), body: `<h2 class="first">App version</h2><p class="sub">${ui.newer ? 'A newer version is ready.' : `You have the version of ${new Date(BUILT).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}.`}</p>
    <div class="btns" style="margin-top:12px"><button class="btn main" data-act="update" ${ui.busy ? 'disabled' : ''}>${ico('again', 20, 2.2)}${ui.busy && ui.busy !== 'Getting ready' ? ui.busy : 'Get the newest version'}</button></div>
    <h2>Getting here</h2><div class="group">${row('go', 'home', sign(spot(st.home) || { m: 'train' }), stopName(st.home) || 'Choose a station', 'Rides start and end here')}</div>
    ${T ? `<p class="note">The timetable is in the app and works without a signal. It covers ${day(T.from)} to ${day(T.to)}. Late changes and delays are only in the live times.</p>` : ''}
    <h2>Backup</h2><p class="sub">${items ? `Your walks, routes, notes${shots ? ` and ${shots} photo${shots > 1 ? 's' : ''}` : ''} exist only on this device, and the phone can clear them when space runs low. ${st.saved ? `Last saved on ${day(st.saved)}.` : 'You have not saved a backup yet.'}` : 'Your walks, routes, notes and photos will exist only on this device. Once there are some, save a copy now and then.'}</p>
    <div class="btns"><button class="btn${items ? ' main' : ''}" data-act="backup" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'Getting ready' ? ui.busy : 'Save backup'}</button><button class="btn" data-act="import">Restore</button></div>
    <h2>On the map</h2><div class="group">${row('layers', '', dot('layers'), 'Map layers', 'Forest, rock, bare ground and more')}</div>
    <h2>Sources</h2><p class="fine first">Permitted paths: ${link('https://naturpark-rheinland.de/wp-content/uploads/Faltblatt_Wanderwege.pdf', 'official reserve trail map')}, © mr-kartographie, drawn along the same paths in OpenStreetMap. Where OpenStreetMap has none, lines can be 20 m off. The signs on the ground always win.<br><br>Base map and places © ${link('https://www.openstreetmap.org/copyright', 'OpenStreetMap contributors')} and ${link('https://docs.overturemaps.org/attribution/', 'Overture Maps')}.<br><br>Terrain: ${link('https://github.com/tilezen/joerd/blob/master/docs/attribution.md', 'Mapzen terrain tiles')}, heights within about 20 m. The forest, rock and bare ground maps and the picture on Explore come from a finer survey: 1 m terrain models of ${link('https://www.opengeodata.nrw.de/produkte/geobasis/hm/dgm1_tiff/dgm1_tiff/', 'Geobasis NRW')} and © GeoBasis-DE / LVermGeoRP 2025 (dl-de/by-2-0), by way of ${link('https://mapterhorn.com/attribution', 'Mapterhorn')}.<br><br>The hills on Explore: ground, forest, houses and routes are where they really are. The forest is smoothed, and the castles are simple shapes. Tree heights: ${link('https://registry.opendata.aws/dataforgood-fb-forests/', 'Meta and WRI')}, CC BY 4.0.<br><br>Forest, rock and bare ground: tap the i beside the name of the layer on the map.<br><br>Rock of the hills: ${link('https://www.wald-und-holz.nrw.de/fileadmin/Naturschutz/Dokumente/Naturwaldzellen/Exkursionsfuehrer_Siebengebirge_50_Jahre_NWZ_in_NRW_red.pdf', 'Wald und Holz NRW')} and the ${link('https://www.gd.nrw.de/wms_html/geotope/GK-5209-005.pdf', 'Geological Survey of NRW')}.<br><br>Route descriptions: written for this app from the facts on the official pages, which each route links to.${PICS.length ? '<br><br>Photos: Wikimedia Commons. Tap a photo for its photographer and licence.' : ''}<br><br>Timetable: ${link('https://www.vrs.de/fahren/fahrplanauskunft/opendata-/-openservice', 'Verkehrsverbund Rhein-Sieg')}${T ? `, as of ${day(T.made)}` : ''}.<br><br>Weather: German Weather Service (DWD), by way of ${link('https://open-meteo.com/', 'Open-Meteo')}, CC BY 4.0. The app asks for two fixed spots, by the Rhine and on the Großer Ölberg, never for where you are.</p>` };
  },
  /** Where rides begin and end. */
  home() {
    const now = data.settings.home, item = t => `<button class="row" data-act="setHome" data-arg="${t.id}" aria-pressed="${t.id === now}">${sign(t)}<span class="grow"><strong>${esc(t.n)}</strong></span>${t.id === now ? `<span class="done">${ico('check', 22, 2.8)}</span>` : ''}</button>`, rail = STOPS.stops.filter(t => t.m !== 'bus' && T?.has(t.id)), own = stopById.get(now), other = own && !rail.includes(own) ? [own] : [];
    return { head: title('Where do you come from?', 'Rides to and from the hills use this station'), body: `<div class="group">${[...(T?.hubs || []), ...other].map(item).join('')}</div><h2>Stations by the hills</h2><div class="group">${rail.map(item).join('')}</div><p class="fine">Staying somewhere else? Open any stop and choose “I come from here”.</p>` };
  },
  /** Three walks that fit the time and the wish. The map behind shows the same three, and the one in front stands out. */
  routes() {
    const { h, w } = choice(), { cards, more, note: said } = picks(), wait = w === 'fresh' && !freshKnown(), note = wait ? 'Working out which paths are new to you.' : said, [time, wish] = say(h, w), n = data.routes.length, link = (path, t, sub) => `<button data-act="go" data-arg="${path}"><b>${t}</b><span>${sub}</span></button>`;
    return { bar: 'tabs', see: '.walks', head: `<button class="ask" data-act="go" data-arg="wish" aria-label="${time}${wish}. Change"><span><b>${time}</b>${wish}</span><i>${ico('chev', 18, 2.6)}</i></button>`,
      body: `${note ? `<p class="near">${note}</p>` : ''}<div class="walks shelf">${cards.map(walkCard).join('')}</div>
    ${more.length ? `<button class="more" data-act="more" aria-expanded="${!!ui.more}"><b>${more.length} more like this</b><span class="chev turn">${ico('chev', 18, 2.4)}</span></button>${ui.more ? `<div class="group">${more.map(r => routeRow(official.find(o => o.id === r.id))).join('')}</div>` : ''}` : ''}
    <h2>Or your own way</h2><div class="learn">${link('suggest', 'Suggest a loop', 'From any stop')}${link('draw', 'Draw my own', 'Path by path')}${link('far', 'How far can I get?', 'Within your time')}${n ? link('group/saved', 'Your routes', `${n} saved`) : ''}${link('all', `All ${official.length} routes`, 'By theme and length')}</div>` };
  },
  /** Time and wish. The map shows what fits while one chooses. */
  wish() {
    const { h, w } = choice(), C = walkChooser(), n = C.count(h, w);
    return { head: title('What kind of walk?', ''), body: `<label class="far time"><span class="between"><span>From stop to stop, about</span><b>${TIMES[h - 1][3]}</b></span><input type="range" id="hours" min="1" max="${TIMES.length}" step="1" value="${h}" aria-valuetext="${TIMES[h - 1][3]}"></label>
    <div class="seek on wishes" role="group" aria-label="What it should have">${C.wishes().map(k => { const c = C.count(h, k); return `<button data-act="wish" data-arg="${k}" aria-pressed="${k === w}"${c ? '' : ' class="nil"'}><b>${WISHES[k][0]}</b><span>${c}</span></button>`; }).join('')}</div>`,
      bar: `<button class="btn main" data-act="showWalks">${n > 1 ? `Show ${n} walks` : n ? 'Show 1 walk' : 'Show the closest'}</button>` };
  },
  /** Every route, by theme and by time. */
  all() {
    const on = official.filter(o => o.m && lines[o.id]).sort((a, b) => a.m[2] - b.m[2]), off = official.filter(o => !on.includes(o)), mins = o => Math.round(o.m[2] / 5) * 5; let from = -1;
    const times = HOURS.map(([t, to]) => { const l = on.filter(o => mins(o) > from && mins(o) <= to); from = to; return [t, l]; });
    return { bar: 'tabs', head: title(`All ${official.length} routes`, ''),
      body: `<div class="cards">${groups().map(g => card('group/' + g, badge(GROUPS[g]?.[1] || 'route'), GROUPS[g]?.[0] || g, reachOf(g))).join('')}</div>
    ${[...times, ['Not on the map yet', off]].filter(([, l]) => l.length).map(([t, l]) => `<h2>${t}</h2><div class="group">${l.map(routeRow).join('')}</div>`).join('')}
    ${credits()}` };
  },
  /** One collection of routes, alone on the map. */
  group(g) {
    const l = listed(), own = g === 'saved'; if (!l.length && !(own && data.routes.length)) return views.routes();
    return { bar: 'tabs', head: own ? title('Your routes', `${data.routes.length} saved`) : title(esc(g), `${l.length} routes, ${reachOf(g)}`),
      body: `<div class="group">${own ? data.routes.map(r => { const f = facts(r); return row('go', 'route/' + r.id, shape(r), r.name, `${km(f.len)}, ${hm(f.min)}, ${km(f.fresh)} new`, chev, stopLine(r)); }).join('') : l.map(routeRow).join('')}</div>${own ? '' : credits()}` };
  },
  official(id) {
    const o = official.find(o => o.id === id); if (!o) return views.routes(); const r = data.routes.find(r => r.official === id);
    return { tint: PALETTE[o.c], head: `${title(`${o.no ? `<i class="sign" aria-hidden="true">${o.no}</i>` : ''}${esc(o.name)}`, esc(groupName(o)))}${metrics([[`${o.len} km`, 'Distance'], ...(o.climb ? [[`${o.climb} m`, 'Climb']] : []), ...(o.time ? [[esc(o.time), 'Time', o.time.length > 7 ? 'font-size:18px;line-height:29px' : '']] : [])])}`,
      body: `${ABOUT[id] ? `<p class="about">${esc(ABOUT[id].t)}</p>${ABOUT[id].u || ABOUT[id].s ? `<p class="note">${esc([ABOUT[id].u, ABOUT[id].s].filter(Boolean).join(' '))}</p>` : ''}` : o.note ? `<p>${esc(o.note)}</p>` : ''}${o.start ? `<p style="margin-top:10px"><span class="sub">Start or course: </span>${esc(o.start)}</p>` : ''}
    <p class="note">${r ? '' : o.gpx ? 'The app does not have the line of this route yet. Download the official GPX file, then add it here to see it on the map.' : 'The publisher gives no track for this route, so it is not on the map.'}</p>${o.url && o.gpx ? `<p class="note">${link(esc(o.url), 'Official page')}</p>` : ''}`,
      bar: r ? `<button class="btn main" data-act="go" data-arg="route/${r.id}">Show on the map</button>` : o.gpx ? `<a class="btn" href="${esc(o.gpx)}" target="_blank" rel="noopener">Get the track</a><button class="btn main" data-act="import" data-arg="${o.id}">Add it here</button>` : o.url ? `<a class="btn" href="${esc(o.url)}" target="_blank" rel="noopener">Official page</a>` : '' };
  },
  route(id) {
    const r = findRoute(id); if (!r) return views.routes(); const f = facts(r), saved = data.routes.includes(r), D = door(r), g = facts(D), { a, b } = picked(r), P = plans().find(p => p.route === id), kind = f.loop ? 'loop' : 'one way', on = P?.date || germanDay(), ss = sunset(on), latest = ss && new Date(Math.floor((ss - g.min * 6e4) / 3e5) * 3e5);
    const set = setOff(id, f), way = wayWeather(facts(begun(r)), set.day, set.t0), about = ABOUT[r.info?.id || r.official]; const said = r.info && [r.info.lenText, r.info.climbText && `${r.info.climbText} of climb`, r.info.time].filter(Boolean).join(', ');
    return { see: way ? '#wx' : '#chart', tint: colorOf(r), head: `${title(`${r.info?.no ? `<i class="sign" aria-hidden="true">${r.info.no}</i>` : ''}${esc(r.name)}`, r.info ? /loop/i.test(r.info.g) ? esc(groupName(r.info)) : `${esc(groupName(r.info))}, ${kind}` : kind[0].toUpperCase() + kind.slice(1))}${routeMetrics(f)}`,
      body: `${chart(begun(r))}${way ? `<button class="way" id="wx" data-act="go" data-arg="plan/${esc(r.id)}">${way.svg}<span class="between"><span><b>${way.said}</b> ${set.how}</span>${chev}</span></button>` : ''}<div class="key">${newOld(f, colorOf(r))}${f.off > 150 ? `<span style="--c:#A9B2AB">${km(f.off)} off the reserve paths</span>` : ''}</div>
    ${f.shut ? '<p class="note alert">This route uses a path you marked as closed.</p>' : ''}
    ${strip(picsOn(D))}${about ? `<p class="about">${esc(about.t)}</p>` : r.info?.note ? `<p class="about">${esc(r.info.note)}</p>` : ''}${about?.u || about?.s ? `<p class="note">${esc([about.u, about.s].filter(Boolean).join(' '))}</p>` : ''}
    <div class="btns small"><button class="btn" data-act="cutOpen" data-arg="${esc(r.id)}">${ico('hill', 19)}Rock and trees along it</button></div>
    <h2>${b ? 'Start and end' : 'Where to start'}</h2>${a || b ? `<div class="group">${a ? halfRow(r, a, f.loop ? '' : 'Start') : ''}${b ? halfRow(r, b, 'End') : ''}${a && !P ? (n => n ? row('go', 'stop/' + a.s, dot('time'), `${n.tomorrow ? 'Tomorrow at' : 'Next ride at'} ${toTime(n.at)}`, `From ${stopName(data.settings.home)}, there at ${toTime(n.end)}`) : '')(nextRide(a.s)) : ''}</div>${g.len - f.len > 100 ? `<p class="note">${km(g.len)} and ${hm(g.min)} from stop to stop.</p>` : ''}` : ''}
    ${wayList(r, D)}
    ${reports(about)}
    ${ss ? `<p class="note">${P ? `Planned for ${dayName(P.date)} at ${P.time}. Sunset is at ${clock(ss)}.` : `Sunset today is at ${clock(ss)} in Germany. ${latest > new Date() ? `Start by ${clock(latest)} to be back at the stop before then, without breaks.` : 'There is not enough daylight left for this one today.'}`}</p>` : ''}
    ${said ? `<p class="note">The publisher gives ${esc(said)}${r.info.start ? `. Official start or course: ${esc(r.info.start)}` : ''}.</p>` : ''}
    <div class="btns">${saved ? `<button class="btn warn" data-act="delRoute" data-arg="${r.id}">${ico('trash', 20)}Delete</button>` : r.info ? '' : `<button class="btn" data-act="saveRoute" data-arg="${r.id}">Save</button>`}<button class="btn" data-act="gpx" data-arg="${r.id}">${ico('down', 20)}GPX file</button>${r.info?.url ? `<a class="btn" href="${esc(r.info.url)}" target="_blank" rel="noopener">Official page</a>` : ''}</div>`,
      bar: `<button class="btn" data-act="go" data-arg="plan/${r.id}">${ico('cal', 20)}${P ? 'Plan' : 'Plan it'}</button><button class="btn main" data-act="walk" data-arg="${r.id}">${ui.walk?.r.id === r.id ? 'Continue walk' : 'Start walk'}</button>` };
  },
  /** Which stop to use for a route. */
  stops(id) {
    const r = findRoute(id); if (!r) return views.routes(); const o = stopsOf(r), now = picked(r), loop = facts(r).loop;
    const part = k => (o[k] || []).map(w => { const t = stopById.get(w.s), on = now[k]?.s === w.s; return `<button class="row" data-act="from" data-arg="${esc(`${r.id}|${k}|${w.s}`)}" aria-pressed="${on}">${sign(t)}<span class="grow"><strong>${esc(t.n)}</strong><span class="s">${[`${serves(t)}, ${away(w)}`, rareStop(t)].filter(Boolean).join(', ')}</span></span>${on ? `<span class="done">${ico('check', 22, 2.8)}</span>` : ''}</button>`; }).join('');
    const links = k => { const t = now[k] && stopById.get(now[k].s); return t ? stopLinks(t) : ''; };
    return { tint: colorOf(r), head: title(loop ? 'Where to start' : 'Start and end', esc(r.name)), body: `${loop ? '' : '<h2 class="first">Start</h2>'}<div class="group">${part('a')}</div>${links('a')}${!loop && o.b?.length ? `<h2>End</h2><div class="group">${part('b')}</div>${links('b')}` : ''}`,
      bar: '<button class="btn main" data-act="back">Done</button>' };
  },
  /** One stop, and what can be walked from it. */
  stop(id) {
    const t = stopById.get(id); if (!t) return views.map();
    const from = official.filter(o => lines[o.id]).map(o => ({ o, w: [STOPS.routes[o.id]].flatMap(x => Array.isArray(x) ? x : x?.a || []).find(w => w.s === id) })).filter(x => x.w).sort((a, b) => a.w.d - b.w.d);
    const B = T?.has(id) && board(t), n = nextRide(id), home = data.settings.home, rare = rareStop(t);
    return { head: title(esc(t.n), serves(t)), body: `${rare ? `<p class="note alert">${esc(rare[0].toUpperCase() + rare.slice(1))}.</p>` : ''}${n ? `<div class="group">${rideRow(n, 'to' + id, `${n.tomorrow ? 'Tomorrow' : 'Leave'} ${stopName(home)} at ${toTime(n.at)}`, id)}</div>` : ''}
    ${B?.rows.length ? `<h2${n || rare ? '' : ' class="first"'}>${B.today ? 'Next departures' : `Departures on ${dayName(B.day)}`}</h2><div class="group">${B.rows.slice(0, 8).map(x => `<div class="dep">${tag(x)}<span class="grow"><strong>${esc(x.head)}</strong><span class="s">${x.at.slice(0, 4).map((m, i) => i ? toTime(m) : `<b>${toTime(m)}</b>`).join('  ')}</span></span></div>`).join('')}</div>${t.f ? `<p class="note">About ${t.f[0]} departures on a normal weekday, ${t.f[1]} on a Saturday and ${t.f[2]} on a Sunday.</p>` : ''}` : B ? '<p class="note">No more departures today or tomorrow.</p>' : '<p class="note">The timetable in the app does not cover this stop.</p>'}
    ${stopLinks(t)}${from.length ? `<h2>Routes from here</h2><div class="group">${from.map(({ o, w }) => row('go', 'route/' + o.id, shape(findRoute(o.id), o.no), o.name, `${km(o.m[0])}, ${hm(o.m[2])}, ${away(w)}`)).join('')}</div>` : ''}
    ${T?.has(id) && id !== home ? `<div class="btns small"><button class="btn" data-act="setHome" data-arg="${id}">${ico('home', 18)}I come from here</button></div>` : ''}`,
      bar: STOPS.net[id] ? `<button class="btn" data-act="farFrom" data-arg="${id}">How far?</button><button class="btn main" data-act="loopFrom" data-arg="${id}">Suggest a loop</button>` : '' };
  },
  /** A route on a chosen day: when to leave, what is open, and whether it stays light. */
  plan(id) {
    const r = findRoute(id); if (!r) return views.map(); const old = data.plans.find(p => p.route === id); if (ui.plan?.route !== id) { ui.plan = old ? { ...old } : { route: id, date: plusDays(germanDay(), 1), time: '10:00' }; if (!old) onArrival(r); }
    const p = ui.plan, D = door(r), f = facts(D), { a, b } = picked(r), t0 = toMin(p.time), ss = sunset(p.date), dark = ss && toMin(clock(ss)), end = t0 + f.min, r5 = m => Math.round(m / 5) * 5, wd = weekday(p.date), stopA = a && stopById.get(a.s), stopB = f.loop ? stopA : b && stopById.get(b.s);
    const inns = SPOTS.filter(s => s.kind === 'Inn').map(s => ({ s, n: nearestOnLine(D.pts, f.cum, s.p) })).filter(x => x.n.d < 150).map(({ s, n }) => ({ at: n.at, i: 'cup', t: s.name, s: s.shut?.includes(wd) ? 'Inn, normally closed on this day' : 'Inn, normally open', off: s.shut?.includes(wd) }));
    const list = [{ at: 0, stop: stopA, i: 'route', t: stopA?.n || 'Start', s: stopA ? a.d > 25 ? `${km(a.d)} to the route` : 'The route passes the stop' : '' }, ...[...f.hills.map(h => ({ at: h.at, i: 'hill', t: h.name, s: `${h.h} m` })), ...inns].sort((m, n) => m.at - n.at), { at: f.len, stop: stopB, i: 'stop', t: stopB?.n || 'Finish', s: stopB ? facts(r).loop ? 'Back at the stop' : 'The stop at the end' : '' }];
    const left = dark - end, home = data.settings.home, known = T?.covers(p.date), to = known && stopA && T.ride(home, stopA.id, p.date, { by: t0 }), back = known && stopB && T.ride(stopB.id, home, p.date, { after: end + 5 }), next = back && T.ride(stopB.id, home, p.date, { after: back.at + 1 }), last = back && T.ride(stopB.id, home, p.date, { by: 1680 });
    const none = (t, way) => !t || home === t.id ? '' : `<p class="note${known && T.has(t.id) ? ' alert' : ''}">${known ? T.has(t.id) ? `No ride ${way} on ${dayName(p.date)}. Another stop may be better served.` : 'The timetable in the app does not cover this stop.' : `The timetable in the app ends on ${T ? day(T.to) : 'this day'}. Check the live times nearer the day.`}</p>`;
    const days = plusDays(germanDay(), 0) > p.date, way = days ? null : wayWeather(f, p.date, t0);
    return { tint: colorOf(r), head: `${title('Plan this walk', esc(r.name))}<div class="pick"><label><span>Day</span><input type="date" id="planDate" value="${p.date}" min="${germanDay()}"></label><label><span>Start walking at</span><input type="time" id="planTime" value="${p.time}"></label></div>`,
      body: `<p class="note ${left < 0 ? 'alert' : 'good'}">${days ? 'This day has passed.' : left < 0 ? `You would finish about ${hm(-left)} after sunset. Leave by ${toTime(Math.floor((dark - f.min) / 5) * 5)} to finish in daylight.` : `${hm(f.min)} of walking. Without breaks you finish about ${hm(left)} before sunset at ${clock(ss)}.`}</p>
    ${to ? `<h2>Getting there</h2><div class="group">${steps(to)}${when(toTime(to.end), sign(stopA, 32), stopA.n, `Arrival, ${t0 - to.end > 2 ? `${span(t0 - to.end)} before you set off` : 'then set off'}`)}</div><div class="btns small"><button class="btn" data-act="shift" data-arg="-1">Earlier</button><button class="btn" data-act="shift" data-arg="1">Later</button></div>` : stopA && home !== stopA.id ? `<h2>Getting there</h2>${none(stopA, 'there in time')}` : ''}
    <h2>The walk</h2>${way ? `<div class="way">${way.svg}<p><b>${way.said}</b>, gusts up to ${way.gust} km/h</p></div>` : ''}<div class="group line">${list.map(x => when(toTime(r5(t0 + minutesTo(f, x.at))), x.stop ? sign(x.stop, 32) : dot(x.i), x.t, x.s, x.off)).join('')}</div>
    ${back ? `<h2>Getting back</h2><div class="group">${steps(back)}${when(toTime(back.end), sign(spot(home), 32), stopName(home), `Arrival, ${span(back.end - back.at)}, ${changes(back.changes)}`)}</div><p class="note">${next && next.at > back.at ? `The one after leaves at ${toTime(next.at)}. ` : ''}${last ? `The last way back leaves at ${toTime(last.at)}.` : ''}</p>` : stopB && home !== stopB.id ? `<h2>Getting back</h2>${none(stopB, 'back after the walk')}` : ''}
    ${stopA ? stopLinks(stopA) : ''}<div class="btns small"><button class="btn" data-act="go" data-arg="stops/${r.id}">Change stop</button><button class="btn" data-act="ics">${ico('cal', 18)}Calendar</button></div><p class="fine">You come from ${esc(stopName(home))}. <button class="inline" data-act="go" data-arg="home">Change</button><br>All times are German time and without breaks. Inns show their usual days, which can change on holidays.</p>`,
      bar: `${old ? `<button class="btn warn" data-act="unplan">${ico('trash', 20)}Remove</button>` : ''}<button class="btn main" data-act="savePlan">Save plan</button>` };
  },
  /** The weather of a day, and the hills in the light of its sun. */
  sky() {
    const day = skyDay(), min = skyMin(day), { rise, set } = light(day), all = SKY ? days(SKY) : [], ls = all.map(span24), a = Math.min(...ls.map(l => l.a)), b = Math.max(...ls.map(l => l.b)), old = SKY && Date.now() - SKY.at > 108e5, name = sayDay(day);
    return { bar: 'tabs', see: '#read', head: title(name, `${name === longDay(day) ? '' : `${dayName(day)}, `}${name === longDay(day) ? 'Sun' : 'sun'} from ${clockAt(rise)} to ${clockAt(set)}`), body: `<div class="daybar" id="daybar" role="slider" tabindex="0" aria-label="Time of day" aria-valuemin="${rise}" aria-valuemax="${set}" aria-valuenow="${min}" aria-valuetext="${clockAt(min)}">${ribbon(day, min)}</div><div id="read">${reading(day, min)}</div>
    ${all.length ? '' : '<p class="note">There is no forecast on this phone yet. It comes in once you have a signal. The sun and the shadows work without one.</p>'}
    ${all.length > 1 ? `<h2>The next days</h2><div class="group week">${all.map(d => { const t = dayTemps(SKY, d); return `<button class="row" data-act="skyDay" data-arg="${d}" aria-pressed="${d === day}"><span class="grow"><strong>${d === germanDay() ? 'Today' : dayName(d)}</strong><span class="s">${outlook(SKY, d)}</span></span>${strip24(d, a, b)}<span class="tt">${t.min}–${t.max}°</span></button>`; }).join('')}</div><div class="key2">${[['sun', 'Sun'], ['part', 'Some sun'], ['cloud', 'Cloud'], ['drizzle', 'Light rain'], ['rain', 'Rain'], ['snow', 'Snow'], ['storm', 'Storm'], ['fog', 'Fog']].filter(([k]) => all.some(d => dayHours(SKY, d).some(h => kindOf(h) === k))).map(([k, n]) => `<span><i class="sw" style="background:${SKY_COLOR[k]}"></i>${n}</span>`).join('')}</div>` : ''}
    <h2>How to read it</h2><p class="about">Pull through the day and the map shows where the sun gets past the hills under a clear sky. Trees are not in it, so the woods are darker than they look here. ${SKY ? 'Temperatures run from the top of the Großer Ölberg to the Rhine, and rain counts when it falls at either. The first two days are the surest.' : ''}</p>
    ${SKY ? `<p class="fine">${old ? 'This is an older forecast, from' : 'Fetched'} ${dayName(germanDay(new Date(SKY.at)))} at ${clock(new Date(SKY.at))}, German time. German Weather Service (DWD), by way of ${link('https://open-meteo.com/', 'Open-Meteo')}, ${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}.</p>` : ''}` };
  },
  suggest() {
    const s = data.settings; if (!ui.loop?.id.startsWith(`loop-${startOf(s.start)}-${s.km}-${ui.seed}-${version}`)) ui.loop = makeLoop(s.start, s.km, ui.seed); const l = ui.loop, f = l && facts(l);
    return { head: `${title('Suggest a loop', 'From a stop and back, on as much new path as possible')}`,
      body: `<div class="group">${(t => row('go', 'begin', sign(t), t.n, 'Start and finish', '<span class="edit">Change</span>'))(stopById.get(startOf(s.start)))}</div><label class="far"><span class="between"><span>About how far?</span><b id="kmOut">${s.km} km</b></span><input type="range" id="km" min="4" max="25" value="${s.km}"></label>
    ${l ? `<div class="group">${row('go', 'route/' + l.id, thumb(l), l.name, `${km(f.len)}, ${Math.round(f.up / 10) * 10} m climb, ${hm(f.min)}`, chev, `<br><span class="new">${km(f.fresh)} new</span>`)}</div>` : '<p class="note alert">No loop of this length from here. Try another length or stop.</p>'}`,
      bar: `<button class="btn" data-act="another">${ico('again', 20)}Another</button><button class="btn main" data-act="go" data-arg="route/${l?.id}" ${l ? '' : 'disabled'}>Open</button>` };
  },
  /** Every path one gets to and home from in the time one has. */
  far() {
    const f = far(), stop = stopById.get(f.id), head = title('How far can I get?', `There and back from ${esc(stop.n)}`), from = row('go', 'begin', sign(stop), stop.n, 'Start and finish', '<span class="edit">Change</span>');
    if (FAR.stop !== f.id || FAR.id !== `${f.id}:${[...blocked].join()}` || FAR.G?.of !== net) { farReady(f.id).then(ok => { if (ui.view !== 'far') return; if (ok) render(); else { FAR.none = f.id; render(); } }).catch(() => toast('The streets could not be loaded. Try again with a signal.')); return { head, bar: 'tabs', body: `<div class="group">${from}</div><p class="note">${FAR.none === f.id ? 'No permitted paths can be reached on foot from this stop. Choose another one.' : 'Working out the times…'}</p><div style="height:60vh"></div>` }; }
    return { head, bar: f.pick ? `<button class="btn" data-act="farClear">Clear</button><button class="btn main" data-act="go" data-arg="route/${farWalk(f).id}">Open this walk</button>` : 'tabs', see: f.pick ? '#farCard' : '#farRead', body: `<div class="farbar" id="farbar" role="slider" tabindex="0" aria-label="Time for the walk" aria-valuemin="${FAR_LOW}" aria-valuemax="${farTop()}" aria-valuenow="${f.T}" aria-valuetext="${span(f.T)}">${farBar(f)}</div><div id="farRead">${farRead(f)}</div>
    <div id="farCard">${farCard(f)}</div><div class="group">${from}</div><div class="pick"><label><span>Day</span><input type="date" id="farDate" value="${f.day}" min="${germanDay()}"></label><label><span>Leaving at</span><input type="time" id="farTime" value="${toTime(f.t0)}"></label></div>
    ${farHills()}<h2>How the times are made</h2><p class="about">Walking times follow the German standard for hiking signs: 4 km an hour on the flat, and more for every climb and descent. Breaks are not counted. Lit paths are the permitted ones; the thin lines are streets and official routes that lead to them. Busy roads through the hills are left out.</p>` };
  },
  /** Where a suggested loop starts and ends. */
  begin() {
    const now = startOf(data.settings.start), item = t => `<button class="row" data-act="start" data-arg="${t.id}" aria-pressed="${t.id === now}">${sign(t)}<span class="grow"><strong>${esc(t.n)}</strong><span class="s">${[serves(t), rareStop(t)].filter(Boolean).join(', ')}</span></span>${t.id === now ? `<span class="done">${ico('check', 22, 2.8)}</span>` : ''}</button>`;
    const main = goodStarts(), more = moreStarts(), own = stopById.get(now), rest = own && !main.includes(own) && !more.includes(own) ? [own, ...more] : more;
    return { head: title('Where to start', 'Choose a stop here or on the map'), body: `<div class="group">${main.map(item).join('')}</div><h2>More stops near the paths</h2><div class="group">${rest.map(item).join('')}</div>` };
  },
  draw() {
    const d = ui.draw ||= { stops: [], r: null }, f = d.r && facts(d.r);
    return { head: `${title('Draw a route', d.stops.length ? d.stops.length < 2 ? 'Now tap where you want to go next' : 'Tap to add more places' : 'Tap the map where you want to start')}${f ? `${routeMetrics(f)}<div class="key">${newOld(f)}</div>` : ''}`, body: '',
      bar: `<button class="btn icon" data-act="undo" aria-label="Undo last place" ${d.stops.length ? '' : 'disabled'}>${ico('undo', 22)}</button><button class="btn" data-act="closeLoop" ${d.stops.length > 1 ? '' : 'disabled'}>Close loop</button><button class="btn main" data-act="saveDraw" ${d.r ? '' : 'disabled'}>Save</button>` };
  },
  /** The range on top, then words. A word lights up its places on the map and shows them as cards, and the range makes room for them. */
  explore() {
    const k = ui.pick, st = stats(), pics = PICS.length, big = VIEWS.map(([id, name, what]) => ({ p: PICS.find(p => p.id === id), name, what })).filter(v => v.p);
    const words = [['views', 'Viewpoints', spotsOf('Viewpoint').length], ['inns', 'Inns', spotsOf('Inn').length], ['bars', 'Bars', spotsOf('Bar').length], ['sights', 'Sights', spotsOf(...TOPIC_SPOTS.sights).length], ['stops', 'Stops', goodStarts().length + moreStarts().length], ['photos', 'Photos', pics || '']];
    const shot = (p, name, what, path) => `<button data-act="go" data-arg="${path}"><img src="pics/${p.f}.webp" alt="" loading="lazy" width="${p.w}" height="${p.h}"><span>${esc(name)}${what ? `<i>${esc(what)}</i>` : ''}</span></button>`;
    const small = (path, art, name, ...more) => `<button class="spotcard" data-act="go" data-arg="${path}">${art}<div><b>${esc(name)}</b>${more.filter(Boolean).map(t => `<i>${esc(t)}</i>`).join('')}</div></button>`;
    const spot = s => small('place/' + s.id, face(s), s.name, s.kind === 'Bar' ? `${s.what}, ${s.town}` : s.shut ? s.text.split('. ')[0] : s.text, restDays(s));
    const cards = !k ? big.map(v => shot(v.p, v.name, v.what, 'place/' + v.p.at)) : k === 'photos' ? PICS.map(p => shot(p, p.t, '', 'pic/' + p.id)) : k === 'stops' ? goodStarts().map(t => small('stop/' + t.id, sign(t), t.n, serves(t))) : [...spotsOf(...TOPIC_SPOTS[k])].sort((a, b) => !!picOf(b.id) - !!picOf(a.id)).map(spot);
    const learn = [['hills', 'All hills', `${st.hills} of ${st.of} climbed`], ['rock', 'Rock and forest', 'How one shapes the other'], TRACES.length && ['traces', 'Traces in the ground', `${TRACES.length} places`], ['life', 'Wildlife', 'Woodpeckers, bats'], ['rules', 'Rules and signs', 'Where you may walk']].filter(Boolean);
    return { bar: 'tabs', whole: !!k, see: '.shelf', head: title('Explore', '', k ? `<button class="shut" data-act="pick" data-arg="${k}" aria-label="Back to the hills"><i>${ico('x', 17, 2.6)}</i></button>` : ''),
      body: `<div class="range" ${k ? 'hidden' : ''}>${range()}</div><div class="seek${k ? ' on' : ''}" role="group" aria-label="Show on the map">${words.map(([id, t, n]) => `<button data-act="pick" data-arg="${id}" aria-pressed="${id === k}"><b>${t}</b><span>${n}</span></button>`).join('')}</div>
      <div class="say" ${k ? '' : 'hidden'}><span>${k ? PICKED[k] : ''}</span><button data-act="go" data-arg="topic/${k}">List</button></div><div class="strip shelf">${cards.join('')}</div>${k ? '' : `<h2>Understand the area</h2><div class="learn">${learn.map(([id, t, s]) => `<button data-act="go" data-arg="topic/${id}"><b>${t}</b><span>${s}</span></button>`).join('')}</div>`}` };
  },
  /** One topic of Explore. The map brings out the same things as the list. */
  topic(k) {
    const item = h => row('go', 'place/' + h.id, pinIcon(h.rock), h.name, `${h.h} m${h.rock ? ', ' + ROCKS[h.rock].name.toLowerCase() : ''}`, climbed.has(h.id) ? `<span class="done">${ico('check', 20, 2.8)}</span>` : chev);
    const place = s => row('go', 'place/' + s.id, look1(s.kind), s.name, s.shut ? `${s.what ? `${s.what}, ${s.town}. ` : ''}${s.shut.includes(weekday(germanDay())) ? 'Normally closed today' : 'Normally open today'}` : s.kind === 'Bar' ? `${s.what}. ${restDays(s)}` : k === 'views' ? s.text : s.kind), of = (...k) => `<div class="group">${spotsOf(...k).map(place).join('')}</div>`;
    const part = {
      hills: () => ['Hills', `${stats().hills} of ${stats().of} main hills climbed`, `<div class="group">${HILLS.filter(h => h.seven).map(item).join('')}</div><h2>More hills</h2><div class="group">${HILLS.filter(h => !h.seven).map(item).join('')}</div>`],
      views: () => ['Viewpoints', '', `${of('Viewpoint')}<p class="note">Zoom in on the map for smaller viewpoints and benches.</p>`],
      inns: () => ['Inns', '', `${of('Inn')}<p class="note">These are the usual days. They can change on holidays.</p>`],
      bars: () => ['Bars', '', `${of('Bar')}<p class="note">These are the usual days, checked in December 2026. They can change on holidays, so look at the bar's own page first.</p>`],
      sights: () => ['Sights', '', `${Object.entries(SIGHTS).map(([t, k]) => `<h2>${t}</h2>${of(...k)}`).join('')}<p class="note">Zoom in on the map for rock faces, drinking water and toilets.</p>`],
      stops: () => { const near = ui.me ? STOPS.stops.filter(t => dist(t.p, ui.me) < 2500).map(t => ({ t, d: dist(t.p, ui.me) })).sort((a, b) => a.d - b.d).slice(0, 4) : [];
        return ['Stops', '', `<div class="group">${row('go', 'home', dot('home'), `From ${stopName(data.settings.home)}`, 'Where your rides start and end')}</div>${near.length ? `<h2>Close to you</h2><div class="group">${near.map(({ t, d }) => halt(t, km(d))).join('')}</div>` : ''}<h2>Good places to start</h2><div class="group">${goodStarts().map(t => halt(t)).join('')}</div><h2>More stops near the paths</h2><div class="group">${moreStarts().map(t => halt(t)).join('')}</div>`]; },
      photos: () => ['Photos', '', `<p class="sub" style="margin-bottom:14px">On the map, a pin with a point marks where the photographer stood. A round one marks the place in the photo, because the exact spot is not recorded.</p><div class="wall">${PICS.map(picCard).join('')}</div>`],
      rock: () => ['Rock and forest', '', `<p class="sub" style="margin-bottom:14px">Rock shapes soil, soil shapes forest, and forest shapes what lives there. Here that chain changes from hill to hill.</p><div class="group">${Object.entries(ROCKS).map(([k, r]) => nat('Note', r.name, `${r.text} See it at: ${r.at}.`, ['rock', ROCK_COLOR[k]])).join('')}</div>` + SOURCES],
      life: () => ['Wildlife', '', `<div class="group">${THEMES.map(([t, x], i) => nat('Note', t, x, [['bird', '#B5124F'], ['bat', '#5B4BA8'], ['tree', '#B0671A'], ['leaf', '#0F6B45']][i])).join('')}</div>` + SOURCES],
      traces: () => ['Traces in the ground', 'What the forest hides', `<p class="sub" style="margin-bottom:14px">Take the trees away, and the ground still shows where people dug, traveled and built. Every place here has an entry in a heritage record.</p><div class="group">${row('go', 'ground/bare', badge('info', '#1F6F8B'), 'How to read this map', 'Sources, limits and use without a signal')}</div>${Object.entries(TRACE_SETS).map(([k, name]) => `<h2>${name}</h2><div class="group">${TRACES.filter(t => t.k === k).map(traceRow).join('')}</div>`).join('')}<p class="note">A dashed outline means the record describes the place only in words, and we matched it to the ground.</p>`],
      rules: () => ['Rules and signs', '', `<div class="group">${RULES.map(([t, x], i) => nat('Note', t, x, [['tri', '#D0271D'], ['tri', '#C08600'], ['dog', '#6B3A1F'], ['leaf', '#0F6B45'], ['moon', '#1F3C88'], ['ban', '#B5124F']][i])).join('')}</div>`],
    };
    if (!part[k]) return views.explore(); const [name, sub, body] = part[k](); return { bar: 'tabs', head: title(name, sub), body };
  },
  place(id) {
    const h = HILLS.find(h => h.id === id), s = SPOTS.find(s => s.id === id), p = h || s; if (!p) return views.explore(); const r = h?.rock && ROCKS[h.rock], on = climbed.has(id);
    const by = passing(p.p, h?.reach), near = stopNear(p.p);
    return { head: title(esc(p.name), h ? `${h.h} m${on ? `, <span style="color:${C.green};font-weight:600">climbed</span>` : ''}` : `${s.what || s.kind}${s.town ? `, ${s.town}` : ''}, about ${Math.round(dem(s.p) / 10) * 10} m up`),
      body: `${strip(PICS.filter(q => q.at === id))}<p style="margin-bottom:16px;font-size:17px">${esc(p.text)}</p>
    ${p.url ? `<p class="note" style="margin:-8px 0 16px">Checked in December 2026. ${link(p.url, p.url.includes('siebengebirge.com') ? 'List of the tourist office' : 'Its own page')}</p>` : ''}
    ${r || h?.extra ? `<div class="group">${r ? nat('Rock', r.name, r.text, ['rock', ROCK_COLOR[h.rock]]) + (r.forest ? nat('Forest', r.forest, r.forestText + (h.forestNote ? ' ' + h.forestNote : '')) + nat('Look for', r.look.split(',')[0], r.look.includes(',') ? 'Also ' + r.look.split(', ').slice(1).join(' and ') + '.' : '') : '') : ''}${h?.extra ? nat('Note', ...h.extra) : ''}</div>` : ''}
    ${h?.mine ? '<p class="note">The rock is your own answer from the notebook.</p>' : ''}${h && !r && !h.extra ? '<p class="note">No rock or forest notes for this hill yet.</p>' : ''}
    ${(l => l.length ? `<h2>Your records here</h2>${nb.grid(l)}` : '')(nb.near(p.p, h?.reach || 300))}
    ${(l => l.length ? `<h2>Traces in the ground</h2><div class="group">${l.map(traceRow).join('')}</div>` : '')(tracesNear(p.p, h ? h.reach || 150 : 60))}
    ${near ? `<h2>Closest stop</h2><div class="group">${row('go', 'stop/' + near.t.id, sign(near.t), near.t.n, `${serves(near.t)}, ${km(near.d)} in a straight line`)}</div>` : ''}
    ${by.length ? `<h2>Routes that pass here</h2><div class="group">${by.map(o => row('go', 'route/' + o.id, shape(findRoute(o.id), o.no), o.name, officialLine(o), chev, stopLine(findRoute(o.id)))).join('')}</div>` : ''}`,
      bar: `${near && net ? `<button class="btn${h && !on ? '' : ' main'}" data-act="walkTo" data-arg="${id}">${ico('shoe', 19)}Walk here</button>` : ''}` + (h ? `<button class="btn ${on ? '' : 'main'}" data-act="climbed" data-arg="${id}" aria-pressed="${on}">${on ? 'Not climbed' : ico('check', 20, 2.6) + 'Climbed it'}</button>` : '') };
  },
  /** One place in the bare ground. */
  trace(id) {
    const t = TRACES.find(t => t.id === id); if (!t) return views.explore(); const c = GROUND.bare.classes[t.k][0], s = net && snap(net, t.p, 400), by = passing(t.p, t.r + 30), open = s && !t.x && s.d <= t.r + 30;
    const path = !net ? '' : !s ? 'It lies outside the area of the path map in this app, so check the signs there.' : s.d < 15 ? 'A permitted path runs right by the marked spot.' : `The closest permitted path is about ${Math.round(s.d / 10) * 10} m from the marked spot.`;
    return { head: title(esc(t.name), esc(t.when)),
      body: `<p style="margin-bottom:16px;font-size:17px">${esc(t.t)}</p><div class="group">${nat('Note', 'What to look for', t.look, ['view', c])}${nat('Note', t.x ? 'Closed, look from outside' : 'Getting there', `${t.a} ${path}`.trim(), t.x ? ['ban', '#B5124F'] : ['shoe', '#0F6B45'])}${nat('Note', t.s === 'spot' ? 'The record gives this spot' : 'Likely, not proven', t.s === 'spot' ? 'The marker sits where the heritage record puts the place.' : 'The record describes the place in words. We matched it to the ground, so the marker can be off.', [t.s === 'spot' ? 'check' : 'info', '#1F6F8B'])}</div>
    <h2>Read the record</h2><div class="group">${t.u.map((u, i) => `<a class="row" href="${esc(u)}" target="_blank" rel="noopener">${badge('book', '#5B6470')}<span class="grow"><strong>${u.includes('kuladig') ? 'KuLaDig' : 'Heisterbach report, 2002'}${t.u.length > 1 ? `, entry ${i + 1}` : ''}</strong><span class="s">${u.includes('kuladig') ? 'Heritage database of the Rhineland, in German' : 'Archaeologists of the Rhineland, PDF in German'}</span></span>${ico('out', 18)}</a>`).join('')}</div>
    ${by.length ? `<h2>Routes that pass here</h2><div class="group">${by.map(o => row('go', 'route/' + o.id, shape(findRoute(o.id), o.no), o.name, officialLine(o), chev, stopLine(findRoute(o.id)))).join('')}</div>` : ''}`,
      bar: open ? `<button class="btn main" data-act="walkTo" data-arg="${id}">${ico('shoe', 19)}Walk here</button>` : '' };
  },
  /** One turn or place of a walk, seen up close, with the ones before and after it. */
  step(arg) {
    const i = +arg.split('/').pop(), id = arg.slice(0, arg.lastIndexOf('/')), r = findRoute(id); if (!r) return views.routes(); const D = door(r), all = tour(D), x = all[i] || all[0], { a, b } = picked(r), t = stopById.get((x.end ? b || a : a)?.s);
    const name = x.start ? t ? `Start at ${t.n}` : 'Start' : x.end ? t ? `${facts(r).loop ? 'Back at' : 'End at'} ${t.n}` : 'Finish' : x.go ? sayTurn(x) : x.name, next = all[i + 1], sub = x.start ? next ? `${km(next.at)} to the first step` : '' : `${km(x.at)} from the start${next ? `, next in ${km(next.at - x.at)}` : ''}`;
    const move = (j, label, main) => `<button class="btn${main ? ' main' : ''}" data-act="stepTo" data-arg="${esc(id)}/${j}" ${all[j] ? '' : 'disabled'}>${label}</button>`;
    return { tint: colorOf(r), head: title(`${x.go ? `<i class="sign">${ico(x.go === 'back' ? 'turn' : x.go, 19, 2.6)}</i>` : ''}${esc(name)}`, sub), body: x.id ? `${strip(PICS.filter(q => q.at === x.id))}<p class="about">${esc(x.text)}</p>` : '', bar: move(i - 1, 'Previous') + move(i + 1, 'Next', true) };
  },
  /** One picture, with who took it and what may be done with it. */
  pic(id) {
    const p = PICS.find(p => p.id === id); if (!p) return views.map(); const at = allPlaces().find(q => q.id === p.at);
    return { head: title(esc(p.t), at && at.name !== p.t ? esc(at.name) : ''), body: `<img class="photo" src="pics/${p.f}.webp" alt="${esc(p.t)}" width="${p.w}" height="${p.h}"><p class="where">${ico(p.x ? 'pinned' : 'info', 20)}<span>${esc(p.o)}</span></p><p class="note">Photo by ${esc(p.by)}, ${p.lic ? link(p.lic, esc(p.ln)) : esc(p.ln)}, from ${link(esc(p.src), 'Wikimedia Commons')}. Made smaller for the app.</p>`,
      bar: at ? `<button class="btn main" data-act="go" data-arg="place/${at.id}">About the ${esc(at.name)}</button>` : '' };
  },
  walk() {
    const w = ui.walk, r = w?.r; if (!r) return views.map(); const f = facts(r), at = w.at, left = f.len - at, i = f.d.findIndex(d => d >= at), rest = climb(f.z.slice(Math.max(0, i))), min = walkingMinutes(left, rest.up, rest.down);
    const near = ui.me && [...[...HILLS, ...SPOTS].map(p => ({ p, d: dist(p.p, ui.me), to: 'place/' })), ...TRACES.map(p => ({ p, d: dist(p.p, ui.me), to: 'trace/' })).filter(x => x.d < x.p.r + 40)].filter(x => x.d < 600).sort((a, b) => a.d - b.d)[0];
    return { head: `<div class="title"><div class="togo"><div><b>${km(left)}</b><span>to go</span></div><div><b>${Math.round(rest.up / 10) * 10} m</b><span>climb left</span></div><div><b>${clock(new Date(Date.now() + min * 6e4))}</b><span>at the finish</span></div></div>${close('Look around, the walk goes on', 'fold')}</div>`,
      body: `${comingUp(w)}${chart(r, at, true)}${nb.lookOut(w)}${rideHome(w, min)}${near ? `<button class="row" data-act="go" data-arg="${near.to}${near.p.id}" style="min-height:52px;gap:12px;margin-top:8px"><span style="color:${C.green}">${ico('compass')}</span><span class="grow"><b style="font-weight:600">Nearby</b> <span class="sub">${esc(near.p.name)}, ${km(near.d)}</span></span>${chev}</button>` : ''}`,
      bar: `<button class="btn" data-act="endWalk">${ico('stop', 20, 2.4)}Finish</button><button class="btn main" data-act="add">${ico('plus', 21, 2.4)}Add a record</button>` };
  },
  /** What one of the map's colorings shows, where it comes from and how far to trust it. */
  ground(k) {
    const g = GROUND[k]; if (!g) return views.map();
    return { head: title(g.name, g.sub), body: `<div class="group">${Object.values(g.classes).map(([c, name, text]) => `<div class="gr"><i style="background:${c}"></i><span><b>${name}</b>${text ? `<p>${text}</p>` : ''}</span></div>`).join('')}</div>${g.trust.map(([h, t]) => `<h2>${h}</h2><p class="about">${t}</p>`).join('')}${k === 'bare' ? keepPart() : ''}<p class="fine">${g.source}</p>` };
  },
  path(i) {
    const e = net?.edges[i]; if (!e) return views.map(); const w = walked.has(e.id), c = data.closed[e.id], pr = profile(e.pts, dem);
    return { head: title(`${km(e.len)} of path`, `${c ? `Marked closed on ${day(c)}` : w ? 'Walked' : 'Not walked yet'}, ${Math.round(pr.up)} m up, ${Math.round(pr.down)} m down`), body: '',
      bar: `<button class="btn" data-act="close">${c ? 'Open again' : 'Path is closed'}</button><button class="btn ${w ? '' : 'main'}" data-act="mark">${w ? 'Not walked' : 'I walked this'}</button>` };
  },
};
const nb = createNotebook({
  data, save, ui, esc, ico, row, title, km, day, clock, uid, ask, toast, show, hide, facts, walkLine, pinIcon, go: (...a) => go(...a), back: () => back(), render: f => render(f), climbed: () => climbed, map: () => M.map, spot: p => M.spot(p), spotAt: p => spotAt(p), uncover: () => uncover(), inWalk: () => !!ui.walk && ui.view === 'walk',
  /** Any walk or route by its id; without one, the next idea. */ routeAt: id => id ? walkLine(id) || (id === ui.home?.id ? ui.home : findRoute(id)) : ui.home ||= makeLoop(data.settings.start, data.settings.km, 1 + plans().length), routeGroups: () => [...(data.routes.length ? [['Your routes', data.routes]] : []), ...[...new Set(official.map(o => o.g))].map(g => [g, official.filter(o => o.g === g && lines[o.id])]).filter(g => g[1].length)], shape: (...a) => shape(...a), share: (...a) => share(...a), dem: () => dem, grounds, zoomTo: pts => { ui.free = true; M.fit(bounds(pts), room(), { maxZoom: 17 }); wholeBtn(); },
  changed: () => { nb.answers(); drawPins(); }, top: () => { drawer.body.scrollTop = 0; }, /** Views that belong with the map leave room for it; the others keep their height. */
  rise: low => { if (!drawer.wide && (low ? drawer.snap !== 'half' : drawer.snap === 'peek')) drawer.set('half'); },
});
Object.assign(views, nb.views);
const TAB = { map: 'map', routes: 'routes', explore: 'explore', notebook: 'notebook' }, TABS = Object.keys(TAB);
let fly;
const drawer = createSheet(sheet, $('#bar'), {
  canGoBack: () => stack.length > 1, onBack: () => back(), onDrop: () => back(), onSnap: () => { settled(); if (!ui.free) frame(); },
  /** The buttons over the map fade out as the drawer covers it. */
  onMove: (h, cover = 0) => { fly?.moved(); const t = $('#tools'); t.style.opacity = 1 - cover; t.style.visibility = cover > .97 ? 'hidden' : ''; for (const l of [$('#legend'), $('#sky')]) { l.style.opacity = cover ? 1 - cover : ''; l.style.pointerEvents = cover > .5 ? 'none' : ''; } },
});

sheet.insertAdjacentHTML('afterbegin', '<a class="credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a><i class="scale" aria-hidden="true"><span></span></i>');
/** A bar of a round length, next to the credit. */
function scaleBar() { const m = 78271 * Math.cos(50.67 * Math.PI / 180) / 2 ** M.map.getZoom(), d = [50, 100, 200, 500, 1000, 2000, 5000].findLast(d => d / m <= 96) || 50, el = $('.scale'), t = d < 1000 ? d + ' m' : d / 1000 + ' km'; el.style.width = d / m + 'px'; if (el.firstChild.textContent !== t) el.firstChild.textContent = t; }

/** The flight from the range on Explore to a hill. The map under it follows once the flight is over, or at once where it is about to show. */
fly = createFly({ sheet, drawer, map: () => M.map, hills: HILLS, icon: k => ico(k, 22), landed: () => { if (ui.view === 'place' && !ui.free) jump(); }, sorry: why => toast(navigator.onLine ? `The 3D hills did not load (${why}).` : 'The 3D hills are not on this phone yet. They load once you are online.') });
// ---------- navigation
/* The app keeps its own way back: every step remembers its height, scroll position and map view. As in OnTrack, browser
   history is only used with a mouse. On a phone the left edge swipe moves the drawer's content instead of a whole page. */
const stack = [], kept = {}, mouse = matchMedia('(pointer: fine)').matches; let keys = 0;
const parse = path => { const [v, ...a] = path.split('/'); ui.view = views[v] ? v : 'map'; ui.arg = a.join('/') || null; };
const WITH_ROUTE = new Set(['route', 'stops', 'plan']);
const routeOf = () => WITH_ROUTE.has(ui.view) ? findRoute(ui.arg) : ui.view === 'suggest' ? ui.loop : ui.view === 'far' ? ui.far?.walk : ui.view === 'draw' ? ui.draw?.r : ui.view === 'track' ? walkLine(ui.arg) : ui.view === 'section' ? nb.cutLine() : ui.view === 'walk' ? ui.walk?.r : ui.view === 'step' ? findRoute(ui.arg.slice(0, ui.arg.lastIndexOf('/'))) : null;
const camera = () => { const c = M.map.getCenter(); return { center: [c.lng, c.lat], zoom: M.map.getZoom() }; };
const remember = () => { const e = stack.at(-1); if (e) Object.assign(e, { snap: drawer.snap === 'full' && ui.pick && ui.view === 'explore' ? 'half' : drawer.snap, rail: drawer.page?.querySelector('.shelf')?.scrollLeft, scroll: drawer.body?.scrollTop || 0, cam: camera(), free: ui.free }); };
const go = (path, replace, tapped) => open(path === 'progress' ? 'map' : path, TAB[path] ? 'root' : replace ? 'replace' : 'push', tapped);
/** tapped: chosen on the map. Then the drawer stays low and the map stays where it is. */
function open(path, how, tapped) {
  const was = stack.at(-1), from = stack[0]?.path; if (was?.menu && how === 'push' && !path.startsWith('ground/')) { if (was.path === path) return back(); how = 'replace'; } if (how === 'push' && was?.path === path) return render(); remember();
  let e = { path, key: ++keys, tapped, snap: how === 'push' && LISTS.has(path.split('/')[0]) && drawer.snap === 'full' ? 'full' : path === 'map' || path === 'walk' || path === 'draw' || path.startsWith('step/') || (tapped && !path.startsWith('pic/')) ? 'peek' : 'half' }, dir = how === 'push' ? 1 : 0;
  if (how === 'root') {
    ui.pick = null; // a tab opens on its overview
    if (from) kept[from] = stack[0]; if (stack.length > 1) dir = -1;
    if (kept[path] && path !== 'map') Object.assign(e, { scroll: kept[path].scroll, snap: kept[path].snap === 'full' ? 'full' : 'half' });
    if (stack.length === 1) Object.assign(e, { free: ui.free, stay: ui.free }); // another tab, same map
    stack.length = 0;
  } else if (how === 'replace') { stack.pop(); if (was.tapped && !tapped) dir = 0; }
  stack.push(e); if (mouse) history[how === 'push' ? 'pushState' : 'replaceState']({ path, key: e.key }, '');
  parse(path); enter(e, dir);
}
function back() { if (stack.length < 2) return TAB[ui.view] ? undefined : go('map'); if (mouse) history.back(); else backTo(stack.length - 2); }
function backTo(i) { const m = stack.at(-1), e = stack[i]; if (m.menu && m.moved) { e.free = e.stay = ui.free; } stack.length = i + 1;  parse(e.path); if (ui.view === 'walk' && !ui.walk) return go('map'); enter(e, -1); }
addEventListener('popstate', e => { const i = stack.findIndex(q => q.key === e.state?.key); if (i >= 0 && i < stack.length - 1) backTo(i); else if (i < 0) { const path = e.state?.path; if (!path || TAB[path]) return go(path || 'map'); remember(); const q = { path, key: e.state.key, snap: 'half' }; stack.push(q); parse(path); enter(q, 1); } });
/** The menu of the map is one more step on the same screen: only the drawer changes. What was in the middle of the free map stays there. */
function openMenu() {
  remember(); const e = stack.at(-1), q = room(), mid = M.map.unproject([(innerWidth + q.left - q.right) / 2, (innerHeight + q.top - q.bottom) / 2]).toArray(), m = { path: e.path, key: ++keys, menu: true, snap: 'half', free: ui.free };
  stack.push(m); if (mouse) history.pushState({ path: m.path, key: m.key }, ''); enter(m, 1); if (ui.free && !ui.follow && !drawer.wide) look(mid, M.map.getZoom(), 450);
}
/** Pressing the tab you are on: back to the top, then to the start position with the whole area in view. */
function again(a) { if (drawer.body.scrollTop > 0 && !drawer.wide) return drawer.body.scrollTo({ top: 0, behavior: 'smooth' }); ui.free = false; const to = a === 'map' ? 'peek' : 'half'; if (drawer.snap === to || drawer.wide) frame(); else drawer.set(to); }

// ---------- drawing the current screen
const now = () => { const e = stack.at(-1); if (e?.menu) return menu(); const v = views[ui.view](ui.arg); v.drop = !!e?.tapped; return v; };
function enter(e, dir) {
  const v = now(); e.r = WITH_ROUTE.has(ui.view) ? findRoute(ui.arg) : null; if (ui.view !== 'plan' && ui.view !== 'stops') ui.plan = null; ui.free = !!e.free; if (ui.view === 'walk' && ui.follow) ui.free = true;
  const flown = fly.turn(e.menu ? '' : e.path); bars(v, true); drawer.show(v, { dir: flown ? 0 : dir, to: e.snap, scroll: e.scroll }); flown?.(drawer.page); if (e.path === 'explore') fly.want(); if (e.rail) drawer.page.querySelector('.shelf')?.scrollTo(e.rail, 0); overlay();
  const chip = document.querySelector('.page:last-child .chip[aria-pressed=true]'); if (chip) chip.parentElement.scrollLeft = chip.offsetLeft - chip.parentElement.offsetLeft - 60; // the chosen chip is never out of sight
  if (e.stay) delete e.stay; else if (e.free && e.cam) M.map.easeTo({ ...e.cam, duration: 600 }); else if (!ui.free) { if (!flown) frame(); else if (e.path === 'explore') fly.covers ? jump() : frame(); }
}
/** Refresh in place. Only what changed is touched, so nothing jumps. */
function render(reframe) { const v = now(); bars(v); drawer.update(v); overlay(); if (reframe) { ui.free = false; frame(); } }
/** With every route showing, the numbered loops lead and the rest stay thin behind them. */
const leads = (o, set) => set !== 'all' || o.g === 'Numbered loops', shownOf = set => set === 'saved' ? [] : official.filter(o => lines[o.id] && (set === 'all' || o.g === set)).sort((a, b) => leads(a, set) - leads(b, set));
/** The lines of one collection on the map. */
function routeLines(set) {
  if (ui.view === 'routes' || ui.view === 'wish') {
    const ids = pickIds(), now = ui.view === 'wish' ? null : ids[front()], key = `picks ${ids} ${now}`; if (key === overlay.key) return; overlay.key = key; const of = id => official.find(o => o.id === id);
    return M.set('all', ids.map(id => line(lines[id], { id, c: PALETTE[of(id).c], o: 0, thin: !!now && id !== now })).sort((a, b) => b.properties.thin - a.properties.thin));
  }
  const key = `${set} ${data.routes.map(r => r.id + colorOf(r) + r.pts.length)}`; if (key === overlay.key) return; overlay.key = key;
  M.set('all', [...shownOf(set).map(o => line(lines[o.id], { id: o.id, c: PALETTE[o.c], o: o.o, thin: !leads(o, set) })), ...(set === 'all' || set === 'saved' ? data.routes.map(r => line(r.pts, { id: r.id, c: colorOf(r), o: 0, thin: false })) : [])]);
}
/** Swiping the cards moves the light on the map to the walk in front. */
function watchCards() { const w = drawer.page.querySelector('.walks'); if (w && !w.seen) { w.seen = true; w.addEventListener('scroll', () => { if (ui.view === 'routes') routeLines('all'); }, { passive: true }); } }
function overlay() {
  const r = routeOf(), choosing = ui.view === 'routes' || ui.view === 'wish', all = choosing || ui.view === 'group' || ui.view === 'all', only = group(); drawRoute(r, ui.view === 'walk' ? ui.walk?.at : null); { const k = wanted(), t = ui.view === 'trace' ? ui.arg : null; if (k !== overlay.ground) applyGround(); else if (k === 'bare') legend(); if (t !== overlay.trace) { overlay.trace = t; M.traces(TRACES, t); } } drawHills(); const sel = ui.view === 'stop' ? ui.arg : null; if (sel !== overlay.stop) { overlay.stop = sel; M.halts(STOPS.stops, sel); }
  if (r || ui.view === 'draw') M.set('stops', ui.view === 'draw' ? ui.draw?.stops.map(s => point(s.p)) || [] : ui.view === 'track' || ui.view === 'section' || r.stop || picked(r).a ? [] : [point(r.pts[0])]); drawWay(ui.view === 'walk' || ui.view === 'draw' || ui.view === 'track' || ui.view === 'section' ? null : r);
  M.set('pick', ui.view === 'path' && net?.edges[ui.arg] ? [line(net.edges[ui.arg].pts)] : []); { const x = ui.view === 'step' && stepAt(ui.arg); M.set('cursor', x ? [point(x.p)] : ui.view === 'far' && ui.far?.pick ? [point(ui.far.pick.at.p)] : []); } if (ui.view !== 'section' && along() == null) M.spot(null);
  for (const l of ['walked', 'walked-case']) M.map.setPaintProperty(l, 'line-opacity', r && ui.view !== 'section' ? .4 : 1);
  // On the Routes tab the map shows the same routes as the list.
  if (all) routeLines(only); M.routes(all, only !== 'all' || choosing, choosing); clearTimeout(overlay.soon); if (!all) overlay.soon = setTimeout(() => { if (!M.map.isMoving() && !document.querySelector('.dragging')) routeLines('all'); if (walked.size && !freshKnown()) fillFresh(); }, 900); // ready before the tab is pressed
  { const key = ui.view === 'routes' ? pickIds().join() : all && !choosing ? only : ''; if (key !== overlay.badges) { overlay.badges = key; M.set('badges', key ? (choosing ? pickIds().map(id => official.find(o => o.id === id)) : shownOf(only).filter(o => leads(o, only))).map(o => point(o.b, { id: o.id, c: PALETTE[o.c], no: o.no || '', n: o.no ? '' : o.name })) : []); } }
  if (ui.view === 'route' && r) scrub(begun(r)); if (ui.view === 'track' && r) scrub(r); M.focus(ui.view === 'begin' ? 'stops' : topic(), TOPIC_SPOTS[topic()]); if (!!TOPIC_SPOTS[topic()] !== overlay.spots) { overlay.spots = !overlay.spots; applyLayers(); }
  if (all) fillFresh(); watchCards(); drawPins(); nb.bind(drawer.body);
  drawSky(); if (ui.view === 'sky') skyBind(); else if (beam.shown) { beam.shown = ''; clearTimeout(beam.rest); M.sun(null); } if (ui.view === 'far') farBind(); else farOff();
  wholeBtn();
}
/** The tabs are there from the first moment, before anything has loaded. */
function drawTabs() { $('#tabs').innerHTML = '<i class="ind"></i>' + [['map', 'Map', 'map'], ['routes', 'Routes', 'route'], ['explore', 'Explore', 'compass'], ['notebook', 'Notebook', 'book']].map(([v, t, i]) => `<button data-act="tab" data-arg="${v}"${v === 'map' ? ' aria-current="page"' : ''}>${ico(i, 24, 1.9)}${t}</button>`).join(''); }
/** The bar at the bottom always has the same place and size. It holds the tabs, or the main actions of what is open. */
function bars(v, moved) {
  $('#layersBtn').setAttribute('aria-expanded', !!stack.at(-1).menu); const tabs = v.bar === 'tabs', n = $('#tabs'), acts = $('#acts'), i = TABS.indexOf(TAB[ui.view] || TAB[stack[0]?.path] || 'map');
  n.classList.toggle('away', !tabs); n.inert = !tabs; n.style.setProperty('--i', i); n.querySelectorAll('button').forEach((b, k) => k === i ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  sheet.style.setProperty('--own', v.tint || C.green); $('#bar').classList.toggle('none', !v.bar); acts.classList.toggle('away', tabs || !v.bar); acts.inert = tabs;
  if (!tabs && v.bar) { if (moved) { acts.innerHTML = v.bar; acts.animate?.([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); } else { const d = document.createElement('div'); d.innerHTML = v.bar; morph(acts, d); } }
  const onWalk = !!ui.walk && (ui.view === 'walk' || tabs), b = $('#banner'); b.classList.toggle('away', !onWalk); b.inert = !onWalk; if (ui.walk) { const d = document.createElement('div'); d.innerHTML = banner(); morph(b, d); }
}
const wholeBtn = () => { const on = listing(ui.view) && ui.free; $('#wholeBtn').classList.toggle('gone', !on); $('#wholeBtn').inert = !on; };
/** The part of the map that will be free once the drawer has come to rest. */
function room() {
  const st = parseFloat(getComputedStyle($('#tools')).top) - 14; if (drawer.wide) return { left: 450, right: 80, top: 40, bottom: 40 };
  return { left: 40, right: 62, top: st + (ui.walk ? 110 : 40), bottom: (drawer.snap === 'full' ? drawer.half : drawer.target) + 30 };
}
/** Frame without moving there, while the hills cover the map. */
function jump() { const { map } = M, ease = map.easeTo; map.easeTo = o => ease.call(map, { ...o, duration: 0 }); try { frame(); } finally { delete map.easeTo; } }
function look(p, zoom, duration = 700) { const q = room(); M.map.easeTo({ center: p, zoom, offset: [(q.left - q.right) / 2, (q.top - q.bottom) / 2], duration }); }
/** Move only as far as needed to see a place that was tapped on the map. */
function reach(pts) {
  const q = room(), w = innerWidth, h = innerHeight, xy = pts.map(p => M.map.project(p)); if (!xy.some(({ x, y }) => x < q.left - 10 || x > w - q.right + 10 || y < q.top - 20 || y > h - q.bottom)) return;
  const [[a, b], [c, d]] = bounds(pts); look([(a + c) / 2, (b + d) / 2], M.map.getZoom(), 450);
}
/** The hills around the stop one starts from. */
const farBox = () => { const [[a, b], [c, d]] = HEART, p = stopById.get(startOf(data.settings.start)).p; return [[Math.min(a, p[0]), Math.min(b, p[1])], [Math.max(c, p[0]), Math.max(d, p[1])]]; };
const HEART = [[7.183, 50.652], [7.272, 50.699]]; // the seven hills, where the shadows are
/** Show what the current screen is about: a route, a place, or the whole reserve. */
function frame() {
  const r = routeOf(), e = stack.at(-1); if (ui.view === 'step') { const x = stepAt(ui.arg); return x && look(x.p, x.go ? 16.6 : 15.4); }
  if (r && ui.view !== 'walk') M.fit(bounds(ui.view === 'draw' || ui.view === 'track' || ui.view === 'section' ? r.pts : ui.view === 'stops' ? [...r.pts, ...Object.values(stopsOf(r)).flat().flatMap(w => w.w)] : door(r).pts), room(), { duration: 650 });
  else if (ui.view === 'place' || ui.view === 'stop') { const p = placeAt(ui.view, ui.arg); if (p) e.tapped ? reach([p]) : look(p, 14); }
  else if (ui.view === 'trace') { const t = TRACES.find(t => t.id === ui.arg), r = t && Math.max(t.r, 70) * 1.25; if (t) e.tapped ? reach([t.p]) : M.fit([[t.p[0] - r / 70550, t.p[1] - r / 111230], [t.p[0] + r / 70550, t.p[1] + r / 111230]], (q => ({ ...q, top: q.top + (drawer.wide ? 0 : 76) }))(room()), { maxZoom: 16.2, duration: 650 }); }
  else if (ui.view === 'pic') { const p = PICS.find(p => p.id === ui.arg)?.p; if (p) e.tapped ? reach([p]) : look(p, 14.5); }
  else if (ui.view === 'find' || ui.view === 'put') { const p = nb.place(ui.arg); if (p) M.map.getZoom() < 12.6 ? look(p, 13.6) : reach([p]); else home(650); }
  else if (['look', 'question'].includes(ui.view)) { const ps = HILLS.filter(h => nb.lit().includes(h.id)).map(h => h.p); if (ps.length) M.fit(bounds(ps), room(), { maxZoom: 13.4, duration: 650 }); else home(650); }
  else if ((ui.view === 'routes' || ui.view === 'wish') && pickIds().length) M.fit(bounds(pickIds().flatMap(id => lines[id])), (q => ({ ...q, left: q.left + 14 }))(room()), { duration: 650 });
  else if (ui.view === 'path') reach(net.edges[ui.arg].pts);
  else if (ui.view === 'draw') { if (!ui.draw.r && M.map.getZoom() < 12) M.fit([[7.196, 50.6545], [7.272, 50.6955]], room()); } // close enough to pick paths
  else if (ui.view === 'group' && mapped().length) M.fit(bounds(mapped().flat()), room(), { duration: 650 });
  else if (['topic', 'explore'].includes(ui.view) && topic() === 'photos' && PICS.length) M.fit(bounds(PICS.map(p => p.p)), pinRoom(), { duration: 650 });
  else if (ui.view === 'topic' && ui.arg === 'traces' && TRACES.length) M.fit(bounds(TRACES.map(t => t.p)), room(), { duration: 650 });
  else if (['topic', 'explore'].includes(ui.view) && TOPIC_SPOTS[topic()]) M.fit(bounds(spotsOf(...TOPIC_SPOTS[topic()]).map(s => s.p)), room(), { maxZoom: 13.4, duration: 650 });
  else if (ui.view === 'explore' && !ui.pick) M.fit(HEART, room(), { duration: 650 }); // the same hills as in the drawing
  else if (ui.view === 'far') M.fit(farBox(), room(), { duration: 650 });
  else if (ui.view === 'sky') M.fit(HEART, room(), { duration: 650 });
  else if (listing(ui.view) || ui.view === 'begin') home(650);
}
const stepAt = arg => { const r = findRoute(arg.slice(0, arg.lastIndexOf('/'))); return r && tour(door(r))[+arg.split('/').pop()]; };
const placeAt = (view, id) => view === 'stop' ? stopById.get(id)?.p : [...HILLS, ...SPOTS, ...TRACES].find(p => p.id === id)?.p;
// The whole reserve, with room on the left for the names of the stations.
function home(d) { const q = room(), low = !drawer.wide && drawer.snap === 'peek'; M.fit(RESERVE, drawer.wide ? q : { left: data.settings.layers.halts !== false ? 46 : 16, right: low ? 16 : 62, top: q.top - 24, bottom: q.bottom - 14 }, { duration: d }); }

// ---------- messages
/** Show and hide small panels with a short animation both ways. */
function show(el) { clearTimeout(el.off); el.hidden = false; el.classList.remove('out'); }
function hide(el) { if (el.hidden || el.classList.contains('out')) return; el.classList.add('out'); el.off = setTimeout(() => { el.hidden = true; el.classList.remove('out'); }, 180); }
let toastTimer; function toast(t, undo, say = 'Undo', ms = 6000) { const el = $('#toast'); show(el); el.innerHTML = `<span>${esc(t)}</span>${undo ? `<button>${say}</button>` : ''}`; if (undo) el.querySelector('button').onclick = () => { hide(el); undo(); }; clearTimeout(toastTimer); toastTimer = setTimeout(() => hide(el), undo ? ms : 3500); }
function ask({ title, text = '', input, value = '', fields, buttons }) {
  const form = f => `<label class="field"><span>${esc(f.label)}</span>${f.area ? `<textarea name="${f.k}">${esc(f.value || '')}</textarea>` : `<input type="${f.type || 'text'}" name="${f.k}" value="${esc(f.value || '')}" ${f.type === 'url' ? 'autocapitalize="off" autocorrect="off" placeholder="https://"' : ''}>`}</label>`;
  return new Promise(ok => {
    const d = $('#dialog'), prev = document.activeElement, view = window.visualViewport;
    d.innerHTML = `<form role="dialog" aria-modal="true" aria-label="${esc(title)}" ${fields ? 'novalidate class="long"' : ''}><i class="bar"></i><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${input === 'area' ? `<textarea aria-label="${esc(title)}">${esc(value)}</textarea>` : input ? `<input type="text" aria-label="${esc(title)}" value="${esc(value)}">` : ''}${(fields || []).map(form).join('')}<div class="btns">${buttons.map((b, i) => `<button type="${i ? 'button' : 'submit'}" class="btn ${b.cls ?? (i ? '' : 'main')}" data-i="${i}">${esc(b.t)}</button>`).join('')}</div></form>`;
    show(d); const f = d.querySelector('form'), field = f.querySelector('textarea,input'), vals = () => Object.fromEntries([...f.querySelectorAll('[name]')].map(e => [e.name, e.value.trim()])); (field || f.querySelector('button')).focus({ preventScroll: true });
    // Stay above the keyboard, which covers the page on iPhones instead of making it smaller.
    const fit = () => { d.style.bottom = view ? `${Math.max(0, innerHeight - view.height - view.offsetTop)}px` : ''; }; view?.addEventListener('resize', fit); fit();
    const end = v => { hide(d); removeEventListener('keydown', key); view?.removeEventListener('resize', fit); prev?.focus?.({ preventScroll: true }); ok(v); }, key = e => { if (e.key === 'Escape') end({ v: null }); };
    addEventListener('keydown', key); d.onclick = e => { if (e.target === d) end({ v: null }); const b = e.target.closest('button[type=button]'); if (b) end({ v: buttons[b.dataset.i].v, text: field?.value.trim(), vals: vals() }); };
    f.onsubmit = e => { e.preventDefault(); end({ v: buttons[0].v, text: field?.value.trim(), vals: vals() }); };
    // Pull down to dismiss, as in CFB Board: far or fast enough closes it from where it is, otherwise it springs back.
    let g = null;
    f.ontouchstart = e => { g = e.touches.length === 1 && !e.target.closest('input, textarea') ? { y: e.touches[0].clientY, dy: 0, v: 0, t: e.timeStamp } : null; };
    f.ontouchmove = e => { if (!g) return; const dy = Math.max(0, e.touches[0].clientY - g.y); if (dy < 6 && !g.dy) return; if (e.cancelable) e.preventDefault(); g.v = (dy - g.dy) / Math.max(1, e.timeStamp - g.t); g.dy = dy; g.t = e.timeStamp; f.style.transition = 'none'; f.style.transform = `translateY(${dy}px)`; };
    f.ontouchend = f.ontouchcancel = () => { if (!g?.dy) return; f.style.transition = ''; if (g.dy > f.offsetHeight * .25 || (g.v > .5 && g.dy > 24)) { f.style.transform = 'translateY(110%)'; end({ v: null }); } else f.style.transform = ''; g = null; };
  });
}


// ---------- files
async function share(name, text, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); return true;
}
const base = u => decodeURIComponent(u.split('/').pop()).toLowerCase();
const round = s => s.map(p => [+p[0].toFixed(6), +p[1].toFixed(6)]);
async function importFiles(files, officialId) {
  const said = [];
  const shots = files.filter(f => f.type.startsWith('image/')); if (shots.length) { await nb.addFiles(shots); files = files.filter(f => !shots.includes(f)); if (!files.length) return; }
  for (const f of files) {
    try {
      if (new Uint8Array(await f.slice(0, 2).arrayBuffer()).join() === '80,75') { if (await bringBack(f)) said.push('Backup restored'); continue; }
      const text = await f.text();
      if (text.trimStart().startsWith('{')) {
        const { v } = await ask({ title: 'Restore this backup?', text: 'It replaces the walks, routes and notes on this device. This older backup has no photos in it.', buttons: [{ t: 'Restore', v: 1 }, { t: 'Cancel', v: 0 }] });
        if (v) { await restore(text); if (nb.seed()) await save('notes'); nb.answers(); recompute(); applyLayers(); said.push('Backup restored'); } continue;
      }
      const g = parseGpx(text), name = g.name || f.name.replace(/\.gpx$/i, '');
      const o = official.find(o => o.id === officialId) || official.find(o => o.gpx && base(o.gpx) === f.name.toLowerCase());
      let kind = o ? 'route' : g.timed ? 'walk' : null;
      if (!kind) kind = (await ask({ title: name, text: 'What is this file?', buttons: [{ t: 'A walk I did', v: 'walk' }, { t: 'A route to follow', v: 'route' }, { t: 'Cancel', v: null }] })).v;
      if (kind === 'walk') {
        const before = stats().done; const t = { id: uid(), name, date: (g.time && !isNaN(new Date(g.time)) ? new Date(g.time) : new Date(f.lastModified || Date.now())).toISOString(), segs: g.segs.map(round) };
        if (data.tracks.some(q => q.date === t.date && q.segs.length === t.segs.length && q.segs[0].length === t.segs[0].length)) { said.push(`${name} was already here`); continue; }
        data.tracks.push(t); await save('tracks'); navigator.storage?.persist?.(); recompute(); said.push(net ? `${km(stats().done - before)} of new path from ${name}` : `${name} added`); if (files.length === 1) { go('track/' + t.id, ui.view === 'track'); toast(said[0]); return; }
      } else if (kind === 'route') {
        const pts = round(oneLap(g.segs.length === 1 ? g.segs[0] : g.segs.reduce((a, b) => a.length > b.length ? a : b)));
        if (o) data.routes = data.routes.filter(r => r.official !== o.id);
        const r = { id: uid(), name: o ? o.name : name, pts, c: o ? o.c : leastUsed(), ...(o && { official: o.id }) }; data.routes.push(r); await save('routes'); said.push(`${r.name} added`); if (files.length === 1) { go('route/' + r.id, ui.view === 'official' || ui.view === 'route'); toast(said[0]); return; }
      }
    } catch (e) { said.push(`${f.name}: ${e instanceof SyntaxError ? 'this file could not be read.' : e.message}`); }
  }
  render(); if (said.length) toast(said.length > 2 ? `${said.length} files added` : said.join('. '));
}

/** Everything in one file. With photos it is a ZIP, which any computer can open. */
async function pack() {
  const day = new Date().toISOString().slice(0, 10), shots = data.notes.filter(n => n.photo).map(n => n.photo.id); if (!shots.length) return { name: `siebengebirge-backup-${day}.json`, body: backup(), type: 'application/json', n: 0 };
  let lost = 0; async function* files() { yield ['data.json', new TextEncoder().encode(backup())]; for (const id of shots) { const [a, b] = await getBoth(id); if (!a || !b) { lost++; continue; } yield [`photos/${id}.jpg`, a]; yield [`small/${id}.jpg`, b]; } }
  return { name: `siebengebirge-backup-${day}.zip`, body: await zip(files()), type: 'application/zip', n: shots.length - lost, lost };
}
async function bringBack(file) {
  const all = await unzip(file), main = all.get('data.json'); if (!main) throw new Error('This is not a backup from this app.'); const text = new TextDecoder().decode(await main()), n = [...all.keys()].filter(k => k.startsWith('photos/')).length;
  const { v } = await ask({ title: 'Restore this backup?', text: `It has ${n} photo${n === 1 ? '' : 's'}, and replaces the walks, routes, notes and photos on this device.`, buttons: [{ t: 'Restore', v: 1 }, { t: 'Cancel', v: 0 }] }); if (!v) return false; toast('Restoring');
  const had = await photoIds(), kept = new Set();
  await restore(text, async d => { for (const o of d.notes || []) { const id = o.photo?.id, a = id && all.get(`photos/${id}.jpg`), b = id && all.get(`small/${id}.jpg`); if (a && b) { await putPhoto(id, await a(), await b()); kept.add(id); } } }); // every photo is in place before anything is replaced
  await dropPhotos(had.filter(id => !kept.has(id))); if (nb.seed()) await save('notes'); nb.answers(); recompute(); applyLayers(); return true;
}

// ---------- position and walking
let watch = null, lock = null, first = false, settle = 0;
function locate(on) {
  $('#locateBtn').setAttribute('aria-pressed', !!on);
  if (!on) { if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; ui.follow = false; ui.me = null; M.set('me', []); return; }
  ui.follow = first = true; ui.free = true; wholeBtn(); if (watch != null) return;
  if (!navigator.geolocation) return toast('This device has no location.');
  watch = navigator.geolocation.watchPosition(p => {
    const c = p.coords; ui.me = [c.longitude, c.latitude]; M.set('me', [point(ui.me, c.heading != null && !isNaN(c.heading) && c.speed > .4 ? { a: c.heading } : {})]);
    const [w, s, e, n] = AREA, inside = ui.me[0] > w && ui.me[0] < e && ui.me[1] > s && ui.me[1] < n;
    if (!inside) { if (first) toast('You are outside the area this map covers.'); first = false; } else if (ui.follow && (first || performance.now() > settle)) { if (first) settle = performance.now() + 900; look(ui.me, first ? Math.max(M.map.getZoom(), 15) : M.map.getZoom(), 600); first = false; }
    if (ui.walk) progressWalk(c.accuracy);
  }, e => { if (e.code === 1) { locate(false); toast('Location is off for this app. Allow it in your phone’s settings.'); } else if (!ui.me) toast('No position yet. Still looking.'); /* a short loss of signal must not end the watch */ }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
}
function progressWalk(acc = 0) {
  const w = ui.walk, f = facts(w.r), a = Math.max(0, w.at - 60), b = Math.min(f.len, w.at + 500), part = slice(w.r.pts, f.cum, a, b), n = nearestOnLine(part, cumulative(part), ui.me);
  if (n.d < 60) { w.at = Math.max(w.at, a + n.at); w.off = 0; w.jump = null; }
  else {
    let ahead = null; w.off = nearestOnLine(w.r.pts, f.cum, ui.me).d;
    // Back on the route further along: take the first place ahead that fits, not the way home that runs close by.
    for (let x = b; w.off < 40 && x < f.len; x += 400) { const q = slice(w.r.pts, f.cum, x, Math.min(f.len, x + 400)), m = nearestOnLine(q, cumulative(q), ui.me); if (m.d < 40) { ahead = x + m.at; break; } }
    // A place further along only counts after walking 40 m forward there: the way home often passes near the start.
    if (ahead == null || w.jump == null || ahead < w.jump || ahead > w.jump + 700) w.jump = ahead; else if (ahead > w.jump + 40) { w.at = ahead; w.jump = null; }
    if (w.off < 40) w.off = 0;
  }
  if (w.off && w.off < acc) w.off = 0;
  nb.remind(w); keepWalk(); if (ui.view === 'walk') render(); else bars(now());
}
function banner() {
  const w = ui.walk; if (!w) return ''; const m = nextMove(w);
  return `<button class="glass banner${m.off ? ' off' : ''}" data-act="go" data-arg="walk"><span class="disc">${ico(m.icon, 28, 2.4)}</span><span><b>${m.big}</b><span>${esc(m.small)}</span></span></button>`;
}
/** iPhones close apps in the background, so a walk in progress is kept until it is finished. */
function keepWalk() { try { const w = ui.walk; if (w) localStorage.walk = JSON.stringify({ r: { id: w.r.id, name: w.r.name, tint: w.r.tint, pts: w.r.pts }, to: w.to, told: w.told, at: w.at, off: 0, t: Date.now() }); else localStorage.removeItem('walk'); } catch { /* private mode */ } }
const awake = async () => { try { if (ui.walk && !document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch { /* the phone may refuse in low power mode */ } };
document.addEventListener('visibilitychange', awake); document.addEventListener('visibilitychange', () => { if (!document.hidden && stack.length) fetchSky(); }); addEventListener('online', () => fetchSky()); setInterval(() => { if (!document.hidden && stack.length) fetchSky(); }, 3e5);

function redraw() { const d = ui.draw; d.r = null; if (d.stops.length > 1) { const l = routeThrough(net, d.stops, { blocked }); if (l?.length) { const pts = legsToLine(net, l); d.r = { id: 'draw-' + uid(), pts, name: nameFor(pts) }; } else { d.stops.pop(); toast('No permitted path leads there.'); return redraw(); } } render(); }
// Key, name, icon, map layers, and the zoom from which they show. First places, then lines.
const LAYERS = [['halts', 'Stops', 'train', ['halts', 'stations', 'stations-minor', 'rail-case', 'rail-train', 'rail-tram']], ['spots', 'Inns, views', 'cup', ['spots', 'places', 'bench'], 12.9], ['pics', 'Photos', 'pic', [], PICS_FROM], ['finds', 'My records', 'note', []],
  ['contours', 'Contours', 'lines', ['contour-10', 'contour-20', 'contour-100', 'contour-label']], ['reserve', 'Reserve edge', 'edge', ['reserve']], ['tracks', 'Other tracks', 'trail', ['tracks'], 13]];
// ---------- forest, rock and bare ground
let ground = '', here = null, ROCK_MAP = null;
const fetchMap = f => fetch(`data/${f}.geojson`).then(r => { if (!r.ok) throw 0; return r.json(); });
let FOREST_MAP = null;
/** The rock and forest maps, to read them at any spot. */
async function grounds() { [ROCK_MAP, FOREST_MAP] = await Promise.all([ROCK_MAP || fetchMap('rock'), FOREST_MAP || fetchMap('forest')]); return { rock: ROCK_MAP.features, forest: FOREST_MAP.features }; }
async function applyGround() {
  const k = overlay.ground = ground = wanted(); here = null; applyLayers(); M.set('here', []);
  try { if (k === 'rock') ROCK_MAP ||= await fetchMap('rock'); if (await M.ground(k) === false) throw 0; }
  catch { if (ground !== k) return; ground = ''; if (data.settings.paint === k) data.settings.paint = ''; M.ground(''); applyLayers(); toast('This layer could not be loaded. Check your connection and try again.'); if (stack.at(-1)?.menu) render(); }
  legend();
}
function legend() {
  const k = ground, g = GROUND[k], el = $('#legend'); if (!g) { el.classList.add('away'); return; }
  el.innerHTML = `<div class="lg"><button data-act="go" data-arg="ground/${k}" aria-label="About this layer"><b>${g.name}</b>${ico('info', 17, 2)}</button>${tracing() ? '' : `<button class="lx" data-act="paint" data-arg="${k}" aria-label="Turn off">${ico('x', 15, 2.6)}</button>`}</div><ul>${Object.entries(g.classes).map(([c, [col, name]]) => `<li${here ? ` class="${here === c ? 'on' : readGround.near.includes(c) ? 'maybe' : 'off'}"` : ''}><i style="background:${col}"></i>${name}</li>`).join('')}</ul>${here === '-' ? `<p>${g.none}</p>` : here && readGround.more ? `<p>${readGround.more}</p>` : ''}`;
  el.classList.remove('away');
}
/** Say what is under a tap. */
readGround.near = []; readGround.more = '';
function readGround(e) {
  const k = ground; if (k !== 'forest' && k !== 'rock') return false;
  const p = e.lngLat.toArray(), rock = k === 'rock' && readRock(ROCK_MAP.features, p), f = rock ? rock.at : M.map.queryRenderedFeatures(e.point, { layers: [k] })[0], c = f?.properties.k, near = rock ? rock.near.filter(x => x !== c) : [];
  const name = x => GROUND[k].classes[x][1], low = x => name(x).toLowerCase(), list = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} or ${a.at(-1)}` : a[0];
  // Close to a border the map cannot tell, so it names every rock that could be there.
  here = c || (near.length ? '?' : '-'); readGround.near = near;
  readGround.more = near.length ? `Close to a border, so it could be ${list([...(c ? [c] : []), ...near].map(low))}.` : f?.properties.n && f.properties.n !== name(c) ? f.properties.n : '';
  M.set('here', [point(p, { c: GROUND[k].classes[c]?.[0] || '#9AA59C' })]); legend(); return true;
}
/** Contour lines, other tracks and small signs step aside for the bare ground, unless an open list is about them. */
const aside = k => ground === 'bare' && (k === 'contours' || k === 'tracks' || k === 'pics' || k === 'spots' && !TOPIC_SPOTS[topic()]);
function applyLayers() { for (const [k, , , ids] of LAYERS) for (const id of ids) M.show(id, data.settings.layers[k] !== false && !aside(k)); drawPins(); }
/** Keeping the bare ground on the phone. */
let stored = null;
function keepPart() {
  if (!stored) { stored = { on: '' }; Promise.all([keptBare(), bareInfo()]).then(([on, b]) => { stored = { on: on || 'no', mb: Math.max(1, Math.round(b.kb / 1000)) }; if (ui.view === 'ground') render(); }).catch(() => { stored = null; }); }
  if (!stored.on || stored.on === 'no') return '';
  return `<h2>Without a signal</h2><p class="about">${stored.on === 'all' ? `All of it is on this phone (${stored.mb} MB).` : 'Every part you have looked at stays on this phone. Fetch the rest before a walk, and it works everywhere.'}</p>${stored.on === 'all' ? '' : `<div class="btns" style="margin-top:12px"><button class="btn main" data-act="keepBare" ${stored.busy ? 'disabled' : ''}>${ico('down', 20)}${stored.busy || `Keep it on this phone (${stored.mb} MB)`}</button></div>`}`;
}

const act = {
  go: a => go(a), back: () => back(),
  tab: a => ui.view === 'explore' && a === 'explore' && ui.pick ? act.pick(ui.pick) : a === stack[0].path && stack.length === 1 ? again(a) : go(a),
  /** A word on Explore. The words glide to their new place while the drawer finds its new height, and the range fades. */
  pick: k => {
    const words = drawer.page.querySelector('.seek'), range = words.previousElementSibling, rail = drawer.page.querySelector('.shelf'), was = words.offsetTop, gone = !ui.pick && range.cloneNode(true);
    ui.pick = ui.pick === k ? null : k; ui.free = false; render(); rail.scrollLeft = 0; if (drawer.snap !== 'half') drawer.set('half'); frame();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const by = was - words.offsetTop, ease = 'cubic-bezier(.2,.8,.2,1)';
    if (by) for (const n of [words, words.nextElementSibling, rail]) n.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], { duration: 340, easing: ease });
    rail.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 60, easing: 'ease-out', fill: 'backwards' });
    if (gone && ui.pick) { gone.classList.add('going'); drawer.body.firstElementChild.append(gone); gone.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' }).finished.catch(() => {}).then(() => gone.remove()); }
    else if (!ui.pick) range.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 80, fill: 'backwards' });
  },
  /** What the walk should have. */
  wish: k => { data.settings.pick = { ...choice(), w: k }; ui.more = false; save('settings'); ui.free = false; render(true); },
  showWalks: () => { const e = stack.at(-2); if (e?.path !== 'routes') return go('routes'); Object.assign(e, { rail: 0, scroll: 0, free: false }); back(); },
  more: () => { ui.more = !ui.more; render(); },
  import: a => { const f = $('#file'); f.value = ''; f.onchange = () => importFiles([...f.files], a); f.click(); },
  backup: async () => {
    if (ui.busy) return; ui.busy = 'Getting ready'; render(); let p; try { p = await pack(); } catch { ui.busy = null; render(); return toast('The backup could not be made.'); } ui.busy = null; render();
    // With photos this takes a moment, and iPhones only open the share sheet right after a tap.
    if (p.n && !(await ask({ title: 'Your backup is ready', text: `${p.n} photo${p.n === 1 ? '' : 's'}, ${(p.body.size / 1e6).toFixed(1)} MB${p.lost ? `. ${p.lost} photo${p.lost > 1 ? 's' : ''} could not be read` : ''}. Save it to Files or iCloud Drive, not only on this phone.`, buttons: [{ t: 'Save the file', v: 1 }, { t: 'Cancel', v: 0 }] })).v) return;
    if (await share(p.name, p.body, p.type)) { data.settings.saved = new Date().toISOString(); await save('settings'); render(); toast('Backup ready'); }
  },
  update: async () => {
    ui.busy = 'Looking'; render(); const said = await bring(x => { ui.busy = `Downloading ${Math.round(x * 100)}%`; if (ui.view === 'settings') render(); });
    if (said === 'reload') return; ui.busy = null; render(); toast(said === 'same' ? 'You already have the newest version.' : said === 'soon' ? 'A new version is being published. Try again in a few minutes.' : 'The new version could not be reached. Check your connection and try again.');
  },
  skyDay: d => { go('sky/' + d, true); },
  layers: () => stack.at(-1).menu ? back() : openMenu(),
  /** Choose what the map shows. The ring moves at once, the map follows when the data is there. */
  look: async k => { if (tracing()) return k === 'bare' || toast('The bare ground stays on while its places are open.'); data.settings.paint = k; const done = applyGround(); render(); await done; await save('settings'); render(); },
  paint: k => act.look(data.settings.paint === k ? '' : k),
  extra: async k => { const l = data.settings.layers, on = l[k] = l[k] === false, [, name, , , from = 0] = LAYERS.find(q => q[0] === k); applyLayers(); render(); await save('settings'); if (on && M.map.getZoom() < from) toast(`${name} will show when you zoom in.`); },
  keepBare: async () => {
    if (stored.busy) return; const show = () => { if (ui.view === 'ground') drawer.update(now()); }; stored.busy = 'Fetching 0%'; show();
    try { await keepAll(x => { const s = `Fetching ${Math.round(x * 100)}%`; if (s !== stored.busy) { stored.busy = s; show(); } }); stored = { ...stored, on: 'all', busy: null }; toast('The bare ground is on this phone'); }
    catch { stored.busy = null; toast('Not everything could be fetched. Check your connection and try again.'); } show();
  },
  locate: () => { stack.at(-1).moved = true; locate(watch == null || !ui.follow); },
  mark: async () => { const e = net.edges[ui.arg], was = data.marks[e.id], on = !walked.has(e.id); data.marks[e.id] = on; await save('marks'); recompute(); back(); toast(on ? `${km(e.len)} marked as walked` : 'Marked as not walked', async () => { if (was === undefined) delete data.marks[e.id]; else data.marks[e.id] = was; await save('marks'); recompute(); render(); }); },
  close: async () => { const e = net.edges[ui.arg]; if (data.closed[e.id]) delete data.closed[e.id]; else data.closed[e.id] = new Date().toISOString(); await save('closed'); recompute(); render(); },
  raise: () => drawer.set(drawer.snap === 'peek' ? 'half' : 'peek'),
  whole: () => { ui.free = false; stack.at(-1).moved = true; locate(false); frame(); wholeBtn(); },
  from: async a => { const [id, k, s] = a.split('|'), f = data.settings.from; f[id] = { ...f[id], [k]: s }; await save('settings'); render(true); },
  farFrom: async id => { data.settings.start = id; ui.home = null; await save('settings'); go('far'); },
  farHill: id => { const h = FAR.R.hills.find(h => h.id === id); farPick(h.at, h); }, farClear: () => { Object.assign(ui.far, { pick: null, walk: null }); render(true); },
  loopFrom: async id => { data.settings.start = id; ui.seed = 1; ui.home = null; await save('settings'); go('suggest'); },
  savePlan: async () => {
    const p = ui.plan; let r = findRoute(p.route), id = r.id;
    if (!r.info && !data.routes.includes(r)) { const s = { ...r, c: leastUsed(), id: uid(), pts: round(r.pts) }; data.routes.unshift(s); id = s.id; if (data.settings.from[r.id]) data.settings.from[id] = data.settings.from[r.id]; }
    data.plans = [...data.plans.filter(q => q.route !== p.route && q.date >= germanDay()), { route: id, date: p.date, time: p.time }]; await save('plans', 'routes', 'settings'); ui.plan = ui.home = null; go('map'); drawer.set('half'); toast(`Planned for ${dayName(p.date)}`);
  },
  unplan: async () => { const i = data.plans.findIndex(p => p.route === ui.plan.route), [p] = data.plans.splice(i, 1); ui.plan = null; await save('plans'); back(); toast('Plan removed', async () => { data.plans.push(p); await save('plans'); render(); }); },
  ics: () => { const p = ui.plan, r = findRoute(p.route), f = facts(door(r)), t = picked(r).a && stopById.get(picked(r).a.s), from = moment(p.date, p.time); share(r.name.replace(/[^\p{L}\d]+/gu, '-') + '.ics', toIcs({ id: `${p.date}-${r.id}`, title: r.name, where: t ? `${t.n} (stop)` : 'Siebengebirge', text: `${km(f.len)}, ${Math.round(f.up / 10) * 10} m climb, ${hm(f.min)}${rideText(p, r, f)}.`, from, to: new Date(+from + f.min * 6e4) }), 'text/calendar'); },
  climbed: async id => { data.hills[id] = !climbed.has(id); await save('hills'); recompute(); render(); },
  start: async id => { data.settings.start = id; ui.seed = 1; ui.home = null; await save('settings'); back(); },
  another: () => { ui.seed++; render(true); },
  undo: () => { ui.draw.stops.pop(); redraw(); },
  closeLoop: () => { ui.draw.stops.push(ui.draw.stops[0]); redraw(); },
  saveDraw: () => keep(ui.draw.r, () => { ui.draw = null; }),
  saveRoute: id => keep(findRoute(id)),
  delRoute: async id => { const i = data.routes.findIndex(r => r.id === id), [r] = data.routes.splice(i, 1), had = data.plans; data.plans = had.filter(p => p.route !== id); await save('routes', 'plans'); go('routes'); toast('Route deleted', async () => { data.routes.splice(i, 0, r); data.plans = had; await save('routes', 'plans'); render(); }); },
  gpx: id => { const r = findRoute(id); share(r.name.replace(/[^\p{L}\d]+/gu, '-') + '.gpx', toGpx(r.name, r.pts, dem), 'application/gpx+xml'); },
  walk: async id => {
    const r = findRoute(id); if (ui.walk?.r.id === r.id) return go('walk');
    if (ui.walk && !(await ask({ title: 'Start a new walk?', text: `You are still on “${ui.walk.r.name}”. Its progress will be lost.`, buttons: [{ t: 'Start new walk', v: 1 }, { t: 'Cancel', v: null }] })).v) return;
    const { a, b } = picked(r); ui.walk = { r: { ...door(r), id: r.id, tint: colorOf(r) }, to: (b || a)?.s, at: 0, off: 0 }; keepWalk(); locate(true); awake(); go('walk');
  },
  endWalk: async () => {
    const w = ui.walk, f = facts(w.r), some = w.at > 100;
    const { v } = await ask({ title: 'Finish this walk?', text: some ? `You covered ${km(w.at)} of ${km(f.len)}.` : 'Nothing is marked as walked yet.', buttons: [...(some ? [{ t: `Finish and mark ${km(w.at)} as walked`, v: 'part' }] : []), ...(f.len - w.at > 100 ? [{ t: 'I walked the whole route', v: 'all', cls: some ? '' : 'main' }] : []), { t: 'Finish without marking', v: 'none' }, { t: 'Keep walking', v: null }] });
    if (!v) return; ui.walk = null; keepWalk(); lock?.release?.(); lock = null; locate(false);
    if (v !== 'none') { const b = stats().done; data.tracks.push({ id: uid(), name: w.r.name, date: new Date().toISOString(), segs: [round(v === 'all' ? w.r.pts : slice(w.r.pts, f.cum, 0, w.at))] }); await save('tracks'); recompute(); toast(`${km(stats().done - b)} of new path`); }
    if (v !== 'none') { go('map'); go('track/' + data.tracks.at(-1).id); } else go('map');
  },
  rename: async id => { const t = data.tracks.find(t => t.id === id), { v, text } = await ask({ title: 'Name this walk', input: 'text', value: t.name, buttons: [{ t: 'Save', v: 1 }, { t: 'Cancel', v: 0 }] }); if (v && text) { t.name = text; await save('tracks'); render(); } },
  delTrack: async id => { const i = data.tracks.findIndex(t => t.id === id), [t] = data.tracks.splice(i, 1); await save('tracks'); recompute(); back(); toast('Walk deleted', async () => { data.tracks.splice(i, 0, t); await save('tracks'); recompute(); render(); }); },
  trackGpx: id => { const r = walkLine(id); share(r.name.replace(/[^\p{L}\d]+/gu, '-') + '.gpx', toGpx(r.name, r.pts, dem), 'application/gpx+xml'); },
  repeat: id => { const { name, pts } = walkLine(id); return keep({ name, pts }); },
  stepTo: a => go('step/' + a, true),
  leg: key => { ui.leg = ui.leg === key ? null : key; render(); },
  /** A turn on the map, close enough to see which way to take. */
  show: a => { const p = a.split(',').map(Number); ui.free = true; ui.follow = false; $('#locateBtn').setAttribute('aria-pressed', 'false'); if (!drawer.wide && drawer.snap === 'full') drawer.set('half'); look(p, 16.4); M.set('cursor', [point(p)]); },
  legs: key => { ui.legs = ui.legs === key ? null : key; render(); },
  setHome: async id => { data.settings.home = id; await save('settings'); if (ui.view === 'home') back(); else render(); toast(`Rides now start at ${stopName(id)}`); },
  /** The ride before or after the one shown. The walk starts when it arrives. */
  shift: a => { const p = ui.plan, s = picked(findRoute(p.route)).a.s, home = data.settings.home, now = T.ride(home, s, p.date, { by: toMin(p.time) }); if (!now) return; let q = +a < 0 ? T.ride(home, s, p.date, { by: now.end - 10 }) : T.ride(home, s, p.date, { after: now.at + 1 }); while (+a > 0 && q && q.end < now.end + 10) q = T.ride(home, s, p.date, { after: q.at + 1 }); if (!q || q.end > 1380) return toast(+a < 0 ? 'That is the first ride of the day.' : 'That is the last ride of the day.'); p.time = toTime(Math.ceil(q.end / 5) * 5); render(); },
  /** A loop from the closest stop that comes by a place. */
  walkTo: id => {
    const p = placeAt('place', id), { t } = stopNear(p), reach = HILLS.find(h => h.id === id)?.reach || TRACES.find(t => t.id === id)?.r + 30 || 90; let best = null;
    for (const km of [data.settings.km, 8, 12, 16]) { for (let seed = 1; seed < 5; seed++) { const l = makeLoop(t.id, km, seed, p); if (!l) continue; const d = nearestOnLine(l.pts, cumulative(l.pts), p).d; if (!best || d < best.d - 20) best = { l, d }; if (d < reach) break; } if (best?.d < reach) break; }
    if (!best || best.d > 400) return toast('No permitted loop comes by here from the closest stop.'); ui.loop = best.l; go('route/' + best.l.id); if (best.d > reach) toast(`The closest permitted path is ${km(best.d)} away.`);
  },
};
async function keep(r, after) { const { v, text } = await ask({ title: 'Name this route', input: 'text', value: r.name, buttons: [{ t: 'Save', v: 1 }, { t: 'Cancel', v: 0 }] }); if (!v) return; const s = { ...r, c: leastUsed(), id: uid(), name: text || r.name, pts: round(r.pts) }; data.routes.unshift(s); await save('routes'); after?.(); go('route/' + s.id, true); toast('Route saved'); }
Object.assign(act, nb.act);
let pinned = null, pictured = null; const drawPins = () => { if (!pinned) return; pictured.set(picPins(ui.view === 'pic' ? [...picsNow()].sort((a, b) => (b.id === ui.arg) - (a.id === ui.arg)) : picsNow()), ui.view === 'pic' ? ui.arg : null); pinned.quiet(ui.view === 'put'); pinned.set(nb.pins(nb.onMap(stack[0]?.path, ui.view, ui.arg)), ['find', 'put', 'what', 'evidence'].includes(ui.view) ? ui.arg : null); };

// On a slow first visit the heights may still be on their way. A tap then waits for them, so that no screen shows wrong figures.
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const f = () => act[b.dataset.act]?.(b.dataset.arg, b); dem && stack.length ? f() : Promise.all([heights, started]).then(f); });
// Small numbers and photos are buttons without being <button>, so they need their own keys.
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[role=button][data-act]:not(button)')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('input', e => { if (e.target.id === 'hours') { data.settings.pick = { ...choice(), h: +e.target.value }; ui.more = false; clearTimeout(ui.kept); ui.kept = setTimeout(() => save('settings'), 500); ui.free = false; render(true); } if (e.target.id === 'km') $('#kmOut').textContent = e.target.value + ' km'; });
document.addEventListener('change', async e => { if (/^far(Date|Time)$/.test(e.target.id) && ui.far) { if (e.target.value) { Object.assign(ui.far, { own: true }, e.target.id === 'farTime' ? { t0: toMin(e.target.value) } : { day: e.target.value }); render(); } return; }   if (/^plan(Date|Time)$/.test(e.target.id) && ui.plan) { if (e.target.value) { if (e.target.id === 'planTime') { ui.plan.time = e.target.value; ui.plan.own = true; } else { ui.plan.date = e.target.value; if (!ui.plan.own) onArrival(findRoute(ui.plan.route)); } } return render(); } if (e.target.id === 'km') { data.settings.km = +e.target.value; ui.seed = 1; ui.home = null; await save('settings'); render(true); } });

function tap(e) {
  if (!dem) return heights.then(() => tap(e));
  if (e.originalEvent?.target.closest?.('.pins')) return; if (stack.at(-1).menu) return back(); if (ui.view === 'put') return nb.putAt(e.lngLat.toArray());
  if (ui.view === 'draw') { if (!net) return; const s = snap(net, e.lngLat.toArray(), 250); if (!s) return toast('No permitted path near there.'); ui.draw.stops.push(s); return redraw(); }
  if (ui.view === 'walk') return;
  if (ui.view === 'begin') { const id = M.hit(e, ['stations', 'stations-minor', 'halts'], 12)[0]?.properties.id; if (id) STOPS.net[id] ? act.start(id) : toast('No permitted paths start close to this stop.'); return; }
  if (ui.view === 'far') { if (!FAR.R || FAR.on !== FAR.id) return; const h = M.hit(e, ['hills', 'hills-minor'], 12)[0], k = h && FAR.R.hills.find(x => x.id === h.properties.id); if (k) return farPick(k.at, k); const s = snap(FAR.G, e.lngLat.toArray(), 30 * 78271 * Math.cos(50.67 * Math.PI / 180) / 2 ** M.map.getZoom(), q => isPath(q) && !blocked.has(q.id)); return s ? farPick(s) : toast('No permitted path near there.'); }
  const again = !!stack.at(-1).tapped, t0 = ground === 'bare' && M.hit(e, ['traces'], 12)[0]; if (t0) return go('trace/' + t0.properties.id, again || ui.view === 'trace', true);
  const h = M.hit(e, ['hills', 'hills-minor', 'spots'], 10)[0]; // a second tap replaces the first card
  if (h) return go('place/' + h.properties.id, again, true);
  const t = M.hit(e, ['from', 'stations', 'stations-minor', 'halts'], 10)[0]; if (t && !(stack.at(-1).path === 'stop/' + t.properties.id)) { if (ui.view === 'stops') { const id = t.properties.id, o = stopsOf(findRoute(ui.arg)), k = ['a', 'b'].find(k => o[k]?.some(w => w.s === id)); if (k) return act.from(`${ui.arg}|${k}|${id}`); } return go('stop/' + t.properties.id, again, true); }
  if (ui.view === 'plan' || ui.view === 'stops') return;
  if (['routes', 'group', 'all', 'wish'].includes(ui.view)) { const a = (M.hit(e, ['badges', 'badge-name'], 10)[0] || M.hit(e, ['all', 'all-thin'], 10)[0]); if (a && ui.view === 'routes') { const w = drawer.page.querySelector('.walks'), i = pickIds().indexOf(a.properties.id), c = w?.children[i]; if (c && i !== front()) return w.scrollTo({ left: c.offsetLeft - w.firstElementChild.offsetLeft, behavior: 'smooth' }); } if (a) return go('route/' + a.properties.id, false, true); }
  const root = listing(ui.view) || again, s = net && root && snap(net, e.lngLat.toArray(), 18 * 78271 * Math.cos(50.67 * Math.PI / 180) / 2 ** M.map.getZoom());
  if (s && M.map.getZoom() > (ground ? 13.5 : 11.8)) return go('path/' + s.e, again, true);
  if (s && !again && !ground) { ui.free = true; wholeBtn(); return look(e.lngLat.toArray(), 13); } // too small to pick a path here, so go closer first
  if (again) back(); else if (!drawer.wide && drawer.snap !== 'peek') drawer.set('peek'); else readGround(e);
}

setInterval(() => { if (!document.hidden && ['stop', 'route', 'walk'].includes(ui.view) && drawer.body && !document.querySelector('.dragging')) render(); }, 60000); // departures move on

/** After loading: numbers for older records, the small pictures, and photos of deleted records that no undo can bring back any more. */
async function tidy() {
  if (nb.seed()) save('notes').catch(() => {}); nb.answers(); if (data.notes.length) { await loadSmall().catch(() => {}); pinned.set([]); render(); /* the photos have their pictures now */ } const t = data.settings.trash || [], used = new Set(data.notes.map(n => n.photo?.id)); if (t.length) { await dropPhotos(t.filter(id => !used.has(id))).catch(() => {}); data.settings.trash = []; await save('settings'); }
}
/** Work that can wait until the first view stands: the next idea, and the figures lists will ask for. */
let calm = false, heights, begin; const started = new Promise(ok => { begin = ok; });
function settled() { if (calm || !dem || !stack.length) return; calm = true; if (ui.view === 'map' && !stack.at(-1).menu) render(); }
const getJson = f => grab(`data/${f}.json`).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
/** The first view is kept as a picture, as iPhones do with their own apps. index.html shows it at once, and the live map takes its place when it is ready. */
function openingPicture(map) {
  const el = $('#map'), show = () => { el.classList.remove('early'); setTimeout(() => { el.style.backgroundImage = ''; }, 400); }; setTimeout(show, 4000);
  map.on('movestart', e => { if (e.originalEvent) show(); });
  map.once('idle', () => {
    show(); if (ui.view !== 'map' || ui.free || ui.walk || ui.me || drawer.wide || drawer.snap !== 'peek' || map.isMoving()) return;
    const w = el.clientWidth, h = el.clientHeight, sig = JSON.stringify([BUILT, w, h, data.settings.layers, data.settings.paint, [...climbed], walked.size, blocked.size]); let had; try { had = JSON.parse(localStorage.opening).sig; } catch { /* none yet */ } if (had === sig) return;
    map.once('render', () => {
      const c = document.createElement('canvas'), k = Math.min(2, devicePixelRatio); c.width = w * k; c.height = h * k; c.getContext('2d').drawImage(map.getCanvas(), 0, 0, c.width, c.height);
      c.toBlob(b => { if (!b) return; const r = new FileReader(); r.onload = () => { try { localStorage.opening = JSON.stringify({ sig, w, h, pic: r.result }); } catch { /* no room, so the next start goes without */ } }; r.readAsDataURL(b); }, 'image/jpeg', .72);
    }); map.triggerRepaint();
  });
}
async function start() {
  $('#layersBtn').innerHTML = ico('layers', 22); $('#wholeBtn').innerHTML = ico('whole', 22); $('#locateBtn').innerHTML = ico('loc', 22); drawTabs();
  heights = Promise.all([getJson('dem'), fetch('data/dem.bin').then(r => r.arrayBuffer())]).then(([m, b]) => { dem = makeDem(m, b); }); heights.catch(failed);
  const got = Promise.all([getJson('routes'), getJson('paths'), getJson('route-lines'), getJson('stops'), getJson('walks'), load().catch(() => toast('This browser is not letting the app save anything.'))]), st = parseFloat(getComputedStyle($('#tools')).top) - 14;
  // The first view is worked out before the drawer is there: its low height is always about the same. home() then sets it exactly.
  const making = createMap($('#map'), drawer.wide ? { left: 450, right: 80, top: 40, bottom: 40 } : { left: 46, right: 16, top: st + 16, bottom: 172 });
  const [M0, [o, paths, l, halts, offers]] = await Promise.all([making, got]); M = M0; STOPS = halts; stopById = new Map(halts.stops.map(s => [s.id, s])); official = o; lines = l; WALKS = offers;
  net = buildNetwork(paths.lines, paths.ids); recompute(); M.spots(); M.halts(STOPS.stops); pictured = createPins(M.map, openPics, 40); pinned = createPins(M.map, nb.openStack); let close = false; M.map.on('zoom', () => { const c = M.map.getZoom() >= PICS_FROM; if (c !== close) { close = c; if (ui.view === 'map') drawPins(); } }); applyLayers(); applyGround();
  let w = null; try { w = JSON.parse(localStorage.walk || 'null'); } catch { /* nothing to resume */ }
  if (w && Date.now() - w.t < 432e5) { await heights; ui.walk = w; locate(true); awake(); }
  open('map', 'root'); home(0); if (ui.walk) go('walk'); document.body.classList.add('ready'); begin();
  scaleBar(); M.map.on('zoom', scaleBar); M.map.on('click', tap); M.map.on('movestart', e => { if (e.originalEvent) { ui.free = stack.at(-1).moved = true; wholeBtn(); } }); M.map.on('dragstart', () => { ui.follow = false; $('#locateBtn').setAttribute('aria-pressed', 'false'); });
  openingPicture(M.map);
  M.map.once('idle', () => { heights.then(settled); setTimeout(() => { if (!ui.walk) fly.want(); }, 700); }); setTimeout(() => heights.then(settled), 2500);
  // Everything below is not needed for the first view, so on a slow connection that goes first.
  await M.first;
  fetchSky(); const again = () => { if (stack.length) render(); };
  getJson('times').then(j => { T = makeTimes(j, new Map([...STOPS.stops, ...j.hubs].map(s => [s.id, s.p]))); if (!T.has(data.settings.home)) data.settings.home = '61101'; again(); }).catch(() => {}); // the app works without it
  Promise.all(['junctions', 'about', 'pics'].map(getJson)).then(([j, a, p]) => { J = readJunctions(j); ABOUT = a; PICS = p; again(); }).catch(() => {}); // routes can be walked without them
  new Image().src = RANGE_PIC; // so it is there when Explore opens
  getJson('traces').then(j => { TRACES = j; M.traces(j, null); again(); }).catch(() => {});
  tidy().catch(() => {});
}
if (new URLSearchParams(location.search).has('test')) window.app = { door, facts, findRoute, theWay, picks, front, get lines() { return lines; }, get official() { return official; }, fly, get M() { return M; }, ui, data, nb, pack, bringBack, go: (...a) => go(...a), drawer, stack, importFiles, get net() { return net; }, get T() { return T; } };
function failed(e) { console.error(e); $('#map').classList.remove('early'); drawer.show({ head: title('The map could not start', 'Check your connection and reload the page.', ''), body: '', bar: '' }, { to: 'peek' }); }
start().catch(failed);
stayCurrent({ first: started.then(() => Promise.race([new Promise(ok => M.map.once('idle', ok)), new Promise(ok => setTimeout(ok, 8000))])), busy: () => !!(ui.draw?.stops.length || ui.plan || ui.adding || !$('#dialog').hidden || photoOpen()), found: () => { ui.newer = true; toast('A new version is ready.', reload, 'Update', 12000); if (ui.view === 'settings') render(); } });
