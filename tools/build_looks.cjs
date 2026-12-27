// Makes the small pictures in the layers menu: the same hills in every look of the map, taken from the running app.
// npm start, then: node tools/build_looks.cjs   (needs Playwright, and Pillow for Python)
const { execFileSync } = require('node:child_process'), { join } = require('node:path'), { tmpdir } = require('node:os'), npm = execFileSync('npm', ['root', '-g']).toString().trim();
const { chromium } = require(join(npm, 'playwright')), OUT = join(__dirname, '../icons'), AT = [7.25, 50.668], ZOOM = 12.9;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, serviceWorkers: 'block' })).newPage();
  await p.goto('http://localhost:8080/?test'); await p.waitForSelector('body.ready', { timeout: 90000 }); await p.addStyleTag({ content: 'body > *:not(#map), .pins { display: none !important; }' });
  for (const k of ['', 'forest', 'rock', 'steep', 'bare']) {
    await p.evaluate(k => { document.body.insertAdjacentHTML('beforeend', `<button data-act="look" data-arg="${k}"></button>`); document.body.lastChild.click(); }, k); await p.waitForTimeout(900);
    await p.evaluate(([at, zoom]) => { const m = app.M.map; m.stop(); for (const l of m.getStyle().layers) if (l.type === 'symbol') m.setLayoutProperty(l.id, 'visibility', 'none'); m.jumpTo({ center: at, zoom }); }, [AT, ZOOM]); await p.waitForTimeout(1500);
    const f = join(tmpdir(), `look-${k || 'plain'}.png`), to = join(OUT, `look-${k || 'plain'}.webp`); await p.screenshot({ path: f, clip: { x: 126, y: 347, width: 150, height: 180 } });
    execFileSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").resize((210, 252), Image.LANCZOS).save(sys.argv[2], quality=80)', f, to]);
  }
  await b.close();
})();
