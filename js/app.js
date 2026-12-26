import { cumulative, pointAt, nearestOnLine, slice, resample, bounds, makeDem, profile, climb, walkingMinutes, parseGpx, toGpx, oneLap, dist, AREA } from './geo.js';
import { buildNetwork, coverage, snap, routeThrough, legsToLine, suggestLoop } from './net.js';
import { data, load, save, backup, restore } from './store.js';
import { HILLS, SPOTS, STARTS, ROCKS, THEMES, RULES } from './content.js';
import { sunset } from './sun.js';
import { createMap, line, point, C } from './map.js';

const $ = s => document.querySelector(s), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[<>&"']/g, c => `&#${c.charCodeAt(0)};`);
const km = m => m < 995 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
const hm = t => { t = Math.round(t / 5) * 5; return t < 60 ? `${t} min` : `${Math.floor(t / 60)} h${t % 60 ? ' ' + String(t % 60).padStart(2, '0') : ''}`; };
const clock = d => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const day = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------- icons
const ico = (n, s = 24, w = 2) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;
const I = {
  map: '<path d="M9 4 3.6 6.3a1 1 0 0 0-.6.9v11.6a.8.8 0 0 0 1.1.7L9 17.5l6 2.5 5.4-2.3a1 1 0 0 0 .6-.9V5.2a.8.8 0 0 0-1.1-.7L15 6.5z M9 4v13.5 M15 6.5V20"/>',
  route: '<circle cx="6" cy="19" r="2.4"/><circle cx="18" cy="5" r="2.4"/><path d="M8.4 19H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.6"/>',
  leaf: '<path d="M5 19c-2-7 2-14 15-14 .6 9-4 15-11 14.5-1.600-.1-3-.8-4-2 M4 21c2-5 5-8 9.5-10.2"/>',
  layers: '<path d="M12 3.5 21 8.3 12 13 3 8.3z M3.5 12.4 12 16.9l8.500-4.5 M3.5 16.4 12 20.9l8.5-4.5"/>',
  loc: '<path d="M20.5 3.5 3.8 10.2l7.200 2.8 2.8 7.2z"/>', back: '<path d="M15 4.5 7.5 12l7.5 7.5"/>', x: '<path d="M6 6l12 12 M18 6 6 18"/>',
  down: '<path d="M12 4v11.5 M7 11l5 5 5-5 M5 20.5h14"/>', up: '<path d="M12 20V4.5 M5.5 11 12 4.5l6.500 6.5"/>', chev: '<path d="M9 5l7 7-7 7"/>',
  note: '<path d="M4 20l1-4.500L16.5 4a2 2 0 0 1 2.9 0l.6.6a2 2 0 0 1 0 2.900L8.500 19z"/>', check: '<path d="M5 12.5l4.5 4.500L19 7.500"/>', plus: '<path d="M12 5v14 M5 12h14"/>',
  undo: '<path d="M9 14 4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3"/>', trash: '<path d="M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13"/>', again: '<path d="M20 11a8 8 0 1 0-2 6 M20 4v7h-7"/>', stop: '<rect x="6.500" y="6.500" width="11" height="11" rx="2"/>',
  rock: '<path d="M3.500 18.500 7 9.500l5-4 5.500 3 3 6.500-2 3.500z M7 9.500l4.500 3.500 6-4.500 M11.500 13l-1 5.500"/>',
  tree: '<path d="M12 21v-9 M12 16l3.200-2.800 M12 14l-2.600-2.200 M12 3a5 5 0 0 1 4.700 3.400A4.700 4.700 0 0 1 16 15.500H8a4.700 4.700 0 0 1-.7-9.100A5 5 0 0 1 12 3z"/>',
  grass: '<path d="M12 21C12 14 12.500 9 15 4 M12 21c-.5-5-2-9-5.500-12 M12 21c.8-4 3-7 7.500-8.500 M12 21c-1.500-3-4-4.500-7.500-5"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5 M12 8v.01"/>',
};
const chev = `<span class="chev">${ico('chev', 18, 2.4)}</span>`;
const TILE = { Rock: ['rock', '#EDEAE3', '#6B5F4C'], Forest: ['tree', '#E3EFE3', C.green], 'Look for': ['grass', '#EEF2D9', '#5C6B14'], Note: ['info', '#E4ECF3', '#3B5F7E'] };
const nat = (kind, title, text) => { const [i, bg, fg] = TILE[kind] || TILE.Note; return `<div class="nat"><span class="tile" style="background:${bg};color:${fg}">${ico(i, 24, 1.8)}</span><div style="flex:1">${TILE[kind] && kind !== 'Note' ? `<span class="kind">${kind}</span>` : ''}<span class="t">${esc(title)}</span><p>${esc(text)}</p></div></div>`; };

// ---------- state
let M, dem, official = [], lines = {}, net = null, walked = new Set(), climbed = new Set(), version = 0, blocked = new Set();
const ui = { view: 'map', arg: null, seg: null, draw: null, seed: 1, loop: null, home: null, walk: null, follow: false, me: null };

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
const drawHills = () => M.hills(climbed, ui.view === 'place' ? ui.arg : null);
const stats = () => { const d = net ? net.edges.reduce((s, e) => s + (walked.has(e.id) ? e.len : 0), 0) : 0, all = HILLS.filter(h => h.seven); return { done: d, total: net?.total || 0, pc: net ? d / net.total * 100 : 0, hills: all.filter(h => climbed.has(h.id)).length, of: all.length }; };
const pct = p => p > 0 && p < 1 ? '<1%' : p < 100 && p > 99 ? '99%' : Math.round(p) + '%';

// ---------- routes
const routeCache = new Map();
/** Everything the screens need to know about a line: profile, hills passed, new and walked parts. */
function facts(r) {
  const k = r.id + ':' + version + ':' + r.pts.length; if (routeCache.has(k)) return routeCache.get(k);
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
  const f = { ...pr, cum, spans, hills, fresh, old, off, shut, min: walkingMinutes(L, pr.up, pr.down), loop: dist(r.pts[0], r.pts.at(-1)) < Math.max(120, L * .05) };
  routeCache.set(k, f); if (routeCache.size > 150) routeCache.delete(routeCache.keys().next().value); return f;
}
const nameFor = (pts, from) => { const hs = facts({ id: 'n' + uid(), pts }).hills.sort((a, b) => b.h - a.h).slice(0, 2).sort((a, b) => a.at - b.at).map(h => h.name); return hs.length > 1 ? `${hs[0]} and ${hs[1]}` : hs.length ? `Over the ${hs[0]}` : from ? `Around ${from}` : 'My route'; };
const startSnap = s => snap(net, s.p, 900, e => net.part[e.a] === net.main);
const startOf = id => STARTS.find(s => s.id === id) || STARTS[0];
function makeLoop(startId, length, seed) {
  const s = startOf(startId), at = net && startSnap(s); if (!at) return null;
  const treats = new Map();
  for (const h of HILLS) if (!climbed.has(h.id)) { let b = null; net.nodes.forEach((n, i) => { const d = dist(n.p, h.p); if (d < 120 && (!b || d < b.d)) b = { i, d }; }); if (b) treats.set(b.i, h.seven ? 1200 : 700); }
  const l = suggestLoop(net, at, length * 1000, { walked, blocked, treats, seed }); if (!l) return null;
  const pts = legsToLine(net, l.legs); return { id: `loop-${startId}-${length}-${seed}-${version}`, name: nameFor(pts, s.name), from: s.name, pts };
}
function findRoute(id) {
  if (ui.loop?.id === id) return ui.loop; if (ui.home?.id === id) return ui.home;
  const o = lines[id] && official.find(o => o.id === id); if (o) return o.route ||= { id, name: o.name, pts: lines[id], info: o };
  return data.routes.find(r => r.id === id) || null;
}
function drawRoute(r, upto) {
  if (!r) return M.set('route', []);
  const f = facts(r); let sp = f.spans.map(s => ({ ...s }));
  if (upto != null) sp = [{ k: 'done', a: 0, b: upto }, { k: 'new', a: upto, b: f.len }].filter(s => s.b - s.a > 1);
  M.set('route', sp.map(s => line(slice(r.pts, f.cum, s.a, s.b), { k: s.k })));
}
function thumb(r) {
  const [[w, s], [e, n]] = bounds(r.pts), my = la => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) * 180 / Math.PI;
  const cx = (w + e) / 2, cy = (my(s) + my(n)) / 2, span = Math.max(e - w, my(n) - my(s)) * 1.35, k = 64 / span;
  const T = my(AREA[3]), B = my(AREA[1]), W = (AREA[2] - AREA[0]) * k, H = (T - B) * k, x = p => 32 + (p[0] - cx) * k, y = p => 32 - (my(p[1]) - cy) * k;
  const d = 'M' + resample(r.pts, 60).map(p => x(p).toFixed(1) + ',' + y(p).toFixed(1)).join('L');
  return `<span class="thumb" style="background:#DDEBC4 url(data/relief.webp) ${x([AREA[0]]).toFixed(1)}px ${(32 - (T - cy) * k).toFixed(1)}px / ${W.toFixed(1)}px ${H.toFixed(1)}px no-repeat"><svg width="64" height="64" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" stroke="#fff" stroke-width="5"/><path d="${d}" stroke="${C.green}" stroke-width="2.6"/></svg></span>`;
}
function chart(r, at, small) {
  const f = facts(r), w = 362, h = small ? 46 : 108, top = small ? 4 : 44, lo = Math.min(...f.z), hi = Math.max(...f.z), a = Math.floor((lo - 15) / 50) * 50, b = Math.max(hi + 12, a + 120);
  const X = d => d / f.len * w, Y = z => top + h - (z - a) / (b - a) * h, zat = d => { const i = Math.min(f.z.length - 1, d / f.len * (f.z.length - 1)), j = Math.floor(i); return f.z[j] + ((f.z[j + 1] ?? f.z[j]) - f.z[j]) * (i - j); };
  const spans = at != null ? [{ k: 'old', a: 0, b: at }, { k: 'new', a: at, b: f.len }] : f.spans;
  const path = (s, close) => { const ds = [s.a, ...f.d.filter(d => d > s.a && d < s.b), s.b]; return 'M' + ds.map(d => X(d).toFixed(1) + ',' + Y(zat(d)).toFixed(1)).join('L') + (close ? `L${X(s.b).toFixed(1)},${top + h}L${X(s.a).toFixed(1)},${top + h}Z` : ''); };
  const col = k => k === 'new' ? C.green : C.walked; let g = '';
  if (!small) for (const e of [100, 200, 300, 400]) if (e > a + 30 && e < b - 5 && ((b - a) < 260 || e % 200 === 0)) g += `<path d="M0,${Y(e)}H${w}" stroke="#DCE3DA"/><text x="${w}" y="${Y(e) - 5}" text-anchor="end">${e} m</text>`;
  for (const s of spans) if (s.b > s.a) g += `<path d="${path(s, 1)}" fill="${col(s.k)}" opacity=".14"/><path d="${path(s)}" fill="none" stroke="${col(s.k)}" stroke-width="${small ? 2.6 : 3}" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (at != null) g += `<circle cx="${X(at)}" cy="${Y(zat(at))}" r="6.500" fill="${C.blue}" stroke="#fff" stroke-width="2.5"/>`;
  if (!small) {
    for (const p of f.hills) g += `<circle cx="${X(p.at)}" cy="${Y(zat(p.at))}" r="4" fill="${C.green}" stroke="#fff" stroke-width="2"/>`;
    const p = [...f.hills].sort((m, n) => n.h - m.h)[0], d = p ? p.at : f.d[f.z.indexOf(hi)];
    g += `<g id="mark">${mark(X(d), Y(zat(d)), p ? `${p.name}, ${p.h} m` : `${Math.round(hi)} m`, w, top + h)}</g><text x="0" y="${top + h + 18}">Start</text><text x="${w}" y="${top + h + 18}" text-anchor="end">${km(f.len)}</text>`;
  }
  return `<div class="chart" ${small ? '' : 'id="chart"'}><svg viewBox="0 0 ${w} ${top + h + (small ? 0 : 22)}" width="100%" style="overflow:visible" role="img" aria-label="Height profile, from ${Math.round(lo)} to ${Math.round(hi)} metres">${g}</svg></div>`;
}
function mark(x, y, t, w, base) { const tw = t.length * 7 + 22, l = Math.max(0, Math.min(w - tw, x - tw / 2)); return `<path d="M${x},26V${base}" stroke="${C.ink}" opacity=".35"/><circle cx="${x}" cy="${y}" r="5.500" fill="${C.green}" stroke="#fff" stroke-width="2.500"/><rect x="${l}" width="${tw}" height="27" rx="13.500" fill="${C.ink}"/><text x="${l + tw / 2}" y="18" text-anchor="middle" style="fill:#fff;font-size:13px;font-weight:600">${esc(t)}</text>`; }
function scrub(r) {
  const el = $('#chart'); if (!el) return; const svg = el.querySelector('svg'), f = facts(r), lo = Math.min(...f.z), hi = Math.max(...f.z), a = Math.floor((lo - 15) / 50) * 50, b = Math.max(hi + 12, a + 120);
  const mv = e => { const q = svg.getBoundingClientRect(), t = Math.max(0, Math.min(1, (e.clientX - q.left) / q.width)), z = f.z[Math.round(t * (f.z.length - 1))]; $('#mark').innerHTML = mark(t * 362, 152 - (z - a) / (b - a) * 108, `${km(t * f.len)}, ${Math.round(z)} m`, 362, 152); M.set('cursor', [point(pointAt(r.pts, f.cum, t * f.len))]); };
  el.onpointerdown = e => { el.setPointerCapture(e.pointerId); mv(e); }; el.onpointermove = e => { if (e.pointerType === 'mouse' || e.buttons) mv(e); };
}

// ---------- screens
const ring = (p, s = 64) => { const r = 27, c = 2 * Math.PI * r; return `<svg role="img" aria-label="${pct(p)} walked" width="${s}" height="${s}" viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}" fill="none" stroke="#DDE4DB" stroke-width="7"/>${p > 0 ? `<circle cx="32" cy="32" r="${r}" fill="none" stroke="${C.walked}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${Math.max(1, c * p / 100)} ${c}" transform="rotate(-90 32 32)"/>` : ''}<text x="32" y="37" text-anchor="middle" font-size="15" font-weight="700" fill="${C.ink}" letter-spacing="-.3">${pct(p)}</text></svg>`; };
const back = '<button class="glass round" data-act="back" aria-label="Back">' + ico('back', 22, 2.1) + '</button>';
const row = (act, arg, a, title, sub, end = chev) => `<button class="row" data-act="${act}" data-arg="${esc(arg)}">${a}<span class="grow"><strong>${esc(title)}</strong><span class="s">${esc(sub)}</span></span>${end}</button>`;
const officialLine = o => { const r = data.routes.find(r => r.official === o.id); return [o.lenText || '', o.climb ? `${o.climbText.replace(/ \(.*/, '')} climb` : '', o.time].filter(Boolean).join(', ') + (r ? ', on the map' : ''); };
/** Fill in how much of each official route is new, a few at a time so scrolling stays smooth. */
function fillFresh() {
  const todo = official.filter(o => lines[o.id]), v = version;
  const step = () => { const t = performance.now(); while (todo.length && performance.now() - t < 12) { const o = todo.shift(), f = facts(findRoute(o.id)), el = sheet.querySelector(`[data-arg="route/${o.id}"] .s`); if (el && f.fresh > 100) el.insertAdjacentHTML('beforeend', `<br><span style="color:${C.green}">${km(f.fresh)} new in the reserve</span>`); } if (todo.length && ui.view === 'routes' && v === version) setTimeout(step, 30); };
  setTimeout(step, 30);
}

