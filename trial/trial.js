// The Drachenfels at golden hour, on a page of its own to try on a phone.
import { createGold } from './gold.js';
const $ = q => document.querySelector(q), canvas = $('canvas'), mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), rad = Math.PI / 180, ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const say = (t, w) => { $('#wait span').textContent = t; if (w) $('#wait b').style.width = w + '%'; };
let G, S, turn = 0, spin = 0, lift = 0, start = 0, frame = 0, last = 0, held = null, sharp = Math.min(devicePixelRatio, 2.5), times = [], low = 0;
try { say('Loading the hill', 30); await new Promise(r => setTimeout(r)); G = await createGold(canvas, 'data/'); } catch (e) { say('This phone could not draw the hill: ' + String(e.message || e).slice(0, 160)); throw e; }
if (!G) { say('This browser cannot draw the hill in 3D.'); throw Error('no WebGL 2'); }
S = [-.1, .05, G.Z(321)];
// How high the camera must be on each side to see the summit over the hills around it.
const clear = Array.from({ length: 72 }, (_, i) => { const a = i * 5 * rad, d = 23; let z = 3.4; for (let s = 3; s <= d + 4; s += .5) { const g = G.Z(G.ground(S[0] - Math.sin(a) * s, S[1] - Math.cos(a) * s)) + .75; z = Math.max(z, s < d ? S[2] - .6 + (g - S[2] + .6) * d / s : g + .3); } return Math.min(z, 9.5); });
for (let k = 0; k < 6; k++) clear.splice(0, 72, ...clear.map((v, i) => Math.max(k < 2 ? v : 0, (clear[(i + 71) % 72] + v * 2 + clear[(i + 1) % 72]) / 4)));
const height = az => { const u = ((az / 5) % 72 + 72) % 72, i = u | 0; return mix(clear[i], clear[(i + 1) % 72], u - i); };
function pose(t) {
  const W = innerWidth, H = innerHeight, free = H - $('#sheet').offsetHeight, p = ease(clamp(t)), k = Math.max(W / 402, free / 480), az = mix(151, -11, ease(clamp(t * 1.02))) + turn * p, a = az * rad, d = Math.exp(mix(Math.log(95), Math.log(23), p)), R = [Math.cos(a), -Math.sin(a)], F = [Math.sin(a), Math.cos(a)];
  const near = height(az), z = mix(26, near + lift * 9, p), side = -2.06 * p, to = [S[0] + R[0] * side + F[0] * .4 * p, S[1] + R[1] * side + F[1] * .4 * p, mix(2.6, 2.1 + lift * .5, p)];
  return { eye: [to[0] - F[0] * d, to[1] - F[1] * d, z], to, f: 777 * k * mix(1.15, 1, p), cx: W / 2, cy: free * mix(.52, .5, p), glow: .62 * clamp(t * 4 - 3), soon: .16 };
}
function tick(now) {
  frame = 0; const ms = now - last, dt = Math.min(.05, ms / 1000); last = now; let busy = false; const t = (now - start) / 4200; if (t < 1.4) busy = true;
  if (spin && !held) { turn += spin * dt; spin *= Math.exp(-dt * 2.6); if (Math.abs(spin) < .4) spin = 0; busy = true; } if (held) busy = true;
  G.draw(pose(t)); if (ms < 200 && ms > 0) { times.push(ms); if (times.length > 90) times.shift(); low = ms > 25 ? low + 1 : Math.max(0, low - .5); if (low > 14 && sharp > 1.25) { sharp = Math.max(1.25, sharp * .8); size(); low = 0; } }
  if (times.length > 40 && !(times.length % 15)) report(); if (busy) wake(); else { report(); last = 0; }
}
function report() { const s = [...times].sort((a, b) => a - b), mid = s[s.length >> 1], bad = s[Math.floor(s.length * .95)]; if (mid) $('#speed').innerHTML = `<b>${Math.round(1000 / mid)}</b> pictures a second, slowest moments <b>${Math.round(1000 / bad)}</b>. Sharpness <b>${sharp.toFixed(1)}</b> of ${Math.min(devicePixelRatio, 2.5).toFixed(1)}.`; }
const wake = () => { if (!frame) { if (!last) last = performance.now(); frame = requestAnimationFrame(tick); } }, size = () => G.size(innerWidth, innerHeight - $('#sheet').offsetHeight + 40, sharp);
const view = $('#view');
view.onpointerdown = e => { held = { x: e.clientX, y: e.clientY, t: e.timeStamp }; spin = 0; view.setPointerCapture(e.pointerId); wake(); };
view.onpointermove = e => { if (!held) return; const d = (held.x - e.clientX) * .28, dt = Math.max(1, e.timeStamp - held.t); turn += d; spin = spin * .5 + d / dt * 500; lift = clamp(lift + (e.clientY - held.y) / 420, -.12, 1); held = { x: e.clientX, y: e.clientY, t: e.timeStamp }; wake(); };
view.onpointerup = view.onpointercancel = e => { if (held && e.timeStamp - held.t > 90) spin = 0; held = null; spin = clamp(spin, -160, 160); wake(); };
canvas.addEventListener('webglcontextlost', () => { document.body.classList.remove('on'); say('The phone ran out of room for the picture. Please reload the page.'); });
$('button').onclick = () => { turn = spin = lift = 0; start = performance.now(); wake(); }; addEventListener('resize', () => { size(); wake(); });
window.trial = { G, pose, at: (t, u = 0, l = 0) => { turn = u; lift = l; G.draw({ ...pose(t), soon: 1 }); } };
size(); say('', 100); G.draw(pose(0)); document.body.classList.add('on'); start = performance.now() + 250; wake();
