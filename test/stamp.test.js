import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stamp } from '../tools/stamp.js';
test('sw.js matches the current files (run: npm run stamp)', () => { const s = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'); assert.equal(s, stamp(s)); });