const groupName = o => [o.g === 'East of the hills' ? o.g : o.g.replace(/s$/, ''), o.no].filter(Boolean).join(' ');

const views = {
  map() {
    const s = stats();
    if (ui.seg != null && net) {
      const e = net.edges[ui.seg], w = walked.has(e.id), c = data.closed[e.id], pr = profile(e.pts, dem);
      return ['card', `<div class="head"><div><h1 style="font-size:22px">${km(e.len)} of path</h1><p class="sub">${c ? `Marked closed on ${day(c)}` : w ? 'Walked' : 'Not walked yet'}, ${Math.round(pr.up)} m up, ${Math.round(pr.down)} m down</p></div><button class="round" data-act="unpick" aria-label="Close">${ico('x', 22)}</button></div><div class="btns"><button class="btn ${w ? '' : 'main'}" data-act="mark">${w ? 'Not walked' : 'I walked this'}</button><button class="btn" data-act="close">${c ? 'Open again' : 'Path is closed'}</button></div>`];
    }
    ui.home ||= makeLoop(data.settings.start, data.settings.km, 1); const h = ui.home, f = h && facts(h);
    return ['card', `<button class="row" data-act="go" data-arg="progress">${ring(s.pc)}<span class="grow"><strong style="font-size:24px;font-weight:700;letter-spacing:-.5px">Siebengebirge</strong><span class="s" style="font-size:16px">${s.done ? (s.done / 1000).toFixed(s.done < 1e4 ? 1 : 0) : 0} of ${Math.round(s.total / 1000)} km, ${s.hills} of ${s.of} hills</span></span>${chev}</button>${h ? `<hr class="rule">${row('go', 'route/' + h.id, thumb(h), h.name, `${km(f.len)} loop, ${km(f.fresh)} new to you`)}` : ''}`];
  },
  progress() {
    const s = stats(), left = net ? Math.ceil((s.total - s.done) / 10000) : 0;
    return ['tall grey withtabs', `<div class="row">${ring(s.pc, 84)}<div class="grow"><h1>Your progress</h1><p class="sub">${(s.done / 1000).toFixed(1)} of ${Math.round(s.total / 1000)} km walked</p></div></div>
    ${net && s.pc < 100 ? `<p class="note">${km(s.total - s.done)} to go. At 10 km of new path per walk, that is about ${left} more walk${left === 1 ? '' : 's'}.</p>` : ''}
    <div class="btns"><button class="btn main" data-act="import">Add a walk (GPX)</button></div>
    <h2>Walks</h2>${data.tracks.length ? `<div class="group">${[...data.tracks].sort((a, b) => b.date < a.date ? -1 : 1).map(t => row('track', t.id, '', t.name, `${day(t.date)}, ${km(t.segs.reduce((n, q) => n + cumulative(q).at(-1), 0))}`)).join('')}</div>` : `<p class="sub">None yet. Export a hike as GPX from your watch or hiking app and add it here. Paths you walked fill in by themselves. You can also tap any path on the map.</p>`}
    ${data.notes.length ? `<h2>Notes</h2><div class="group">${[...data.notes].reverse().map(n => row('note', n.id, '', n.text.length > 60 ? n.text.slice(0, 60) + '…' : n.text, day(n.date))).join('')}</div>` : ''}
    ${Object.keys(data.closed).length ? `<h2>Closed paths</h2><p class="sub">${Object.keys(data.closed).length} marked as closed. Suggested loops avoid them. Tap a gray path on the map to open it again.</p>` : ''}
    <h2>Backup</h2><p class="sub">Your walks and notes exist only on this device, and the phone can clear them when space runs low. Save a backup now and then.</p>
    <div class="btns"><button class="btn" data-act="backup">Save backup</button><button class="btn" data-act="import">Restore</button></div>
    <p class="fine">Permitted paths traced from the <a href="https://naturpark-rheinland.de/wp-content/uploads/Faltblatt_Wanderwege.pdf" target="_blank" rel="noopener">official reserve trail map</a>, © mr-kartographie. Base map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> and <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noopener">Overture Maps</a>. Terrain: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Mapzen terrain tiles</a>, heights within about 20 m. Lines can be 10 to 20 m off. The signs on the ground always win.</p>`];
  },
  routes() {
    const g = {}; for (const o of official) (g[o.g] ||= []).push(o);
    return ['tall grey withtabs', `<h1>Routes</h1>
    <div class="btns" style="margin-top:14px"><button class="btn main" data-act="go" data-arg="suggest">Suggest a loop</button><button class="btn" data-act="go" data-arg="draw">Draw my own</button></div>
    ${data.routes.length ? `<h2>Saved</h2><div class="group">${data.routes.map(r => { const f = facts(r); return row('go', 'route/' + r.id, thumb(r), r.name, `${km(f.len)}, ${km(f.fresh)} new`); }).join('')}</div>` : ''}
    ${Object.entries(g).map(([k, a]) => `<h2>${k}</h2><div class="group">${a.map(o => row('go', (lines[o.id] ? 'route/' : 'official/') + o.id, o.no ? `<span class="no">${o.no}</span>` : '', o.name, officialLine(o))).join('')}</div>`).join('')}
    <p class="fine">Routes and times by <a href="https://www.siebengebirge.com/index.php/wandern" target="_blank" rel="noopener">Tourismus Siebengebirge</a>. Wilderness paths by the <a href="https://www.vv-siebengebirge.de/wege-zur-wildnis/" target="_blank" rel="noopener">VVS</a>. Lengths and times are the publisher’s own.</p>`];
  },
  official(id) {
    const o = official.find(o => o.id === id); if (!o) return views.routes(); const r = data.routes.find(r => r.official === id);
    return ['half', `<h1>${esc(o.name)}</h1><p class="sub">${esc(groupName(o))}</p><div class="metrics"><div><b>${o.len} km</b><span>Distance</span></div>${o.climb ? `<div><b>${o.climb} m</b><span>Climb</span></div>` : ''}${o.time ? `<div><b style="${o.time.length > 7 ? 'font-size:18px;line-height:29px' : ''}">${esc(o.time)}</b><span>Time</span></div>` : ''}</div>
    ${o.note ? `<p style="margin-top:16px">${esc(o.note)}</p>` : ''}${o.start ? `<p style="margin-top:10px"><span class="sub">Start or course: </span>${esc(o.start)}</p>` : ''}
    <div class="btns">${r ? `<button class="btn main" data-act="go" data-arg="route/${r.id}">Show on the map</button>` : o.gpx ? `<a class="btn main" href="${esc(o.gpx)}" target="_blank" rel="noopener">Get the track</a><button class="btn" data-act="import" data-arg="${o.id}">Add it here</button>` : ''}</div>
    ${o.gpx && !r ? '<p class="note">Download the official GPX file, then add it here to see the route on the map and how much of it is new to you.</p>' : ''}
    ${o.url ? `<div class="btns" style="margin-top:10px"><a class="btn" href="${esc(o.url)}" target="_blank" rel="noopener">Official page</a></div>` : ''}`];
  },
  route(id) {
    const r = findRoute(id); if (!r) return views.routes(); const f = facts(r), saved = data.routes.includes(r), ss = sunset(new Date()), latest = ss && new Date(ss - f.min * 6e4);
    return ['half', `<h1>${esc(r.name)}</h1><p class="sub">${r.info ? esc(groupName(r.info)) + ', ' : ''}${f.loop ? r.info ? 'loop' : 'Loop' : r.info ? 'one way' : 'One way'}${r.from ? ` from ${esc(r.from)}` : ''}</p>
    <div class="metrics"><div><b>${km(f.len)}</b><span>Distance</span></div><div><b>${Math.round(f.up / 10) * 10} m</b><span>Climb</span></div><div><b>${hm(f.min)}</b><span>Walking</span></div></div>
    ${r.info ? `${r.info.note ? `<p style="margin-top:14px">${esc(r.info.note)}</p>` : ''}${r.info.start ? `<p style="margin-top:8px"><span class="sub">Start or course: </span>${esc(r.info.start)}</p>` : ''}` : ''}
    ${chart(r)}
    ${net ? `<div class="key">${f.old > 50 ? `<span style="--c:${C.walked}">${km(f.old)} walked</span>` : ''}${f.fresh > 50 ? `<span style="--c:${C.green}">${km(f.fresh)} new</span>` : ''}${f.off > 150 ? `<span style="--c:#A9B2AB">${km(f.off)} off the reserve paths</span>` : ''}</div>` : ''}
    ${f.shut ? '<p class="note alert">This route uses a path you marked as closed.</p>' : ''}
    <div class="btns"><button class="btn main" data-act="walk" data-arg="${r.id}">Start walk</button>${saved || r.info ? '' : `<button class="btn icon" data-act="saveRoute" data-arg="${r.id}" aria-label="Save route">${ico('plus', 23)}</button>`}<button class="btn icon" data-act="gpx" data-arg="${r.id}" aria-label="Download GPX file">${ico('down', 23)}</button>${saved ? `<button class="btn icon" data-act="delRoute" data-arg="${r.id}" aria-label="Delete route">${ico('trash', 22)}</button>` : ''}</div>
    ${ss ? `<p class="note">Sunset today is ${clock(ss)}. ${latest > new Date() ? `Start by ${clock(latest)} to be back before then, without breaks.` : 'There is not enough daylight left for this one today.'}</p>` : ''}${r.info?.url ? `<div class="btns" style="margin-top:14px"><a class="btn" href="${esc(r.info.url)}" target="_blank" rel="noopener">Official page</a></div>` : ''}`];
  },
  suggest() {
    const s = data.settings; if (!ui.loop?.id.startsWith(`loop-${s.start}-${s.km}-${ui.seed}-${version}`)) ui.loop = makeLoop(s.start, s.km, ui.seed); const l = ui.loop, f = l && facts(l);
    return ['half', `<h1>Suggest a loop</h1><p class="sub">With as much new path as possible</p>
    <div class="seg" style="margin-top:14px" role="group" aria-label="Start">${STARTS.map(p => `<button class="chip" data-act="start" data-arg="${p.id}" aria-pressed="${p.id === s.start}">${p.name}</button>`).join('')}</div>
    <p class="note" style="margin-top:8px">${startOf(s.start).sub}</p>
    <label style="display:block;margin-top:10px"><span class="head"><span>About how far?</span><b id="kmOut">${s.km} km</b></span><input type="range" id="km" min="4" max="25" value="${s.km}"></label>
    ${l ? `<div class="group">${row('go', 'route/' + l.id, thumb(l), l.name, `${km(f.len)}, ${Math.round(f.up / 10) * 10} m climb, ${hm(f.min)}`)}<div class="key" style="margin:0"><span style="--c:${C.green}">${km(f.fresh)} new</span>${f.old > 50 ? `<span style="--c:${C.walked}">${km(f.old)} walked</span>` : ''}</div></div>` : '<p class="note alert">No loop of this length from here. Try another length or start.</p>'}
    <div class="btns"><button class="btn" data-act="another">${ico('again', 20)}Another</button><button class="btn main" data-act="go" data-arg="route/${l?.id}" ${l ? '' : 'disabled'}>Look closer</button></div>`];
  },
  draw() {
    const d = ui.draw ||= { stops: [], r: null }, f = d.r && facts(d.r);
    return ['half', `<h1>Draw a route</h1><p class="sub">${d.stops.length ? d.stops.length < 2 ? 'Now tap where you want to go next' : 'Tap to add more places' : 'Tap the map where you want to start'}</p>
    ${f ? `<div class="metrics"><div><b>${km(f.len)}</b><span>Distance</span></div><div><b>${Math.round(f.up / 10) * 10} m</b><span>Climb</span></div><div><b>${hm(f.min)}</b><span>Walking</span></div></div><div class="key"><span style="--c:${C.green}">${km(f.fresh)} new</span>${f.old > 50 ? `<span style="--c:${C.walked}">${km(f.old)} walked</span>` : ''}</div>` : ''}
    <div class="btns"><button class="btn icon" data-act="undo" aria-label="Undo last place" ${d.stops.length ? '' : 'disabled'}>${ico('undo', 22)}</button><button class="btn" data-act="closeLoop" ${d.stops.length > 1 ? '' : 'disabled'}>Back to start</button><button class="btn main" data-act="saveDraw" ${d.r ? '' : 'disabled'}>Save</button></div>`];
  },
  nature() {
    const item = h => row('go', 'place/' + h.id, '', h.name, `${h.h} m${h.rock ? ', ' + ROCKS[h.rock].name.toLowerCase() : ''}`, climbed.has(h.id) ? `<span class="climbed">${ico('check', 18, 2.6)}</span>` : chev);
    return ['tall grey withtabs', `<h1>Nature</h1><p class="sub">Rock shapes soil, soil shapes forest, and forest shapes what lives there. Here that chain changes from hill to hill.</p>
    <h2>The seven hills</h2><div class="group">${HILLS.filter(h => h.seven).map(item).join('')}</div>
    <h2>Read the rock</h2><div class="group">${Object.values(ROCKS).map(r => nat('Rock', r.name, `${r.text} See it at: ${r.at}.`)).join('')}</div>
    <h2>What lives here</h2><div class="group">${THEMES.map(([t, x]) => nat('Note', t, x)).join('')}</div>
    <h2>More hills</h2><div class="group">${HILLS.filter(h => !h.seven).map(item).join('')}</div>
    <h2>Rules in the reserve</h2><div class="group">${RULES.map(([t, x]) => `<div><span class="t">${t}</span><p class="sub" style="font-size:15px">${x}</p></div>`).join('')}</div>
    <p class="fine">Rock, forest and plant notes: <a href="https://www.wald-und-holz.nrw.de/fileadmin/Naturschutz/Dokumente/Naturwaldzellen/Exkursionsfuehrer_Siebengebirge_50_Jahre_NWZ_in_NRW_red.pdf" target="_blank" rel="noopener">Wald und Holz NRW excursion guide</a>. Forest types follow the rock in general, so a single slope can differ. History: <a href="https://de.wikipedia.org/wiki/Siebengebirge" target="_blank" rel="noopener">Wikipedia</a>.</p>`];
  },
  place(id) {
    const h = HILLS.find(h => h.id === id), s = SPOTS.find(s => s.id === id), p = h || s; if (!p) return views.nature(); const r = h?.rock && ROCKS[h.rock], on = climbed.has(id);
    return ['half grey', `<div class="head"><h1 style="font-size:30px;letter-spacing:-1px">${esc(p.name)}</h1>${h ? `<button class="climbed ${on ? '' : 'no'}" data-act="climbed" data-arg="${id}" aria-pressed="${on}">${on ? ico('check', 18, 2.6) + 'Climbed' : 'Not climbed'}</button>` : ''}</div><p class="sub" style="margin-top:0">${h ? h.h + ' m' : s.kind}</p><p style="margin:12px 0 16px;font-size:17px">${esc(p.text)}</p>
    ${r || h?.extra ? `<div class="group">${r ? nat('Rock', r.name, r.text) + (r.forest ? nat('Forest', r.forest, r.forestText + (h.forestNote ? ' ' + h.forestNote : '')) + nat('Look for', r.look.split(',')[0], r.look.includes(',') ? 'Also ' + r.look.split(', ').slice(1).join(' and ') + '.' : '') : '') : ''}${h?.extra ? nat('Note', ...h.extra) : ''}</div>` : ''}
    ${h && !r ? '<p class="note">No rock or forest notes for this hill yet.</p>' : ''}`];
  },
  walk() {
    const w = ui.walk, r = w?.r; if (!r) return views.map(); const f = facts(r), at = w.at, left = f.len - at, i = f.d.findIndex(d => d >= at), rest = climb(f.z.slice(Math.max(0, i))), min = walkingMinutes(left, rest.up, rest.down);
    const near = ui.me && [...HILLS, ...SPOTS].map(p => ({ p, d: dist(p.p, ui.me) })).filter(x => x.d < 600).sort((a, b) => a.d - b.d)[0];
    return ['card low', `<div class="head" style="align-items:flex-end"><div><div style="font-size:30px;font-weight:700;line-height:1;letter-spacing:-.9px">${km(left)} <span class="sub" style="font-size:17px;font-weight:500;letter-spacing:-.3px">to go</span></div><p class="sub" style="font-size:15px">${Math.round(rest.up / 10) * 10} m climb left</p></div><div style="text-align:right"><div style="font-size:20px;font-weight:600;line-height:1">${clock(new Date(Date.now() + min * 6e4))}</div><p class="sub" style="font-size:15px">at the finish</p></div></div>
    ${chart(r, at, true)}${near ? `<button class="row" data-act="go" data-arg="place/${near.p.id}" style="min-height:52px;gap:12px;margin-top:4px"><span style="color:${C.green}">${ico('leaf')}</span><span class="grow"><b style="font-weight:600">Nearby</b> <span class="sub">${esc(near.p.name)}, ${km(near.d)}</span></span>${chev}</button>` : ''}
    <div class="btns" style="margin-top:${near ? 4 : 16}px"><button class="btn" data-act="endWalk">${ico('stop', 20, 2.4)}Finish</button><button class="btn main" data-act="addNote">${ico('note', 20, 2.2)}Add note</button></div>`];
  },
};
const TAB = { map: 'map', progress: 'map', routes: 'routes', nature: 'nature' };

