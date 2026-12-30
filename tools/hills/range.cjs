// Saves icons/range.webp. Serve the repository first (python3 -m http.server 8080). Needs playwright.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', e => console.log(e.message));
  await p.goto('http://localhost:8080/tools/hills/range.html'); const u = await (await p.waitForFunction(() => window.picture)).jsonValue(); require('fs').writeFileSync(require('path').join(__dirname, '../../icons/range.webp'), Buffer.from(u.split(',')[1], 'base64')); await b.close(); })();
