// Writes the version of the app into js/version.js, and the offline file list with a checksum for each file into sw.js.
// The version is made from the contents of all files, and its date only changes with it.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url), OWN = 'js/version.js', at = f => new URL(f, root);
const list = d => (existsSync(at(d + '/')) ? readdirSync(at(d + '/')) : []).filter(f => !f.endsWith('.txt')).sort().map(f => `${d}/${f}`), sum = b => createHash('sha256').update(b).digest('hex').slice(0, 10);
export function stamp(sw, own) {
  const names = ['index.html', 'manifest.webmanifest', ...['css', 'js', 'vendor', 'data', 'icons', 'pics'].flatMap(list)].filter(f => f !== OWN), files = Object.fromEntries(names.map(f => [f, sum(readFileSync(at(f)))]));
  const code = sw.replace(/^const (VERSION|FILES) = .*$/gm, ''), version = sum(JSON.stringify(files) + code); // a change to sw.js itself is a new version too
  if (!own.includes(`'${version}'`)) own = `// Written by npm run stamp.\nexport const VERSION = '${version}', BUILT = '${new Date().toISOString()}';\n`;
  const all = { './': files['index.html'], ...files, [OWN]: sum(own) };
  return { own, sw: sw.replace(/^const VERSION = .*$/m, `const VERSION = '${version}';`).replace(/^const FILES = .*$/m, `const FILES = ${JSON.stringify(all)};`) };
}
export const read = f => { try { return readFileSync(at(f), 'utf8'); } catch { return ''; } };
if (process.argv[1] === new URL(import.meta.url).pathname) { const s = stamp(read('sw.js'), read(OWN)); writeFileSync(at(OWN), s.own); writeFileSync(at('sw.js'), s.sw); }
