import test from 'node:test';
import assert from 'node:assert/strict';
import { KX, KY, dist, climb, resample, oneLap, slice, cumulative, walkingMinutes } from '../js/geo.js';
import { buildNetwork, coverage, routeThrough, snap, legsToLine, legsLength, novelty, suggestLoop } from '../js/net.js';

const P = (x, y) => [7.2 + x / KX, 50.67 + y / KY]; // metres to lon, lat
// a 5 by 5 street grid with 500 m blocks
const lines = [];
for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { if (i < 4) lines.push([P(i * 500, j * 500), P(i * 500 + 500, j * 500)]); if (j < 4) lines.push([P(i * 500, j * 500), P(i * 500, j * 500 + 500)]); }
const net = buildNetwork(lines);
const near = (a, b, t = 2) => assert.ok(Math.abs(a - b) <= t, `${a} is not within ${t} of ${b}`);

test('network joins at shared ends', () => { assert.equal(net.nodes.length, 25); assert.equal(net.edges.length, 40); near(net.total, 20000, 20); });

const walk = l => resample(l, 20);
test('coverage needs most of a segment', () => {
  assert.equal(coverage(net, [[walk([P(0, 15), P(500, 15)])]]).size, 1);          // 15 m off still counts
  assert.equal(coverage(net, [[walk([P(0, 0), P(300, 0)])]]).size, 0);            // 60 percent does not
  assert.equal(coverage(net, [[walk([P(0, 80), P(500, 80)])]]).size, 0);          // 80 m off does not
  assert.equal(coverage(net, [[[P(0, 0), P(2000, 0)]]]).size, 0);           // a gap in the recording does not
  assert.equal(coverage(net, []).size, 0);
});

test('routes are the shortest way and stay connected', () => {
  const a = snap(net, P(100, 5)), b = snap(net, P(995, 740)), ls = routeThrough(net, [a, b]);
  near(legsLength(ls), 900 + 750 - 5 + 5, 12);
  const pts = legsToLine(net, ls); for (let i = 1; i < pts.length; i++) assert.ok(dist(pts[i - 1], pts[i]) <= 501);
  near(cumulative(pts).at(-1), legsLength(ls), 1); assert.ok(dist(pts[0], a.p) < 1 && dist(pts.at(-1), b.p) < 1);
});
test('a route along one segment runs both ways', () => {
  const a = snap(net, P(100, 0)), b = snap(net, P(400, 0));
  near(legsLength(routeThrough(net, [a, b])), 300); near(legsLength(routeThrough(net, [b, a])), 300);
});
test('closed segments are avoided', () => {
  const a = snap(net, P(10, 0)), b = snap(net, P(1010, 0)), e = net.edges[snap(net, P(750, 0)).e];
  near(legsLength(routeThrough(net, [a, b])), 1000);
  assert.ok(legsLength(routeThrough(net, [a, b], { blocked: new Set([e.id]) })) > 1900);
});
test('snap gives up beyond its limit', () => assert.equal(snap(net, P(-900, -900), 300), null));

test('novelty counts repeats once', () => {
  const ls = [{ e: 0, d0: 0, d1: 400 }, { e: 0, d0: 400, d1: 0 }], n = novelty(net, ls, new Set());
  near(n.total, 800); near(n.fresh, 400); near(n.repeat, 400);
  near(novelty(net, ls, new Set([net.edges[0].id])).fresh, 0);
});
test('suggested loops return to the start, near the target, on new ground', () => {
  const s = snap(net, P(0, 250)), r = suggestLoop(net, s, 5000), pts = legsToLine(net, r.legs);
  assert.ok(dist(pts[0], pts.at(-1)) < 1); assert.ok(Math.abs(r.total - 5000) <= 1000); assert.ok(r.repeat < 600);
  const walked = new Set(net.edges.filter(e => e.pts[0][0] < P(900, 0)[0]).map(e => e.id));
  const q = suggestLoop(net, s, 7000, { walked }); assert.ok(q.fresh > 2000);
});

test('climb ignores small bumps', () => {
  assert.deepEqual(climb([100, 200, 100]), { up: 100, down: 100 });
  assert.deepEqual(climb([100, 103, 100, 103, 100]), { up: 0, down: 0 });
  assert.deepEqual(climb([100, 150, 147, 200]), { up: 100, down: 0 });
  assert.deepEqual(climb([200, 100, 150]), { up: 50, down: 100 });
});
test('double laps are cut to one', () => {
  const lap = [P(0, 0), P(1000, 0), P(1000, 1000), P(0, 1000), P(0, 0)];
  near(cumulative(oneLap([...lap, ...lap.slice(1)])).at(-1), 4000, 60);
  near(cumulative(oneLap([...lap, ...lap.slice(1), ...lap.slice(1)])).at(-1), 4000, 60);
  near(cumulative(oneLap(lap)).at(-1), 4000, 1);
  const out = [P(0, 0), P(2000, 0), P(0, 0)]; near(cumulative(oneLap(out)).at(-1), 4000, 1);
});
test('slice runs backwards', () => { const l = [P(0, 0), P(100, 0)], s = slice(l, cumulative(l), 80, 20); assert.ok(s[0][0] > s.at(-1)[0]); });
test('walking time follows DIN 33466', () => near(walkingMinutes(8000, 300, 300), 60 * (2 + .8), 1));
