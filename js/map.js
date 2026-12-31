import * as ml from '../vendor/maplibre-gl.mjs';
import { AREA, RESERVE, WIDE } from './geo.js';
import { PALETTE, ROCK_COLOR } from './colors.js';
import { HILLS, SPOTS, STARTS } from './content.js';
import { GROUND } from './ground.js';
import { about, tile } from './bare.js';
import { glow } from './glow.js';
import { grab, openTiles } from './tiles.js';
const HALTS = ['any', ['<', ['get', 'rank'], 1], ['>=', ['zoom'], 12.9]]; // from far away only the good places to start
const SPOT_SIZE = ['interpolate', ['linear'], ['zoom'], 12.9, .75, 15.5, 1];
ml.setWorkerUrl(new URL('../vendor/maplibre-gl-worker.mjs', import.meta.url).href);

export const H = { green: '#00713A', yellow: '#FFD93B' };
export const C = { ink: '#14201A', green: '#0F6B45', walked: '#E8431C', casing: '#2A6242', halo: '#F6FAEC', blue: '#1673E6' };
const D = new URL('../data/', import.meta.url).href;
const FONT = ['-apple-system', 'BlinkMacSystemFont', 'Inter', 'Helvetica Neue', 'sans-serif'], BOLD = ['semibold', ...['-apple-system', 'BlinkMacSystemFont', 'Inter', 'Helvetica Neue', 'sans-serif']] /* the first word sets the weight */;
const SEEN = ['interpolate', ['linear'], ['zoom'], 13.2, 1, 13.8, ['case', ['get', 'sel'], 0, 1]]; // close up, the open place is not covered by its own marker
const EMPTY = { type: 'FeatureCollection', features: [] };
export const line = (pts, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: pts } });
export const point = (p, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: p } });
const fc = features => ({ type: 'FeatureCollection', features });

