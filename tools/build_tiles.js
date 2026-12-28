// Cuts the lines and areas of the map (tools/map/*.geojson) into vector tiles, so that a phone only reads the part it shows.
// They go into two files: data/far.tiles for the overview, which the app opens with, and data/near.tiles for a closer look.
// Usage: npm i --no-save geojson-vt vt-pbf && npm run tiles
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { WIDE } from '../js/geo.js';
import { packTiles } from '../js/tiles.js';

/** Each layer with the zoom from which it is drawn, see js/map.js. from() keeps single features out of tiles that would not show them. */
export const SOURCES = {
  contours: { from: p => [14, 11, 9][p.k] }, water: { from: p => p.k === 's' ? 11 : 9 }, around: {}, roads: { from: p => p.k === 9 ? 12 : p.k === 4 ? 13 : 9 }, tracks: { min: 13 },
  reserve: {}, towns: {}, rail: {}, detail: { min: 13, tolerance: .2 },
};
const FAR = [9, 11], NEAR = [12, 14], EXTENT = 8192, PX = EXTENT / 512, BUFFER = 24; // the tiles are 512 px wide; what lies up to 24 px outside is drawn too, for wide lines
const read = k => readFileSync(new URL(`map/${k}.geojson`, import.meta.url));
/** A mark of everything the tiles are made from. test/tiles.test.js uses it to tell when they are out of date. */
export const mark = () => { const h = createHash('sha256').update(readFileSync(new URL(import.meta.url))); for (const k of Object.keys(SOURCES)) h.update(read(k)); return h.digest('hex').slice(0, 10); };

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const { default: Cut } = await import('geojson-vt'), { default: pbf } = await import('vt-pbf'), index = {};
  const Y = lat => (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2, X = lon => lon / 360 + .5;
  const all = Object.entries(SOURCES).map(([k, s]) => ({ k, ...s, features: JSON.parse(read(k)).features }));
  // One index per zoom, because which features take part depends on it.
  const at = z => all.filter(s => z >= (s.min || 0)).map(s => [s.k, new Cut({ type: 'FeatureCollection', features: s.from ? s.features.filter(f => z >= s.from(f.properties)) : s.features },
    { maxZoom: NEAR[1], indexMaxZoom: z, indexMaxPoints: 0, extent: EXTENT, buffer: BUFFER * PX, tolerance: (s.tolerance ?? .375) * PX })]);
  for (const [name, [a, b]] of [['far', FAR], ['near', NEAR]]) {
    const tiles = {};
    for (let z = a; z <= b; z++) {
      const n = 2 ** z, layers = at(z);
      for (let x = Math.floor(X(WIDE[0]) * n); x <= Math.floor(X(WIDE[2]) * n); x++) for (let y = Math.floor(Y(WIDE[3]) * n); y <= Math.floor(Y(WIDE[1]) * n); y++) {
        const got = Object.fromEntries(layers.map(([k, v]) => [k, v.getTile(z, x, y)]).filter(([, t]) => t?.features.length)); if (Object.keys(got).length) tiles[`${z}/${x}/${y}`] = pbf.fromGeojsonVt(got, { version: 2, extent: EXTENT });
      }
    }
    const out = packTiles(tiles, { made: mark() }); writeFileSync(new URL(`../data/${name}.tiles`, import.meta.url), out); index[name] = `${Object.keys(tiles).length} tiles, ${Math.round(out.length / 1024)} KB, largest ${Math.round(Math.max(...Object.values(tiles).map(t => t.length)) / 1024)} KB`;
  }
  console.log(index);
}
