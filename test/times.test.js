import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeTimes } from '../js/times.js';
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));
// A small timetable: tram 1 runs A B C each hour, bus 2 meets it at B and goes to D, bus 9 runs A to D slowly after midnight.
const day = n => btoa(String.fromCharCode(n)), small = {
  from: '2027-01-04', to: '2027-01-11', made: '2027-01-01', hubs: [], stops: ['A', 'B', 'C', 'D', 'E'], lines: [['1', 'tram'], ['2', 'bus'], ['9', 'bus']], heads: ['C', 'D'], days: [day(0b11111111), day(0b00011111)],
  trips: [[0, 0, 1, [0, 0, 1, 10, 2, 20], [480, 0, 540, 0, 600, 0]], [1, 1, 1, [1, 0, 3, 15], [495, 1, 555, 1, 615, 1]], [2, 1, 1, [0, 0, 3, 30], [1450, 0]]],
}, places = new Map([['A', [7.1, 50.7]], ['B', [7.2, 50.7]], ['C', [7.3, 50.7]], ['D', [7.2, 50.8]], ['E', [7.202, 50.7]]]);
const T = makeTimes(small, places);
test('a ride with a change, by arrival and by departure', () => {
  const r = T.ride('A', 'D', '2027-01-04', { by: 600 }); assert.deepEqual([r.at, r.end, r.changes], [540, 570, 1]); assert.deepEqual(r.legs.map(l => l.line), ['1', '2']); assert.equal(r.legs[0].to, 'B');
  assert.equal(T.ride('A', 'D', '2027-01-04', { after: 541 }).at, 600);
});
test('days without service, days outside the timetable and unknown stops give no ride', () => {
  assert.equal(T.ride('A', 'D', '2027-01-09', { by: 700 })?.legs[0].line, '9'); // only the night bus of the evening before
  assert.equal(T.ride('B', 'D', '2027-01-09', { after: 400 }), null); assert.equal(T.ride('A', 'D', '2028-01-04', { after: 0 }), null); assert.equal(T.ride('A', 'X', '2027-01-04', { after: 0 }), null); assert.equal(T.covers('2027-01-12'), false);
});
test('a trip after midnight shows on the evening before and early the next day', () => {
  assert.equal(T.departures('A', '2027-01-04', 1400)[0].at, 1450); assert.equal(T.departures('A', '2027-01-05', 0)[0].at, 10);
});
test('the last stop of a trip is not a departure', () => assert.equal(T.departures('C', '2027-01-04').length, 0));
test('a short walk joins neighbouring stops', () => { const r = T.ride('A', 'E', '2027-01-04', { after: 480 }); assert.deepEqual(r.legs.map(l => !!l.walk), [false, true]); assert.equal(r.legs[1].to, 'E'); assert.equal(r.end, 490 + r.legs[1].walk); });

const stops = read('stops.json'), file = read('times.json'), all = new Map([...stops.stops, ...file.hubs].map(s => [s.id, s.p])), real = makeTimes(file, all);
test('every stop offered for a route can be reached from Bonn on a Sunday, or has no known timetable', () => {
  const sunday = '2027-04-25', first = Object.values(stops.routes).flatMap(r => Array.isArray(r) ? [r[0]] : [r.a[0], r.b[0]]).filter(Boolean), odd = [...new Set(first.map(w => w.s))].filter(s => real.has(s) && !real.ride('61101', s, sunday, { by: 720 }));
  assert.deepEqual(odd.map(s => stops.stops.find(t => t.id === s).n), []);
});
test('legs follow each other in time and place', () => {
  for (const s of ['56851', '56536', '56341', '56201']) for (const o of [{ by: 600 }, { after: 900 }]) for (const [a, b] of [['61101', s], [s, '11201']]) {
    const r = real.ride(a, b, '2027-03-14', o); assert.ok(r, `${a} ${b}`); assert.equal(r.legs[0].from, a); assert.equal(r.legs.at(-1).to, b);
    r.legs.forEach((l, i) => { assert.ok(l.end >= l.at); if (i) { assert.equal(l.from, r.legs[i - 1].to); assert.ok(l.at >= r.legs[i - 1].end); } }); if (o.by) assert.ok(r.end <= o.by); else assert.ok(r.at >= o.after);
  }
});
test('names of stops are not used twice', () => { const n = stops.stops.map(s => s.n); assert.equal(new Set(n).size, n.length); });
