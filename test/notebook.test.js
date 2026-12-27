import test from 'node:test';
import assert from 'node:assert/strict';
import { zip, unzip } from '../js/zip.js';
import { exif } from '../js/photos.js';
import { stackUp } from '../js/pins.js';
import { nameOf, spots, lean, missingNear, monthOf, inside } from '../js/finds.js';
import { GUIDE, ITEMS, FIRST_QUESTION, plate } from '../js/guide.js';
import { ROCKS, HILLS } from '../js/content.js';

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
test('the balance and the guide', () => {
  assert.equal(lean(FIRST_QUESTION.sources.map(s => s.side)), 0); assert.equal(lean(['b', 'b', 'a', undefined]), 1); assert.equal(new Set(ITEMS.map(i => i.id)).size, ITEMS.length);
  for (const g of GUIDE) if (g.rock) { assert.ok(ROCKS[g.rock]); assert.ok(HILLS.some(h => h.rock === g.rock), g.rock); } for (const i of ITEMS) assert.match(plate(i.art, '#333'), /^<svg.*<\/svg>$/s);
  const p = HILLS.find(h => h.id === 'stenzelberg').p, names = (m, f = []) => missingNear(p, new Set(f), m)[0]?.items.map(i => i.id) || []; assert.ok(names(4).includes('woodruff')); assert.ok(!names(12).includes('woodruff')); assert.ok(!names(4, ['woodruff']).includes('woodruff')); assert.deepEqual(names(12), ['latite']);
});
