import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readSky, outlook, glance, days, at, onTheWay, light, kindOf, hourOf, nextDay } from '../js/sky.js';
import { sunAt, sunset, sunrise } from '../js/sun.js';
import { moment } from '../js/plan.js';
import { readDem, makeDem } from '../js/geo.js';
import { thin, lit, paint, hidden } from '../js/light.js';
const D = '2026-12-28', hh = h => String(h).padStart(2, '0');
/** A made up answer of the weather service: rain gives the hours of the clock in which it falls. */
function answer(rain, { cloud = 50, snow = 0 } = {}) {
  const time = [], n = 49; for (let i = 0; i < n; i++) time.push(`2026-12-${28 + Math.floor(i / 24)}T${hh(i % 24)}:00`);
  const one = t => ({ hourly: { time, temperature_2m: time.map((_, i) => t + i % 24 / 10), precipitation: time.map((_, i) => rain[i - 1] || 0), snowfall: time.map((_, i) => rain[i - 1] ? snow : 0), weather_code: time.map(() => 61), cloud_cover: time.map(() => cloud), wind_gusts_10m: time.map((_, i) => i) } }); return [one(8), one(4)];
}
const at14 = moment(D, '14:10');

test('rain counts in the hour in which it falls, not the hour in which it is reported', () => {
  const s = readSky(answer({ 15: 1 })); assert.equal(hourOf(s, D, 15).rain, 1); assert.equal(hourOf(s, D, 14).rain, 0); assert.equal(hourOf(s, D, 16).rain, 0);
  assert.equal(kindOf(hourOf(s, D, 15)), 'rain'); assert.equal(kindOf(hourOf(s, D, 14)), 'part', 'a code for rain without any rain stays dry');
  assert.throws(() => readSky({ error: true })); assert.throws(() => readSky([]));
});
test('the outlook says how long it stays dry', () => {
  const say = (r, from) => outlook(readSky(answer(r)), D, from);
  assert.equal(say({}), 'Dry all day'); assert.equal(say({ 3: 2, 20: 2 }), 'Dry all day', 'rain in the dark is left out'); assert.equal(say({}, 850), 'Dry until dark'); assert.equal(say({ 15: 1 }), 'Dry until 15:00'); assert.equal(say({ 8: 1, 9: 1 }), 'Dry from 10:00');
  assert.equal(say({ 8: 1, 10: 1, 11: 1 }), 'Dry from 12:00'); assert.equal(say({ 8: 1, 12: 1, 13: 1 }), 'Dry 9:00 to 12:00'); assert.equal(say({ 9: 1, 14: 1 }), 'Dry 10:00 to 14:00', 'one wet hour in the morning does not spoil the day'); assert.equal(say({ 14: 1 }, 600), 'Dry until 14:00'); assert.equal(say(Object.fromEntries(Array.from({ length: 24 }, (_, i) => [i, 1]))), 'Rain all day'); assert.equal(say({ 8: 1, 10: 1, 12: 1, 14: 1, 16: 1 }), 'Rain on and off');
  assert.equal(outlook(readSky(answer({ 8: 1, 9: 1, 10: 1, 11: 1, 12: 1, 13: 1, 14: 1, 15: 1, 16: 1 }, { snow: 1 })), D), 'Snow all day');
});
test('the glance shows now by day, and the coming day when it is dark', () => {
  const s = readSky(answer({ 15: 1 })); assert.deepEqual([glance(s, at14).t, glance(s, at14).said], ['9°', 'Dry until 15:00']);
  assert.equal(nextDay(moment(D, '05:00')).when, 'Today'); assert.equal(nextDay(moment(D, '18:00')).day, '2026-12-29'); assert.equal(glance(s, moment(D, '05:00')).t, 'Today, 10°'); assert.match(glance(s, moment(D, '18:00')).t, /^Tomorrow/);
  assert.equal(glance(s, moment('2027-01-05', '12:00')), null, 'an old forecast says nothing about today'); assert.deepEqual(days(s, at14), ['2026-12-28', '2026-12-29']);
});
test('it is colder higher up, and a walk meets the rain where one is by then', () => {
  const s = readSky(answer({ 15: 1 })); assert.ok(at(s, D, 720, 460).t < at(s, D, 720, 55).t); assert.ok(Math.abs(at(s, D, 750).t - 9.25) < 1e-9);
  const o = onTheWay(s, D, 13 * 60, 240, m => m * 50, 12000); assert.deepEqual(o.wet.map(w => [w.a, w.b]), [[6000, 9000]]); assert.equal(o.said, 'Rain between 6.0 km and 9.0 km'); assert.deepEqual(o.marks.map(m => m.h), [13, 14, 15, 16]);
  assert.equal(onTheWay(s, D, 540, 120, m => m * 50, 6000).said, 'Dry the whole way'); assert.equal(onTheWay(s, D, 14 * 60, 120, m => m * 50, 6000).said, 'Rain from 3.0 km on'); assert.equal(onTheWay(s, '2027-01-09', 600, 60, m => m, 60), null);
});
test('the sun stands where the almanac says', () => {
  // The turn of the year at Bonn: noon at 11:33 UTC with 16.05 degrees; the longest day with 62.8.
  const a = sunAt(Date.parse('2026-12-28T11:33:00Z')); assert.ok(Math.abs(a.alt - 16.1) < .15 && Math.abs(a.az - 180) < .6, JSON.stringify(a));
  const b = sunAt(Date.parse('2027-06-21T11:33:00Z')); assert.ok(Math.abs(b.alt - 62.8) < .15, JSON.stringify(b));
  for (const d of [D, '2027-03-20', '2027-06-21']) for (const f of [sunrise, sunset]) assert.ok(Math.abs(sunAt(f(d)).alt - (-.833 + .55)) < .35, d); assert.ok(light(D).rise > 505 && light(D).rise < 520);
});
test('hills throw their shade away from the sun, and nothing shines at night', () => {
  // A wall 100 m high in a plain, the sun in the south at 45 degrees: shade reaches 100 m to the north and no further.
  const w = 41, z = new Float32Array(w * w); for (let i = 0; i < w; i++) z[20 * w + i] = 100; const P = { w, h: w, z, top: 100, dx: 10, dy: 10 }, sun = { alt: 45, az: 180 };
  assert.ok(hidden(P, 20, 12, sun)); assert.ok(!hidden(P, 20, 9, sun)); assert.ok(!hidden(P, 20, 25, sun)); assert.ok(lit(P, { alt: -1, az: 0 }).every(v => v === -1));
  assert.ok(hidden(P, 20, 28, { alt: 45, az: 0 }), 'sun in the north'); const v = lit(P, sun); assert.ok(v[21 * w + 20] > v[19 * w + 20], 'the side that faces the sun is lighter');
});
test('the shade of the real hills grows towards evening', () => {
  const m = JSON.parse(readFileSync(new URL('../data/dem.json', import.meta.url))), b = readFileSync(new URL('../data/dem.bin', import.meta.url)), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), g = readDem(m, buf), G = thin(g, m, 4);
  assert.ok(Math.abs(makeDem(m, buf)([m.west + 400 * m.step, m.north - 300 * m.step]) - g[300 * m.cols + 400] * m.scale) < .2);
  const dark = t => lit(G, sunAt(Date.parse(t))).reduce((n, v) => n + (v === -1), 0) / (G.w * G.h); const noon = dark('2026-12-28T11:30:00Z'), late = dark('2026-12-28T15:00:00Z'); assert.ok(noon < .05 && late > .2, `${noon} ${late}`);
  const px = paint(G, lit(G, sunAt(Date.parse('2026-12-28T15:00:00Z')))); assert.equal(px.length, G.w * G.h * 4); assert.equal(px[3], 0, 'no hard edge');
});
