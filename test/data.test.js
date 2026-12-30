import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { makeDem } from '../js/geo.js';
import { buildNetwork } from '../js/net.js';
import { HILLS, RANGE } from '../js/content.js';
import { ENDS, still, from, spot } from '../js/flight.js';
import { sunset } from '../js/sun.js';
const read = f => readFileSync(new URL('../data/' + f, import.meta.url));
test('the terrain grid lines up with the summits', () => {
  const b = read('dem.bin'), dem = makeDem(JSON.parse(read('dem.json')), b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  for (const h of HILLS) assert.ok(Math.abs(dem(h.p) - h.h) < 35, `${h.name}: ${dem(h.p)} against ${h.h}`);
  assert.equal(dem([7, 50]), null);
});
test('the permitted path network is one connected whole', () => {
  const net = buildNetwork(JSON.parse(read('paths.json')).lines, JSON.parse(read('paths.json')).ids), main = net.edges.filter(e => net.part[e.a] === net.main).reduce((s, e) => s + e.len, 0);
  assert.ok(net.total > 195000 && main / net.total > .99); assert.equal(new Set(net.edges.map(e => e.id)).size, net.edges.length);
});
test('the picture of the range names the seven hills, and no pin runs through a name', () => {
  assert.deepEqual(RANGE.map(h => h.id).sort(), HILLS.filter(h => h.seven).map(h => h.id).sort());
  for (const a of RANGE.filter(h => !h.row)) for (const b of RANGE.filter(h => h.row)) assert.ok(Math.abs(a.x - b.mid) > HILLS.find(h => h.id === b.id).name.length * 3.4, `${a.id} through ${b.id}`);
});
test('the flight to a hill starts exactly on the picture of the range, and can change its goal without a jump', () => {
  assert.deepEqual(Object.keys(ENDS).sort(), RANGE.map(h => h.id).sort());
  const at = id => { const h = HILLS.find(h => h.id === id); return spot(h.p, h.h); };
  for (const h of RANGE) { const q = still(at(h.id), 0, 0, 402); assert.ok(Math.hypot(q.sx - h.x, q.sy - h.y) < .2, `${h.id} at ${q.sx}, ${q.sy}`); }
  const a = at('oelberg'), b = at('drachenfels'), q = { ...still(a, 10, 300, 390), az: 80, tilt: 13, D: 6, f: 900 }, back = from(from(q, a, b), b, a);
  for (const k in q) assert.ok(Math.abs(q[k] - back[k]) < 1e-6, k);
  const c = from(still(a, 0, 0, 402), a, b), d = still(b, 0, 0, 402); for (const k in c) assert.ok(Math.abs(c[k] - d[k]) < 1e-6, k);
});
test('sunset on 26 December is about 16:30 in Bonn', () => assert.ok(Math.abs(sunset('2026-12-26') - Date.UTC(2026, 11, 26, 15, 30)) < 4 * 6e4));
test('no GPX or personal data is tracked in the repository', () => {
  const files = execSync('git ls-files', { cwd: new URL('..', import.meta.url), encoding: 'utf8' }).split('\n');
  assert.deepEqual(files.filter(f => /\.gpx$|backup.*\.(json|zip)$|\.(jpe?g|heic)$/i.test(f)), []);
});
test('sharpened paths keep the names that saved marks use', () => {
  const now = JSON.parse(read('paths.json')), old = buildNetwork(JSON.parse(readFileSync(new URL('../tools/traced_paths.json', import.meta.url))).lines);
  assert.deepEqual(now.ids, old.edges.map(e => e.id)); assert.equal(now.lines.length, now.ids.length);
});
