import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cumulative, AREA } from '../js/geo.js';
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));
test('official route lines match their published lengths and lie on the map', () => {
  const lines = read('route-lines.json'), routes = read('routes.json'); assert.ok(Object.keys(lines).length >= 52);
  for (const [id, pts] of Object.entries(lines)) {
    const r = routes.find(r => r.id === id), track = +(r.lenText.match(/track ([\d.]+)/)?.[1] ?? r.len), got = cumulative(pts).at(-1) / 1000;
    assert.ok(Math.abs(got - track) < Math.max(.4, track * .06), `${r.name}: ${got.toFixed(1)} km against ${track}`);
    for (const p of pts) assert.ok(p[0] > AREA[0] && p[1] > AREA[1] && p[0] < AREA[2] && p[1] < AREA[3], r.name);
  }
});
