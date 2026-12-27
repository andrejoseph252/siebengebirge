import { existsSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cumulative } from '../js/geo.js';
import { GROUND, LIMITS } from '../js/ground.js';
import { readRock } from '../js/near.js';
import { slopes, stretches, unpack } from '../js/steep.js';
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));
const inside = (p, rings) => rings.reduce((on, r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; }, false);
const at = (g, p) => g.features.find(f => inside(p, f.geometry.coordinates))?.properties.k;
test('a steady climb of 20 m on 100 m is 20% all the way', () => {
  const z = Array.from({ length: 11 }, (_, i) => i * 2); assert.ok(slopes(z).every(s => Math.abs(s - 20) < 1e-9));
  assert.deepEqual(stretches(z, LIMITS).map(s => [s.k, s.a, s.b]), [[2, 0, 100]]); assert.deepEqual(stretches(z.toReversed(), LIMITS).map(s => s.k), [2]);
});
test('unknown heights and very short paths do not break it', () => {
  assert.equal(stretches([NaN, NaN, NaN], LIMITS)[0].k, -1); assert.equal(stretches([100, 101], LIMITS).length, 1); assert.deepEqual(unpack([1000, 5, -10]), [100, 100.5, 99.5]);
});
test('every path and drawn route has heights every 10 m', () => {
  const h = read('heights.json'), P = read('paths.json'), L = read('route-lines.json'), n = l => Math.max(1, Math.round(cumulative(l).at(-1) / 10)) + 1;
  P.lines.forEach((l, i) => assert.ok(Math.abs(h.paths[P.ids[i]].length - n(l)) <= 1, P.ids[i])); for (const [id, l] of Object.entries(L)) assert.ok(Math.abs(h.routes[id].length - n(l)) <= 1, id);
  for (const d of [...Object.values(h.paths), ...Object.values(h.routes)]) assert.ok(unpack(d).every(z => z > 40 && z < 465));
});
test('the rock map agrees with the studies of the main hills, and every class has a color', () => {
  const g = read('rock.geojson'); for (const f of g.features) assert.ok(GROUND.rock.classes[f.properties.k]);
  for (const [p, k] of [[[7.21023, 50.66518], 'trachyte'], [[7.24869, 50.67195], 'trachyte'], [[7.21392, 50.66858], 'latite'], [[7.22687, 50.69115], 'latite'], [[7.20794, 50.68606], 'basalt'], [[7.22048, 50.69866], 'basalt'], [[7.24817, 50.68207], 'basalt']]) assert.equal(at(g, p), k);
});
test('close to a border the rock map names both sides, well inside a rock only one', () => {
  const sq = (k, w, e) => ({ properties: { k }, geometry: { coordinates: [[[w, 50.6], [e, 50.6], [e, 50.7], [w, 50.7], [w, 50.6]]] } }), f = [sq('basalt', 7.1, 7.2), sq('tuff', 7.2, 7.3)], m = 1 / 70550;
  const at = x => readRock(f, [x, 50.65]); assert.deepEqual(at(7.2 - 40 * m).near, ['basalt', 'tuff']); assert.equal(at(7.2 - 40 * m).at.properties.k, 'basalt'); assert.deepEqual(at(7.2 - 200 * m).near, ['basalt']); assert.deepEqual(at(7.5), { at: null, near: [] });
});
test('the forest map uses known classes and leaves the Rhine empty', () => { const g = read('forest.geojson'); for (const f of g.features) assert.ok(GROUND.forest.classes[f.properties.k]); assert.equal(at(g, [7.2225, 50.68545]), 'beech'); assert.equal(at(g, [7.1905, 50.668]), undefined); });

test('every look of the map has its picture in the layers menu', () => {
  for (const k of ['plain', ...Object.keys(GROUND)]) assert.ok(existsSync(new URL(`../icons/look-${k}.webp`, import.meta.url)), k);
  for (const [k, g] of Object.entries(GROUND)) assert.ok(g.sub && g.more, k);
});
