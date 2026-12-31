import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { chooser, TIMES, WISHES, say } from '../js/pick.js';
import { SPOTS } from '../js/content.js';
import { cumulative, nearestOnLine } from '../js/geo.js';
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url))), W = read('walks.json'), L = read('route-lines.json'), R = new Map(read('routes.json').map(o => [o.id, o]));
const inns = Object.fromEntries(SPOTS.filter(s => s.kind === 'Inn').map(s => [s.id, { name: s.name, open: true }]));
const walks = Object.entries(W).map(([id, v]) => ({ id, ...v, cells: new Set(L[id].map(p => `${Math.round(p[0] * 700)} ${Math.round(p[1] * 1100)}`)) }));

test('every route with a line has a reason, a picture and the right time', () => {
  assert.deepEqual(Object.keys(W).sort(), Object.keys(L).sort());
  for (const [id, v] of Object.entries(W)) {
    assert.ok(v.why.length > 20 && v.why.length < 68 && v.why.endsWith('.'), id); assert.ok(existsSync(new URL(`../pics/walk-${id.slice(2)}.webp`, import.meta.url)), id);
    const m = R.get(id).m[2]; assert.ok(v.m >= m - 2 && v.m < m * 1.35 + 40, `${id} ${v.m} ${m}`);
    for (const [k, [n, tag]] of Object.entries(v.w)) assert.ok(WISHES[k] && n > 0 && n < 4 && tag && tag.length < 28, id + k);
  }
});
test('the inns are the ones on the way', () => {
  for (const [id, v] of Object.entries(W)) for (const s of SPOTS.filter(s => s.kind === 'Inn')) { const d = nearestOnLine(L[id], cumulative(L[id]), s.p).d; if (v.inn?.includes(s.id)) assert.ok(d < 130, id + s.id); else assert.ok(d > 80, `${id} passes ${s.name}`); }
});
test('every time and wish gives three different walks', () => {
  const c = chooser({ walks, inns });
  for (let h = 1; h <= TIMES.length; h++) for (const k of c.wishes()) {
    const { cards, more, note } = c.choose(h, k), n = c.count(h, k); assert.equal(new Set(cards.map(x => x.r.id)).size, 3, h + k); assert.equal(!note, n > 2); assert.equal(more.length, Math.max(0, n - 3)); assert.ok(k === 'any' || cards.every(x => x.tag)); say(h, k);
    if (n > 2) assert.ok(cards.every(x => x.r.m >= TIMES[h - 1][1] && x.r.m <= TIMES[h - 1][2]));
  }
});
test('new paths count only after the first walk, and walked routes step back', () => {
  assert.ok(!chooser({ walks, inns }).wishes().includes('fresh')); const first = chooser({ walks, inns }).choose(3, 'views').cards[0].r.id, c = chooser({ walks, inns, walked: true, fresh: id => id === first ? .1 : .9 });
  assert.ok(c.wishes().includes('fresh')); assert.ok(c.choose(3, 'views').cards.every(x => x.r.id !== first)); assert.ok(c.choose(3, 'fresh').cards.every(x => x.tag === '90% new for you'));
});
test('a closed inn is named as closed and comes later', () => {
  const c = chooser({ walks, inns: { ...inns, milch: { name: 'Milchhäuschen', open: false } } }), l = c.choose(3, 'inn').cards; assert.ok(!/closed/.test(l[0].tag)); assert.ok(c.all(3, 'inn').length === chooser({ walks, inns }).all(3, 'inn').length);
});
