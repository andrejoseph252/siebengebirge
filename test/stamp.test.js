import test from 'node:test';
import assert from 'node:assert/strict';
import { stamp, read } from '../tools/stamp.js';
test('sw.js and js/version.js match the current files (run: npm run stamp)', () => assert.deepEqual(stamp(read('sw.js'), read('js/version.js')), { sw: read('sw.js'), own: read('js/version.js') }));