function icon(size, draw) {
  const r = 3, c = document.createElement('canvas'); c.width = c.height = size * r; const x = c.getContext('2d'); x.scale(r, r); draw(x, size / 2);
  return [x.getImageData(0, 0, size * r, size * r), { pixelRatio: r }];
}
const pin = (done, col = C.green) => icon(24, (x, m) => {
  const disc = (r, f) => { x.beginPath(); x.arc(m, m, r, 0, 7); x.fillStyle = f; x.fill(); };
  disc(11, done ? '#fff' : col); disc(9.2, done ? col : '#fff');
  const s = 9; x.beginPath(); [[-.56, .38], [-.08, -.44], [.16, -.06], [.3, -.22], [.6, .38]].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](m + a * s, m + b * s)); x.closePath(); x.fillStyle = done ? '#fff' : col; x.fill();
});
// The German stop sign for buses, a green H on yellow.
const halt = big => icon(big ? 30 : 20, (x, m) => {
  const u = m / 10, disc = (r, f) => { x.beginPath(); x.arc(m, m, r * u, 0, 7); x.fillStyle = f; x.fill(); }; disc(9.6, '#fff'); disc(8.3, H.green); disc(6.7, H.yellow);
  x.strokeStyle = H.green; x.lineWidth = 1.7 * u; x.lineCap = 'butt'; const l = (a, b, c, d) => { x.beginPath(); x.moveTo(m + a * u, m + b * u); x.lineTo(m + c * u, m + d * u); x.stroke(); };
  l(-2.3, -3.6, -2.3, 3.6); l(2.3, -3.6, 2.3, 3.6); l(-2.3, 0, 2.3, 0);
});
// Small signs for things on the way: a white disc with a simple picture in the color of its kind.
const SIGN = {
  view: ['#7A4B9E', (l, x, m, u) => { x.beginPath(); x.moveTo(m, m + 4.4 * u); x.arc(m, m + 4.4 * u, 8.4 * u, -Math.PI * .8, -Math.PI * .2); x.closePath(); x.fill(); }],
  inn: ['#A8571A', (l, x, m, u) => { x.beginPath(); x.roundRect(m - 4 * u, m - 3.2 * u, 6 * u, 7 * u, 1.2 * u); x.fill(); l([2, -1.6], [4, -1.6], [4, 1.8], [2, 1.8]); }],
  bar: ['#9A2F5B', (l, x, m, u) => { x.beginPath(); x.moveTo(m - 3.4 * u, m - 4.6 * u); x.lineTo(m + 3.4 * u, m - 4.6 * u); x.bezierCurveTo(m + 3.4 * u, m + 1.6 * u, m - 3.4 * u, m + 1.6 * u, m - 3.4 * u, m - 4.6 * u); x.fill(); l([0, -1], [0, 4.4]); l([-2.4, 4.4], [2.4, 4.4]); }],
  ruin: ['#5B6470', (l, x, m, u) => { x.beginPath(); [[-4.4, 4], [-4.4, -3.6], [-2.6, -3.6], [-2.6, -2], [-.9, -2], [-.9, -3.6], [.9, -3.6], [.9, -2], [2.6, -2], [2.6, -3.6], [4.4, -3.6], [4.4, 4]].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](m + a * u, m + b * u)); x.fill(); }],
  water: ['#2178A8', (l, x, m, u) => { x.beginPath(); x.moveTo(m, m - 5 * u); x.bezierCurveTo(m + 5.4 * u, m + u, m + 3 * u, m + 4.6 * u, m, m + 4.6 * u); x.bezierCurveTo(m - 3 * u, m + 4.6 * u, m - 5.4 * u, m + u, m, m - 5 * u); x.fill(); }],
  toilet: ['#3B5F7E', (l, x, m, u) => { x.font = `700 ${7 * u}px -apple-system, Inter, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('WC', m, m + .4 * u); }],
  tree: ['#2E7D3A', (l, x, m, u) => { x.beginPath(); x.arc(m, m - 1.4 * u, 3.7 * u, 0, 7); x.fill(); l([0, 1], [0, 5]); }],
  rock: ['#6E5C46', (l, x, m, u) => { x.beginPath(); [[-4.8, 3.6], [-3, -1.6], [.4, -4], [3.6, -1.2], [4.8, 3.6]].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](m + a * u, m + b * u)); x.fill(); }],
};
const signIcon = ([col, draw]) => icon(18, (x, m) => { const u = m / 10; x.beginPath(); x.arc(m, m, 9.6 * u, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = u; x.strokeStyle = col; x.globalAlpha = .45; x.stroke(); x.globalAlpha = 1; x.fillStyle = col; x.lineWidth = 1.5 * u; draw((...p) => { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](m + a * u, m + b * u)); x.stroke(); }, x, m, u); });
// Places in the bare ground: a filled disc where the record gives the spot, a dashed ring where we matched it.
const TRACE = {
  quarry: SIGN.rock[1], castle: SIGN.ruin[1],
  way: (l, x, m, u) => { for (const a of [-2.1, 2.1]) { x.beginPath(); x.moveTo(m + (a - 1.4) * u, m + 4.6 * u); x.bezierCurveTo(m + (a - 1.4) * u, m + .6 * u, m + (a + 1.4) * u, m - .6 * u, m + (a + 1.4) * u, m - 4.6 * u); x.stroke(); } },
  lost: (l, x, m, u) => { x.beginPath(); [[-4.6, -.4], [0, -4.4], [4.6, -.4], [3.3, -.4], [3.3, 4], [-3.3, 4], [-3.3, -.4]].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](m + a * u, m + b * u)); x.fill(); },
};
const traceIcon = (k, spot) => icon(26, (x, m) => {
  const u = m / 11.5, col = GROUND.bare.classes[k][0], disc = (r, f) => { x.beginPath(); x.arc(m, m, r * u, 0, 7); x.fillStyle = f; x.fill(); };
  disc(11, '#fff'); if (spot) disc(9.6, col); else { x.beginPath(); x.arc(m, m, 9 * u, 0, 7); x.strokeStyle = col; x.lineWidth = 1.7 * u; x.setLineDash([3.2 * u, 1.51 * u]); x.stroke(); x.setLineDash([]); }
  x.fillStyle = x.strokeStyle = spot ? '#fff' : col; x.lineWidth = 1.6 * u; x.lineCap = 'round'; TRACE[k]((...p) => { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](m + a * u, m + b * u)); x.stroke(); }, x, m, u);
});
const vine = icon(10, (x) => { x.strokeStyle = 'rgba(122,75,158,.38)'; x.lineWidth = 1; for (const a of [2.5, 7.5]) { x.beginPath(); x.moveTo(a, 0); x.lineTo(a, 10); x.stroke(); } });
// Stations are where walks begin, so they get a sign of their own: a dark square with a tram or a train.
const station = (big, train) => icon(big ? 34 : 26, (x, m) => {
  const u = m / 10, box = (r, w, h, y, f) => { x.beginPath(); x.roundRect(m - w * u, m + (y - h) * u, 2 * w * u, 2 * h * u, r * u); x.fillStyle = f; x.fill(); }, l = (...p) => { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](m + a * u, m + b * u)); x.stroke(); };
  box(3.6, 9.7, 9.7, 0, '#fff'); box(2.7, 8.4, 8.4, 0, C.ink); x.strokeStyle = '#fff'; x.lineWidth = 1.1 * u; x.lineCap = 'round';
  if (train) { box(1.7, 3.7, 4.2, -.9, '#fff'); box(.6, 2.5, 1.4, -1.9, C.ink); l([-2.3, 4.3], [-3.7, 6.1]); l([2.3, 4.3], [3.7, 6.1]); }
  else { l([-2.2, -6.2], [2.2, -6.2]); l([0, -6.2], [0, -4]); box(1.5, 3.5, 4.1, .4, '#fff'); box(.6, 2.3, 1.5, -.7, C.ink); l([-4.4, 6.2], [4.4, 6.2]); }
  x.fillStyle = C.ink; for (const a of [-1.7, 1.7]) { x.beginPath(); x.arc(m + a * u, m + (train ? 1.6 : 2.8) * u, .75 * u, 0, 7); x.fill(); }
});
const arrow = col => icon(18, (x, m) => { const s = 6; x.beginPath(); [[1, 0], [-.8, -1], [-.35, 0], [-.8, 1]].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](m + a * s, m + b * s)); x.closePath(); x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = col; x.fill(); });
const cone = icon(96, (x, m) => { const g = x.createRadialGradient(m, m, 6, m, m, 46); g.addColorStop(0, 'rgba(22,115,230,.55)'); g.addColorStop(1, 'rgba(22,115,230,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(m, m); x.arc(m, m, 46, -Math.PI / 2 - .42, -Math.PI / 2 + .42); x.fill(); });

const W = (a, b, c) => ['interpolate', ['exponential', 1.5], ['zoom'], 11, a, 14, b, 17, c];
const NET = [W(1.5, 3.3, 9), W(.8, 2, 6.4)]; // the permitted paths and their edge
const SIDE = (a, b, c) => ['interpolate', ['exponential', 1.5], ['zoom'], 11, ['*', ['get', 'o'], a], 14, ['*', ['get', 'o'], b], 17, ['*', ['get', 'o'], c]]; // routes on the same path run side by side
const lyr = (id, source, paint, x = {}) => ({ id, source, type: 'line', layout: { 'line-cap': 'round', 'line-join': 'round', ...x.layout }, paint, ...(x.filter && { filter: x.filter }), ...(x.minzoom && { minzoom: x.minzoom }) });
const label = (id, source, field, size, color, x = {}) => ({ id, source, type: 'symbol', layout: { 'text-field': field, 'text-font': x.bold ? BOLD : FONT, 'text-size': size, 'text-max-width': 9, ...x.layout }, paint: { 'text-color': color, 'text-halo-color': C.halo, 'text-halo-width': 1.6, 'text-halo-blur': .6, ...x.paint }, ...(x.filter && { filter: x.filter }), ...(x.minzoom && { minzoom: x.minzoom }) });

/** The stations that show on the whole map, with short names. They stand in for the names of their towns. */
const MAIN = { 68811: 'Oberkassel', 56511: 'Oberdollendorf', 56401: 'Königswinter', 56201: 'Rhöndorf', 56111: 'Bad Honnef' };
const townFilter = stations => ['all', ['step', ['zoom'], ['==', ['get', 'k'], 1], 12, ['<', ['get', 'k'], 3], 13.2, true], !stations || ['!', ['in', ['get', 'n'], ['literal', Object.values(MAIN)]]]];
const image = (name, [w, s, e, n]) => ({ type: 'image', url: `${D}${name}.webp`, coordinates: [[w, n], [e, n], [e, s], [w, s]] });
/** Colors the ground by a class. Hidden until someone switches it on. */
const tones = k => ['match', ['get', 'k'], ...Object.entries(GROUND[k].classes).flatMap(([c, [col]]) => [c, col]), 'rgba(0,0,0,0)'];
const ground = k => ({ id: k, type: 'fill', source: k, layout: { visibility: 'none' }, paint: { 'fill-color': tones(k), 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13.5, .8, 16, .6], 'fill-antialias': false } });
const ROUTE_COLOR = ['match', ['get', 'k'], 'old', C.walked, 'done', C.walked, ['get', 'c']];
const style = {
  version: 8,
  sources: {
    'relief-wide': image('relief-wide', WIDE), relief: image('relief', AREA),
    land: { type: 'vector', tiles: ['land://{z}/{x}/{y}'], minzoom: 9, maxzoom: 14, bounds: WIDE }, // everything drawn from TILED, cut by tools/build_tiles.js
    ...Object.fromEntries(['net', 'all', 'badges', 'route', 'pick', 'places', 'hills', 'spots', 'me', 'stops', 'halts', 'stations', 'access', 'from', 'cursor', 'forest', 'here', 'traces', 'trace'].map(k => [k, { type: 'geojson', data: EMPTY }])),
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#F4F7E8' } },
    { id: 'relief-wide', type: 'raster', source: 'relief-wide', paint: { 'raster-fade-duration': 0 } },
    { id: 'relief', type: 'raster', source: 'relief', paint: { 'raster-fade-duration': 0 } },
    ground('forest'),
    { id: 'vine', type: 'fill', source: 'detail', filter: ['==', ['get', 'k'], 'vine'], minzoom: 13.4, paint: { 'fill-pattern': 'vine', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13.4, 0, 14.2, .8] } },
    lyr('wood', 'detail', { 'line-color': '#4E8A55', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 13.8, 0, 14.8, .55], 'line-width': W(.6, 1, 2) }, { filter: ['==', ['get', 'k'], 'wood'], minzoom: 13.8 }),
    lyr('contour-10', 'contours', { 'line-color': '#1F5A36', 'line-opacity': .16, 'line-width': .7 }, { filter: ['==', ['get', 'k'], 0], minzoom: 14.2 }),
    lyr('contour-20', 'contours', { 'line-color': '#1F5A36', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11, .12, 13, .34], 'line-width': .7 }, { filter: ['==', ['get', 'k'], 1], minzoom: 11.6 }),
    lyr('contour-100', 'contours', { 'line-color': '#1F5A36', 'line-opacity': .55, 'line-width': 1.1 }, { filter: ['==', ['get', 'k'], 2] }),
    { id: 'water', type: 'fill', source: 'water', filter: ['==', ['get', 'k'], 'a'], paint: { 'fill-color': '#A5D6E8', 'fill-outline-color': '#6FB2CC' } },
    { id: 'around-water', type: 'fill', source: 'around', filter: ['==', ['get', 'k'], 'a'], paint: { 'fill-color': '#A5D6E8' } },
    lyr('around-road', 'around', { 'line-color': ['match', ['get', 'k'], 1, '#F7E3AE', 9, '#A9B2AB', '#FBF3D6'], 'line-width': ['match', ['get', 'k'], 9, .8, 1.6] }, { filter: ['==', ['geometry-type'], 'LineString'] }),
    lyr('stream', 'water', { 'line-color': '#4FA3C4', 'line-width': W(.6, 1.4, 3) }, { filter: ['==', ['get', 'k'], 's'], minzoom: 11.5 }),
    lyr('cliff', 'detail', { 'line-color': '#6E5C46', 'line-opacity': .8, 'line-width': W(.6, 1, 2) }, { filter: ['==', ['get', 'k'], 'cliff'], minzoom: 13.6 }),
    lyr('cliff-teeth', 'detail', { 'line-color': '#6E5C46', 'line-opacity': .8, 'line-width': W(1, 3, 8), 'line-offset': W(.5, 1.5, 4), 'line-dasharray': [.3, .7] }, { filter: ['==', ['get', 'k'], 'cliff'], minzoom: 13.6, layout: { 'line-cap': 'butt' } }),
    { id: 'building', type: 'fill', source: 'detail', filter: ['==', ['get', 'k'], 'building'], minzoom: 13.8, paint: { 'fill-color': '#DDD5C5', 'fill-outline-color': '#BDB29C', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13.8, 0, 14.6, 1] } },
    lyr('rail', 'roads', { 'line-color': '#8D978F', 'line-width': 1, 'line-dasharray': [4, 2] }, { filter: ['==', ['get', 'k'], 9], minzoom: 12 }),
    lyr('road-minor', 'roads', { 'line-color': '#FFFFFF', 'line-opacity': .85, 'line-width': W(.3, 1.6, 7) }, { filter: ['==', ['get', 'k'], 4], minzoom: 13 }),
    lyr('road-case', 'roads', { 'line-color': '#B9BFA9', 'line-width': W(1.6, 4.4, 13) }, { filter: ['<', ['get', 'k'], 4] }),
    lyr('road', 'roads', { 'line-color': ['match', ['get', 'k'], 1, '#F7E3AE', 2, '#FBF3D6', '#FFFFFF'], 'line-width': W(.9, 3, 11) }, { filter: ['<', ['get', 'k'], 4] }),
    lyr('tracks', 'tracks', { 'line-color': '#5F7A60', 'line-opacity': .55, 'line-width': 1, 'line-dasharray': [2.5, 2] }, { minzoom: 13 }),
    { id: 'veil', type: 'fill', source: 'reserve', filter: ['==', ['get', 'k'], 'out'], paint: { 'fill-color': '#F8FAF1', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11, .42, 13, .26, 15, .1] } },
    lyr('reserve', 'reserve', { 'line-color': C.green, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11, .55, 14, .4], 'line-width': 1.4 }, { filter: ['==', ['get', 'k'], 'in'] }),
    lyr('rail-case', 'rail', { 'line-color': '#FFFFFF', 'line-opacity': .9, 'line-width': W(4.2, 5.6, 8.4) }),
    lyr('rail-train', 'rail', { 'line-color': '#7C877F', 'line-width': W(1.4, 2.2, 4), 'line-dasharray': [3, 1.6] }, { filter: ['==', ['get', 'k'], 'train'], layout: { 'line-cap': 'butt' } }),
    lyr('rail-tram', 'rail', { 'line-color': C.ink, 'line-width': W(2.2, 3, 5) }, { filter: ['==', ['get', 'k'], 'tram'] }),
    lyr('net-case', 'net', { 'line-color': C.casing, 'line-opacity': .66, 'line-width': NET[0] }, { filter: ['!=', ['get', 'w'], true] }),
    lyr('net', 'net', { 'line-color': ['case', ['get', 'c'], '#C9CDC4', '#FFFFFF'], 'line-width': NET[1] }, { filter: ['!=', ['get', 'w'], true] }),
    lyr('walked-case', 'net', { 'line-color': '#FFFFFF', 'line-width': W(4.4, 6.4, 13) }, { filter: ['==', ['get', 'w'], true] }),
    lyr('walked', 'net', { 'line-color': C.walked, 'line-width': W(2.6, 3.6, 8) }, { filter: ['==', ['get', 'w'], true] }),
    // The routes of the Routes tab. The lines behind the leading ones have their own layers, so that all of them can be shown and hidden without being built again.
    ...[['-thin', true, W(1.8, 3.4, 7), W(1, 2, 4)], ['', false, W(4.2, 6.2, 10), W(2.4, 3.6, 6)]].flatMap(([x, thin, wide, w]) => [
      lyr('all-case' + x, 'all', { 'line-color': '#FFFFFF', 'line-opacity': 0, 'line-width': wide, 'line-offset': SIDE(2.6, 4, 6) }, { filter: ['==', ['get', 'thin'], thin] }),
      lyr('all' + x, 'all', { 'line-color': ['get', 'c'], 'line-opacity': 0, 'line-width': w, 'line-offset': SIDE(2.6, 4, 6) }, { filter: ['==', ['get', 'thin'], thin] })]),
    lyr('pick', 'pick', { 'line-color': C.blue, 'line-opacity': .5, 'line-width': W(7, 10, 18) }),
    lyr('access-case', 'access', { 'line-color': '#FFFFFF', 'line-width': W(4.6, 7, 12) }),
    lyr('access', 'access', { 'line-color': C.ink, 'line-width': W(2.2, 3.2, 5.5), 'line-dasharray': [.1, 1.9] }),
    lyr('route-case', 'route', { 'line-color': '#FFFFFF', 'line-width': W(6, 9, 15) }),
    lyr('route', 'route', { 'line-color': ROUTE_COLOR, 'line-width': W(3.6, 5.6, 10) }),
    { id: 'arrows', type: 'symbol', source: 'route', layout: { 'symbol-placement': 'line', 'symbol-spacing': 90, 'icon-image': ['match', ['get', 'k'], 'new', ['concat', 'arrow-', ['get', 'c']], 'arrow-old'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 11, .6, 14, 1] } },
    lyr('trace-case', 'trace', { 'line-color': '#FFFFFF', 'line-opacity': .85, 'line-width': 5 }),
    ...[true, false].map(spot => lyr(spot ? 'trace-spot' : 'trace-match', 'trace', { 'line-color': ['get', 'c'], 'line-width': 2.4, ...(!spot && { 'line-dasharray': [2.4, 2] }) }, { filter: ['==', ['get', 'spot'], spot], layout: { 'line-cap': spot ? 'round' : 'butt' } })),
    label('contour-label', 'contours', ['to-string', ['get', 'e']], 10.5, '#184E2E', { filter: ['==', ['get', 'k'], 2], minzoom: 13, layout: { 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-padding': 12 }, paint: { 'text-halo-color': '#DCEBC0' } }),
    label('stream-label', 'water', ['get', 'n'], 11, '#2B7396', { filter: ['all', ['==', ['get', 'k'], 's'], ['!=', ['get', 'n'], '']], minzoom: 13.5, layout: { 'symbol-placement': 'line', 'symbol-spacing': 500, 'text-letter-spacing': .06 } }),
    label('town-around', 'around', ['get', 'n'], 12, '#7A857D', { filter: ['has', 'n'], layout: { 'symbol-sort-key': 60 } }),
    label('town', 'towns', ['step', ['zoom'], ['get', 'n'], 14.2, ['case', ['==', ['get', 'n'], 'Margarethenhöhe'], '', ['get', 'n']]], ['match', ['get', 'k'], 1, 13, 12], '#5A675F', { filter: townFilter(true), layout: { 'symbol-sort-key': ['+', 50, ['get', 'k']] } }),
    { id: 'stops', type: 'circle', source: 'stops', paint: { 'circle-radius': 6, 'circle-color': C.ink, 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } },
    { id: 'bench', type: 'circle', source: 'places', filter: ['==', ['get', 'k'], 'bench'], minzoom: 15.2, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 15.2, 1.8, 17, 3.6], 'circle-color': '#8A5A2B', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.2 } },
    label('places', 'places', ['step', ['zoom'], '', 14.6, ['get', 'n']], 11.5, '#3F5146', { filter: ['!=', ['get', 'k'], 'bench'], minzoom: 13.8, layout: { 'text-offset': [0, .95], 'text-anchor': 'top', 'icon-image': ['concat', 'p-', ['get', 'k']], 'icon-size': ['interpolate', ['linear'], ['zoom'], 13.8, .75, 15.5, 1], 'icon-padding': 0, 'text-optional': true, 'symbol-sort-key': ['+', 41, ['case', ['==', ['get', 'n'], ''], 1, 0]] } }),
    { ...label('spots', 'spots', ['get', 'name'], 11.5, '#3F5146', { minzoom: 12.9, layout: { 'text-field': ['step', ['zoom'], '', 13.5, ['get', 'name']], 'text-offset': [0, .95], 'text-anchor': 'top', 'icon-image': ['concat', 'p-', ['get', 'k']], 'icon-size': SPOT_SIZE, 'icon-padding': 0, 'text-optional': true, 'symbol-sort-key': 40 } }) },
    label('halts', 'halts', ['step', ['zoom'], ['case', ['<', ['get', 'rank'], 0], ['get', 'n'], ''], 14.2, ['get', 'n']], 11.5, '#1E5A3A', { minzoom: 11.9, filter: HALTS, layout: { 'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 12, .62, 13, .7, 15, 1], 'text-offset': [0, .9], 'text-anchor': 'top', 'text-optional': true, 'icon-padding': 0, 'symbol-sort-key': ['get', 'rank'] } }),
    ...[false, true].map(minor => label(minor ? 'hills-minor' : 'hills', 'hills', ['format', ['get', 'name'], {}, ' ', {}, ['get', 'h'], { 'text-color': '#3F5146', 'text-font': ['literal', FONT] }], ['interpolate', ['linear'], ['zoom'], 11, 11.5, 14, 14], C.ink, {
      bold: true, filter: ['==', ['get', 'minor'], minor], minzoom: minor ? 12.7 : undefined,
      layout: { 'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 10.8, ['case', ['get', 'sel'], 1.2, .74], 12.6, ['case', ['get', 'sel'], 1.4, minor ? .8 : 1]], 'icon-allow-overlap': !minor, 'icon-ignore-placement': false, 'text-optional': true, 'text-variable-anchor-offset': ['match', ['get', 'id'], 'wolkenburg', ['literal', ['left', [.95, 0], 'bottom', [0, -.95]]], 'nonnenstromberg', ['literal', ['left', [.95, 0], 'top', [0, .95]]], ['literal', ['top', [0, .95], 'bottom', [0, -.95], 'left', [.95, 0], 'right', [-.95, 0]]]], 'text-justify': 'auto', 'text-max-width': 20, 'symbol-sort-key': ['get', 'rank'] },
    })),
    label('traces', 'traces', ['step', ['zoom'], ['case', ['get', 'sel'], ['get', 'name'], ''], 13.6, ['get', 'name']], 12, C.ink, { layout: { visibility: 'none', 'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 11, ['case', ['get', 'sel'], .9, .56], 13, ['case', ['get', 'sel'], 1.1, .8], 15, ['case', ['get', 'sel'], 1.2, 1]], 'icon-allow-overlap': true, 'icon-padding': 0, 'text-optional': true, 'text-variable-anchor-offset': ['literal', ['top', [0, 1.15], 'bottom', [0, -1.15], 'left', [1.15, 0], 'right', [-1.15, 0]]], 'text-justify': 'auto', 'text-max-width': 10, 'symbol-sort-key': ['case', ['get', 'sel'], -2, -1] }, paint: { 'icon-opacity': SEEN, 'text-opacity': SEEN } }),
    // The big stations always show. The other tram stops join in once there is room.
    ...[true, false].map(main => label(main ? 'stations' : 'stations-minor', 'stations', ['step', ['zoom'], ['case', ['any', ['get', 'main'], ['get', 'sel']], ['get', 's'], ''], 13, ['get', 'n']], ['interpolate', ['linear'], ['zoom'], 11, 12, 14, 13.5], C.ink, {
      bold: true, filter: ['==', ['get', 'main'], main], minzoom: main ? undefined : 12.1,
      layout: { 'icon-image': ['concat', ['get', 'icon'], ['case', ['get', 'sel'], '-big', '']], 'icon-size': ['interpolate', ['linear'], ['zoom'], 10.5, main ? .74 : .6, 13, main ? 1 : .78, 15, 1.1], 'icon-allow-overlap': true, 'icon-ignore-placement': false, 'text-optional': true, 'text-variable-anchor-offset': ['literal', ['right', [-1.15, 0], 'left', [1.15, 0], 'top', [0, 1.1], 'bottom', [0, -1.1]]], 'text-justify': 'auto', 'text-max-width': 12, 'symbol-sort-key': ['get', 'rank'] },
    })),
    label('from', 'from', ['get', 'n'], 13, C.ink, { bold: true, layout: { 'icon-image': ['get', 'icon'], 'icon-allow-overlap': true, 'symbol-sort-key': ['get', 'rank'], 'text-optional': true, 'text-variable-anchor-offset': ['literal', ['top', [0, 1.25], 'bottom', [0, -1.25], 'left', [1.25, 0], 'right', [-1.25, 0]]], 'text-justify': 'auto' } }),
    { id: 'badges', type: 'circle', source: 'badges', paint: { 'circle-color': ['get', 'c'], 'circle-radius': ['case', ['==', ['get', 'no'], ''], 5, ['>', ['length', ['get', 'no']], 2], 11.5, 9.5], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } },
    { ...label('badge-no', 'badges', ['get', 'no'], 11.5, '#fff', { bold: true, layout: { 'text-allow-overlap': true, 'text-padding': 7 } }), paint: { 'text-color': '#fff' } },
    label('badge-name', 'badges', ['get', 'n'], 12, C.ink, { bold: true, layout: { 'text-variable-anchor-offset': ['literal', ['top', [0, .8], 'bottom', [0, -.8], 'left', [.8, 0], 'right', [-.8, 0]]], 'text-justify': 'auto', 'text-max-width': 11, 'text-padding': 4 } }),
    { id: 'here', type: 'circle', source: 'here', paint: { 'circle-radius': 7, 'circle-color': ['get', 'c'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } },
    { id: 'cursor', type: 'circle', source: 'cursor', paint: { 'circle-radius': 6, 'circle-color': C.ink, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } },
    { id: 'cone', type: 'symbol', source: 'me', filter: ['has', 'a'], layout: { 'icon-image': 'cone', 'icon-rotate': ['get', 'a'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true } },
    { id: 'me', type: 'circle', source: 'me', paint: { 'circle-radius': 9, 'circle-color': C.blue, 'circle-stroke-color': '#fff', 'circle-stroke-width': 3.5 } },
  ],
};
const TILED = new Set(['around', 'contours', 'water', 'roads', 'tracks', 'reserve', 'towns', 'rail', 'detail']);
style.layers.forEach(l => { if (l.minzoom === undefined) delete l.minzoom; if (TILED.has(l.source)) { l['source-layer'] = l.source; l.source = 'land'; } });
/** Pictures of the ground that only take up memory once someone asks for them. */
const LATER = {
  rock: { 'raster-fade-duration': 0, 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 13.5, .84, 16, .6] }, // its borders are blended, see tools/build_ground.py
  shade: { 'raster-fade-duration': 0, 'raster-opacity': .78 },
};
/** The two files of tiles: one for the overview, one for a closer look. Each is fetched once and stays in memory. */
const packs = {}, pack = k => packs[k] ||= grab(`data/${k}.tiles`).then(r => { if (!r.ok) throw new Error(k); return r.arrayBuffer(); }).then(openTiles).catch(e => { delete packs[k]; throw e; });
const FAR = 11; // the last zoom in far.tiles
ml.addProtocol('land', async ({ url }) => { const id = url.slice(7); return { data: (await pack(parseInt(id) > FAR ? 'near' : 'far')).tile(id) }; });
ml.addProtocol('bare', async ({ url }) => ({ data: await tile(url.slice(7)) }));
pack('far').catch(() => {}); // on its way while the map gets ready

const SPOT_SIGN = { Inn: 'inn', Bar: 'bar', Viewpoint: 'view', Ruin: 'ruin', Building: 'ruin', Spring: 'water', Tree: 'tree', Rock: 'rock', Valley: 'tree', Water: 'water', Chapel: 'ruin', Landmark: 'ruin' };
/** pad is the room to leave around the reserve in the first view. */
export async function createMap(el, pad) {
  const map = new ml.Map({ container: el, style, bounds: RESERVE, fitBoundsOptions: { padding: pad }, minZoom: 9.6, maxZoom: 17.5, maxBounds: [[WIDE[0], WIDE[1]], [WIDE[2], WIDE[3]]], attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, fadeDuration: 120 });
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
  const add = (n, i) => map.addImage(n, ...i);
  await new Promise(ok => map.once('style.load', ok));
  add('hill', pin(false)); add('hill-done', pin(true)); for (const c of [C.green, ...PALETTE]) add('arrow-' + c, arrow(c)); for (const [k, c] of Object.entries(ROCK_COLOR)) add('hill-' + k, pin(true, c)); for (const n of ['old', C.walked]) add('arrow-' + n, arrow(C.walked)); add('cone', cone); for (const big of [false, true]) { const k = big ? '-big' : ''; add('halt' + k, halt(big)); add('train' + k, station(big, true)); add('tram' + k, station(big, false)); }
  for (const [k, v] of Object.entries(SIGN)) add('p-' + k, signIcon(v)); add('vine', vine); for (const k of Object.keys(TRACE)) for (const s of ['spot', 'match']) add(`t-${k}-${s}`, traceIcon(k, s === 'spot'));
  // What a closer look needs comes in once the overview stands.
  const closer = () => { pack('near').catch(() => {}); fetch(`${D}places.geojson`).then(r => r.json()).then(j => { const own = SPOTS.map(s => s.p); j.features = j.features.filter(f => f.properties.k === 'bench' || !own.some(p => Math.hypot((p[0] - f.geometry.coordinates[0]) * 70550, (p[1] - f.geometry.coordinates[1]) * 111230) < 60)); map.getSource('places').setData(j); }).catch(() => addEventListener('online', closer, { once: true })); };
  map.once('idle', closer); addEventListener('online', () => map.refreshTiles('land')); // tiles that could not be fetched get another try
  // The spot a finger points at on a height profile. It lies above the photos, and moves without waiting for the map.
  const dot = document.createElement('i'); dot.className = 'spot'; dot.hidden = true; map.getCanvasContainer().append(dot); let at = null;
  const place = () => { if (at) { const { x, y } = map.project(at); dot.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } }; map.on('move', place); map.on('resize', place);
  const loaded = new Set(), last = {}; let gone;
  /** Screens hand over all they show every time. Only what has changed goes to the map, because everything else would be cut and placed again for nothing. */
  const set = (id, f) => { const now = JSON.stringify(f); if (last[id] === now || !f.length && last[id] === undefined) return; last[id] = now; map.getSource(id).setData(fc(f)); };
  return {
    map, set, first: pack('far').catch(() => {}),
    /** Sun and shade over the whole map (js/light.js), or nothing. */
    sun(f) {
      if (!f) { if (map.getLayer('sun')) map.setLayoutProperty('sun', 'visibility', 'none'); return; }
      const c = this.sunny ||= document.createElement('canvas'); if (c.width !== f.w || c.height !== f.h) { c.width = f.w; c.height = f.h; } c.getContext('2d').putImageData(new ImageData(f.px, f.w, f.h), 0, 0);
      if (!map.getSource('sun')) { const [w, s, e, n] = f.box; map.addSource('sun', { type: 'canvas', canvas: c, animate: false, coordinates: [[w, n], [e, n], [e, s], [w, s]] }); map.addLayer({ id: 'sun', type: 'raster', source: 'sun', paint: { 'raster-fade-duration': 0 } }, 'contour-10'); }
      else { map.setLayoutProperty('sun', 'visibility', 'visible'); const q = map.getSource('sun'); q.play(); q.pause(); map.triggerRepaint(); }
    },
    /** Light up the paths within reach (js/glow.js), or put the light out. Then time and dusk, in minutes, say how far it goes and from where it is dark; calm lets a walk stand out against it. */
    glow(lines) { if (!lines) { this.lit?.lines(null); return; } if (!this.lit) { this.lit = glow(); map.addLayer(this.lit, 'pick'); } this.lit.lines(lines); },
    glowTo(state) { if (this.lit) { Object.assign(this.lit.state, state); map.triggerRepaint(); } },
    spot(p) { at = p; dot.hidden = !p; place(); },
    /** A short way goes straight there, in step with the drawer. A long one rises on the way, to show where it leads. */
    fit(b, pad, opt = {}) {
      const o = { padding: pad, maxZoom: 15, duration: 700, ...opt }, to = map.cameraForBounds(b, o), near = to && Math.abs(to.zoom - map.getZoom()) < 1 && map.getBounds().contains(to.center);
      map.fitBounds(b, near ? { ...o, linear: true, duration: Math.min(o.duration, 480), easing: t => 1 - (1 - t) ** 3 } : o);
    },
    hills(done, sel, rocks) { set('hills', HILLS.map((h, i) => point(h.p, { id: h.id, name: h.name, h: String(h.h), minor: !h.seven, icon: rocks ? (h.rock ? 'hill-' + h.rock : 'hill') : done.has(h.id) ? 'hill-done' : 'hill', sel: h.id === sel || !!sel?.includes?.(h.id) && Array.isArray(sel), rank: i }))); },
    spots() { set('spots', SPOTS.map(s => point(s.p, { id: s.id, name: s.name, k: SPOT_SIGN[s.kind], kind: s.kind }))); },
    /** The places in the bare ground, and a circle around the one that is open. */
    traces(all, sel) {
      set('traces', all.map(t => point(t.p, { id: t.id, name: t.name, icon: `t-${t.k}-${t.s}`, sel: t.id === sel }))); const t = all.find(t => t.id === sel), n = 72;
      set('trace', t ? [line(Array.from({ length: n + 1 }, (_, i) => [t.p[0] + t.r / 70550 * Math.cos(i / n * 2 * Math.PI), t.p[1] + t.r / 111230 * Math.sin(i / n * 2 * Math.PI)]), { c: GROUND.bare.classes[t.k][0], spot: t.s === 'spot' })] : []);
    },
    halts(all, sel) {
      set('stations', all.filter(s => s.m !== 'bus').map(s => point(s.p, { id: s.id, n: s.n, s: MAIN[s.id] || s.n, main: s.id in MAIN, sel: s.id === sel, icon: s.m, rank: s.id === sel ? -1 : s.id in MAIN ? 0 : 1 })));
      set('halts', all.filter(s => s.m === 'bus').map(s => point(s.p, { id: s.id, n: s.n, icon: 'halt' + (s.id === sel ? '-big' : ''), rank: s.id === sel ? -1 : STARTS.includes(s.id) ? 0 : 2 })));
    },
    /** Bring out what the open list is about, also from far away. */
    focus(k, kinds) { if (k === this.kind) return; this.kind = k; map.setLayerZoomRange('spots', kinds ? 0 : 12.9, 24); map.setLayoutProperty('spots', 'icon-size', kinds ? 1.15 : SPOT_SIZE); map.setLayoutProperty('spots', 'icon-allow-overlap', !!kinds); map.setFilter('spots', kinds ? ['in', ['get', 'kind'], ['literal', kinds]] : null); map.moveLayer('spots', kinds ? undefined : 'halts'); map.setLayerZoomRange('halts', k === 'stops' ? 0 : 11.9, 24); map.setFilter('halts', k === 'stops' ? null : HALTS); }, // what was asked for lies on top
    show(id, on) { map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); if (id === 'stations') map.setFilter('town', townFilter(on)); },
    /** Color the ground by forest or rock, or show it bare. The data is only fetched when it is first asked for. */
    async ground(on) {
      const see = (id, v) => map.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none'), bare = on === 'bare', land = on === 'forest' || on === 'rock'; this.on = on;
      if (bare && !map.getLayer('bare')) {
        try { const b = await about(); if (!map.getLayer('bare')) { map.addSource('bare', { type: 'raster', tiles: ['bare://{z}/{x}/{y}'], tileSize: 512, minzoom: b.min, maxzoom: b.max, bounds: b.bounds }); map.addLayer({ id: 'bare', type: 'raster', source: 'bare', paint: { 'raster-fade-duration': 160 } }, 'vine'); } } catch { return false; }
        if (this.on !== on) return true; // something else was chosen in the meantime
      }
      if (land && !map.getLayer('shade')) for (const [k, paint] of Object.entries(LATER)) { map.addSource(k, image(k, AREA)); map.addLayer({ id: k, type: 'raster', source: k, layout: { visibility: 'none' }, paint }, 'vine'); }
      for (const k of Object.keys(GROUND)) if (map.getLayer(k)) see(k, k === on); if (map.getLayer('shade')) see('shade', land); for (const k of ['wood', 'vine']) see(k, !land && !bare); for (const k of ['cliff', 'cliff-teeth', 'veil']) see(k, !bare); see('traces', bare); for (const k of ['hills', 'hills-minor']) map.setPaintProperty(k, 'icon-opacity', bare ? 0 : 1); // only their names
      // Thin paths, so that they do not cover the ground they run on.
      map.setPaintProperty('net-case', 'line-width', bare ? W(1.3, 2.4, 4.4) : NET[0]); map.setPaintProperty('net', 'line-width', bare ? W(.7, 1.4, 2.8) : NET[1]);
      if (on === 'forest' && !loaded.has(on)) { loaded.add(on); try { const u = `${D}${on}.geojson`, r = await fetch(u); if (!r.ok) throw 0; await r.arrayBuffer(); map.getSource(on).setData(u); /* read by the map's worker, so the screen stays smooth */ } catch { loaded.delete(on); return false; } }
      return true;
    },
    /** Show or hide the routes of the Routes tab. They fade, and stay ready while hidden. A few on their own are drawn a little wider. */
    routes(on, few, pick) {
      if (on) { map.setPaintProperty('all-thin', 'line-width', pick ? W(2, 2.8, 4.6) : W(1, 2, 4)); map.setPaintProperty('all-case-thin', 'line-width', pick ? W(3.6, 5, 8) : W(1.8, 3.4, 7)); }
      if (on) { map.setPaintProperty('all', 'line-width', few ? W(2.6, 3.8, 6) : W(2.4, 3.6, 6)); map.setPaintProperty('all-case', 'line-width', few ? W(4.6, 6.6, 10) : W(4.2, 6.2, 10)); }
      for (const [l, o] of [['all', 1], ['all-case', .95], ['all-thin', pick ? .6 : .5], ['all-case-thin', pick ? .8 : .5]]) map.setPaintProperty(l, 'line-opacity', on ? o : 0);
    },
    /** A route appears and disappears softly. Its line is only removed once it has faded. */
    fade(on) {
      const all = { 'route-case': 'line-opacity', route: 'line-opacity', arrows: 'icon-opacity', stops: 'circle-opacity', access: 'line-opacity', 'access-case': 'line-opacity', from: 'icon-opacity' }; clearTimeout(gone);
      for (const [id, k] of Object.entries(all)) { if (on) { map.setPaintProperty(id, k + '-transition', { duration: 0 }); map.setPaintProperty(id, k, 0); } }
      requestAnimationFrame(() => { for (const [id, k] of Object.entries(all)) { map.setPaintProperty(id, k + '-transition', { duration: on ? 420 : 200 }); map.setPaintProperty(id, k, on ? 1 : 0); } });
      if (!on) gone = setTimeout(() => { set('route', []); set('stops', []); set('access', []); set('from', []); }, 260);
    },
    hit(e, layers, r = 14) { const { x, y } = e.point; return map.queryRenderedFeatures([[x - r, y - r], [x + r, y + r]], { layers }); },
  };
}
