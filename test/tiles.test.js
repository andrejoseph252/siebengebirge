import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openTiles, packTiles } from '../js/tiles.js';
import { mark } from '../tools/build_tiles.js';

const open = f => { const b = readFileSync(new URL(`../data/${f}.tiles`, import.meta.url)); return openTiles(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
test('a pack gives back every tile, and an empty one where there is none', () => {
  const p = openTiles(packTiles({ '1/0/0': Uint8Array.of(1, 2, 3), '1/0/1': Uint8Array.of(9) }, { made: 'x' }).buffer);
  assert.deepEqual([...new Uint8Array(p.tile('1/0/0'))], [1, 2, 3]); assert.deepEqual([...new Uint8Array(p.tile('1/0/1'))], [9]); assert.equal(p.tile('1/1/1').byteLength, 0); assert.equal(p.made, 'x');
});
test('the tiles of the map are made from the lines in tools/map (else: npm run tiles)', () => {
  for (const f of ['far', 'near']) assert.equal(open(f).made, mark(), f);
});
test('the overview and the closer look meet without a gap', () => {
  const zooms = f => [...new Set(open(f).ids.map(id => +id.split('/')[0]))].sort((a, b) => a - b), src = readFileSync(new URL('../js/map.js', import.meta.url), 'utf8');
  assert.deepEqual(zooms('far'), [9, 10, 11]); assert.deepEqual(zooms('near'), [12, 13, 14]); assert.match(src, /const FAR = 11;/);
});
test('index.html asks for every part of the code at once, so that none is found late', async () => {
  const { readdirSync } = await import('node:fs'), root = new URL('../', import.meta.url), html = readFileSync(new URL('index.html', root), 'utf8');
  const asked = html.match(/\.\.\.'([\w -]+)'\.split/)[1].split(' ').sort(), are = readdirSync(new URL('js/', root)).filter(f => f !== 'app.js').map(f => f.slice(0, -3)).sort();
  assert.deepEqual(asked, are);
});
