// The picture of every route on the 3D hills, for the cards of the Routes tab. Usage: draw.cjs out-folder [part/of] [id ...]
// Models beyond the one in the app are read from MODELS (made by shift.py); VIEWS in views.json fixes a view by hand: id: [direction, tilt, {d, y}].
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'), fs = require('fs'), path = require('path');
const [out, part = '0/1', ...ids] = process.argv.slice(2), root = path.join(__dirname, '../..'), MODELS = process.env.MODELS || '/home/user/w/wide/', AT = { main: [0, 0], S: [3, -8.2], E: [8.2, 3], N: [3.5, 4.5] };
const L = JSON.parse(fs.readFileSync(root + '/data/route-lines.json')), views = JSON.parse(fs.readFileSync(process.env.VIEWS || __dirname + '/views.json')), [k, of] = part.split('/').map(Number);
const O = [7.21023, 50.66518], model = l => { const x = l.map(p => (p[0] - O[0]) * 70.55), y = l.map(p => (p[1] - O[1]) * 111.23), far = ([a, b]) => Math.max(...x.map(v => Math.abs(v - a)), ...y.map(v => Math.abs(v - b))); if (far(AT.main) < 4.35) return 'main'; return Object.keys(AT).sort((a, b) => far(AT[a]) - far(AT[b]))[0]; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), all = Object.keys(L).filter(i => !ids.length || ids.includes(i)).sort((a, b) => model(L[a]).localeCompare(model(L[b]))).filter((_, i) => i % of === k), log = {};
  for (const id of all) {
    const m = model(L[id]), [dx, dy] = AT[m], p = await b.newPage({ viewport: { width: 400, height: 300 } }); p.on('pageerror', e => console.log('ERR', id, e.message));
    await p.route('**/data/route-lines.json*', r => r.fulfill({ json: { [id]: L[id] } }));
    if (m !== 'main') await p.route('**/data/hills-*', r => r.fulfill({ body: fs.readFileSync(MODELS + m + '-' + r.request().url().split('hills-')[1].split('?')[0]) }));
    await p.route('**/js/flight.js*', r => { let s = fs.readFileSync(root + '/js/flight.js', 'utf8'); const n = s.length; s = s.replace('const far = 15', 'const far = 140').replace('.filter(l => l[0] < 2)', '').replace('OX = 13.7361, OY = 9.5880', `OX = ${13.7361 - dx * 10}, OY = ${9.588 - dy * 10}`).replace('const api = { info: {},', 'const api = { info: {}, land: (e, n) => ground(e * 10 + OX, n * 10 + OY), sees: () => open.reduce((a, v) => a + v, 0) / open.length,'); r.fulfill({ body: s, contentType: 'text/javascript' }); });
    await p.goto('http://localhost:8080/tools/walks/draw.html'); await p.waitForFunction(() => window.ok); await p.evaluate(([l, i]) => set(l, i), [L[id], id]);
    let v = views[id]; if (!v) { const f = await p.evaluate(() => find([0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], [15, 21])); f.forEach(q => { q.s = q.see + .35 * Math.min(1, q.w / .8) + .5 * Math.min(1, q.h / .6) - (q.tilt > 16 ? .05 : 0) - (Math.abs(((q.az - 248 + 540) % 360) - 180) < 40 ? .06 : 0) - q.D * .008; }); f.sort((a, b) => b.s - a.s); v = [f[0].az, f[0].tilt]; log[id] = f.slice(0, 3).map(q => [q.az, q.tilt, +q.D.toFixed(1), +q.see.toFixed(2)]); }
    fs.writeFileSync(`${out}/${id}.png`, Buffer.from((await p.evaluate(v => shot(...v), v)).split(',')[1], 'base64')); console.log(m, id, JSON.stringify(v), JSON.stringify(log[id] || '')); await p.close();
  }
  await b.close();
})().catch(e => { console.log(e); process.exit(1); });