function render(moved) {
  const [cls, html] = views[ui.view](ui.arg), full = !/card/.test(cls), top = moved ? 0 : sheet.querySelector('.scroll')?.scrollTop || 0;
  sheet.className = cls + (/card/.test(cls) ? ' glass' : ''); sheet.innerHTML = full ? `<button class="grab" aria-label="Fold panel" data-act="fold"></button><div class="scroll">${html}</div>` : html;
  if (full) { sheet.querySelector('.scroll').scrollTop = top; dragHandle(); }
  const tab = TAB[ui.view]; $('#tabs').hidden = !tab;
  $('#tabs').innerHTML = [['map', 'Map', 'map'], ['routes', 'Routes', 'route'], ['nature', 'Nature', 'leaf']].map(([v, t, i]) => `<button data-act="tab" data-arg="${v}" ${v === tab ? 'aria-current="page"' : ''}>${ico(i, 24, v === tab ? 2.1 : 1.8)}${t}</button>`).join('');
  $('#top').innerHTML = ui.view === 'walk' ? banner() : ui.view === 'map' ? '<a class="credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>' : ui.view === 'routes' || ui.view === 'nature' ? '' : back;
  $('#tools').hidden = /tall/.test(cls);
  const r = ui.view === 'route' ? findRoute(ui.arg) : ui.view === 'suggest' ? ui.loop : ui.view === 'draw' ? ui.draw?.r : ui.view === 'walk' ? ui.walk?.r : null;
  drawRoute(r, ui.view === 'walk' ? ui.walk?.at : null); drawHills();
  M.set('stops', ui.view === 'draw' ? ui.draw?.stops.map(s => point(s.p)) || [] : r ? [point(r.pts[0])] : []);
  M.set('pick', ui.view === 'map' && ui.seg != null && net ? [line(net.edges[ui.seg].pts)] : []); M.set('cursor', []);
  for (const l of ['walked', 'walked-case']) M.map.setPaintProperty(l, 'line-opacity', r ? .4 : 1);
  if (ui.view === 'route' && r) scrub(r);
  if (ui.view === 'routes') fillFresh();
  if (moved) frame(r);
}
function frame(r) {
  const h = innerHeight, wide = innerWidth >= 760, b = sheet.getBoundingClientRect(), pad = wide ? { left: 450, right: 80, top: 60, bottom: 60 } : { left: 40, right: 40, top: 100, bottom: Math.min(h * .68, h - b.top + 24) };
  if (r && ui.view !== 'walk') M.fit(bounds(r.pts), pad);
  else if (ui.view === 'place') { const p = [...HILLS, ...SPOTS].find(p => p.id === ui.arg)?.p; if (p) M.map.easeTo({ center: p, zoom: 14.6, padding: wide ? { left: 420, top: 0, bottom: 0, right: 0 } : { top: 60, bottom: h - b.top, left: 0, right: 0 }, duration: 700 }); }
}
const home = d => M.fit([[7.196, 50.6545], [7.272, 50.6955]], innerWidth >= 760 ? { left: 450, right: 80, top: 60, bottom: 60 } : { left: 10, right: 10, top: 30, bottom: 300 }, { duration: d });
function dragHandle() {
  const g = sheet.querySelector('.grab'); let y0 = null, moved = false;
  g.onpointerdown = e => { y0 = e.clientY; moved = false; g.setPointerCapture(e.pointerId); };
  g.onpointermove = e => { if (y0 != null && Math.abs(e.clientY - y0) > 30) { moved = true; sheet.classList.toggle('down', e.clientY > y0); } };
  g.onpointerup = () => { y0 = null; if (moved) g.dataset.skip = 1; };
}

