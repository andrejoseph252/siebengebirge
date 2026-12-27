import test from 'node:test';
import assert from 'node:assert/strict';
import { zip, unzip } from '../js/zip.js';
import { exif } from '../js/photos.js';
import { stackUp } from '../js/pins.js';
import { nameOf, spots, missingNear, monthOf, inside, table } from '../js/finds.js';
import { GUIDE, ITEMS, belongs, plate } from '../js/guide.js';
import { HILLS } from '../js/content.js';
import fs from 'node:fs';
import { REFS, cite } from '../js/refs.js';
import { PROBLEMS } from '../js/problems.js';
import { GROUND } from '../js/ground.js';
import { utm, facing, readSite, verdict } from '../js/site.js';
import { measure, runs, shares, drawSection } from '../js/section.js';
import { KX, KY, cumulative } from '../js/geo.js';

const read = async f => new Uint8Array(await f());
test('a backup comes back as it went in, and damage is noticed', async () => {
  const pic = Uint8Array.from({ length: 70000 }, (_, i) => i * 7 % 251), b = await zip([['data.json', new TextEncoder().encode('{"ö":1}')], ['photos/a.jpg', pic]]), all = await unzip(b);
  assert.deepEqual([...all.keys()], ['data.json', 'photos/a.jpg']); assert.equal(new TextDecoder().decode(await read(all.get('data.json'))), '{"ö":1}'); assert.deepEqual(await read(all.get('photos/a.jpg')), pic);
  const u = new Uint8Array(await b.arrayBuffer()); u[5000] ^= 1; await assert.rejects(read((await unzip(new Blob([u]))).get('photos/a.jpg'))); await assert.rejects(unzip(b.slice(0, 60000))); await assert.rejects(unzip(new Blob(['hello'])));
});

