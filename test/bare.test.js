import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { AREA } from '../js/geo.js';
import { GROUND } from '../js/ground.js';
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url))), traces = read('traces.json'), bare = read('bare.json');
test('every place in the bare ground has a record, a known kind, and says how sure its spot is', () => {
  assert.equal(new Set(traces.map(t => t.id)).size, traces.length);
  for (const t of traces) {
    assert.ok(GROUND.bare.classes[t.k], t.id); assert.ok(['spot', 'match'].includes(t.s), t.id); assert.ok(t.name && t.when && t.t && t.look && (t.a || t.x), t.id); assert.ok(t.r >= 20 && t.r <= 400, t.id);
    assert.ok(t.u.length && t.u.every(u => /^https:\/\/(www\.kuladig\.de\/Objektansicht\/|bodendenkmalpflege\.lvr\.de\/)/.test(u)), t.id);
    assert.ok(t.p[0] > AREA[0] && t.p[0] < AREA[2] && t.p[1] > AREA[1] && t.p[1] < AREA[3], t.id);
  }
});
test('no place gives away where owls, falcons or bats live', () => { for (const t of traces) assert.doesNotMatch(JSON.stringify(t), /\bowls?\b|falcon|\bbats?\b|roost|nest/i, t.id); });
test('the ground is drawn under every place, and every listed tile is there', () => {
  const has = new Set(bare.tiles), n = 2 ** bare.max; let size = 0; for (const t of bare.tiles) { const f = new URL(`../bare/${t}.webp`, import.meta.url); assert.ok(existsSync(f), t); size += statSync(f).size; }
  assert.ok(Math.abs(size / 1000 - bare.kb) < 2); assert.ok(size < 15e6);
  for (const { id, p } of traces) assert.ok(has.has(`${bare.max}/${Math.floor((p[0] + 180) / 360 * n)}/${Math.floor((1 - Math.asinh(Math.tan(p[1] * Math.PI / 180)) / Math.PI) / 2 * n)}`), id);
});
