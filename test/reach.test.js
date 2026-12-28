import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeDem, profile, walkingMinutes, dist } from '../js/geo.js';
import { buildNetwork, snap } from '../js/net.js';
import { HILLS } from '../js/content.js';
import { isPath, reachFrom, slopes, withStreets } from '../js/reach.js';

const file = f => readFileSync(new URL('../data/' + f, import.meta.url)), json = f => JSON.parse(file(f)), bin = file('dem.bin');
const dem = makeDem(json('dem.json'), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)), paths = json('paths.json'), stops = json('stops.json');
const net = buildNetwork(paths.lines, paths.ids), G = withStreets(net, json('streets.json')), stop = id => stops.stops.find(s => s.id === id).p;
const from = id => reachFrom(G, dem, [stop(id)], G.start(id)), hill = id => snap(G, HILLS.find(h => h.id === id).p, 180, isPath), koe = from('56401');

test('streets join the stops to the paths, and no path is lost', () => {
  assert.ok(G.part.every(p => p === G.main)); assert.ok(Math.abs(G.edges.filter(isPath).reduce((s, e) => s + e.len, 0) - net.total) < net.total * .002);
  const none = Object.keys(stops.net).filter(id => !G.start(id)); assert.ok(none.length <= 3, none.join());
  for (const id of ['56401', '56201', '68811']) assert.ok(dist(G.start(id).p, stop(id)) < 90, id);
});
test('uphill takes longer than downhill', () => {
  const s = slopes([[7, 50], [7.02, 50]], p => (p[0] - 7) * 10000); assert.ok(Math.abs(s.up(s.len) - 200) < 4); assert.ok(s.down(s.len) < 1);
  const t = koe.trip(hill('drachenfels')); assert.ok(t.there > t.back + 5); assert.ok(t.all > 80 && t.all < 130, t.all);
});
test('more time never reaches less, and all of it is reached in the end', () => {
  let was = 0; for (let m = 30; m <= koe.max + 1; m += 15) { const n = koe.metres(m); assert.ok(n >= was); was = n; }
  assert.equal(koe.metres(0), 0); assert.ok(Math.abs(was - net.total) < net.total * .002);
});
test('the walk is one unbroken line from the stop and back, and takes as long as its route page says', () => {
  const off = [];
  for (const id of ['drachenfels', 'petersberg', 'oelberg', 'loewenburg', 'lohrberg']) {
    const h = HILLS.find(h => h.id === id); if (!h) continue; const at = hill(id), t = koe.trip(at);
    for (const w of [koe.walk(at, 0), koe.walk(at, t.all * 1.3)]) {
      assert.ok(dist(w.pts[0], stop('56401')) < 1 && dist(w.pts.at(-1), stop('56401')) < 1); assert.ok(Math.min(...w.pts.map(p => dist(p, at.p))) < 2);
      const p = profile(w.pts, dem), m = walkingMinutes(p.len, p.up, p.down); off.push(w.min / m); assert.ok(Math.abs(w.min / m - 1) < .08, `${id} ${w.min} ${m}`); assert.ok(Math.abs(p.len - w.len) < 60, `${id} ${p.len} ${w.len}`);
    }
  }
  assert.ok(off.length >= 6);
});
test('with time to spare the way home is a different one, within the time', () => {
  const at = hill('drachenfels'), t = koe.trip(at), quick = koe.walk(at, t.all), long = koe.walk(at, t.all * 1.3); assert.ok(long.min <= t.all * 1.3); assert.ok(long.again < quick.again * .8);
});
test('closed paths are left out', () => {
  const at = hill('drachenfels'), id = G.edges[at.e].id, R = reachFrom(G, dem, [stop('56401')], G.start('56401'), new Set([id])); assert.equal(R.trip(at), null); assert.ok(R.metres(1e4) < koe.metres(1e4));
});
