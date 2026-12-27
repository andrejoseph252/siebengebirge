import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KX, KY, cumulative } from '../js/geo.js';
import { readJunctions, directions, sayTurn, towards, stages } from '../js/ways.js';
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));
const P = (x, y) => [7.2 + x / KX, 50.67 + y / KY]; // metres to lon, lat
// a crossing at 200 m north, called Querweg from west to east, and a fork at 400 m north
const grid = readJunctions({ names: ['Querweg', 'Hauptweg'], nodes: [[...P(0, 200), 0, 1, 1, 90, 2, 0, 180, 1, 1, 270, 2, 0], [...P(0, 400), 180, 1, 1, 340, 2, -1, 20, 1, 1]] });

test('a turn at a crossing is named, going straight on is not', () => {
  const [t, ...more] = directions([P(0, 0), P(0, 200), P(200, 200)], grid); assert.equal(more.length, 0);
  assert.equal(t.go, 'right'); assert.ok(Math.abs(t.at - 200) < 8); assert.equal(sayTurn(t), 'Right onto Querweg');
  assert.equal(directions([P(0, 0), P(0, 200), P(-200, 200)], grid)[0].go, 'left');
  assert.deepEqual(directions([P(0, 0), P(0, 350)], grid), []);
});
test('at a fork the side to keep to is named', () => {
  const t = directions([P(0, 260), P(0, 400), P(-68, 588)], grid)[0]; assert.equal(t.go, 'keep-left'); assert.equal(sayTurn(t), 'Keep left on the path');
});
test('a bend without a junction needs no directions, a way back does', () => {
  assert.deepEqual(directions([P(500, 0), P(500, 200), P(700, 200)], grid), []);
  const t = directions([P(500, 0), P(500, 200), P(500, 0)], grid); assert.equal(t.length, 1); assert.equal(t[0].go, 'back'); assert.ok(Math.abs(t[0].at - 200) < 12);
});
test('compass words', () => { assert.equal(towards(P(0, 0), P(0, 9)), 'north'); assert.equal(towards(P(0, 0), P(-9, -9)), 'south-west'); });
test('stages cover the whole walk and every turn once', () => {
  const s = stages(1000, [{ at: 300 }, { at: 700 }], [{ at: 20 }, { at: 300 }, { at: 900 }]);
  assert.deepEqual(s.map(x => [x.len, x.turns.length]), [[300, 1], [400, 1], [300, 1]]);
});
test('every drawn route has directions in order, on its line, and a description', () => {
  const g = readJunctions(read('junctions.json')), lines = read('route-lines.json'), about = read('about.json'), ids = new Set(read('routes.json').map(r => r.id));
  for (const id in about) { assert.ok(ids.has(id), id); for (const p of about[id].p || []) assert.ok(/^https:\/\//.test(p.u) && p.w && p.n, id); }
  for (const id in lines) {
    const l = lines[id], L = cumulative(l).at(-1), t = directions(l, g), per = t.length / (L / 1000); assert.ok(about[id]?.t, id);
    assert.ok(per > .3 && per < 8, `${id}: ${per.toFixed(1)} turns per km`); t.forEach((x, i) => assert.ok(x.at > 0 && x.at < L && (!i || x.at > t[i - 1].at) && !/undefined/.test(sayTurn(x)), id));
  }
});
test('every picture has its files, its place and its credits', async () => {
  const { HILLS, SPOTS } = await import('../js/content.js'), at = new Set([...HILLS, ...SPOTS].map(p => p.id));
  for (const p of read('pics.json')) { assert.ok(at.has(p.at), p.id); assert.ok(p.p[0] > 7.17 && p.p[0] < 7.33 && p.p[1] > 50.55 && p.p[1] < 50.74 && (p.x ? /recorded with/ : /not recorded|from the air/).test(p.o), `${p.id} place`); for (const k of ['t', 'by', 'ln', 'src', 'w', 'h']) assert.ok(p[k], `${p.id} ${k}`); for (const s of ['', '-s']) assert.ok(readFileSync(new URL(`../pics/${p.f}${s}.webp`, import.meta.url)).length > 500); }
});
