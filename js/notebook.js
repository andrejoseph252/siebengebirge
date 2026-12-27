// The notebook: numbered records with everything the maps know about their spot, measured cross-sections, a field guide,
// open questions and the sources behind all of it.
import { HILLS } from './content.js';
import { dist, cumulative, nearestOnLine, pointAt } from './geo.js';
import { ROCK_COLOR } from './colors.js';
import { GROUND } from './ground.js';
import { germanDay, moment } from './plan.js';
import { monthOf, inside, nameOf, spots, missingNear, table } from './finds.js';
import { GUIDE, ITEMS, TOPICS, inSeason, belongs, plate } from './guide.js';
import { thumb, picture, shrink, putPhoto, exif } from './photos.js';
import { lookCloser, retake } from './camera.js';
import { readSite, verdict } from './site.js';
import { measure, drawSection, heightAt, shares, runs } from './section.js';
import { REFS, cite } from './refs.js';
import { PROBLEMS } from './problems.js';
import { point } from './map.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ROCK = GROUND.rock.classes, TREES = GROUND.forest.classes, low = t => t[0].toLowerCase() + t.slice(1), colorsOf = c => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v[0]])), PAINT = { rock: colorsOf(ROCK), forest: colorsOf(TREES) };
export function createNotebook(x) {
  const { data, save, ui, esc, ico, row, title, km, day, clock, uid, ask, toast, go, back, render, facts, walkLine, routeAt, inWalk, share } = x, sheet = document.querySelector('#sheet');
  Object.assign(ui, { from: 1, till: 12, sort: null, at: null, move: 50, then: {} });
  const note = id => data.notes.find(n => n.id === id), quest = id => data.questions.find(q => q.id === id), chrono = l => [...l].sort((a, b) => a.date < b.date ? 1 : -1), itemOf = id => ITEMS.find(i => i.id === id);
  const when = n => { const d = new Date(n.date); return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin' })}, ${clock(d)}`; };
  const place = n => n.p ? nameOf(n.p) : n.url ? 'Link' : n.photo ? 'No place yet' : 'Note', color = n => TOPICS[n.topic]?.[2] || '#5A675F';
  const found = () => new Set(data.notes.map(n => n.guide).filter(Boolean)), short = (t, n) => t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t, list = (a, w = 'and') => a.length > 1 ? `${a.slice(0, -1).join(', ')} ${w} ${a.at(-1)}` : a[0] || '';

  /** What a record is called: what it was identified as, its own first words, or its place. */
  const called = n => itemOf(n.guide)?.name || short(n.text.split('\n')[0], 44) || (n.url ? n.by || host(n.url) : place(n)), host = u => new URL(u).hostname.replace(/^www\./, '');
  const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;

  // ---------- the maps behind the readings
  let maps = null, seen = null, asking = false;
  /** Rock, forest and height at a spot, once the maps have loaded. The first call loads them. */
  function load() {
    if (maps || asking) return; asking = true;
    Promise.all([x.grounds(), fetch('data/sightings.json').then(r => r.ok ? r.json() : null).catch(() => null)]).then(([g, s]) => { maps = { ...g, dem: x.dem() }; seen = s; render(); }).catch(() => {}).finally(() => { asking = false; });
  }
  const sites = new Map();
  function siteOf(p) { if (!inside(p)) return null; if (!maps) return load(); const k = p.join(); if (!sites.has(k)) sites.set(k, readSite(p, maps)); return sites.get(k); }

  // ---------- tables and figures
  const tr = (k, v, note = '', refs = []) => `<tr><th scope="row">${k}</th><td>${v}${refs.length ? cite(...refs) : ''}${note ? `<span>${note}</span>` : ''}</td></tr>`, sw = c => `<i class="sw" style="background:${c}"></i>`;
  const caption = t => `<p class="cap">${t}</p>`, wait = '<p class="sub">Reading the maps …</p>';

  // ---------- small pictures
  const bg = n => `background-image:url(${thumb(n.photo.id)})`;
  /** A find as a square: its photo, or a slip of paper with the first words. */
  const tile = n => `<button class="tl${n.photo ? '' : ' slip'}" data-act="go" data-arg="find/${n.id}" aria-label="${esc(`${place(n)}, ${day(n.date)}`)}" style="${n.photo ? bg(n) : `--c:${color(n)}`}">${n.photo ? '' : `${ico(n.url ? 'link' : 'pen', 17, 2.2)}<span>${esc(short(n.text || ITEMS.find(i => i.id === n.guide)?.name || '', 58))}</span>`}${n.p || n.url ? '' : `<i>${ico('nopin', 15, 2.4)}</i>`}</button>`;
  const grid = l => `<div class="tiles">${l.map(tile).join('')}</div>`;
  const near = (p, r = 300) => chrono(data.notes.filter(n => n.p && dist(n.p, p) < r));
  /** Finds of a walk: the same day, and close to its line. */
  const ofWalk = t => { const pts = t.segs.flat(), cum = cumulative(pts), d = germanDay(new Date(t.date)); return data.notes.filter(n => germanDay(new Date(n.date)) === d).map(n => ({ n, at: n.p ? nearestOnLine(pts, cum, n.p) : null })).filter(e => !e.at || e.at.d < 200).map(e => ({ n: e.n, at: e.at?.at ?? null })); };

  // ---------- map
  const picks = () => data.notes.filter(n => (!ui.sort || n.topic === ui.sort) && monthOf(n.date) >= ui.from && monthOf(n.date) <= ui.till);
  /** What the map shows with the open screen. */
  function onMap(root, view, arg) {
    if (root === 'map') return view === 'map' || view === 'walk' ? data.settings.layers.finds === false ? [] : data.notes : [];
    if (view === 'track') return ofWalk(data.tracks.find(t => t.id === arg) || { segs: [[]], date: 0 }).map(e => e.n); if (root !== 'notebook') return view === 'find' || view === 'put' ? [note(arg)].filter(Boolean) : [];
    if (view === 'records' || view === 'notebook') return view === 'records' ? picks() : data.notes; if (view === 'section') return sectionOf()?.t ? ofWalk(sectionOf().t).map(e => e.n) : []; if (view === 'question') return data.notes.filter(n => n.q === arg); if (view === 'look') return data.notes.filter(n => n.guide === arg);
    if (view === 'put') return [note(arg)].filter(Boolean); // a clear map to tap on
    return ['find', 'pile', 'evidence', 'what'].includes(view) ? picks().concat(note(arg) && !picks().includes(note(arg)) ? note(arg) : []) : [];
  }
  const pins = l => spots(l.filter(n => inside(n.p))).map(g => { const n = g.at(-1); return { id: n.id, p: n.p, name: place(n), ask: n.q && !quest(n.q)?.done, again: g.length > 1 ? g.length : 0, key: (n.photo?.id || n.topic || '') + g.length + (n.q || ''), art: n.photo ? `<i style="${bg(n)}"></i>` : `<i class="paper" style="--c:${color(n)}">${ico('pen', 21, 2.1)}</i>` }; });
  /** One record as a line of the table: number, picture, name, place, and the rock the map shows there. */
  function recRow(n, at) { const s = n.p && siteOf(n.p); return `<tr data-act="go" data-arg="find/${n.id}"><td class="no">${n.no}</td><td class="im"><span class="${n.photo ? '' : 'sl'}" style="${n.photo ? bg(n) : `--c:${color(n)}`}">${n.photo ? '' : ico(n.url ? 'link' : 'pen', 17, 2.2)}</span></td><td><button data-act="go" data-arg="find/${n.id}">${esc(called(n))}<span>${typeof at === 'number' ? `${km(at)} in, ` : called(n) === place(n) ? '' : `${esc(place(n))}, `}${day(n.date)}</span></button></td><td class="rk">${s?.rock ? `${sw(PAINT.rock[s.rock])}${ROCK[s.rock][1].replace(' and ', ', ')}` : ''}</td></tr>`; }
  /** The months as a chart: every record is one square. Drag over it to choose. */
  function months() {
    const l = data.notes.filter(n => !ui.sort || n.topic === ui.sort), all = ui.from === 1 && ui.till === 12, most = Math.max(4, ...MONTHS.map((_, i) => l.filter(n => monthOf(n.date) === i + 1).length)), cell = Math.min(14, Math.floor(70 / most) - 1);
    const span = all ? 'All year' : `${MONTHS[ui.from - 1]}${ui.from === ui.till ? '' : ` to ${MONTHS[ui.till - 1]}`}`;
    return `<div class="rib hold${all ? ' all' : ''}" id="rib" role="slider" tabindex="0" aria-label="Months" aria-valuemin="1" aria-valuemax="12" aria-valuenow="${ui.from}" aria-valuetext="${span}"><span class="win" style="left:${(ui.from - 1) / .12}%;width:${(ui.till - ui.from + 1) / .12}%"></span>${MONTHS.map((m, i) => `<div data-m="${m.slice(0, 3)}" class="${i + 1 < ui.from || i + 1 > ui.till ? 'off' : ''}">${chrono(l.filter(n => monthOf(n.date) === i + 1)).slice(0, 18).map(n => `<i style="height:${Math.max(3, cell)}px;background-color:${color(n)}"></i>`).join('')}</div>`).join('')}</div>
    <div class="count"><span class="sub">${span}</span>${all ? '' : '<button class="inline" data-act="year">All year</button>'}</div>`;
  }
  function openStack(g) { if (g.length === 1) return go('find/' + g[0].id, ui.view === 'find'); const pts = g.map(o => o.p), w = Math.max(...pts.map(p => Math.max(...pts.map(q => dist(p, q))))); if (w > 12 && x.map().getZoom() < 16.8) return x.zoomTo(pts); go('pile/' + g.map(o => o.id).join('.'), ui.view === 'pile' || ui.view === 'find'); }

  // ---------- cross-sections
  /** The walk in the section: a past walk, or any route. Without a choice, the latest walk or the next idea. */
  function sectionOf(id = ui.view === 'section' ? ui.arg : null) { const t = id ? data.tracks.find(t => t.id === id) : chrono(data.tracks)[0], r = t ? walkLine(t.id) : routeAt(id); return r ? { t, r, id: t?.id || r.id } : null; }
  let drawn = null;
  const pad = () => Math.min(sheet.clientWidth || 402, 760);
  function sectionFor(c) {
    const f = facts(c.r), w = pad(), finds = c.t ? ofWalk(c.t).filter(e => e.at != null) : [], key = [c.id, w, f.len, finds.map(e => e.n.id + e.at)].join(); if (drawn?.key === key) return drawn; if (!maps) { load(); return null; }
    const m = measure(c.r.pts, f, maps.rock, maps.forest); return drawn = { key, f, m, finds, ...drawSection(m, { w, marks: finds.map(e => ({ no: e.n.no, at: e.at, id: e.n.id })), hills: f.hills, colors: PAINT }) };
  }
  /** The readings under the hairline. */
  function here(d) {
    const q = d.m[Math.round(ui.at / d.f.len * (d.m.length - 1))], near = q.near.filter(k => k !== q.rock), cell = (t, v, n = '') => `<div><span>${t}</span><b>${v}</b>${n ? `<em>${n}</em>` : ''}</div>`;
    return cell('Distance', km(ui.at)) + cell('Height', `${Math.round(heightAt(d.f, ui.at))} m`) + cell('Rock', q.rock ? `${sw(PAINT.rock[q.rock])}${ROCK[q.rock][1]}` : 'Not mapped', near.length ? `or ${low(list(near.map(k => low(ROCK[k][1])), 'or'))}` : '') + cell('Trees', q.forest ? `${sw(PAINT.forest[q.forest])}${TREES[q.forest][1]}` : 'No forest');
  }
  const shareTable = (d, key, classes, none, head) => `<table class="tb num"><thead><tr><th>${head}</th><th>Length</th><th>Share</th></tr></thead><tbody>${shares(d.m, key).filter(q => q.share >= .005).map(q => `<tr><td>${sw(q.k ? classes[q.k][0] : '#DCE1D8')}${q.k ? classes[q.k][1] : none}</td><td>${km(q.len)}</td><td>${Math.round(q.share * 100)}%</td></tr>`).join('')}</tbody></table>`;

  // ---------- the field guide
  const first = id => data.notes.find(n => n.guide === id && n.photo) || data.notes.find(n => n.guide === id), hillsOf = i => HILLS.filter(h => h.rock && belongs(i, h.rock)), monthsOf = i => i.months ? `${MONTHS[i.months[0] - 1].slice(0, 3)} to ${MONTHS[i.months.at(-1) - 1].slice(0, 3)}` : '';
  const tone = i => ROCK_COLOR[i.topic === 'rock' ? i.on[0] : ''] || '#2E7D3A';
  /** A specimen: its drawing or your photo, both names, and whether you have it. */
  const card = (i, act, arg, on) => { const n = first(i.id); return `<button class="pl${on ? ' on' : ''}" data-act="${act}" data-arg="${arg}"${on == null ? '' : ` aria-pressed="${on}"`}><span class="pic"${n?.photo ? ` style="${bg(n)}"` : ''}>${n?.photo ? '' : plate(i.art, tone(i))}</span><b>${i.name}</b>${i.topic === 'rock' ? '' : `<i>${i.latin}</i>`}<span class="st">${n ? `Record ${n.no}` : i.topic === 'forest' ? `Flowers ${monthsOf(i)}` : 'Not recorded'}</span></button>`; };
  /** Months as twelve cells, darker where more was seen. */
  function strip(i, s, big) { const max = s ? Math.max(1, ...s.m) : 1, now = monthOf(new Date()); return `<span class="yr${big ? ' big' : ''}">${MONTHS.map((m, k) => `<i class="${i.topic === 'forest' && i.months.includes(k + 1) ? 'fl' : ''}${k + 1 === now ? ' now' : ''}" style="--v:${s ? Math.round(s.m[k] / max * 100) : 0}%" ${big ? `data-m="${m[0]}"` : ''}></i>`).join('')}</span>`; }

  // ---------- questions
  const sideOf = (q, k) => k[0] === 's' && k[1] === ':' ? q.sources[+k.slice(2)]?.side : note(k)?.side;
  const evidence = q => [...chrono(data.notes.filter(n => n.q === q.id)).map(n => ({ k: n.id, t: n.text || called(n), s: n.url ? n.by || host(n.url) : `Record ${n.no}, ${day(n.date)}`, n, url: n.url, side: n.side })), ...(q.sources || []).map((s, i) => ({ k: 's:' + i, t: s.text, s: s.by, url: s.url, side: s.side }))];
  /** Your own question: two answers, and the evidence for each in a table. */
  function ownQuestion(q) {
    const E = evidence(q), part = (s, name) => { const l = E.filter(e => (e.side || null) === s); return l.length || s ? `<tr class="hd"><th colspan="2">${name}</th><td>${l.length}</td></tr>${l.map(e => `<tr><td class="no">${e.n ? e.n.no : ''}</td><td><button data-act="${e.n ? 'go' : 'visit'}" data-arg="${e.n ? 'find/' + e.n.id : esc(e.url)}">${esc(short(e.t, 110))}<span>${esc(e.s)}</span></button></td><td><button class="mv" data-act="flip" data-arg="${q.id}|${e.k}">Move</button></td></tr>`).join('')}` : ''; };
    return { head: title(esc(q.text), q.done ? `Settled on ${day(q.done.date)}` : `Your question${q.date ? `, ${day(q.date)}` : ''}`), body: `${q.done ? `<p class="find">Your answer: ${esc(q[q.done.side].name)}.</p>` : ''}<table class="tb ev"><tbody>${part('a', `For ${esc(q.a.name)}`)}${part('b', `For ${esc(q.b.name)}`)}${part(null, 'Not weighed yet')}</tbody></table>
    <div class="btns small"><button class="btn" data-act="addEvidence" data-arg="${q.id}">${ico('plus', 19, 2.4)}Add evidence</button>${q.hill ? `<button class="btn" data-act="walkTo" data-arg="${q.hill}">${ico('shoe', 19)}Go and look</button>` : ''}</div>
    <div class="btns small">${q.done ? `<button class="btn" data-act="reopen" data-arg="${q.id}">Open it again</button>` : `<button class="btn" data-act="settle" data-arg="${q.id}">${ico('check', 19, 2.6)}Settle it</button>`}<button class="btn warn" data-act="delQuestion" data-arg="${q.id}">${ico('trash', 18)}Delete</button></div>` };
  }
  /** What your own records say on a published question. */
  const yours = { rockmap() {
    const l = data.notes.filter(n => n.p && itemOf(n.guide)?.topic === 'rock'); if (!l.length) return '<p class="sub">No rock identified yet. Every rock you identify on the spot is compared with the map here.</p>'; if (!maps) { load(); return wait; }
    const v = l.map(n => { const s = siteOf(n.p); return { n, s, v: s ? verdict(itemOf(n.guide).on[0], s) : 'none' }; }), say = { agrees: 'Agrees', close: 'Within the error', differs: 'Differs', none: 'No rock mapped' };
    return `<table class="tb"><thead><tr><th>Record</th><th>You found</th><th>The map says</th></tr></thead><tbody>${v.map(({ n, s, v }) => `<tr data-act="go" data-arg="find/${n.id}"><td class="no">${n.no}</td><td>${itemOf(n.guide).name}</td><td>${s?.rock ? ROCK[s.rock][1] : 'Nothing'}<span>${say[v]}</span></td></tr>`).join('')}</tbody></table>`;
  }, plants() {
    const l = data.notes.filter(n => n.p && itemOf(n.guide)?.topic === 'forest'); if (!l.length) return '<p class="sub">No plant identified yet.</p>'; if (!maps) { load(); return wait; }
    return `<table class="tb"><thead><tr><th>Record</th><th>Plant</th><th>Rock on the map</th></tr></thead><tbody>${l.map(n => { const s = siteOf(n.p), i = itemOf(n.guide); return `<tr data-act="go" data-arg="find/${n.id}"><td class="no">${n.no}</td><td>${i.name}</td><td>${s?.rock ? ROCK[s.rock][1] : 'Nothing'}<span>${s?.rock === 'cover' ? 'Loose ground, so no test' : s && belongs(i, s.rock) ? 'As expected' : s?.near.some(k => belongs(i, k)) ? 'Expected rock is close' : 'Not where expected'}</span></td></tr>`; }).join('')}</tbody></table>`;
  } };
  /** Public sightings of each plant by the rock they stand on. */
  function plantTable() {
    if (!seen) { load(); return wait; } const R = ['basalt', 'latite', 'trachyte', 'tuff', 'devonian', 'cover'], l = ITEMS.filter(i => i.topic === 'forest' && seen.of[i.id]?.n);
    return `<div class="wide"><table class="tb num mx"><thead><tr><th>Plant</th>${R.map(k => `<th>${sw(PAINT.rock[k])}</th>`).join('')}<th>n</th></tr></thead><tbody>${l.map(i => { const s = seen.of[i.id]; return `<tr data-act="go" data-arg="look/${i.id}"><td>${i.name}</td>${R.map(k => `<td class="${belongs(i, k) ? 'ex' : ''}">${s.rock[k] || '<u>0</u>'}</td>`).join('')}<td>${s.n}</td></tr>`; }).join('')}<tr class="ar"><td>Share of the area</td>${R.map(k => `<td>${Math.round(seen.area[k] * 100)}%</td>`).join('')}<td></td></tr></tbody></table></div><p class="key2">${R.map(k => `<span>${sw(PAINT.rock[k])}${ROCK[k][1]}</span>`).join('')}</p>`;
  }
  const FIGS = { ages: () => ageChart(pad() - 40), plants: plantTable };
  /** Two sets of ages on one scale of millions of years. */
  function ageChart(w) {
    const X = a => +(10 + (30 - a) / 9 * (w - 20)).toFixed(1), rows = [['Basanite', 29.5, 22.2, ROCK_COLOR.basalt], ['Trachyte, latite and relatives', 25.9, 25.3, ROCK_COLOR.trachyte]]; let s = '';
    for (let a = 30; a >= 21; a--) s += `<path class="gl" d="M${X(a)},8V96"/>${a % 3 ? '' : `<text x="${X(a)}" y="112" text-anchor="middle">${a}</text>`}`;
    rows.forEach(([n, a, b, c], i) => { const y = 14 + i * 42; s += `<text class="nm" x="${X(29.5)}" y="${y + 8}">${n}</text><rect x="${X(a)}" y="${y + 14}" width="${(X(b) - X(a)).toFixed(1)}" height="12" fill="${c}"/>${i ? `<text x="${X(b) + 5}" y="${y + 24}">${a} to ${b}</text>` : `<text x="${X(b) - 6}" y="${y + 24}" text-anchor="end" style="fill:#fff">${a} to ${b}</text>`}`; });
    return `<svg class="fig" width="${w}" height="132" viewBox="0 0 ${w} 132" aria-hidden="true">${s}<path class="ax" d="M10,96H${w - 10}"/><text x="${w / 2}" y="128" text-anchor="middle">Million years ago</text></svg>`;
  }
  /** Settled rock questions color the hill they are about. */
  function answers() { for (const h of HILLS) if (h.mine) { delete h.mine; delete h.rock; } for (const q of data.questions) { const h = HILLS.find(h => h.id === q.hill), r = q.done && q[q.done.side].rock; if (h && r && !h.rock) { h.rock = r; h.mine = true; } } }

  // ---------- screens
  const span = ([a, b]) => { const d = Math.round((new Date(b.date) - new Date(a.date)) / 864e5); return d < 1 ? 'less than a day' : d < 60 ? `${d} day${d === 1 ? '' : 's'}` : d < 700 ? `${Math.round(d / 30.4)} months` : `${(d / 365.25).toFixed(1)} years`; };
  /** What it is, and which of its features you saw. */
  function identity(n) {
    const i = itemOf(n.guide); if (!i) return `<h2>Identification</h2><div class="group">${row('go', 'what/' + n.id, `<span class="tile">${ico('search', 21)}</span>`, 'Identify it', 'Compare it with the field guide')}</div>`; const s = siteOf(n.p), yes = i.look.filter((_, k) => n.seen?.includes(k)).length;
    const fits = !s || !i.on ? '' : i.topic === 'rock' ? { agrees: 'The rock map agrees.', close: 'The rock map shows another rock here, but this one is within its error.', differs: `The rock map shows ${s.rock ? low(ROCK[s.rock][1]) : 'another rock'} here.`, none: '' }[verdict(i.on[0], s)] : s.rock === 'cover' ? '' : belongs(i, s.rock) ? `The map shows ${low(ROCK[s.rock][1])} here, where it is expected.` : s.near.some(k => belongs(i, k)) ? 'The rock it prefers is close by on the map.' : s.rock ? `It is expected on ${list(i.on.map(k => low(ROCK[k][1])), 'or')}. The map shows ${low(ROCK[s.rock][1])} here.` : '';
    return `<h2>Identification</h2><table class="tb ck"><tbody>${i.look.map((t, k) => `<tr><td><button role="checkbox" aria-checked="${!!n.seen?.includes(k)}" data-act="saw" data-arg="${n.id}|${k}"><i>${ico('check', 15, 3.2)}</i>${t}</button></td></tr>`).join('')}</tbody></table><p class="find">${yes ? `${yes} of ${i.look.length} features seen.` : 'Tick what you can see.'} ${fits}</p><p class="more"><button class="inline" data-act="go" data-arg="look/${i.id}">${i.name} in the field guide</button><button class="inline" data-act="go" data-arg="what/${n.id}">Change</button></p>`;
  }
  /** Where it was, read from the maps in the app. */
  function siteTable(n) {
    if (!n.p || !inside(n.p)) return `<h2>Site</h2><div class="group">${row('go', 'put/' + n.id, `<span class="tile">${ico('pinned', 21)}</span>`, n.p ? 'Outside this map' : 'Choose the place', n.p ? 'Move it on the map' : n.away ? 'It was taken outside this map' : 'Then the app reads rock, trees and height')}</div>`;
    const s = siteOf(n.p), near = s?.near || []; return `<h2>Site</h2>${s ? `<table class="tb kv"><tbody>${tr('Rock', s.rock ? sw(PAINT.rock[s.rock]) + ROCK[s.rock][1] : 'Nothing mapped', near.length ? `A border is within 150 m, so it could be ${list(near.map(k => low(ROCK[k][1])), 'or')}` : 'No border within 150 m', ['guek'])}${tr('Trees', s.forest ? sw(PAINT.forest[s.forest]) + TREES[s.forest][1] : 'No forest', 'Seen from space in 2022', ['dlr'])}${tr('Height', `${s.z} m`, `Slope faces ${low(s.face)}`.replace('Slope faces nearly level', 'Nearly level ground'), ['dem'])}${tr('Coordinates', `${n.p[1].toFixed(5)}° N, ${n.p[0].toFixed(5)}° E`, `UTM 32U ${s.utm.join(' ')}`)}</tbody></table>` : wait}<p class="more"><button class="inline" data-act="go" data-arg="put/${n.id}">Move it on the map</button></p>`;
  }
  /** A small living figure on the overview. */
  const mini = { records() { const m = MONTHS.map((_, i) => data.notes.filter(n => monthOf(n.date) === i + 1)), most = Math.max(5, ...m.map(l => l.length)); return `<svg class="fig" viewBox="0 0 144 58" width="100%" height="58" aria-hidden="true">${m.map((l, i) => chrono(l).map((n, k) => `<rect x="${i * 12 + 1.5}" y="${(54 - (k + 1) * 50 / most).toFixed(1)}" width="9" height="${(50 / most - 1.2).toFixed(1)}" fill="${color(n)}"/>`).join('')).join('')}<path class="ax" d="M0,55.500H144"/>${m.map((_, i) => `<path class="ax" d="M${i * 12 + 6},55.500v2.500"/>`).join('')}</svg>`; },
    section() { const c = sectionOf(null); if (!c) return ''; const f = facts(c.r), lo = Math.min(...f.z), hi = Math.max(lo + 60, ...f.z), pt = f.z.filter((_, i) => i % Math.ceil(f.z.length / 70) === 0), X = i => (i / (pt.length - 1) * 144).toFixed(1), Y = z => (48 - (z - lo) / (hi - lo) * 40).toFixed(1), d = pt.map((z, i) => `${X(i)},${Y(z)}`).join('L'); const m = maps && c.id === mini.id ? mini.m : maps ? (mini.id = c.id, mini.m = runs(measure(c.r.pts, f, maps.rock, []), 'rock')) : null; if (!maps) load();
      return `<svg class="fig" viewBox="0 0 144 58" width="100%" height="58" preserveAspectRatio="none" aria-hidden="true"><clipPath id="mc"><path d="M${d}L144,58L0,58Z"/></clipPath><g clip-path="url(#mc)">${(m || [{ k: null, a: 0, b: f.len }]).map(r => `<rect x="${(r.a / f.len * 144).toFixed(1)}" y="0" width="${((r.b - r.a) / f.len * 144 + .3).toFixed(1)}" height="58" fill="${PAINT.rock[r.k] || '#D5DBD1'}"/>`).join('')}</g><path class="gd" d="M${d}" vector-effect="non-scaling-stroke"/></svg>`; },
    guide: () => `<span class="tri">${['woodruff', 'columns', 'lords'].map(a => `<span>${plate(a, a === 'columns' ? ROCK_COLOR.basalt : '#2E7D3A')}</span>`).join('')}</span>`,
    questions: () => `<svg class="fig" viewBox="0 0 144 58" width="100%" height="58" aria-hidden="true"><path class="ax" d="M8,29H136"/><path d="M8,24v10 M136,24v10" class="ax"/><rect x="22" y="13" width="52" height="9" fill="${ROCK_COLOR.trachyte}"/><rect x="58" y="36" width="62" height="9" fill="${ROCK_COLOR.latite}"/><path d="M66,8V50" stroke="#14201A" stroke-dasharray="2.500 3"/></svg>` };
  const door = (to, fig, name, sub) => `<button class="fd" data-act="go" data-arg="${to}"><span class="mf">${fig}</span><b>${name}</b><span>${sub}</span></button>`;
  const open = () => PROBLEMS.filter(p => !p.settled).length + data.questions.filter(q => !q.done && q.id !== 'oelberg').length;
  const views = {
    notebook() {
      const got = found(), c = sectionOf(null);
      return { bar: 'tabs', head: `<div class="nbhead"><h1>Notebook</h1><button class="plus" data-act="add" aria-label="Add to the notebook"><i>${ico('plus', 21, 2.6)}</i></button></div>`, body: `<div class="fds">${door('records', mini.records(), 'Records', data.notes.length ? `${data.notes.length} by month` : 'Photos and notes')}${door('section', mini.section(), 'Cross-section', c?.t ? 'Your latest walk' : 'Your next walk')}${door('guide', mini.guide(), 'Field guide', `${got.size} of ${ITEMS.length} recorded`)}${door('questions', mini.questions(), 'Open questions', `${open()} open`)}</div><div class="group" style="margin-top:10px">${row('go', 'sources', `<span class="tile" style="background:#E4E9E1;color:#3F5146">${ico('book', 22, 1.9)}</span>`, 'Sources', `${REFS.length} papers, maps and data sets`)}</div>` };
    },
    records() {
      const l = chrono(picks()), n = data.notes.length, lost = data.notes.filter(n => n.photo && !n.p && !n.away), plus = `<button class="plus" data-act="add" aria-label="Add to the notebook"><i>${ico('plus', 21, 2.6)}</i></button>`; if (maps == null && n) load();
      return { bar: 'tabs', head: `<div class="title"><div><h1>Records</h1><p class="sub">${n ? `${l.length === n ? n : `${l.length} of ${n}`} record${n === 1 ? '' : 's'}` : 'None yet'}</p></div><span class="two-b">${plus}${title('', '').match(/<button class="shut"[^]*<\/button>/)[0]}</span></div>`, body: !n ? `<p class="about">A record is a photo or a note from one spot. The app adds what its maps know about that spot: rock, trees, height, slope and coordinates.</p><div class="btns"><button class="btn main" data-act="addPhoto">${ico('cam', 21)}Add photos</button></div><p class="note">Photos that know where they were taken find their place by themselves.</p>` : `${months()}
      <div class="tps" role="group" aria-label="Subject">${Object.entries(TOPICS).map(([k, [t, , c]]) => `<button style="--c:${c}" data-act="sortBy" data-arg="${k}" aria-pressed="${ui.sort === k}"><b>${data.notes.filter(n => n.topic === k && monthOf(n.date) >= ui.from && monthOf(n.date) <= ui.till).length}</b><span>${sw(c)}${t}</span></button>`).join('')}</div>
      ${lost.length ? `<div class="group" style="margin:14px 0 4px">${row('go', 'put/' + lost[0].id, `<span class="tl mini" style="${bg(lost[0])}"></span>`, `${lost.length} photo${lost.length > 1 ? 's need' : ' needs'} a place`, 'Tap the map where it was')}</div>` : ''}
      <table class="tb rec"><tbody>${l.map(n => recRow(n)).join('')}</tbody></table>${l.length ? '' : '<p class="sub">Nothing here. Try other months or another subject.</p>'}<div class="btns small"><button class="btn" data-act="table">${ico('down', 19)}Save as a table (CSV)</button></div><p class="fine">The table holds every record with coordinates and all readings. It opens in Excel, Numbers or QGIS.</p>` };
    },
    section(id) {
      const c = sectionOf(id); if (!c) return { bar: 'tabs', head: title('Cross-section'), body: '<p class="sub">Your walks will appear here.</p>' }; const d = sectionFor(c), f = facts(c.r); if (d && (ui.at == null || ui.cut !== c.id)) { ui.cut = c.id; ui.at = d.m.reduce((a, q) => q.z > a.z ? q : a).d; }
      return { bar: 'tabs', head: title('Cross-section', `${esc(c.t ? c.t.name : c.r.name)}${c.t ? `, ${day(c.t.date)}` : ''}`), body: `${d ? `<div class="sx" id="sx" data-key="${esc(d.key)}">${d.html}</div><div class="rd" id="rd">${here(d)}</div>` : wait}
      <div class="group" style="margin:16px 0 4px">${row('go', 'choose', `<span class="tile">${ico('route', 21)}</span>`, 'Another walk or route', 'Any of them can be cut like this')}</div>
      ${d ? `${shareTable(d, 'rock', ROCK, 'Filled or quarried ground', 'Rock at the surface')}${shareTable(d, 'forest', TREES, 'No forest', 'Trees')}
      ${d.finds.length ? `<h2>Records along the way</h2><table class="tb rec"><tbody>${d.finds.sort((a, b) => a.at - b.at).map(e => recRow(e.n, e.at)).join('')}</tbody></table>` : ''}
      <h2>How to read it</h2><p class="about">The black line is the ground${cite('dem')}, with heights in meters and distance in kilometers. Heights are drawn ${Math.round(d.ve)} times too tall, so that the hills show. The colored band is the rock at the surface${cite('guek')}. Its borders can be 150 m off, so colors run into each other there. The strip below shows the trees${cite('dlr')}. What lies deeper is not drawn, because no map here knows it.</p>` : ''}` };
    },
    choose: () => { const all = chrono(data.tracks); return { bar: 'tabs', head: title('Choose a walk or route'), body: `${all.length ? `<h2 class="first">Your walks</h2><div class="group">${all.map(t => row('cutOpen', t.id, x.shape(walkLine(t.id)), t.name, day(t.date))).join('')}</div>` : ''}${x.routeGroups().map(([g, l], i) => `<h2${i || all.length ? '' : ' class="first"'}>${esc(g)}</h2><div class="group">${l.map(o => row('cutOpen', o.id, x.shape(routeAt(o.id), o.no), o.name, km(facts(routeAt(o.id)).len))).join('')}</div>`).join('')}` }; },
    guide: () => ({ bar: 'tabs', head: title('Field guide', `${found().size} of ${ITEMS.length} recorded`), body: GUIDE.map((g, k) => `<h2${k ? '' : ' class="first"'}>${g.title}</h2><p class="sub">${g.text}${g.cite ? cite(g.cite) : ''}</p><div class="pls">${g.items.map(i => card(i, 'go', 'look/' + i.id)).join('')}</div>`).join('') + '<p class="fine">Plants follow the rock in general, so a single slope can differ. Pick nothing in the reserve.</p>' }),
    questions() {
      const own = data.questions.filter(q => q.id !== 'oelberg' || q.done || evidence(q).some(e => e.n)), item = p => row('go', 'question/' + p.id, '', p.title, p.short), group = l => `<div class="group qs">${l.join('')}</div>`;
      return { bar: 'tabs', head: title('Open questions', 'Where sources disagree, or nobody has looked'), body: `<h2 class="first">In the literature</h2>${group(PROBLEMS.filter(p => !p.settled).map(item))}<h2>Yours</h2>${own.length ? group(own.map(q => row('go', 'question/' + q.id, '', q.text, q.done ? `Settled: ${q[q.done.side].name}` : `${evidence(q).length} piece${evidence(q).length === 1 ? '' : 's'} of evidence`))) : '<p class="sub">Write down what you would like to find out, with two possible answers. Then collect evidence for each.</p>'}<div class="btns small"><button class="btn" data-act="addQuestion">${ico('plus', 19, 2.4)}Ask a question</button></div><h2>Answered</h2>${group(PROBLEMS.filter(p => p.settled).map(item))}` };
    },
    question(id) {
      const p = PROBLEMS.find(p => p.id === id), q = quest(id); if (!p) return q ? ownQuestion(q) : views.questions();
      return { bar: 'tabs', head: title(p.title, p.settled ? 'Answered' : 'Open'), body: `<p class="about">${p.text}</p>${p.fig ? `<div style="margin-top:14px">${FIGS[p.fig]()}</div>${caption(p.cap)}` : ''}${p.says ? `<h2>What the sources say</h2><table class="tb kv"><tbody>${p.says.map(([a, b, r]) => tr(a, b, '', [r])).join('')}</tbody></table>` : ''}<h2>${p.settled ? 'The answer' : 'Where it stands'}</h2><p class="about">${p.now}</p>${p.yours ? `<h2>Your records</h2>${yours[p.yours]()}` : ''}${p.help ? `<h2>What would help</h2><p class="about">${p.help}</p>` : ''}${q && (q.done || evidence(q).some(e => e.n)) && p.settled ? `<h2>Your work on it</h2>${ownQuestion(q).body}` : ''}` };
    },
    sources(id) {
      const mine = chrono(data.notes.filter(n => n.url)); return { bar: 'tabs', head: title('Sources', 'Where every statement comes from'), body: `<ol class="refs">${REFS.map(r => `<li id="ref-${r.id}"${r.id === id ? ' class="on"' : ''}>${r.by}${r.year ? `, ${r.year}` : ''}. ${link(r.url, r.title)}. <em>${r.in}</em>.<span>${r.use}. In ${r.lang}.</span></li>`).join('')}</ol><h2>Yours</h2>${mine.length ? `<ol class="refs" style="counter-reset:r ${REFS.length}">${mine.map(n => `<li>${n.by ? esc(n.by) + '. ' : ''}${link(n.url, host(n.url))}.${n.text ? `<span>${esc(n.text)}</span>` : ''}<button class="inline" data-act="go" data-arg="find/${n.id}">Record ${n.no}</button></li>`).join('')}</ol>` : '<p class="sub">Links you add are listed here with your own words.</p>'}<div class="btns small"><button class="btn" data-act="addLink">${ico('link', 19)}Add a link</button></div>` };
    },
    find(id) {
      const n = note(id); if (!n) return views.records(); const g = n.spot ? spots(data.notes.filter(o => o.spot === n.spot && o.photo))[0] : [n], older = g.filter(o => o !== n), other = older.find(o => o.id === ui.then[id]) || older[0], pic = n.photo && picture(n.photo.id, render);
      const two = other && [other, n].sort((a, b) => a.date < b.date ? -1 : 1), ratio = n.photo && Math.max(.8, Math.min(1.6, n.photo.w / n.photo.h)), name = called(n), words = `<button class="words${n.text ? '' : ' none'}" data-act="words" data-arg="${id}">${n.text ? esc(n.text).replace(/\n/g, '<br>') : 'Describe what you see'}</button>`;
      return { tint: n.topic ? color(n) : undefined, head: title(esc(name), `Record ${n.no}${name === place(n) ? '' : `, ${esc(low(place(n)).startsWith('near') ? low(place(n)) : place(n))}`}`), body: `${n.photo ? `<div class="ph${two ? ' two hold' : ''}" style="aspect-ratio:${ratio.toFixed(3)}" ${two ? 'id="two"' : `data-act="closer" data-arg="${id}" role="button" tabindex="0" aria-label="Look closer"`}>${two ? `<img src="${picture(two[0].photo.id, render)}" alt="${day(two[0].date)}"><img class="n" src="${picture(two[1].photo.id, render)}" alt="${day(two[1].date)}" style="clip-path:inset(0 0 0 ${ui.move}%)"><i class="bar" style="left:${ui.move}%"></i><span class="lab" style="left:12px">${day(two[0].date)}</span><span class="lab" style="right:12px">${day(two[1].date)}</span>` : `<img src="${pic}" alt="${esc(n.text || place(n))}">`}</div>` : ''}
      ${older.length > 1 ? `<div class="seg" style="margin-top:12px">${older.map(o => `<button class="chip" data-act="compare" data-arg="${id}|${o.id}" aria-pressed="${o === other}">${day(o.date)}</button>`).join('')}</div>` : ''}
      <p class="cap">${when(n)}${two ? `. Repeated after ${span(two)}` : ''}</p>${words}${n.url ? `<p class="lk">${link(n.url, n.by || host(n.url))}</p>` : ''}
      ${n.url ? '' : identity(n)}${n.url && !n.p ? '' : siteTable(n)}
      <h2>Filed under</h2><div class="tps" role="group" aria-label="Subject">${Object.entries(TOPICS).map(([k, [t, ic, c]]) => `<button style="--c:${c}" data-act="topicOf" data-arg="${id}|${k}" aria-pressed="${n.topic === k}">${ico(ic, 22, 1.9)}<span>${t}</span></button>`).join('')}</div>
      ${data.questions.some(q => q.id !== 'oelberg' || n.q === q.id) ? `<div class="group" style="margin-top:12px">${row('go', 'evidence/' + id, '', quest(n.q)?.text || 'Use it as evidence', quest(n.q) ? n.side ? `Speaks for ${quest(n.q)[n.side].name}` : 'Not weighed yet' : 'For one of your questions')}</div>` : ''}
      <div class="btns small">${two ? `<button class="btn" data-act="closer" data-arg="${id}">${ico('view', 19)}Look closer</button>` : ''}<button class="btn warn" data-act="delFind" data-arg="${id}">${ico('trash', 18)}Delete</button></div>`,
        bar: n.photo ? `<button class="btn main" data-act="again" data-arg="${id}">${ico('cam', 21)}Repeat this photo</button>` : n.url ? `<button class="btn main" data-act="visit" data-arg="${esc(n.url)}">${ico('out', 19)}Open the link</button>` : `<button class="btn main" data-act="addPhoto" data-arg="${id}">${ico('cam', 21)}Add a photo</button>` };
    },
    pile: ids => { const l = ids.split('.').map(note).filter(Boolean); return { head: title(`${l.length} records here`, l[0] ? esc(place(l[0])) : ''), body: grid(chrono(l)) }; },
    put(id) { const n = note(id); return n ? { head: title(n.p ? 'Tap the map to move it' : 'Tap the map where it was', n.p ? esc(nameOf(n.p)) : 'Zoom in first to be exact'), body: n.photo ? `<div class="ph" style="aspect-ratio:1.5"><img src="${picture(n.photo.id, render)}" alt=""></div>` : '', bar: `${ui.me && inside(ui.me) ? `<button class="btn" data-act="putMe" data-arg="${id}">${ico('loc', 19)}Where I am</button>` : ''}<button class="btn main" data-act="${n.p ? 'putDone' : 'back'}" data-arg="${id}">${n.p ? 'Done' : 'Later'}</button>` } : views.notebook(); },
    what: id => { const n = note(id); return n ? { head: title('Identify it', 'Choose the one it matches'), body: GUIDE.map((g, k) => `<h2${k ? '' : ' class="first"'}>${g.title}</h2><div class="pls">${g.items.map(i => card(i, 'whatIs', `${id}|${i.id}`, n.guide === i.id)).join('')}</div>`).join('') + (n.guide ? `<div class="btns"><button class="btn" data-act="whatIs" data-arg="${id}|">None of these</button></div>` : '') } : views.records(); },
    evidence: id => { const n = note(id); return n ? { head: title('Use it as evidence', 'Which answer does it speak for?'), body: data.questions.filter(q => q.id !== 'oelberg' || n.q === q.id).map(q => `<div class="evq"><strong>${esc(q.text)}</strong><div class="btns small">${['a', 'b'].map(s => `<button class="btn${n.q === q.id && n.side === s ? ' picked' : ''}" data-act="speaks" data-arg="${id}|${q.id}|${s}" aria-pressed="${n.q === q.id && n.side === s}">${esc(q[s].name)}</button>`).join('')}</div></div>`).join('') + (n.q ? `<div class="btns"><button class="btn" data-act="speaks" data-arg="${id}||">Not evidence</button></div>` : '') } : views.records(); },
    look(id) {
      const i = itemOf(id); if (!i) return views.guide(); const hs = i.on ? hillsOf(i) : [], c = tone(i), month = monthOf(new Date()), mine = chrono(data.notes.filter(n => n.guide === id)), s = seen?.of[id]; if (!seen) load();
      return { tint: c, head: title(i.name, i.topic === 'rock' ? i.latin : `<i>${i.latin}</i>`), body: `<div class="spec"><span class="pic">${plate(i.art, c)}</span><p>${i.text}</p></div>
      <h2>How to tell</h2><table class="tb"><tbody>${i.look.map(t => `<tr><td>${t}</td></tr>`).join('')}</tbody></table>
      ${i.topic === 'rock' ? '' : `<h2>When</h2>${strip(i, s, true)}${caption(`${i.topic === 'forest' ? `Flowers from ${MONTHS[i.months[0] - 1]} to ${MONTHS[i.months.at(-1) - 1]}, underlined.` : i.months ? 'Shows itself on mild, wet days.' : 'Here all year.'} ${s?.n ? `The shading shows ${s.n} public sighting${s.n > 1 ? 's' : ''} in and around the reserve${cite('inat')}${s.n < 10 ? ', too few to mean much' : ''}.` : 'No confirmed public sighting in this area yet.'}`)}`}
      ${i.on ? `<h2>Where</h2><table class="tb kv"><tbody>${tr('Belongs on', i.on.map(k => sw(PAINT.rock[k]) + ROCK[k][1]).join('<br>'), '', i.topic === 'rock' ? [] : ['forest'])}${i.topic === 'forest' && s?.near ? tr('Seen on', Object.entries(s.rock).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${sw(PAINT.rock[k])}${ROCK[k][1]}, ${v}`).join('<br>'), `${s.near} sighting${s.near > 1 ? 's' : ''} with an exact position in the reserve`, ['inat', 'guek']) : ''}</tbody></table>` : ''}
      ${hs.length ? `<h2>Hills of this rock</h2><div class="group">${hs.map(h => row('go', 'place/' + h.id, x.pinIcon(h.rock), h.name, `${h.h} m${x.climbed().has(h.id) ? ', climbed' : ''}`)).join('')}</div>` : ''}
      ${mine.length ? `<h2>Your records</h2><table class="tb rec"><tbody>${mine.map(n => recRow(n)).join('')}</tbody></table>` : ''}
      <div class="btns small"><button class="btn" data-act="seen" data-arg="${id}">${ico('check', 19, 2.6)}Seen it, no photo</button></div>
      <p class="fine">Sources: ${[...(i.refs || []).filter(r => r !== 'wiki').map(r => (q => link(q.url, q.by))(REFS.find(q => q.id === r))), ...(i.wiki ? [link(`https://de.wikipedia.org/wiki/${encodeURIComponent(i.wiki)}`, 'German Wikipedia')] : [])].join(', ')}. The drawing is a simple sketch.</p>`,
        bar: `${hs.length ? `<button class="btn" data-act="walkTo" data-arg="${(hs.find(h => !x.climbed().has(h.id) && h.seven) || hs.find(h => !x.climbed().has(h.id)) || hs[0]).id}">${ico('shoe', 19)}Walk there</button>` : ''}<button class="btn main" data-act="addPhoto" data-arg="guide:${id}">${ico('cam', 21)}Record it</button>` };
    },
  };

  // ---------- adding
  /** Numbers are given once and never change, so a record can be named in a note or on paper. */
  function number() { let top = Math.max(0, ...data.notes.map(n => n.no || 0)), any = false; for (const n of chrono(data.notes).reverse()) if (!n.no) { n.no = ++top; any = true; } return any; }
  const keep = async (...k) => { number(); try { await save(...(k.length ? k : ['notes'])); navigator.storage?.persist?.(); } catch { toast('This phone could not save it. It may be out of space.'); } x.changed(); };
  const input = document.createElement('input'); Object.assign(input, { type: 'file', accept: 'image/*', hidden: true }); document.body.append(input);
  const choose = (many, then) => { input.multiple = many; input.value = ''; ui.adding = true; input.oncancel = () => { ui.adding = false; }; input.onchange = async () => { try { if (input.files.length) await then([...input.files]); } finally { ui.adding = false; } }; input.click(); }; // no update may reload the app in between
  const stamp = t => t && (t.off ? new Date(`${t.day}T${t.clock}:${String(t.sec).padStart(2, '0')}${t.off}`) : new Date(+moment(t.day, t.clock) + t.sec * 1000));
  /** The position now, if the phone gives one within a few seconds. */
  const fix = () => ui.me ? Promise.resolve(ui.me) : new Promise(ok => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok([p.coords.longitude, p.coords.latitude]), () => ok(null), { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 }) : ok(null));
  async function addFiles(files, more = {}) {
    const said = [], made = []; let away = 0; if (files.length > 1) toast(`Adding ${files.length} photos`);
    for (const f of files) {
      try {
        const e = exif(await f.arrayBuffer()), s = await shrink(f), id = uid(), t = stamp(e.time) || new Date(f.lastModified || Date.now()), date = isNaN(t) || t > Date.now() + 864e5 ? new Date() : t, fresh = Date.now() - date < 10 * 6e4; await putPhoto(id, s.big, s.little);
        let n = more.into && note(more.into); if (n) { n.photo = { id, w: s.w, h: s.h }; if (!n.p && inside(e.p)) n.p = e.p; } else { n = { id: uid(), text: '', date: date.toISOString(), p: inside(e.p) ? e.p : more.p || (fresh && inside(ui.me) ? ui.me : null), photo: { id, w: s.w, h: s.h }, ...more.with }; data.notes.push(n); }
        if (e.p && !inside(e.p) && !n.p) { n.away = true; away++; } made.push(n); number(); await save('notes');
        if (!n.p && fresh && !e.p) fix().then(p => { if (p && inside(p) && !n.p) { n.p = p.map(v => +v.toFixed(6)); keep(); } });
      } catch (e) { said.push(e.name === 'QuotaExceededError' ? 'This phone is out of space.' : e.message || 'A picture could not be added.'); }
    }
    navigator.storage?.persist?.(); x.changed(true); const lost = made.filter(n => !n.p).length;
    if (made.length === 1) { go('find/' + made[0].id, ['look', 'find', 'put'].includes(ui.view)); if (said.length || lost) toast(said[0] || (away ? 'It was taken outside this map, so it has no place here.' : 'It has no location yet. You can choose the place below.')); }
    else if (made.length) { Object.assign(ui, { from: 1, till: 12, sort: null }); if (ui.view === 'records') render(true); else go('records'); x.rise(true); toast(`${made.length} records added${lost ? `, ${lost} without a place on this map` : ''}${said.length ? '. ' + said[0] : ''}`); } else toast(said[0] || 'Nothing was added.');
  }
  /** The menu behind the plus. It opens the photo picker directly from the tap, as iPhones require. */
  function menu(more = {}) {
    const d = document.querySelector('#dialog'), it = [['cam', 'Photo', () => choose(true, f => addFiles(f, more))], ['pen', 'Note', () => act.addNote(more)], ...(inWalk() ? [] : [['link', 'Link', () => act.addLink(more)]]), ...(more.with?.q || inWalk() ? [] : [['ask', 'Question', () => act.addQuestion()]])];
    d.innerHTML = `<form role="dialog" aria-modal="true" aria-label="Add to the notebook"><i class="bar"></i><h2>${more.with?.q ? 'Add evidence' : 'Add to the notebook'}</h2><div class="adds">${it.map(([i, t], k) => `<button type="button" data-k="${k}">${ico(i, 27, 1.8)}<span>${t}</span></button>`).join('')}</div></form>`; x.show(d);
    d.style.bottom = ''; d.onclick = e => { const b = e.target.closest('[data-k]'); if (b || e.target === d) x.hide(d); if (b) it[b.dataset.k][2](); }; const key = e => { if (e.key === 'Escape') x.hide(d); }; addEventListener('keydown', key, { once: true });
  }
  const goodUrl = t => { try { const u = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t); return u.hostname.includes('.') ? u.href : null; } catch { return null; } };
  const wipe = async (n, how) => { data.notes = data.notes.filter(o => o !== n); if (n.photo) data.settings.trash = [...(data.settings.trash || []), n.photo.id]; await save('notes', 'settings'); x.changed(); how(); toast('Deleted', async () => { data.notes.push(n); if (n.photo) data.settings.trash = data.settings.trash.filter(i => i !== n.photo.id); await save('notes', 'settings'); x.changed(); render(); }); };
  const act = {
    add: () => menu(), sortBy: k => { ui.sort = ui.sort === k ? null : k; render(); }, year: () => { ui.from = 1; ui.till = 12; render(); },
    addPhoto: a => choose(!a, f => addFiles(f, a?.startsWith('guide:') ? (i => ({ with: { guide: i.id, topic: i.topic } }))(ITEMS.find(i => i.id === a.slice(6))) : a ? { into: a } : {})),
    addNote: async (more = {}) => { const { v, vals } = await ask({ title: 'Add a note', text: ui.me ? 'Saved with the date and your position.' : 'Saved with the date.', fields: [{ k: 'text', area: true, label: 'Note' }], buttons: [{ t: 'Save note', v: 1 }, { t: 'Cancel', v: 0 }] }); if (!v || !vals.text) return; const n = { id: uid(), text: vals.text, date: new Date().toISOString(), p: inside(ui.me) ? ui.me : null, ...more.with }; data.notes.push(n); await keep(); if (inWalk()) toast('Note saved'); else if (more.with?.q) render(); else go('find/' + n.id); },
    addLink: async (more = {}) => { const { v, vals } = await ask({ title: 'Add a link', text: 'Paste it, and write down the part that matters.', fields: [{ k: 'url', label: 'Link', type: 'url' }, { k: 'text', area: true, label: 'What does it say?' }, { k: 'by', label: 'Who says it (optional)' }], buttons: [{ t: 'Save link', v: 1 }, { t: 'Cancel', v: 0 }] }); if (!v) return; const u = goodUrl(vals.url); if (!u) return toast('That does not look like a link.'); const n = { id: uid(), text: vals.text, date: new Date().toISOString(), p: null, url: u, ...(vals.by && { by: vals.by }), ...more.with }; data.notes.push(n); await keep(); if (more.with?.q) render(); else go('find/' + n.id); },
    addQuestion: async () => { const { v, vals } = await ask({ title: 'Ask a question', text: 'Give it two possible answers. You can weigh what you find between them.', fields: [{ k: 'text', label: 'Question' }, { k: 'a', label: 'One answer', value: 'Yes' }, { k: 'b', label: 'The other answer', value: 'No' }], buttons: [{ t: 'Save question', v: 1 }, { t: 'Cancel', v: 0 }] }); if (!v || !vals.text) return; const q = { id: uid(), text: vals.text, a: { name: vals.a || 'Yes' }, b: { name: vals.b || 'No' }, sources: [], date: new Date().toISOString() }; data.questions.push(q); await keep('questions'); go('question/' + q.id); },
    addEvidence: id => menu({ with: { q: id } }),
    flip: async a => { const j = a.indexOf('|'), q = quest(a.slice(0, j)), k = a.slice(j + 1); await setSide(q, k, { a: 'b', b: 'a' }[sideOf(q, k)] || 'a'); },
    /** Every record with its readings, for a spreadsheet or a map program. */
    table: async () => { if (!maps) { load(); return toast('The maps are still loading. Try again in a moment.'); } const { head, line } = table; await share(`siebengebirge-records-${germanDay()}.csv`, [head, ...chrono(data.notes).reverse().map(n => line(n, siteOf(n.p), itemOf(n.guide)))].join('\r\n'), 'text/csv'); },
    saw: async a => { const [id, k] = a.split('|'), n = note(id), on = new Set(n.seen || []); if (!on.delete(+k)) on.add(+k); n.seen = [...on].sort(); await keep(); render(); },
    settle: async id => { const q = quest(id), { v } = await ask({ title: 'Which one is it?', text: q.text + (q.a.rock && q.hill ? ' The hill gets the color of its rock.' : ''), buttons: [{ t: q.a.name, v: 'a', cls: '' }, { t: q.b.name, v: 'b', cls: '' }, { t: 'Not yet', v: null }] }); if (!v) return; q.done = { side: v, date: new Date().toISOString() }; await keep('questions'); render(); },
    reopen: async id => { delete quest(id).done; await keep('questions'); render(); },
    delQuestion: async id => { const q = quest(id), i = data.questions.indexOf(q); data.questions.splice(i, 1); await keep('questions'); if (ui.view === 'question') back(); else render(); toast('Question deleted', async () => { data.questions.splice(i, 0, q); await keep('questions'); render(); }); },
    speaks: async a => { const [id, q, s] = a.split('|'), n = note(id); if (q) Object.assign(n, { q, side: s }); else { delete n.q; delete n.side; } await keep(); back(); },
    visit: u => window.open(u, '_blank', 'noopener'),
    words: async id => { const n = note(id), { v, vals } = await ask({ title: place(n), fields: [{ k: 'text', area: true, label: 'Your words', value: n.text }], buttons: [{ t: 'Save', v: 1 }, { t: 'Cancel', v: 0 }] }); if (v) { n.text = vals.text; await keep(); render(); } },
    topicOf: async a => { const [id, k] = a.split('|'), n = note(id); if (n.topic === k) delete n.topic; else n.topic = k; await keep(); render(); },
    whatIs: async a => { const [id, k] = a.split('|'), n = note(id), i = ITEMS.find(i => i.id === k); if (n.guide !== k) delete n.seen; if (i) { n.guide = k; n.topic = i.topic; } else delete n.guide; await keep(); back(); },
    seen: async id => { const i = ITEMS.find(i => i.id === id), n = { id: uid(), text: '', date: new Date().toISOString(), p: inside(ui.me) ? ui.me : null, guide: id, topic: i.topic }; data.notes.push(n); await keep(); go('find/' + n.id, true); },
    putMe: async id => { note(id).p = ui.me; await keep(); back(); }, putDone: id => { const next = data.notes.find(n => n.photo && !n.p && !n.away); if (next && next.id !== id && ui.view === 'put') return go('put/' + next.id, true); back(); },
    delFind: id => wipe(note(id), () => back()), compare: a => { const [id, o] = a.split('|'); ui.then[id] = o; render(); },
    closer: id => { const n = note(id); lookCloser(picture(n.photo.id), esc(n.text || place(n)), ico('x', 20, 2.6)); },
    cutOpen: id => { ui.at = null; go('section/' + id, ui.view === 'choose'); },
    again: async id => {
      const n = note(id), r = await retake(picture(n.photo.id), n.photo.w, n.photo.h, 'Repeat this photo', { x: ico('x', 20, 2.6) }); if (!r) return; n.spot ||= n.id; const more = { p: n.p, with: { spot: n.spot, ...(n.topic && { topic: n.topic }) } };
      if (r === 'pick') { await save('notes'); return choose(false, f => addFiles(f, more)); }
      try { const s = await shrink(r, r.width, r.height), pid = uid(); await putPhoto(pid, s.big, s.little); const m = { id: uid(), text: '', date: new Date().toISOString(), p: n.p, photo: { id: pid, w: s.w, h: s.h }, ...more.with }; data.notes.push(m); ui.then[m.id] = id; ui.move = 50; await keep(); go('find/' + m.id, true); } catch { toast('The photo could not be saved.'); }
    },
  };
  async function setSide(q, k, s) { if (k.startsWith('s:')) { q.sources[+k.slice(2)].side = s; await keep('questions'); } else { note(k).side = s; await keep(); } render(); }
  /** While placing a find, a tap on the map says where it was. */
  async function putAt(p) { const n = note(ui.arg); if (!n) return; if (!inside(p)) return toast('That is outside this map.'); n.p = p.map(v => +v.toFixed(6)); await keep(); render(); }

  // ---------- gestures inside the drawer
  function bind(body) {
    const rib = body.querySelector('#rib'); if (rib) {
      const at = e => { const r = rib.getBoundingClientRect(); return Math.max(1, Math.min(12, 1 + Math.floor((e.clientX - r.left) / r.width * 12))); }, set = (a, b) => { if (ui.from === a && ui.till === b) return; ui.from = a; ui.till = b; render(); };
      rib.onpointerdown = e => { rib.setPointerCapture(e.pointerId); rib.a = at(e); set(rib.a, rib.a); }; rib.onpointermove = e => { if (rib.a) { const n = at(e); set(Math.min(rib.a, n), Math.max(rib.a, n)); } }; rib.onpointerup = rib.onpointercancel = () => { rib.a = 0; };
      rib.onkeydown = e => { const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (s) { e.preventDefault(); const m = Math.max(1, Math.min(12, (ui.from === ui.till ? ui.from : s > 0 ? 0 : 13) + s)); set(m, m); } };
    }
    const sx = body.querySelector('#sx'); if (sx && drawn) {
      const d = drawn, r = sectionOf()?.r, hair = sx.querySelector('#hair'), show = () => { const X = d.X(ui.at), z = heightAt(d.f, ui.at); hair.firstChild.setAttribute('transform', `translate(${X},0)`); hair.lastChild.setAttribute('transform', `translate(${X},${d.Y(z)})`); const h = here(d), el = body.querySelector('#rd'); if (el.was !== h) el.innerHTML = el.was = h; if (r) x.setMap('cursor', [point(pointAt(r.pts, d.f.cum, ui.at))]); };
      const mv = e => { ui.at = d.at((e.clientX - sx.getBoundingClientRect().left) * d.w / sx.clientWidth); show(); }; show();
      sx.onpointerdown = e => { sx.setPointerCapture(e.pointerId); sx.from = [e.clientX, e.clientY, e.target.closest('[data-find]')?.dataset.find]; mv(e); }; sx.onpointermove = e => { if (sheet.classList.contains('dragging')) return; if (e.pointerType === 'mouse' || e.buttons) mv(e); };
      sx.onpointerup = e => { const [a, b, id] = sx.from || []; if (id && Math.hypot(e.clientX - a, e.clientY - b) < 7) go('find/' + id); };
    }
    if (ui.view === 'sources' && ui.arg && body.at !== ui.arg) { body.at = ui.arg; body.querySelector('#ref-' + ui.arg)?.scrollIntoView({ block: 'center' }); }
    const two = body.querySelector('#two'); if (two) {
      const mv = e => { const r = two.getBoundingClientRect(); ui.move = +Math.max(2, Math.min(98, (e.clientX - r.left) / r.width * 100)).toFixed(1); two.querySelector('.n').style.clipPath = `inset(0 0 0 ${ui.move}%)`; two.querySelector('.bar').style.left = ui.move + '%'; };
      two.onpointerdown = e => { two.on = true; two.setPointerCapture(e.pointerId); mv(e); }; two.onpointermove = e => two.on && mv(e); two.onpointerup = two.onpointercancel = () => { two.on = false; };
    }
  }

  // ---------- on a walk
  /** The row on the walk screen that says what to look for here, and a message the first time. */
  function lookOut(w) {
    if (!ui.me) return ''; const m = missingNear(ui.me, found(), monthOf(new Date()))[0], q = data.questions.find(q => !q.done && q.hill && dist(HILLS.find(h => h.id === q.hill).p, ui.me) < 500);
    const line = (act, arg, icon, a, b) => `<button class="row" data-act="${act}" data-arg="${arg}" style="min-height:52px;gap:12px;margin-top:8px">${icon}<span class="grow"><b style="font-weight:600">${a}</b> <span class="sub">${esc(b)}</span></span><span class="chev">${ico('chev', 18, 2.4)}</span></button>`;
    return `${m ? line('go', 'look/' + m.items[0].id, `<span style="color:${ROCK_COLOR[m.h.rock]}">${ico('search', 24)}</span>`, 'Look for', list(m.items.slice(0, 3).map(i => i.name.toLowerCase()))) : ''}${q ? line('go', 'question/' + q.id, '<span class="qm">?</span>', 'Open question', q.text) : ''}`;
  }
  function remind(w) { if (!ui.me) return; for (const m of missingNear(ui.me, found(), monthOf(new Date()))) { w.told ||= []; if (w.told.includes(m.h.id)) continue; w.told.push(m.h.id); toast(`${m.h.name}: look for ${list(m.items.slice(0, 2).map(i => i.name.toLowerCase()))}`); return; } }

  const lit = () => ui.view === 'look' ? hillsOf(itemOf(ui.arg) || {}).map(h => h.id) : ui.view === 'question' ? [quest(ui.arg)?.hill || { 'p-wolkenburg': 'wolkenburg', 'p-height': 'wolkenburg', oelberg: 'oelberg' }[ui.arg]].filter(Boolean) : [];
  return { views, act, pins, onMap, openStack, near, grid, ofWalk, bind, putAt, answers, lookOut, remind, menu, addFiles, lit, cutLine: () => ui.view === 'section' ? sectionOf()?.r : null, place: id => note(id)?.p, latest: () => chrono(data.notes).slice(0, 3), seed: number };
}
