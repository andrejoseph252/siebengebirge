// What every route passes, measured by the app itself (served on port 8080). Usage: measure.cjs out.json; then forest.py adds how much of it is forest.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 402, height: 874 } });
  await p.goto('http://localhost:8080/?test'); await p.waitForSelector('body.ready'); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => app.official.filter(o => app.lines[o.id]).map(o => { const r = app.findRoute(o.id), D = app.door(r), f = app.facts(D); return { id: o.id, g: o.g, no: o.no, name: o.name, min: o.m[2], dmin: Math.round(f.min), km: +(f.len / 1000).toFixed(1), up: Math.round(f.up), loop: f.loop, pts: r.pts, by: app.theWay(D).by.map(x => `${x.name}|${x.kind || 'hill'}|${(x.at / 1000).toFixed(1)}`) }; }));
  require('fs').writeFileSync(process.argv[2], JSON.stringify(r)); await b.close();
})().catch(e => { console.log(e); process.exit(1); });
