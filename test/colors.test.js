import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PALETTE, ROCK_COLOR } from '../js/colors.js';
import { ROCKS } from '../js/content.js';
import { resample, dist } from '../js/geo.js';
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));
const routes = read('routes.json'), lines = read('route-lines.json');

test('every route has a color, and every drawn one a place for its badge', () => {
  for (const r of routes) { assert.ok(PALETTE[r.c], r.name); if (lines[r.id]) { assert.ok([-1, 0, 1].includes(r.o), r.name); assert.ok(lines[r.id].some(p => dist(p, r.b) < 200), r.name); } }
  for (const k in ROCKS) assert.match(ROCK_COLOR[k], /^#/);
});
test('routes of a group that share a path do not share a color', () => {
  const on = routes.filter(r => lines[r.id]).map(r => ({ ...r, p: resample(lines[r.id], 60) }));
  for (const a of on) for (const b of on) if (a.id < b.id && a.g === b.g && a.c === b.c) assert.ok(a.p.filter(p => b.p.some(q => dist(p, q) < 40)).length < 10, `${a.name} and ${b.name}`);
});
