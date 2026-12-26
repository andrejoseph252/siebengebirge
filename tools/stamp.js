// Writes the offline file list and a version made from the files' contents into sw.js.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const list = d => readdirSync(new URL(d + '/', root)).filter(f => !f.endsWith('.txt')).sort().map(f => `${d}/${f}`);
export function stamp(src) {
  const files = ['index.html', 'manifest.webmanifest', ...['css', 'js', 'vendor', 'data', 'icons'].flatMap(list)], h = createHash('sha256');
  for (const f of files) h.update(f).update(readFileSync(new URL(f, root)));
  return src.replace(/^const VERSION = .*$/m, `const VERSION = '${h.digest('hex').slice(0, 10)}';`).replace(/^const FILES = .*$/m, `const FILES = ${JSON.stringify(['./', ...files])};`);
}
const sw = new URL('sw.js', root);
if (process.argv[1] === new URL(import.meta.url).pathname) writeFileSync(sw, stamp(readFileSync(sw, 'utf8')));