/** The part of a photo file that holds time and place, in either byte order. */
function header(le, { off = '+02:00', west } = {}) {
  const v = new DataView(new ArrayBuffer(400)), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))), T = 20, e = (o, tag, type, n, val) => { v.setUint16(T + o, tag, le); v.setUint16(T + o + 2, type, le); v.setUint32(T + o + 4, n, le); if (typeof val === 'string') s(T + o + 8, val); else v.setUint32(T + o + 8, val, le); };
  s(14, 'Exif'); s(T, le ? 'II' : 'MM'); v.setUint16(T + 2, 42, le); v.setUint32(T + 4, 8, le); v.setUint16(T + 8, 2, le); e(10, 0x8769, 4, 1, 40); e(22, 0x8825, 4, 1, 70);
  v.setUint16(T + 40, 2, le); e(42, 0x9003, 2, 20, 200); e(54, 0x9011, 2, 7, 230); s(T + 200, '2026:04:10 12:40:05'); s(T + 230, off);
  v.setUint16(T + 70, 4, le); e(72, 1, 2, 2, 'N'); e(84, 2, 5, 3, 250); e(96, 3, 2, 2, west ? 'W' : 'E'); e(108, 4, 5, 3, 280);
  [[50, 1], [40, 1], [5500, 100], [7, 1], [14, 1], [5300, 100]].forEach(([a, b], i) => { const o = T + (i < 3 ? 250 : 256) + i * 8; v.setUint32(o, a, le); v.setUint32(o + 4, b, le); }); return v.buffer;
}
test('time and place are read from a photo', () => {
  for (const le of [true, false]) { const x = exif(header(le)); assert.deepEqual(x.time, { day: '2026-04-10', clock: '12:40', sec: 5, off: '+02:00' }); assert.ok(Math.abs(x.p[1] - 50.68194) < 1e-4 && Math.abs(x.p[0] - 7.24806) < 1e-4); }
  assert.ok(exif(header(true, { west: 1 })).p[0] < 0); assert.equal(exif(header(true, { off: '' })).time.off, null); assert.deepEqual(exif(new ArrayBuffer(50)), {}); assert.doesNotThrow(() => exif(header(true).slice(0, 90)));
});
test('close pins become one stack', () => { const g = stackUp([[0, 0], [10, 0], [100, 0]], p => p); assert.deepEqual(g.map(x => x.length), [2, 1]); });
test('places get a name, and photos of one spot belong together', () => {
  const o = HILLS.find(h => h.id === 'oelberg'); assert.equal(nameOf(o.p), 'Großer Ölberg'); assert.match(nameOf([o.p[0] + .009, o.p[1] - .004]), /^Near /); assert.equal(nameOf([7.35, 50.6]), 'Siebengebirge'); assert.ok(inside(o.p) && !inside([-74, 40.7]) && !inside(null));
  const s = spots([{ id: 'b', spot: 'a', date: '2026-06' }, { id: 'a', spot: 'a', date: '2026-03' }, { id: 'c', date: '2026-01' }]); assert.deepEqual(s.map(g => g.map(n => n.id)), [['a', 'b'], ['c']]);
  assert.equal(monthOf('2026-04-30T22:30:00Z'), 5); // already May in Germany
});
const J = f => JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url)));
test('the guide: every item is drawn, stands on a mapped rock and names its sources', () => {
  const ids = new Set(REFS.map(r => r.id)); assert.equal(new Set(ITEMS.map(i => i.id)).size, ITEMS.length);
  for (const i of ITEMS) { assert.match(plate(i.art, '#333'), /^<svg.*<\/svg>$/s); for (const r of i.refs || []) assert.ok(ids.has(r), r); for (const k of i.on || []) assert.ok(GROUND.rock.classes[k], k); assert.ok(i.wiki || i.refs?.length, i.id); }
  for (const g of GUIDE) if (g.cite) assert.ok(ids.has(g.cite));
  const p = HILLS.find(h => h.id === 'stenzelberg').p, names = (m, f = []) => missingNear(p, new Set(f), m).flatMap(g => g.items.map(i => i.id));
  assert.ok(names(4).includes('woodruff')); assert.ok(!names(12).includes('woodruff')); assert.ok(!names(4, ['woodruff']).includes('woodruff')); assert.ok(belongs(ITEMS.find(i => i.id === 'barley'), 'basalt'));
});
test('every number behind a statement leads to a source', () => {
  assert.match(cite('jung'), /sources\/jung/); for (const p of PROBLEMS) { assert.ok(!/undefined/.test(p.text + (p.cap || '') + p.now)); for (const [, , r] of p.says || []) assert.ok(REFS.some(q => q.id === r), r); }
  for (const f of ['notebook', 'problems']) for (const [, l] of fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8').matchAll(/cite\(('[^)]*')\)/g)) for (const id of l.match(/\w+/g)) assert.ok(REFS.some(r => r.id === id), id);
});
test('the numbers in the plant question follow from the sightings', () => {
  const { of, area } = J('sightings.json'), l = ITEMS.filter(i => i.topic === 'forest'), all = l.reduce((a, i) => a + of[i.id].near, 0);
  const hit = l.reduce((a, i) => a + i.on.reduce((b, k) => b + (of[i.id].rock[k] || 0), 0), 0), chance = l.reduce((a, i) => a + of[i.id].near * i.on.reduce((b, k) => b + area[k], 0), 0);
  assert.match(PROBLEMS[0].now, new RegExp(`Only ${hit} of the ${all} sightings`)); assert.ok(chance > 3 && chance < 4, chance); for (const i of l) assert.equal(of[i.id].m.reduce((a, b) => a + b), of[i.id].n);
});
test('coordinates, slope and rock of a spot', () => {
  const [e, n] = utm([7.2482, 50.6819]); assert.ok(Math.abs(e - 376242) < 2 && Math.abs(n - 5615915) < 2); assert.deepEqual(utm([9, 0]), [500000, 0]);
  const tilt = (a, b) => ([x, y]) => 200 + (x - 7) * KX * a + (y - 50) * KY * b; assert.equal(facing(tilt(0, .3), [7, 50]), 'South'); assert.equal(facing(tilt(-.3, 0), [7, 50]), 'East'); assert.equal(facing(tilt(0, .01), [7, 50]), 'Nearly level');
  const rock = J('rock.geojson').features, s = readSite(HILLS.find(h => h.id === 'petersberg').p, { dem: () => 336, rock, forest: J('forest.geojson').features }); assert.equal(s.rock, 'basalt');
  assert.equal(verdict('basalt', { rock: 'basalt', near: [] }), 'agrees'); assert.equal(verdict('basalt', { rock: 'tuff', near: ['basalt'] }), 'close'); assert.equal(verdict('latite', { rock: 'tuff', near: ['basalt'] }), 'differs'); assert.equal(verdict('latite', { rock: null, near: [] }), 'none');
});
test('a cross-section covers the whole walk once', () => {
  const pts = [HILLS.find(h => h.id === 'drachenfels').p, HILLS.find(h => h.id === 'oelberg').p], cum = cumulative(pts), f = { len: cum.at(-1), cum, z: [321, 200, 461] }, m = measure(pts, f, J('rock.geojson').features, []), r = runs(m, 'rock'), s = shares(m, 'rock');
  assert.equal(r[0].a, 0); assert.ok(Math.abs(r.at(-1).b - f.len) < 1e-6); for (let i = 1; i < r.length; i++) { assert.equal(r[i].a, r[i - 1].b); assert.notEqual(r[i].k, r[i - 1].k); } assert.ok(Math.abs(s.reduce((a, q) => a + q.share, 0) - 1) < 1e-9);
  const d = drawSection(m, { w: 402, marks: [{ no: 1, at: 0, id: 'a' }], hills: [{ name: 'Großer Ölberg', at: f.len, h: 461 }], colors: { rock: {}, forest: {} } }); assert.ok(d.ve > 1); assert.ok(!/NaN|undefined/.test(d.html));
});
