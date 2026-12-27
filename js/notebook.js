// The notebook: photos, notes, links and questions, and the four ways to look at them (map, walks, guide, questions).
import { HILLS } from './content.js';
import { dist, cumulative, nearestOnLine, pointAt } from './geo.js';
import { ROCK_COLOR } from './colors.js';
import { germanDay, moment } from './plan.js';
import { monthOf, inside, nameOf, spots, lean, missingNear } from './finds.js';
import { GUIDE, ITEMS, TOPICS, FIRST_QUESTION, inSeason, plate } from './guide.js';
import { thumb, picture, shrink, putPhoto, exif } from './photos.js';
import { lookCloser, retake } from './camera.js';
import { point } from './map.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], ROCKY = { trachyte: '#A97B28', basalt: '#343F56', latite: '#96456A' };
export function createNotebook(x) {
  const { data, save, ui, esc, ico, row, title, chips, km, day, clock, uid, ask, toast, go, back, render, facts, walkLine, nextIdea, inWalk } = x, sheet = document.querySelector('#sheet');
  Object.assign(ui, { nb: 'map', from: 1, till: 12, sort: null, slice: null, at: null, q: null, move: 50, then: {} });
  const note = id => data.notes.find(n => n.id === id), quest = id => data.questions.find(q => q.id === id), chrono = l => [...l].sort((a, b) => a.date < b.date ? 1 : -1);
  const when = n => { const d = new Date(n.date); return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin' })}, ${clock(d)}`; };
  const place = n => n.p ? nameOf(n.p) : n.url ? 'Link' : n.photo ? 'Photo' : 'Note', color = n => TOPICS[n.topic]?.[2] || '#5A675F';
  const found = () => new Set(data.notes.map(n => n.guide).filter(Boolean)), short = (t, n) => t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t, list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0] || '';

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
    if (view === 'notebook') return ui.nb === 'map' ? picks() : ui.nb === 'walks' ? cutOf()?.t ? ofWalk(cutOf().t).map(e => e.n) : [] : ui.nb === 'ask' ? data.notes.filter(n => n.q === asked()?.id) : [];
    if (view === 'put') return [note(arg)].filter(Boolean); // a clear map to tap on
    return ['find', 'pile', 'evidence', 'what'].includes(view) ? picks().concat(note(arg) && !picks().includes(note(arg)) ? note(arg) : []) : [];
  }
  const pins = l => spots(l.filter(n => inside(n.p))).map(g => { const n = g.at(-1); return { id: n.id, p: n.p, name: place(n), ask: n.q && !quest(n.q)?.done, again: g.length > 1 ? g.length : 0, key: (n.photo?.id || n.topic || '') + g.length + (n.q || ''), art: n.photo ? `<i style="${bg(n)}"></i>` : `<i class="paper" style="--c:${color(n)}">${ico('pen', 21, 2.1)}</i>` }; });
  function months() {
    const l = data.notes.filter(n => !ui.sort || n.topic === ui.sort), all = ui.from === 1 && ui.till === 12, now = picks(), lost = data.notes.filter(n => n.photo && !n.p && !n.away), n = now.length;
    const span = all ? '' : `, ${MONTHS[ui.from - 1]}${ui.from === ui.till ? '' : ` to ${MONTHS[ui.till - 1]}`}`;
    if (!data.notes.length) return `<div class="start"><div class="fan" aria-hidden="true">${['woodruff', 'columns', 'anemone'].map((a, i) => `<span>${plate(a, i === 1 ? ROCK_COLOR.basalt : '#2E7D3A')}</span>`).join('')}</div><h2>Your finds go on the map</h2><p>Add a photo from a walk. If it knows where it was taken, it lands there by itself.</p><button class="btn main" data-act="addPhoto">${ico('cam', 21)}Add photos</button></div>`;
    return `<div class="count"><h2>${n} find${n === 1 ? '' : 's'}${span}</h2>${all ? '' : '<button class="inline" data-act="year">All year</button>'}</div>
    <div class="rib hold${all ? ' all' : ''}" id="rib" role="slider" tabindex="0" aria-label="Months" aria-valuemin="1" aria-valuemax="12" aria-valuenow="${ui.from}" aria-valuetext="${all ? 'All year' : span.slice(2)}"><span class="win" style="left:${(ui.from - 1) / .12}%;width:${(ui.till - ui.from + 1) / .12}%"></span>${MONTHS.map((m, i) => `<div data-m="${m[0]}" class="${i + 1 < ui.from || i + 1 > ui.till ? 'off' : ''}">${chrono(l.filter(n => monthOf(n.date) === i + 1)).slice(0, 5).map(n => `<i style="${n.photo ? bg(n) : `background-color:${color(n)}`}"></i>`).join('')}</div>`).join('')}</div>
    <div class="seg topics" role="group" aria-label="Topic">${Object.entries(TOPICS).map(([k, [t, i, c]]) => `<button class="chip" style="--c:${c}" data-act="sortBy" data-arg="${k}" aria-pressed="${ui.sort === k}">${ico(i, 18, 2)}${t}</button>`).join('')}</div>
    ${lost.length ? `<div class="group" style="margin-bottom:12px">${row('go', 'put/' + lost[0].id, `<span class="tl mini" style="${bg(lost[0])}"></span>`, `${lost.length} photo${lost.length > 1 ? 's need' : ' needs'} a place`, 'Tap the map where it was')}</div>` : ''}${grid(chrono(now))}${n ? '' : '<p class="sub">Nothing here. Try other months or another topic.</p>'}`;
  }
  function openStack(g) { if (g.length === 1) return go('find/' + g[0].id, ui.view === 'find'); const pts = g.map(o => o.p), w = Math.max(...pts.map(p => Math.max(...pts.map(q => dist(p, q))))); if (w > 12 && x.map().getZoom() < 16.8) return x.zoomTo(pts); go('pile/' + g.map(o => o.id).join('.'), ui.view === 'pile' || ui.view === 'find'); }

  // ---------- a walk, cut open
  const S = .15;
  /** The walk in the cut: the chosen one, the latest, or the next idea while there is none. */
  function cutOf() { const all = chrono(data.tracks), t = all.find(t => t.id === ui.slice) || (ui.slice !== 'next' && all[0]); if (t) return { t, r: walkLine(t.id), key: t.id }; const r = nextIdea(); return r && { r, key: 'next' + r.id }; }
  let drawn = { key: '' };
  function cut(c) {
    const f = facts(c.r), w = sheet.clientWidth || 402, H = 168, finds = c.t ? ofWalk(c.t).filter(e => e.at != null) : [], key = [c.key, w, f.len, finds.map(e => e.n.id + e.at + (e.n.photo?.id || '')), HILLS.map(h => h.rock)].join(); if (drawn.key === key) return drawn;
    const pad = w / 2, W = 2 * pad + f.len * S, lo = Math.min(...f.z) - 12, hi = Math.max(Math.max(...f.z), lo + 230), X = m => pad + m * S, Y = z => 128 - (z - lo) / (hi - lo) * 74;
    const zat = m => { const i = Math.max(0, Math.min(f.z.length - 1, m / f.len * (f.z.length - 1))), j = Math.floor(i); return f.z[j] + ((f.z[j + 1] ?? f.z[j]) - f.z[j]) * (i - j); };
    const top = f.z.map((z, i) => `${X(f.d[i]).toFixed(1)},${Y(z).toFixed(1)}`).join('L'), ground = `M0,${Y(f.z[0]).toFixed(1)}L${top}L${W.toFixed(1)},${Y(f.z.at(-1)).toFixed(1)}V${H}H0Z`, hills = f.hills.map(h => ({ ...h, x: X(h.at), y: Y(zat(h.at)) }));
    const plug = h => { const r = Math.min(74, Math.max(40, (h.h - 150) * .22)), y = h.y; return `<path d="M${h.x - r},0H${h.x + r}V${y + 26}Q${h.x + r * .5},${y + 58} ${h.x + r * .42},${H}H${h.x - r * .42}Q${h.x - r * .5},${y + 58} ${h.x - r},${y + 26}Z" fill="url(#c-${h.rock || 'none'})"/>`; };
    let trees = '', r = 7; for (let q = 16; q < W - 8; q += 12) { r = r * 16807 % 2147483647; const m = (q - pad) / S, z = zat(m); if (m < 0 || m > f.len || z < 85 || r % 5 === 0 || hills.some(h => Math.abs(h.x - q) < 9)) continue; const h = 10 + r % 7, y = Y(z) + 1; trees += `<path d="M${q},${y.toFixed(1)}v-${h * .5}" stroke="#5B4A34" stroke-width="1.5"/><ellipse cx="${q}" cy="${(y - h * .75).toFixed(1)}" rx="${4 + r % 3}" ry="${h * .5}" fill="${['#5E9A48', '#4B8A3F', '#75AC52'][r % 3]}"/>`; }
    const named = []; for (const h of [...hills].sort((a, b) => b.h - a.h)) if (!named.some(o => Math.abs(o.x - h.x) < 80)) named.push(h);
    const names = named.map(h => `<text x="${h.x}" y="${Math.min(H - 21, h.y + 26)}" text-anchor="middle"><tspan>${esc(h.name)}</tspan><tspan x="${h.x}" dy="14" class="rk">${h.rock || 'rock not settled'}</tspan></text>`).join('');
    const photos = finds.sort((a, b) => a.at - b.at).map((e, i) => { const q = X(e.at), y = Y(zat(e.at)), t = Math.max(2, y - (i % 2 ? 66 : 80)), n = e.n; return `<g data-find="${n.id}"><path d="M${q},${t + 44}V${y}" stroke="#14201A" stroke-width="1.5" opacity=".5"/><circle cx="${q}" cy="${y}" r="3.5" fill="#14201A"/><rect x="${q - 24}" y="${t}" width="48" height="48" rx="14" fill="#fff" class="lift"/>${n.photo ? `<image href="${thumb(n.photo.id)}" x="${q - 21.5}" y="${t + 2.5}" width="43" height="43" clip-path="inset(0 round 11.500px)"/>` : `<g transform="translate(${q - 11},${t + 13})" color="${color(n)}">${ico('pen', 22, 2.1)}</g>`}</g>`; }).join('');
    const html = `<svg width="${W.toFixed(0)}" height="${H}" aria-hidden="true"><defs>
      <linearGradient id="c-soil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9B793"/><stop offset="1" stop-color="#A99670"/></linearGradient>
      <pattern id="c-basalt" width="13" height="60" patternUnits="userSpaceOnUse"><rect width="13" height="60" fill="#3E4A63"/><path d="M0,0V60 M0,22l6,3 7,-3 M0,52l6,3 7,-3" stroke="#6A7794" stroke-width="1.3" fill="none"/></pattern>
      <pattern id="c-trachyte" width="22" height="20" patternUnits="userSpaceOnUse"><rect width="22" height="20" fill="#9A7128"/><path d="M3,4l6,2-1,3-6,-2z M14,12l5,-2 1,3-5,2z" fill="#D2B06C"/><circle cx="15" cy="4" r="1.2" fill="#6E4F18"/><circle cx="6" cy="15" r="1.2" fill="#6E4F18"/></pattern>
      <pattern id="c-latite" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#96456A"/><path d="M4,3h4v2h-4z M12,11h4v2h-4z" fill="#C98BA6"/><circle cx="13" cy="4" r="1.3" fill="#6C2B48"/></pattern>
      <pattern id="c-none" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#6F6B5D"/><rect width="4" height="10" fill="#827E6F"/></pattern><clipPath id="c-gr"><path d="${ground}"/></clipPath></defs>
      <path d="${ground}" fill="url(#c-soil)"/><g clip-path="url(#c-gr)">${hills.map(plug).join('')}</g><path d="M0,${Y(f.z[0]).toFixed(1)}L${top}L${W.toFixed(1)},${Y(f.z.at(-1)).toFixed(1)}" fill="none" stroke="#3F7A3B" stroke-width="5" stroke-linejoin="round"/>${trees}${names}${photos}</svg>`;
    return drawn = { key, html, zat, f, finds, hills: f.hills, id: c.key };
  }
  /** The line below the cut: where you are, and what is there. */
  function here(d) {
    const m = Math.max(0, Math.min(d.f.len, ui.at)), n = d.finds.map(e => ({ e, d: Math.abs(e.at - m) })).sort((a, b) => a.d - b.d)[0], h = d.hills.map(h => ({ h, d: Math.abs(h.at - m) })).sort((a, b) => a.d - b.d)[0], spot = `${km(m)}, ${Math.round(d.zat(m))} m up`;
    if (n?.d < 200) return row('go', 'find/' + n.e.n.id, n.e.n.photo ? `<span class="tl mini" style="${bg(n.e.n)}"></span>` : `<span class="tile" style="background:color-mix(in srgb, ${color(n.e.n)} 16%, #fff);color:${color(n.e.n)}">${ico('pen', 22)}</span>`, short(n.e.n.text, 64) || place(n.e.n), spot);
    if (h?.d < 400) return row('go', 'place/' + h.h.id, `<span class="tile" style="background:${ROCKY[h.h.rock] || '#7E7A6B'};color:#fff">${ico('rock', 24, 1.8)}</span>`, h.h.name, `${h.h.rock ? h.h.rock[0].toUpperCase() + h.h.rock.slice(1) : 'Rock not settled yet'}, ${spot}`);
    return `<div class="row"><span class="tile" style="background:#E3EFE3;color:#2E7D3A">${ico('shoe', 22)}</span><span class="grow"><strong>On the way</strong><span class="s">${spot}</span></span></div>`;
  }
  function walks() {
    const c = cutOf(); if (!c) return '<p class="sub">Your walks will appear here.</p>'; const d = cut(c), f = d.f; ui.at ??= Math.min(...d.finds.map(e => e.at), d.hills[0]?.at ?? f.len / 2); const all = chrono(data.tracks);
    return `<div class="cut" id="cut" data-key="${esc(c.key)}"><div class="run" tabindex="0" aria-label="The walk as a cut through the hills. Scroll to move along it.">${d.html}</div><i class="play"></i></div><div class="group here">${here(d)}</div>
    <h2>${c.t ? esc(c.t.name) : 'Your next walk, cut open'}</h2><p class="sub">${c.t ? day(c.t.date) + ', ' : ''}${km(f.len)}, ${Math.round(f.up / 10) * 10} m climb${c.t ? '' : `. ${esc(c.r.name)}. After a walk, your photos stand along it.`}</p>
    ${all.length ? `<div class="seg" style="margin-top:14px">${[...all.slice(0, 12).map(t => [t.id, day(t.date)]), ['next', 'Next walk']].map(([k, t]) => `<button class="chip" data-act="sliceOf" data-arg="${k}" aria-pressed="${c.t ? k === c.t.id : k === 'next'}">${t}</button>`).join('')}</div>` : ''}
    <div class="btns small"><button class="btn" data-act="go" data-arg="${c.t ? 'track/' + c.t.id : 'route/' + c.r.id}">${ico('route', 18)}${c.t ? 'Open this walk' : 'Open this route'}</button></div><p class="fine">Heights and path are measured. The shapes below ground and the trees are a sketch.</p>`;
  }

  // ---------- the field guide
  const first = id => data.notes.find(n => n.guide === id && n.photo) || data.notes.find(n => n.guide === id), hillsOf = rock => HILLS.filter(h => h.rock === rock);
  function guide() {
    const got = found(), month = monthOf(new Date()), card = (i, c) => { const n = got.has(i.id) && first(i.id), now = !n && i.months && inSeason(i, month); return `<button class="pl${n ? ' got' : ''}" data-act="go" data-arg="${n ? 'find/' + n.id : 'look/' + i.id}"><span class="pic"${n?.photo ? ` style="${bg(n)}"` : ''}>${n?.photo ? '' : plate(i.art, c)}</span><b>${i.name}</b><span class="st">${n ? 'Found' : now ? 'In season now' : 'Still to find'}</span></button>`; };
    return `<div class="count"><h2>${got.size} of ${ITEMS.length} found</h2><span class="sub">Tap one to look for it</span></div>${GUIDE.map(g => { const c = ROCK_COLOR[g.rock] || '#2E7D3A'; return `<div class="ch" style="--c:${c}"><h2>${g.title}</h2><p>${g.text}</p><div class="pls">${g.items.map(i => card(i, c)).join('')}</div></div>`; }).join('')}
    <p class="fine">Plants by rock: ${link(FIRST_QUESTION.sources[0].url, 'Wald und Holz NRW')}. They follow the rock in general, so a single slope can differ. Pick nothing in the reserve.</p>`;
  }
  const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;

  // ---------- questions
  const asked = () => quest(ui.q) || data.questions.find(q => !q.done) || data.questions[0];
  const sideOf = (q, k) => k[0] === 's' && k[1] === ':' ? q.sources[+k.slice(2)]?.side : note(k)?.side;
  const evidence = q => [...chrono(data.notes.filter(n => n.q === q.id)).map(n => ({ k: n.id, t: n.text || place(n), s: n.url ? n.by || new URL(n.url).hostname.replace(/^www\./, '') : `${n.photo ? 'Your photo' : 'Your note'}, ${day(n.date)}`, n, url: n.url, side: n.side })), ...(q.sources || []).map((s, i) => ({ k: 's:' + i, t: s.text, s: s.by, url: s.url, side: s.side }))];
  const wall = (side, other) => { const r = side.rock, c = ROCKY[r] || (other ? '#5B3F7A' : '#0F6B45'); const p = { trachyte: ['26', '24', '<path d="M4,4l7,2-1,4-7,-2z M16,14l6,-2 1,4-6,2z" fill="#C89B49"/>'], basalt: ['20', '80', '<path d="M0,0V80 M0,30l10,4 10,-4 M0,70l10,4 10,-4" stroke="#4D5B78" stroke-width="2" fill="none"/>'], latite: ['20', '20', '<path d="M4,3h5v2h-5z M13,12h5v2h-5z" fill="#B66C8D"/>'] }[r]; return `<svg width="100%" height="100%" aria-hidden="true">${p ? `<defs><pattern id="w-${r}" width="${p[0]}" height="${p[1]}" patternUnits="userSpaceOnUse">${p[2]}</pattern></defs>` : ''}<rect width="100%" height="100%" fill="${c}"/>${p ? `<rect width="100%" height="100%" fill="url(#w-${r})"/>` : ''}</svg>`; };
  const tone = (q, s) => ROCKY[q[s].rock] || (s === 'a' ? '#0F6B45' : '#5B3F7A');
  function questions() {
    const q = asked(), more = data.questions.filter(o => o !== q), add = `<button class="btn" data-act="addQuestion">${ico('plus', 19, 2.4)}Ask a question</button>`; if (!q) return `<p class="sub">What would you like to find out about these hills? Collect what you see and read, and weigh it here.</p><div class="btns">${add}</div>`;
    const E = evidence(q), l = lean(E.map(e => e.side)), a = Math.max(-9, Math.min(9, l * 4.5)), n = s => E.filter(e => e.side === s).length, pan = (s, d) => `<div class="pan ${s}" data-side="${s}" style="transform:translateY(${(22 + d * a * 2.1).toFixed(1)}px) rotate(${a}deg)">${wall(q[s], d > 0)}<b>${esc(q[s].name)}</b>${q[s].sub ? `<span>${esc(q[s].sub)}</span>` : ''}<span class="n">${n(s) ? `${n(s)} for it` : 'Nothing yet'}</span></div>`;
    const loose = E.filter(e => !e.side).length, says = q.done ? `Settled on ${day(q.done.date)}: ${esc(q[q.done.side].name)}.` : loose ? `${loose} still to be placed. Drag the picture to a side.` : !E.length ? 'Add what you have seen or read.' : l === 0 ? 'Even so far. A clear find of your own would tip it.' : `Leaning towards ${esc(q[l < 0 ? 'a' : 'b'].name)}.`;
    return `<h2 class="qt">${esc(q.text)}</h2><div class="beam"><svg viewBox="0 28 402 172" aria-hidden="true"><g style="transform:rotate(${a}deg)" class="bm"><path d="M70,150H332" stroke="#14201A" stroke-width="7" stroke-linecap="round"/></g><path d="M201,150l26,46h-52z" fill="#14201A"/></svg>${pan('a', -1)}${pan('b', 1)}</div>
    <p class="${q.done ? 'note good' : 'sub'} says" role="status">${says}</p><div class="evs">${E.map(e => `<div class="ev" data-ev="${e.k}"><span class="grip hold" style="${e.n?.photo ? bg(e.n) : ''}">${e.n?.photo ? '' : ico(e.url ? 'doc' : 'pen', 22, 1.9)}</span><button class="grow" data-act="${e.n ? 'go' : 'visit'}" data-arg="${e.n ? 'find/' + e.n.id : esc(e.url)}"><strong>${esc(short(e.t, 90))}</strong><span class="s">${esc(e.s)}</span></button><button class="side${e.side ? '' : ' none'}" style="--c:${e.side ? tone(q, e.side) : ''}" data-act="flip" data-arg="${e.k}" aria-label="Change side">${e.side ? esc(short(q[e.side].name, 12)) : 'Side?'}</button></div>`).join('')}</div>
    <div class="btns small"><button class="btn" data-act="addEvidence" data-arg="${q.id}">${ico('plus', 19, 2.4)}Add evidence</button>${q.hill ? `<button class="btn main" data-act="walkTo" data-arg="${q.hill}">${ico('shoe', 19)}Go and look</button>` : ''}</div>
    <div class="btns small">${q.done ? `<button class="btn" data-act="reopen" data-arg="${q.id}">Open it again</button>` : `<button class="btn" data-act="settle" data-arg="${q.id}">${ico('check', 19, 2.6)}Settle it</button>`}<button class="btn warn" data-act="delQuestion" data-arg="${q.id}">${ico('trash', 18)}Delete</button></div>
    ${more.length ? `<h2>More questions</h2><div class="group">${more.map(o => row('askAbout', o.id, '<span class="qm">?</span>', o.text, o.done ? `Settled: ${o[o.done.side].name}` : `${evidence(o).length} piece${evidence(o).length === 1 ? '' : 's'} of evidence`)).join('')}</div>` : ''}<div class="btns">${add}</div>`;
  }
  /** Settled rock questions color the hill they are about. */
  function answers() { for (const h of HILLS) if (h.mine) { delete h.mine; delete h.rock; } for (const q of data.questions) { const h = HILLS.find(h => h.id === q.hill), r = q.done && q[q.done.side].rock; if (h && r && !h.rock) { h.rock = r; h.mine = true; } } }

  // ---------- screens
  const NB = [['map', 'Map'], ['walks', 'Walks'], ['guide', 'Guide'], ['ask', 'Questions']];
  const views = {
    notebook: () => ({ bar: 'tabs', head: `<div class="nbhead"><h1>Notebook</h1><button class="plus" data-act="add" aria-label="Add to the notebook"><i>${ico('plus', 21, 2.6)}</i></button></div><div class="pickbar" role="group">${NB.map(([k, t]) => `<button data-act="nb" data-arg="${k}" aria-pressed="${ui.nb === k}">${t}</button>`).join('')}</div>`, body: { map: months, walks, guide, ask: questions }[ui.nb]() }),
    find(id) {
      const n = note(id); if (!n) return views.notebook(); const g = n.spot ? spots(data.notes.filter(o => o.spot === n.spot && o.photo))[0] : [n], i = ITEMS.find(i => i.id === n.guide), q = quest(n.q), older = g.filter(o => o !== n), other = older.find(o => o.id === ui.then[id]) || older[0], pic = n.photo && picture(n.photo.id, render);
      const two = other && [other, n].sort((a, b) => a.date < b.date ? -1 : 1), ratio = n.photo && Math.max(.8, Math.min(1.6, n.photo.w / n.photo.h));
      return { tint: n.topic ? color(n) : undefined, head: title(esc(place(n)), when(n)), body: `${n.photo ? `<div class="ph${two ? ' two hold' : ''}" style="aspect-ratio:${ratio.toFixed(3)}" ${two ? 'id="two"' : `data-act="closer" data-arg="${id}" role="button" tabindex="0" aria-label="Look closer"`}>${two ? `<img src="${picture(two[0].photo.id, render)}" alt="${day(two[0].date)}"><img class="n" src="${picture(two[1].photo.id, render)}" alt="${day(two[1].date)}" style="clip-path:inset(0 0 0 ${ui.move}%)"><i class="bar" style="left:${ui.move}%"></i><span class="lab" style="left:12px">${day(two[0].date)}</span><span class="lab" style="right:12px">${day(two[1].date)}</span>` : `<img src="${pic}" alt="${esc(n.text || place(n))}">`}</div>` : ''}
      ${older.length > 1 ? `<div class="seg" style="margin-top:12px">${older.map(o => `<button class="chip" data-act="compare" data-arg="${id}|${o.id}" aria-pressed="${o === other}">${day(o.date)}</button>`).join('')}</div>` : ''}
      ${n.url ? `<p class="lk">${link(n.url, n.by || new URL(n.url).hostname.replace(/^www\./, ''))}</p>` : ''}<button class="words${n.text ? '' : ' none'}" data-act="words" data-arg="${id}">${n.text ? esc(n.text).replace(/\n/g, '<br>') : 'Add a few words'}</button>
      <div class="seg topics" role="group" aria-label="Topic">${Object.entries(TOPICS).map(([k, [t, ic, c]]) => `<button class="chip" style="--c:${c}" data-act="topicOf" data-arg="${id}|${k}" aria-pressed="${n.topic === k}">${ico(ic, 18, 2)}${t}</button>`).join('')}</div>
      <div class="group">${n.url ? '' : row('go', 'what/' + id, `<span class="tile">${ico('search', 21)}</span>`, i ? i.name : 'What is it?', i ? 'Found, in your guide' : 'Match it with the guide')}${n.url && !n.p ? '' : row('go', 'put/' + id, `<span class="tile">${ico('pinned', 21)}</span>`, n.p ? inside(n.p) ? nameOf(n.p) : 'Outside this map' : 'Choose the place', n.p ? 'Move it on the map' : n.away ? 'It was taken outside this map' : 'It has no location yet')}${data.questions.length ? row('go', 'evidence/' + id, '<span class="qm">?</span>', q ? q.text : 'Use it as evidence', q ? n.side ? `Speaks for ${q[n.side].name}` : 'Not on a side yet' : 'For one of your questions') : ''}</div>
      <div class="btns small">${two ? `<button class="btn" data-act="closer" data-arg="${id}">${ico('view', 19)}Look closer</button>` : ''}<button class="btn warn" data-act="delFind" data-arg="${id}">${ico('trash', 18)}Delete</button></div>`,
        bar: n.photo ? `<button class="btn main" data-act="again" data-arg="${id}">${ico('cam', 21)}Take it again</button>` : n.url ? `<button class="btn main" data-act="visit" data-arg="${esc(n.url)}">${ico('out', 19)}Open the link</button>` : `<button class="btn main" data-act="addPhoto" data-arg="${id}">${ico('cam', 21)}Add a photo</button>` };
    },
    pile: ids => { const l = ids.split('.').map(note).filter(Boolean); return { head: title(`${l.length} finds here`, l[0] ? esc(place(l[0])) : ''), body: grid(chrono(l)) }; },
    put(id) { const n = note(id); return n ? { head: title(n.p ? 'Tap the map to move it' : 'Tap the map where it was', n.p ? esc(nameOf(n.p)) : 'Zoom in first to be exact'), body: n.photo ? `<div class="ph" style="aspect-ratio:1.5"><img src="${picture(n.photo.id, render)}" alt=""></div>` : '', bar: `${ui.me && inside(ui.me) ? `<button class="btn" data-act="putMe" data-arg="${id}">${ico('loc', 19)}Where I am</button>` : ''}<button class="btn main" data-act="${n.p ? 'putDone' : 'back'}" data-arg="${id}">${n.p ? 'Done' : 'Later'}</button>` } : views.notebook(); },
    what: id => { const n = note(id); return n ? { head: title('What is it?', 'Choose the one it matches'), body: GUIDE.map((g, k) => { const c = ROCK_COLOR[g.rock] || '#2E7D3A'; return `<h2${k ? '' : ' class="first"'}>${g.title}</h2><div class="pls flat" style="--c:${c}">${g.items.map(i => `<button class="pl${n.guide === i.id ? ' on' : ''}" data-act="whatIs" data-arg="${id}|${i.id}" aria-pressed="${n.guide === i.id}"><span class="pic">${plate(i.art, c)}</span><b>${i.name}</b></button>`).join('')}</div>`; }).join('') + (n.guide ? `<div class="btns"><button class="btn" data-act="whatIs" data-arg="${id}|">None of these</button></div>` : '') } : views.notebook(); },
    evidence: id => { const n = note(id); return n ? { head: title('Use it as evidence', 'Which answer does it speak for?'), body: data.questions.map(q => `<div class="evq"><strong>${esc(q.text)}</strong><div class="btns small">${['a', 'b'].map(s => `<button class="btn${n.q === q.id && n.side === s ? ' picked' : ''}" style="--c:${tone(q, s)}" data-act="speaks" data-arg="${id}|${q.id}|${s}" aria-pressed="${n.q === q.id && n.side === s}">${esc(q[s].name)}</button>`).join('')}</div></div>`).join('') + (n.q ? `<div class="btns"><button class="btn" data-act="speaks" data-arg="${id}||">Not evidence</button></div>` : '') } : views.notebook(); },
    look(id) {
      const i = ITEMS.find(i => i.id === id); if (!i) return views.notebook(); const hs = i.rock ? hillsOf(i.rock) : [], c = ROCK_COLOR[i.rock] || '#2E7D3A', month = monthOf(new Date()), n = first(id);
      return { tint: c, head: title(i.name, i.months ? inSeason(i, month) ? 'In season now' : `Best from ${MONTHS[i.months[0] - 1]} to ${MONTHS[i.months.at(-1) - 1]}` : 'To be found all year'), body: `<div class="spec" style="--c:${c}"><span class="pic">${plate(i.art, c)}</span><p>${i.text}</p></div>
      ${hs.length ? `<h2>Where to look</h2><div class="group">${hs.map(h => row('go', 'place/' + h.id, x.pinIcon(h.rock), h.name, `${h.h} m${x.climbed().has(h.id) ? ', climbed' : ''}`)).join('')}</div>${i.topic === 'rock' ? '' : '<p class="note">Plants follow the rock in general, so a single slope can differ.</p>'}` : '<p class="note">Not tied to one hill. Early and quiet is best.</p>'}
      <div class="btns small"><button class="btn" data-act="seen" data-arg="${id}">${ico('check', 19, 2.6)}Seen it, no photo</button></div>${n ? `<div class="btns small"><button class="btn" data-act="go" data-arg="find/${n.id}">Show my find</button></div>` : ''}`,
        bar: `${hs.length ? `<button class="btn" data-act="walkTo" data-arg="${(hs.find(h => !x.climbed().has(h.id) && h.seven) || hs.find(h => !x.climbed().has(h.id)) || hs[0]).id}">${ico('shoe', 19)}Walk there</button>` : ''}<button class="btn main" data-act="addPhoto" data-arg="guide:${id}">${ico('cam', 21)}I found it</button>` };
    },
  };

  // ---------- adding
  const keep = async (...k) => { try { await save(...(k.length ? k : ['notes'])); navigator.storage?.persist?.(); } catch { toast('This phone could not save it. It may be out of space.'); } x.changed(); };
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
        if (e.p && !inside(e.p) && !n.p) { n.away = true; away++; } made.push(n); await save('notes');
        if (!n.p && fresh && !e.p) fix().then(p => { if (p && inside(p) && !n.p) { n.p = p.map(v => +v.toFixed(6)); keep(); } });
      } catch (e) { said.push(e.name === 'QuotaExceededError' ? 'This phone is out of space.' : e.message || 'A picture could not be added.'); }
    }
    navigator.storage?.persist?.(); x.changed(true); const lost = made.filter(n => !n.p).length;
    if (made.length === 1) { go('find/' + made[0].id, ['look', 'find', 'put'].includes(ui.view)); if (said.length || lost) toast(said[0] || (away ? 'It was taken outside this map, so it has no place here.' : 'It has no location yet. You can choose the place below.')); }
    else if (made.length) { Object.assign(ui, { nb: 'map', from: 1, till: 12, sort: null }); go('notebook'); x.rise(true); toast(`${made.length} photos added${lost ? `, ${lost} without a place on this map` : ''}${said.length ? '. ' + said[0] : ''}`); } else toast(said[0] || 'Nothing was added.');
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
    nb: k => { ui.nb = k; if (ui.view === 'notebook') render(true); else go('notebook'); x.top(); x.rise(k === 'map' || k === 'walks'); },
    add: () => menu(), sortBy: k => { ui.sort = ui.sort === k ? null : k; render(); }, year: () => { ui.from = 1; ui.till = 12; render(); },
    addPhoto: a => choose(!a, f => addFiles(f, a?.startsWith('guide:') ? (i => ({ with: { guide: i.id, topic: i.topic } }))(ITEMS.find(i => i.id === a.slice(6))) : a ? { into: a } : {})),
    addNote: async (more = {}) => { const { v, vals } = await ask({ title: 'Add a note', text: ui.me ? 'Saved with the date and your position.' : 'Saved with the date.', fields: [{ k: 'text', area: true, label: 'Note' }], buttons: [{ t: 'Save note', v: 1 }, { t: 'Cancel', v: 0 }] }); if (!v || !vals.text) return; const n = { id: uid(), text: vals.text, date: new Date().toISOString(), p: inside(ui.me) ? ui.me : null, ...more.with }; data.notes.push(n); await keep(); if (inWalk()) toast('Note saved'); else if (more.with?.q) render(); else go('find/' + n.id); },
    addLink: async (more = {}) => { const { v, vals } = await ask({ title: 'Add a link', text: 'Paste it, and write down the part that matters.', fields: [{ k: 'url', label: 'Link', type: 'url' }, { k: 'text', area: true, label: 'What does it say?' }, { k: 'by', label: 'Who says it (optional)' }], buttons: [{ t: 'Save link', v: 1 }, { t: 'Cancel', v: 0 }] }); if (!v) return; const u = goodUrl(vals.url); if (!u) return toast('That does not look like a link.'); const n = { id: uid(), text: vals.text, date: new Date().toISOString(), p: null, url: u, ...(vals.by && { by: vals.by }), ...more.with }; data.notes.push(n); await keep(); if (more.with?.q) render(); else go('find/' + n.id); },
    addQuestion: async () => { const { v, vals } = await ask({ title: 'Ask a question', text: 'Give it two possible answers. You can weigh what you find between them.', fields: [{ k: 'text', label: 'Question' }, { k: 'a', label: 'One answer', value: 'Yes' }, { k: 'b', label: 'The other answer', value: 'No' }], buttons: [{ t: 'Save question', v: 1 }, { t: 'Cancel', v: 0 }] }); if (!v || !vals.text) return; const q = { id: uid(), text: vals.text, a: { name: vals.a || 'Yes' }, b: { name: vals.b || 'No' }, sources: [], date: new Date().toISOString() }; data.questions.push(q); await keep('questions'); ui.q = q.id; act.nb('ask'); },
    addEvidence: id => menu({ with: { q: id } }), askAbout: id => { ui.q = id; render(true); x.top(); },
    flip: async k => { const q = asked(), next = { a: 'b', b: 'a' }[sideOf(q, k)] || 'a'; await setSide(q, k, next); },
    settle: async id => { const q = quest(id), { v } = await ask({ title: 'Which one is it?', text: q.text + (q.a.rock && q.hill ? ' The hill gets the color of its rock.' : ''), buttons: [{ t: q.a.name, v: 'a', cls: '' }, { t: q.b.name, v: 'b', cls: '' }, { t: 'Not yet', v: null }] }); if (!v) return; q.done = { side: v, date: new Date().toISOString() }; await keep('questions'); render(); },
    reopen: async id => { delete quest(id).done; await keep('questions'); render(); },
    delQuestion: async id => { const q = quest(id), i = data.questions.indexOf(q); data.questions.splice(i, 1); ui.q = null; await keep('questions'); render(true); x.top(); toast('Question deleted', async () => { data.questions.splice(i, 0, q); ui.q = id; await keep('questions'); render(); }); },
    speaks: async a => { const [id, q, s] = a.split('|'), n = note(id); if (q) Object.assign(n, { q, side: s }); else { delete n.q; delete n.side; } await keep(); back(); },
    visit: u => window.open(u, '_blank', 'noopener'),
    words: async id => { const n = note(id), { v, vals } = await ask({ title: place(n), fields: [{ k: 'text', area: true, label: 'Your words', value: n.text }], buttons: [{ t: 'Save', v: 1 }, { t: 'Cancel', v: 0 }] }); if (v) { n.text = vals.text; await keep(); render(); } },
    topicOf: async a => { const [id, k] = a.split('|'), n = note(id); if (n.topic === k) delete n.topic; else n.topic = k; await keep(); render(); },
    whatIs: async a => { const [id, k] = a.split('|'), n = note(id), i = ITEMS.find(i => i.id === k); if (i) { n.guide = k; n.topic = i.topic; } else delete n.guide; await keep(); back(); if (i) toast(`${i.name} is in your guide`); },
    seen: async id => { const i = ITEMS.find(i => i.id === id), n = { id: uid(), text: i.name, date: new Date().toISOString(), p: inside(ui.me) ? ui.me : null, guide: id, topic: i.topic }; data.notes.push(n); await keep(); go('find/' + n.id, true); },
    putMe: async id => { note(id).p = ui.me; await keep(); back(); }, putDone: id => { const next = data.notes.find(n => n.photo && !n.p && !n.away); if (next && next.id !== id && ui.view === 'put') return go('put/' + next.id, true); back(); },
    delFind: id => wipe(note(id), () => back()), compare: a => { const [id, o] = a.split('|'); ui.then[id] = o; render(); },
    closer: id => { const n = note(id); lookCloser(picture(n.photo.id), esc(n.text || place(n)), ico('x', 20, 2.6)); },
    sliceOf: k => { ui.slice = k; ui.at = null; render(true); }, cutOpen: id => { ui.slice = id; ui.at = null; act.nb('walks'); },
    again: async id => {
      const n = note(id), r = await retake(picture(n.photo.id), n.photo.w, n.photo.h, 'Take it again', { x: ico('x', 20, 2.6) }); if (!r) return; n.spot ||= n.id; const more = { p: n.p, with: { spot: n.spot, ...(n.topic && { topic: n.topic }) } };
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
    const cutEl = body.querySelector('#cut'); if (cutEl) {
      const run = cutEl.firstElementChild, d = drawn, r = cutOf()?.r, dot = () => { if (r) x.setMap('cursor', [point(pointAt(r.pts, d.f.cum, Math.max(0, Math.min(d.f.len, ui.at))))]); };
      if (run.key !== d.id) { run.key = d.id; run.scrollLeft = ui.at * S; } let was = null, f = 0;
      run.onscroll = () => { cancelAnimationFrame(f); f = requestAnimationFrame(() => { if (!run.isConnected) return; ui.at = Math.max(0, Math.min(d.f.len, run.scrollLeft / S)); dot(); const h = here(d); if (h !== was) { was = h; const g = body.querySelector('.here'); if (g) g.innerHTML = h; } }); }; dot();
      run.onclick = e => { const g = e.target.closest('[data-find]'); if (g) go('find/' + g.dataset.find); };
      // With a mouse, drag the cut or turn the wheel.
      run.onpointerdown = e => { if (e.pointerType === 'mouse') { run.g = { x: e.clientX, s: run.scrollLeft, on: false }; } }; run.onpointermove = e => { const g = run.g; if (!g || !(e.buttons & 1)) return; if (g.on ||= Math.abs(e.clientX - g.x) > 4) { run.setPointerCapture(e.pointerId); run.scrollLeft = g.s - (e.clientX - g.x); } }; run.onpointerup = () => { run.g = null; };
    }
    const two = body.querySelector('#two'); if (two) {
      const mv = e => { const r = two.getBoundingClientRect(); ui.move = +Math.max(2, Math.min(98, (e.clientX - r.left) / r.width * 100)).toFixed(1); two.querySelector('.n').style.clipPath = `inset(0 0 0 ${ui.move}%)`; two.querySelector('.bar').style.left = ui.move + '%'; };
      two.onpointerdown = e => { two.on = true; two.setPointerCapture(e.pointerId); mv(e); }; two.onpointermove = e => two.on && mv(e); two.onpointerup = two.onpointercancel = () => { two.on = false; };
    }
    for (const g of body.querySelectorAll('.grip')) {
      const el = g.parentElement, over = e => [...body.querySelectorAll('.pan')].find(p => { const r = p.getBoundingClientRect(); return e.clientX > r.left - 14 && e.clientX < r.right + 14 && e.clientY > r.top - 30 && e.clientY < r.bottom + 50; }); let s = null;
      const hot = p => body.querySelectorAll('.pan').forEach(q => q.classList.toggle('hot', q === p));
      g.onpointerdown = e => { s = [e.clientX, e.clientY]; g.setPointerCapture(e.pointerId); }; g.onpointermove = e => { if (!s) return; const a = e.clientX - s[0], b = e.clientY - s[1]; if (Math.hypot(a, b) > 5) el.classList.add('drag'); el.style.transform = `translate(${a}px,${b}px) scale(.9)`; hot(over(e)); };
      g.onpointerup = g.onpointercancel = e => { if (!s) return; const p = e.type === 'pointerup' && el.classList.contains('drag') && over(e), k = el.dataset.ev; s = null; el.classList.remove('drag'); el.style.transform = ''; hot(null); if (p) setSide(asked(), k, p.dataset.side); };
    }
  }

  // ---------- on a walk
  /** The row on the walk screen that says what to look for here, and a message the first time. */
  function lookOut(w) {
    if (!ui.me) return ''; const m = missingNear(ui.me, found(), monthOf(new Date()))[0], q = data.questions.find(q => !q.done && q.hill && dist(HILLS.find(h => h.id === q.hill).p, ui.me) < 500);
    const line = (act, arg, icon, a, b) => `<button class="row" data-act="${act}" data-arg="${arg}" style="min-height:52px;gap:12px;margin-top:8px">${icon}<span class="grow"><b style="font-weight:600">${a}</b> <span class="sub">${esc(b)}</span></span><span class="chev">${ico('chev', 18, 2.4)}</span></button>`;
    return `${m ? line('go', 'look/' + m.items[0].id, `<span style="color:${ROCK_COLOR[m.h.rock]}">${ico('search', 24)}</span>`, 'Look for', list(m.items.slice(0, 3).map(i => i.name.toLowerCase()))) : ''}${q ? line('askAbout2', q.id, '<span class="qm">?</span>', 'Open question', q.text) : ''}`;
  }
  act.askAbout2 = id => { ui.q = id; act.nb('ask'); };
  function remind(w) { if (!ui.me) return; for (const m of missingNear(ui.me, found(), monthOf(new Date()))) { w.told ||= []; if (w.told.includes(m.h.id)) continue; w.told.push(m.h.id); toast(`${m.h.name}: look for ${list(m.items.slice(0, 2).map(i => i.name.toLowerCase()))}`); return; } }

  return { views, act, pins, onMap, openStack, near, grid, ofWalk, bind, putAt, answers, lookOut, remind, menu, addFiles, cutLine: () => ui.nb === 'walks' ? cutOf()?.r : null, lit: () => ui.view === 'look' ? hillsOf(ITEMS.find(i => i.id === ui.arg)?.rock || '-').map(h => h.id) : ui.view === 'notebook' && ui.nb === 'ask' && asked()?.hill ? [asked().hill] : [], place: id => note(id)?.p, latest: () => chrono(data.notes).slice(0, 3), seed: () => { if (!data.settings.asked) { data.settings.asked = true; if (!quest('oelberg')) data.questions.push(structuredClone(FIRST_QUESTION)); return true; } } };
}
