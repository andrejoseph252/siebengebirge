// Below the skyline: three ways to bring in inns, bars and views (?look=x, y, z). Sketch only.
// Places, kinds and rest days: Tourismus Siebengebirge's own list, 30 Dec 2026 (Zum Böllchen and Altes Fährhaus also on their own pages). Positions: Overture Maps, December 2026.
const B = (id, name, kind, where, shut, lon, lat) => ({ id, name, kind, where, shut, p: [lon, lat] });
export const BARS = [
  B('tubak', 'Im Tubak', 'Pub', 'Königswinter', 'Closed Sun', 7.19347, 50.67475),
  B('boellchen', 'Zum Böllchen', 'Wine tavern', 'Rhöndorf', 'Closed Sun and Mon', 7.21242, 50.6583),
  B('suelz', 'Gut Sülz', 'Wine garden', 'Oberdollendorf', 'Closed Mon and Tue', 7.19172, 50.6998),
  B('petersb', 'Biergarten Petersberg', 'Beer garden', 'Königswinter', 'April to September', 7.20642, 50.68678),
  B('faehr', 'Altes Fährhaus', 'Wine bar', 'Königswinter', 'Closed Tue and Wed', 7.19372, 50.67174),
  B('kabinett', 'Kabinett 1695', 'Wine bar', 'Königswinter', 'Closed Wed and Thu', 7.19491, 50.67192),
  B('jupp', 'Zum Küfer Jupp', 'Corner pub', 'Bad Honnef', 'Closed Sun and Tue', 7.22747, 50.64732),
  B('domstein', 'Weinhaus Domstein', 'Wine tavern', 'Rhöndorf', 'Closed Mon and Tue', 7.20725, 50.66186),
  B('licht', 'Weinhaus Lichtenberg', 'Wine tavern', 'Oberdollendorf', 'Closed Mon and Fri', 7.18896, 50.69851),
  B('muehle', 'Weinhaus Weinmühle', 'Wine tavern', 'Oberdollendorf', 'Closed Mon and Tue', 7.18799, 50.69841),
];
const VIEWS = [['geisberg-1', 'Geisberg', 'South to the Breiberg'], ['leyberg-1', 'Leyberg', 'North over the Rhine valley'], ['breiberg-1', 'Großer Breiberg', 'North over the range'], ['petersberg-1', 'Petersberg', 'Dawn over the Drachenfels'], ['drachenburg-3', 'Schloss Drachenburg', 'The Rhine from the tower']];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], G = '<path d="M7.500 3.500h9l-.6 5.200a3.930 3.930 0 0 1-7.800 0z M12 12.300V20 M8.500 20.200h7 M7.900 7h8.200"/>';
const BAR = '#9A2F5B', INN = '#A8571A', VIEW = '#7A4B9E';
export const barPins = ui => (ui.pick === 'bars' ? BARS : []).map(b => ({ id: b.id, p: b.p, name: b.name, about: true, many: 'places', key: 'b', art: `<i class="paper" style="--c:${BAR}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${G}</svg></i>` }));
export function more({ SKY, shade, HILLS, SPOTS, ico, esc, spotsOf, pics, traces, stops, dem, ui }) {
  const mark = (kind, z = 40) => { const c = kind === 'bar' ? BAR : kind === 'inn' ? INN : VIEW, d = kind === 'bar' ? `<svg width="${z * .55}" height="${z * .55}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${G}</svg>` : ico(kind === 'inn' ? 'cup' : 'view', z * .55, 1.9); return `<span class="mk" style="--c:${c};--z:${z}px">${d}</span>`; };
  const rest = s => s.shut?.length ? 'Closed ' + (s.shut.length > 2 ? `${DAYS[s.shut[0]]} to ${DAYS[s.shut.at(-1)]}` : s.shut.map(d => DAYS[d]).join(' and ')) : '';
  const inns = spotsOf('Inn'), views = spotsOf('Viewpoint'), sky = (names = true) => { const up = names ? 86 : 8, top = 33; return `<svg class="sky2" viewBox="0 0 402 ${up + (names ? 124 : 92)}" aria-hidden="true"><g transform="translate(0 ${up - top - (names ? 4 : 0)})">${SKY.layers.map(l => `<path d="${l.d}" fill="${shade(l.t)}"/>`).join('')}${names ? SKY.hills.map(h => `<path d="M${h.x},${h.y - 5}V${top}" stroke="currentColor"/><circle cx="${h.x}" cy="${h.y - 1}" r="3.500" fill="#fff" stroke="#14201A" stroke-width="1.500"/><text transform="translate(${h.x + 2} ${top - 5}) rotate(-38)">${esc(h.name)}</text>`).join('') : ''}</g></svg>`; };
  const line = (kind, name, sub, end = '') => `<button class="ln2">${mark(kind)}<span class="grow"><b>${esc(name)}</b><i>${esc(sub)}</i></span><em>${esc(end)}</em></button>`;
  const hd = (t, all, id = '') => `<div class="hd" ${id ? `id="${id}"` : ''}><h2>${t}</h2><button class="all">${all}</button></div>`;
  const rail = () => `<div class="rail vw" id="first">${VIEWS.map(([f, n, s]) => `<button class="pcard view"><img src="pics/${f}.webp" alt=""><span><b>${n}</b><i>${s}</i></span></button>`).join('')}</div>`;
  const rows = l => `<div class="quiet">${l.map(([t, s]) => `<button><b>${t}</b><span>${s}</span></button>`).join('')}</div>`;
  const learn = [['Sights', `${22} castles, chapels, old trees`], ['Rock and forest', 'How one shapes the other'], ['Traces in the ground', `${traces()} old quarries and roads`], ['Wildlife', 'Woodpeckers, bats'], ['Rules and signs', 'Where you may walk']];
  const head = '<div class="hd first"><h1>Explore</h1><span>From the northwest, stretched</span></div>';
  return {
    x: () => ({ bar: 'tabs', see: '#first', head, body: `${sky()}${hd('Views', `All ${views.length}`)}${rail()}
      ${hd('Inns on the way', `All ${inns.length}`)}<div class="lines">${['milch', 'oelinn', 'lhof'].map(id => inns.find(s => s.id === id)).map(s => line('inn', s.name, s.id === 'oelinn' ? 'On the summit' : s.id === 'milch' ? 'Between Drachenfels and Margarethenhöhe' : 'On the saddle below the Löwenburg', rest(s))).join('')}</div>
      ${hd('Bars and taverns', `All ${BARS.length}`)}<div class="lines">${BARS.slice(0, 4).map(b => line('bar', b.name, `${b.kind}, ${b.where}`, b.shut)).join('')}</div><div class="hd"><h2>Understand the area</h2></div>${rows(learn)}` }),
    y: () => {
      const all = [...inns.map(s => ({ k: 'inn', n: s.name, s: ['Inn', rest(s)].filter(Boolean).join(', ').replace(', Closed', ', closed'), p: s.p, f: pics().find(p => p.at === s.id)?.f })), ...BARS.map(b => ({ k: 'bar', n: b.name, s: `${b.kind}, ${b.shut.replace('Closed', 'closed')}`, p: b.p })), ...VIEWS.slice(0, 3).map(([f, n]) => { const h = HILLS.find(h => h.name === n) || SPOTS.find(s => s.name === n); return { k: 'view', n, s: 'Viewpoint', p: h.p, h: h.h, f }; }), ...SPOTS.filter(s => ['rabenlay', 'dreiseen'].includes(s.id)).map(s => ({ k: 'view', n: s.name, s: 'Viewpoint', p: s.p }))].map(o => ({ ...o, h: o.h || Math.round(dem(o.p) / 10) * 10 })).sort((a, b) => b.h - a.h);
      const cut = [['High up', 300, 1e9], ['Halfway', 100, 300], ['Down in the valley', 0, 100]];
      return { bar: 'tabs', see: '#third', head, body: `${sky()}<div class="ladder">${cut.map(([t, a, b]) => { const l = all.filter(o => o.h >= a && o.h < b); return `<h2>${t}${a === 300 ? '<span>Heights are rounded</span>' : ''}</h2>${l.map((o, i) => `<button class="lad" ${t === 'High up' && i === 1 ? 'id="third"' : ''}><time>${o.h}<small> m</small></time>${mark(o.k, 36)}<span class="grow"><b>${esc(o.n)}</b><i>${esc(o.s)}</i></span>${o.f ? `<img src="pics/${o.f}-s.webp" alt="">` : ''}</button>`).join('')}`; }).join('')}</div>` }; },
    z: () => { const k = ui.pick, w = [['views', 'Viewpoints', views.length], ['inns', 'Inns', inns.length], ['bars', 'Bars', BARS.length], ['sights', 'Sights', 22], ['stops', 'Stops', stops()], ['photos', 'Photos', pics().length]];
      return { bar: 'tabs', whole: true, head: k ? '' : head, body: `${k ? '' : sky()}<div class="words ${k ? 'on' : ''}">${w.map(([id, t, c]) => `<button data-act="pick" data-arg="${id}" aria-pressed="${id === k}"><b>${t}</b><span>${c}</span></button>`).join('')}</div>${k ? `<div class="rail tick">${BARS.map(b => `<button class="tk2">${mark('bar')}<span><b>${esc(b.name)}</b><i>${esc(b.kind)}, ${esc(b.where)}</i><i>${esc(b.shut)}</i></span></button>`).join('')}</div>` : `<p class="also">Also here: <u>Rock and forest</u>, <u>Traces</u>, <u>Wildlife</u>, <u>Rules</u></p>`}` }; },
  };
}
