import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { moment, germanDay, germanTime, weekday, plusDays, toMin, toTime, startAt, fromStop, minutesTo, toIcs } from '../js/plan.js';
import { cumulative, dist, nearestOnLine, makeDem, profile, walkingMinutes } from '../js/geo.js';
import { STARTS, SPOTS } from '../js/content.js';
const file = f => new URL('../data/' + f, import.meta.url), read = f => JSON.parse(readFileSync(file(f)));
const S = read('stops.json'), lines = read('route-lines.json'), routes = read('routes.json'), b = readFileSync(file('dem.bin')), dem = makeDem(read('dem.json'), b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
const len = l => cumulative(l).at(-1), isLoop = l => dist(l[0], l.at(-1)) < Math.max(120, len(l) * .05);

test('German clock times hold in winter, in summer and for a phone anywhere', () => {
  assert.equal(moment('2026-12-28', '10:00').toISOString(), '2026-12-28T09:00:00.000Z'); assert.equal(moment('2027-07-01', '10:00').toISOString(), '2027-07-01T08:00:00.000Z');
  assert.equal(moment('2027-03-28', '04:00').toISOString(), '2027-03-28T02:00:00.000Z'); assert.equal(moment('2027-10-31', '12:00').toISOString(), '2027-10-31T11:00:00.000Z');
  const d = new Date('2026-12-27T23:30:00Z'); assert.equal(germanDay(d), '2026-12-28'); assert.equal(germanTime(d), '00:30');
  assert.equal(weekday('2026-12-28'), 1); assert.equal(plusDays('2026-12-31', 1), '2027-01-01'); assert.equal(toTime(toMin('09:05') + 60), '10:05');
});
test('every drawn route has a stop, and the way from it is real and ends on the route', () => {
  const by = new Map(S.stops.map(s => [s.id, s]));
  for (const [id, l] of Object.entries(lines)) {
    const o = S.routes[id], loop = isLoop(l), ends = loop ? [[o, l]] : [[o.a, l.slice(0, 2)], [o.b, l.slice(-2)]]; assert.equal(Array.isArray(o), loop, id);
    for (const [ways, target] of ends) { assert.ok(ways.length, id); for (const w of ways) {
      assert.ok(dist(by.get(w.s).p, w.w[0]) < 5, id); assert.ok(nearestOnLine(target, cumulative(target), w.w.at(-1)).d < 30, `${id} ${w.s}`); assert.ok(Math.abs(len(w.w) - w.d) < 40 + w.d * .06, `${id} ${w.s} ${len(w.w)} ${w.d}`);
    } }
  }
  for (const s of STARTS) assert.ok(S.net[s] && by.get(s).l?.length, s);
});
test('a walk from a stop is the whole loop plus the way there and back', () => {
  for (const [id, l] of Object.entries(lines)) if (isLoop(l)) { const w = S.routes[id][0].w, d = fromStop(l, true, w), at = startAt(l, w.at(-1)); const more = len(d) - len(l) - 2 * len(w); assert.ok(more > -60 && more < dist(l[0], l.at(-1)) + 60, `${id} ${more}`); assert.ok(dist(at[0], w.at(-1)) < 60, id); assert.deepEqual(d[0], d.at(-1)); }
});
test('lists use the same figures as the route pages', () => { for (const r of routes) if (lines[r.id]) { const p = profile(lines[r.id], dem); assert.deepEqual(r.m, [p.len, p.up, walkingMinutes(p.len, p.up, p.down)].map(Math.round), r.name); } });
test('times along a walk rise and end at its full time', () => {
  const p = profile(Object.values(lines)[0], dem), t = [0, .25, .5, .75, 1].map(k => minutesTo(p, p.len * k)); assert.ok(t.every((v, i) => !i || v > t[i - 1])); assert.ok(Math.abs(t[4] - walkingMinutes(p.len, p.up, p.down)) < 1);
});
test('bars say when they are open and where that is written', () => {
  const D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], bars = SPOTS.filter(s => s.kind === 'Bar'); assert.ok(bars.length);
  for (const s of bars) { assert.ok(s.what && s.town && /^https?:/.test(s.url), s.name); if (s.shut) assert.ok(s.text.endsWith(`Closed ${s.shut.map(d => D[d]).join(' and ')}.`), s.name); else assert.match(s.text, /April to September/); }
});
test('inns say which days they are closed', () => { for (const s of SPOTS) if (s.kind === 'Inn') assert.ok(s.shut?.length && /Closed/.test(s.text), s.name); });
test('a plan becomes a calendar entry in world time', () => {
  const t = toIcs({ id: 'x', title: 'Up, down', where: 'Linde', text: 'a', from: moment('2026-12-28', '10:00'), to: moment('2026-12-28', '12:30') }); assert.match(t, /DTSTART:20261228T090000Z\r\nDTEND:20261228T113000Z/); assert.match(t, /SUMMARY:Up\\, down/);
});
