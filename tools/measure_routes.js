// Measures every official route that has a line, the same way the app does, so the list and the route page agree.
// Writes m: [metres, metres of climb, minutes] into data/routes.json.
// Usage: node tools/measure_routes.js   (run again after changing data/route-lines.json or data/dem.bin)
import { readFileSync, writeFileSync } from 'node:fs';
import { makeDem, profile, walkingMinutes } from '../js/geo.js';
const at = f => new URL('../data/' + f, import.meta.url), read = f => JSON.parse(readFileSync(at(f)));
const bin = readFileSync(at('dem.bin')), dem = makeDem(read('dem.json'), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)), lines = read('route-lines.json'), routes = read('routes.json');
for (const r of routes) if (lines[r.id]) { const p = profile(lines[r.id], dem); r.m = [p.len, p.up, walkingMinutes(p.len, p.up, p.down)].map(Math.round); }
writeFileSync(at('routes.json'), JSON.stringify(routes, null, 1).replace(/^ +/gm, ''));