// ---------- navigation: each screen is a history entry, so the phone's back gesture works
function go(path, replace) {
  if (path === 'map') ui.seg = null; const [v, ...a] = path.split('/'); ui.view = views[v] ? v : 'map'; ui.arg = a.join('/') || null;
  history[replace ? 'replaceState' : 'pushState']({ path, depth: (history.state?.depth || 0) + (replace ? 0 : 1) }, ''); $('#layers').hidden = true; render(true);
}
addEventListener('popstate', e => { const p = e.state?.path || 'map', [v, ...a] = p.split('/'); ui.view = views[v] && !(v === 'walk' && !ui.walk) ? v : 'map'; ui.arg = a.join('/') || null; ui.seg = null; render(true); });

// ---------- messages
let toastTimer; function toast(t, undo) { const el = $('#toast'); el.innerHTML = `<span>${esc(t)}</span>${undo ? '<button>Undo</button>' : ''}`; el.hidden = false; if (undo) el.querySelector('button').onclick = () => { el.hidden = true; undo(); }; clearTimeout(toastTimer); toastTimer = setTimeout(() => el.hidden = true, undo ? 6000 : 3500); }
function ask({ title, text = '', input, value = '', buttons }) {
  return new Promise(ok => {
    const d = $('#dialog'), prev = document.activeElement;
    d.innerHTML = `<form role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${input === 'area' ? `<textarea aria-label="${esc(title)}">${esc(value)}</textarea>` : input ? `<input type="text" aria-label="${esc(title)}" value="${esc(value)}">` : ''}<div class="btns">${buttons.map((b, i) => `<button type="${i ? 'button' : 'submit'}" class="btn ${b.cls ?? (i ? '' : 'main')}" data-i="${i}">${esc(b.t)}</button>`).join('')}</div></form>`;
    d.hidden = false; const f = d.querySelector('form'), field = f.querySelector('textarea,input'); (field || f.querySelector('button')).focus();
    const end = v => { d.hidden = true; d.innerHTML = ''; removeEventListener('keydown', key); prev?.focus?.(); ok(v); }, key = e => { if (e.key === 'Escape') end({ v: null }); };
    addEventListener('keydown', key); d.onclick = e => { if (e.target === d) end({ v: null }); const b = e.target.closest('button[type=button]'); if (b) end({ v: buttons[b.dataset.i].v, text: field?.value.trim() }); };
    f.onsubmit = e => { e.preventDefault(); end({ v: buttons[0].v, text: field?.value.trim() }); };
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
  for (const f of files) {
    try {
      const text = await f.text();
      if (text.trimStart().startsWith('{')) {
        const { v } = await ask({ title: 'Restore this backup?', text: 'It replaces the walks, routes and notes on this device.', buttons: [{ t: 'Restore', v: 1 }, { t: 'Cancel', v: 0 }] });
        if (v) { await restore(text); recompute(); applyLayers(); said.push('Backup restored'); } continue;
      }
      const g = parseGpx(text), name = g.name || f.name.replace(/\.gpx$/i, '');
      const o = official.find(o => o.id === officialId) || official.find(o => o.gpx && base(o.gpx) === f.name.toLowerCase());
      let kind = o ? 'route' : g.timed ? 'walk' : null;
      if (!kind) kind = (await ask({ title: name, text: 'What is this file?', buttons: [{ t: 'A walk I did', v: 'walk' }, { t: 'A route to follow', v: 'route' }, { t: 'Cancel', v: null }] })).v;
      if (kind === 'walk') {
        const before = stats().done; const t = { id: uid(), name, date: (g.time && !isNaN(new Date(g.time)) ? new Date(g.time) : new Date(f.lastModified || Date.now())).toISOString(), segs: g.segs.map(round) };
        if (data.tracks.some(q => q.date === t.date && q.segs.length === t.segs.length && q.segs[0].length === t.segs[0].length)) { said.push(`${name} was already here`); continue; }
        data.tracks.push(t); await save('tracks'); navigator.storage?.persist?.(); recompute(); said.push(net ? `${km(stats().done - before)} of new path from ${name}` : `${name} added`);
      } else if (kind === 'route') {
        const pts = round(oneLap(g.segs.length === 1 ? g.segs[0] : g.segs.reduce((a, b) => a.length > b.length ? a : b)));
        if (o) data.routes = data.routes.filter(r => r.official !== o.id);
        const r = { id: uid(), name: o ? o.name : name, pts, ...(o && { official: o.id }) }; data.routes.push(r); await save('routes'); said.push(`${r.name} added`); if (files.length === 1) { go('route/' + r.id, ui.view === 'official'); toast(said[0]); return; }
      }
    } catch (e) { said.push(`${f.name}: ${e instanceof SyntaxError ? 'this file could not be read.' : e.message}`); }
  }
  render(); if (said.length) toast(said.length > 2 ? `${said.length} files added` : said.join('. '));
}

// ---------- position and walking
let watch = null, lock = null, first = false, settle = 0;
function locate(on) {
  $('#locateBtn').setAttribute('aria-pressed', !!on);
  if (!on) { if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; ui.follow = false; ui.me = null; M.set('me', []); return; }
  ui.follow = first = true; if (watch != null) return;
  if (!navigator.geolocation) return toast('This device has no location.');
  watch = navigator.geolocation.watchPosition(p => {
    const c = p.coords; ui.me = [c.longitude, c.latitude]; M.set('me', [point(ui.me, c.heading != null && !isNaN(c.heading) && c.speed > .4 ? { a: c.heading } : {})]);
    const [w, s, e, n] = AREA, inside = ui.me[0] > w && ui.me[0] < e && ui.me[1] > s && ui.me[1] < n;
    if (!inside) { if (first) toast('You are outside the area this map covers.'); first = false; } else if (ui.follow && (first || performance.now() > settle)) { if (first) settle = performance.now() + 900; M.map.easeTo({ center: ui.me, ...(first && { zoom: Math.max(M.map.getZoom(), 15) }), padding: { top: 100, bottom: innerWidth < 760 ? 260 : 0, left: 0, right: 0 }, duration: 600 }); first = false; }
    if (ui.walk) progressWalk(c.accuracy);
  }, e => { if (e.code === 1) { locate(false); toast('Location is off for this app. Allow it in your phone’s settings.'); } else if (!ui.me) toast('No position yet. Still looking.'); /* a short loss of signal must not end the watch */ }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
}
function progressWalk(acc = 0) {
  const w = ui.walk, f = facts(w.r), a = Math.max(0, w.at - 60), b = Math.min(f.len, w.at + 500), part = slice(w.r.pts, f.cum, a, b), n = nearestOnLine(part, cumulative(part), ui.me);
  if (n.d < 60) { w.at = Math.max(w.at, a + n.at); w.off = 0; }
  else { const all = nearestOnLine(w.r.pts, f.cum, ui.me); w.off = all.d; if (all.d < 40 && all.at > w.at) { w.at = all.at; w.off = 0; } }
  if (w.off && w.off < acc) w.off = 0;
  if (ui.view === 'walk') render();
}
function banner() {
  const w = ui.walk; if (!w) return ''; const f = facts(w.r), nx = f.hills.find(h => h.at > w.at + 30), d = (nx ? nx.at : f.len) - w.at;
  return w.off ? `<div class="glass banner off" role="status"><span class="disc">${ico('info', 28, 2.4)}</span><div><b>${km(w.off)}</b><span>off the route</span></div></div>` : `<div class="glass banner"><span class="disc">${ico('up', 28, 2.6)}</span><div><b>${km(d)}</b><span>to ${nx ? `the ${esc(nx.name)}` : 'the finish'}</span></div></div>`;
}
const awake = async () => { try { if (ui.walk && !document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch { /* the phone may refuse in low power mode */ } };
document.addEventListener('visibilitychange', awake);

function redraw() { const d = ui.draw; d.r = null; if (d.stops.length > 1) { const l = routeThrough(net, d.stops, { blocked }); if (l?.length) { const pts = legsToLine(net, l); d.r = { id: 'draw-' + uid(), pts, name: nameFor(pts) }; } else { d.stops.pop(); toast('No permitted path leads there.'); return redraw(); } } render(); }
const LAYERS = [['contours', 'Contour lines', ['contour-10', 'contour-20', 'contour-100', 'contour-label']], ['reserve', 'Reserve boundary', ['reserve']], ['tracks', 'Other tracks', ['tracks']], ['spots', 'Inns and viewpoints', ['spots']]];
function applyLayers() { for (const [k, , ids] of LAYERS) for (const id of ids) M.show(id, data.settings.layers[k] !== false); }

const act = {
  go: a => go(a), tab: a => go(a), back: () => history.state?.depth ? history.back() : go('map', true),
  fold: (_, el) => { if (el.dataset.skip) { delete el.dataset.skip; return; } sheet.classList.toggle('down'); },
  import: a => { const f = $('#file'); f.value = ''; f.onchange = () => importFiles([...f.files], a); f.click(); },
  backup: async () => { if (await share(`siebengebirge-backup-${new Date().toISOString().slice(0, 10)}.json`, backup(), 'application/json')) toast('Backup ready'); },
  layers: () => { const l = $('#layers'); l.hidden = !l.hidden; l.innerHTML = LAYERS.map(([k, t]) => `<label>${t}<input type="checkbox" data-layer="${k}" ${data.settings.layers[k] !== false ? 'checked' : ''}></label>`).join('') + '<small>Other tracks may not be permitted. Only walk where you see a red triangle.</small>'; },
  locate: () => locate(watch == null || !ui.follow),
  unpick: () => { ui.seg = null; render(); },
  mark: async () => { const e = net.edges[ui.seg], was = data.marks[e.id], on = !walked.has(e.id); data.marks[e.id] = on; await save('marks'); recompute(); ui.seg = null; render(); toast(on ? `${km(e.len)} marked as walked` : 'Marked as not walked', async () => { if (was === undefined) delete data.marks[e.id]; else data.marks[e.id] = was; await save('marks'); recompute(); render(); }); },
  close: async () => { const e = net.edges[ui.seg]; if (data.closed[e.id]) delete data.closed[e.id]; else data.closed[e.id] = new Date().toISOString(); await save('closed'); recompute(); render(); },
  climbed: async id => { data.hills[id] = !climbed.has(id); await save('hills'); recompute(); render(); },
  start: async id => { data.settings.start = id; ui.seed = 1; await save('settings'); ui.home = null; render(true); },
  another: () => { ui.seed++; render(true); },
  undo: () => { ui.draw.stops.pop(); redraw(); },
  closeLoop: () => { ui.draw.stops.push(ui.draw.stops[0]); redraw(); },
  saveDraw: () => keep(ui.draw.r, () => { ui.draw = null; }),
  saveRoute: id => keep(findRoute(id)),
  delRoute: async id => { const i = data.routes.findIndex(r => r.id === id), [r] = data.routes.splice(i, 1); await save('routes'); go('routes', true); toast('Route deleted', async () => { data.routes.splice(i, 0, r); await save('routes'); render(); }); },
  gpx: id => { const r = findRoute(id); share(r.name.replace(/[^\p{L}\d]+/gu, '-') + '.gpx', toGpx(r.name, r.pts, dem), 'application/gpx+xml'); },
  walk: id => { ui.walk = { r: findRoute(id), at: 0, off: 0 }; locate(true); awake(); go('walk'); },
  endWalk: async () => {
    const w = ui.walk, f = facts(w.r), some = w.at > 100;
    const { v } = await ask({ title: 'Finish this walk?', text: some ? `You covered ${km(w.at)} of ${km(f.len)}.` : 'Nothing is marked as walked yet.', buttons: [...(some ? [{ t: `Finish and mark ${km(w.at)} as walked`, v: 'part' }] : []), ...(f.len - w.at > 100 ? [{ t: 'I walked the whole route', v: 'all', cls: some ? '' : 'main' }] : []), { t: 'Finish without marking', v: 'none' }, { t: 'Keep walking', v: null }] });
    if (!v) return; ui.walk = null; lock?.release?.(); lock = null; locate(false);
    if (v !== 'none') { const b = stats().done; data.tracks.push({ id: uid(), name: w.r.name, date: new Date().toISOString(), segs: [round(resample(v === 'all' ? w.r.pts : slice(w.r.pts, f.cum, 0, w.at), 20))] }); await save('tracks'); recompute(); toast(`${km(stats().done - b)} of new path`); }
    go('map', true); home(700);
  },
  addNote: async () => { const { v, text } = await ask({ title: 'Add a note', text: ui.me ? 'Saved with the date and your position.' : 'Saved with the date.', input: 'area', buttons: [{ t: 'Save note', v: 1 }, { t: 'Cancel', v: 0 }] }); if (v && text) { data.notes.push({ id: uid(), text, date: new Date().toISOString(), p: ui.me }); await save('notes'); drawNotes(); toast('Note saved'); } },
  note: async id => { const n = data.notes.find(n => n.id === id), { v, text } = await ask({ title: day(n.date), input: 'area', value: n.text, buttons: [{ t: 'Save', v: 'save' }, ...(n.p ? [{ t: 'Show on the map', v: 'map' }] : []), { t: 'Delete note', v: 'del', cls: 'warn' }, { t: 'Cancel', v: null }] }); if (v === 'save' && text) n.text = text; if (v === 'del') data.notes = data.notes.filter(q => q !== n); if (v === 'map') { go('map'); M.map.easeTo({ center: n.p, zoom: 15 }); return; } if (v) { await save('notes'); drawNotes(); render(); } },
  track: async id => { const t = data.tracks.find(t => t.id === id), { v, text } = await ask({ title: t.name, text: `Walked on ${day(t.date)}.`, input: 'text', value: t.name, buttons: [{ t: 'Save name', v: 'save' }, { t: 'Show on the map', v: 'map' }, { t: 'Delete walk', v: 'del', cls: 'warn' }, { t: 'Cancel', v: null }] }); if (v === 'save' && text) t.name = text; if (v === 'map') { go('map'); M.fit(bounds(t.segs.flat()), { top: 80, left: 30, right: 80, bottom: 260 }); return; } if (v === 'del') { const i = data.tracks.indexOf(t); data.tracks.splice(i, 1); toast('Walk deleted', async () => { data.tracks.splice(i, 0, t); await save('tracks'); recompute(); render(); }); } if (v) { await save('tracks'); recompute(); render(); } },
};
async function keep(r, after) { const { v, text } = await ask({ title: 'Name this route', input: 'text', value: r.name, buttons: [{ t: 'Save', v: 1 }, { t: 'Cancel', v: 0 }] }); if (!v) return; const s = { ...r, id: uid(), name: text || r.name, pts: round(r.pts) }; data.routes.unshift(s); await save('routes'); after?.(); go('route/' + s.id, true); toast('Route saved'); }
const drawNotes = () => M.set('notes', data.notes.filter(n => n.p).map(n => point(n.p, { id: n.id })));

document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act[b.dataset.act]?.(b.dataset.arg, b); else if (!e.target.closest('#layers')) $('#layers').hidden = true; });
document.addEventListener('input', e => { if (e.target.id === 'km') $('#kmOut').textContent = e.target.value + ' km'; });
document.addEventListener('change', async e => { if (e.target.id === 'km') { data.settings.km = +e.target.value; ui.seed = 1; ui.home = null; await save('settings'); render(true); } if (e.target.dataset?.layer) { data.settings.layers[e.target.dataset.layer] = e.target.checked; applyLayers(); await save('settings'); } });

function tap(e) {
  if (ui.view === 'draw') { if (!net) return; const s = snap(net, e.lngLat.toArray(), 250); if (!s) return toast('No permitted path near there.'); ui.draw.stops.push(s); return redraw(); }
  if (ui.view === 'walk') return;
  const n = M.hit(e, ['notes'], 8)[0]; if (n) return act.note(n.properties.id);
  const h = M.hit(e, ['hills', 'hills-minor', 'spots'], 6)[0]; if (h) return go('place/' + h.properties.id, ui.view === 'place');
  if (ui.view !== 'map' || !net) return;
  const s = snap(net, e.lngLat.toArray(), 18 * 78271 * Math.cos(50.67 * Math.PI / 180) / 2 ** M.map.getZoom()); ui.seg = s ? s.e : null; render();
}

async function start() {
  const wait = [fetch('data/dem.json').then(r => r.json()), fetch('data/dem.bin').then(r => r.arrayBuffer()), fetch('data/routes.json').then(r => r.json()), fetch('data/paths.json').then(r => r.json()), fetch('data/route-lines.json').then(r => r.json()), load().catch(() => toast('This browser is not letting the app save anything.'))];
  $('#layersBtn').innerHTML = ico('layers', 22); $('#locateBtn').innerHTML = ico('loc', 22);
  M = await createMap($('#map')); const [m, b, o, paths, l] = await Promise.all(wait); dem = makeDem(m, b); official = o; lines = l;
  net = buildNetwork(paths.lines); recompute(); M.spots(); drawNotes(); applyLayers();
  history.replaceState({ path: 'map', depth: 0 }, ''); render(); home(0);
  M.map.on('click', tap); M.map.on('dragstart', () => { ui.follow = false; $('#locateBtn').setAttribute('aria-pressed', 'false'); });
  if (new URLSearchParams(location.search).has('test')) window.app = { M, ui, data, go, importFiles, get net() { return net; } };
}
start().catch(e => { console.error(e); sheet.className = 'card glass'; sheet.innerHTML = '<h1 style="font-size:22px">The map could not start</h1><p class="sub">Check your connection and reload the page.</p>'; });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search.includes('offline'))) navigator.serviceWorker.register('sw.js');
