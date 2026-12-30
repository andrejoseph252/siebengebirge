/*
 * The hills in soft daylight, and the flight from their picture on Explore (icons/range.webp) to one of them. The picture is one view of this model.
 * It is one calm surface: the ground with the forest on it as a soft blanket, the light painted in ahead of time (data/hills-*, tools/hills/).
 * On top of it a few landmarks and the routes that go to the summit. The sky is the page behind the canvas, and far land fades into it.
 * A pose is a camera seen from one summit, the pivot: az and tilt say where it looks, D how far away it is in km, f how much it magnifies,
 * sx and sy where the summit stands on the screen, cx and cy the middle of the lens, up how far heights are stretched, h0 where the haze
 * begins, hs how thick it is, glow how bright the routes are.
 * Poses: kilometres east and north of C. The model: 100 m east and north of the Drachenfels, heights in 100 m above 50 m, times 1.75.
 */
const C = [7.2297, 50.6738], KX = 70.55, KY = 111.23, UP = 215 / 88 / 1000, OX = 13.7361, OY = 9.5880;
const START = { az: 151, f: 1320, d: 15, cx: .33, h: 270 / 88, top: 153 - 270 }; // the camera of the picture
const rad = Math.PI / 180; export const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
/** Where each flight ends: looking direction, tilt, distance in km, and where the summit stands (parts of the free screen). Chosen by eye, hill by hill. */
export const ENDS = { drachenfels: { az: -11, tilt: 6, d: 2.6, sx: .62, sy: .34 }, wolkenburg: { az: 112, tilt: 11, d: 2.8 }, petersberg: { az: 112, tilt: 9, d: 3 }, nonnenstromberg: { az: 135, tilt: 10, d: 2.9 }, oelberg: { az: 28, tilt: 9, d: 2.9 }, lohrberg: { az: 80, tilt: 10, d: 3 }, loewenburg: { az: 126, tilt: 10, d: 3 } };

/** East, north and height of a hill in the model's own measure. */
export const spot = (p, h) => [(p[0] - C[0]) * KX, (p[1] - C[1]) * KY, h];
/** The camera of the still picture, when that picture is `w` wide with its corner at x, y. */
export function still(P, x, y, w) {
  const k = w / 402, a = START.az * rad, right = P[0] * Math.cos(a) - P[1] * Math.sin(a) - START.cx, ahead = P[0] * Math.sin(a) + P[1] * Math.cos(a), D = START.d + ahead, f = START.f * k, cx = x + 201 * k, cy = y + START.top * k;
  return { az: START.az, tilt: 0, D, f, cx, cy, sx: cx + f * right / D, sy: cy + f * (START.h - (P[2] - 50) * UP) / D, up: 1, h0: START.d - 1.2, hs: 1, glow: 0 };
}
/** The same camera, seen from another summit. So a flight can change its goal without a jump. */
export function from(q, P, to) {
  const a = q.az * rad, t = q.tilt * rad, e = to[0] - P[0], n = to[1] - P[1], u = (to[2] - P[2]) * UP * q.up, right = e * Math.cos(a) - n * Math.sin(a), ahead = e * Math.sin(a) + n * Math.cos(a), D = ahead * Math.cos(t) - u * Math.sin(t) + q.D;
  return { ...q, D, sx: q.cx + (q.f * right + (q.sx - q.cx) * q.D) / D, sy: q.cy + ((q.sy - q.cy) * q.D - q.f * (ahead * Math.sin(t) + u * Math.cos(t))) / D };
}

const COMMON = `#version 300 es
precision highp float; precision highp sampler2D;
uniform mat4 M; uniform vec3 E; uniform vec2 thick;
/** Air between the camera and a point: x how much it tints, y how much of the point is left before the page shows. Valleys fill first. */
vec2 air(vec3 p) { float d = max(length(p.xy - E.xy) - thick.x, 0.) / 10., low = exp(-max(p.z, 0.) / 1.5), a = 1. - exp(-(d * .10 + d * d * .036 * (.45 + low)) * thick.y); return vec2(a, 1. - smoothstep(3.6, 8.5, d * mix(1., thick.y, .5))); }
vec4 seen(vec3 c, vec2 f) { return vec4(mix(c, vec3(.835, .892, .902), f.x), 1.) * f.y; }
`;
const LAND = [`in vec3 a; uniform vec3 G; out vec2 uv, fog; out vec3 p; void main() { uv = a.xy / G.y; p = vec3((uv.x * 2. - 1.) * G.x, (1. - uv.y * 2.) * G.x, (a.z / 4. - 90.) * .0175 - G.z); fog = air(p); gl_Position = M * vec4(p, 1.); }`,
`in vec2 uv, fog; in vec3 p; uniform sampler2D pic, crowns; out vec4 o;
void main() { vec3 c = texture(pic, uv).rgb; float w = smoothstep(.0, .06, c.b - c.g) * smoothstep(.1, .0, p.z); float wood = smoothstep(.2, .3, (c.g - c.r) / c.g) * smoothstep(.02, .12, (c.g - c.b) / c.g); c *= 1. + wood * (texture(crowns, p.xy / 1.).r + texture(crowns, mat2(.8, .6, -.6, .8) * p.xy / 3.1).r - 1.) * mix(.26, .46, smoothstep(5., 16., length(p - E))); vec3 d = normalize(p - E); c = mix(c, vec3(.80, .875, .895), w * (.12 + .75 * pow(1. - abs(d.z), 4.))); o = seen(c, fog); }`];
const MARK = [`in vec3 a, n; in float k; out vec3 c; out vec2 fog; void main() { vec3 t = k < .5 ? vec3(.80, .77, .70) : k < 1.5 ? vec3(.42, .46, .52) : k < 2.5 ? vec3(.97, .95, .90) : vec3(.72, .73, .72); c = t * (.80 + .26 * max(dot(n, vec3(-.803, -.324, .5)), 0.) + .08 * n.z); fog = air(a); gl_Position = M * vec4(a, 1.); }`, `in vec3 c; in vec2 fog; out vec4 o; void main() { o = seen(c, fog); }`];
const LINE = [`in vec3 a, b; in vec2 s; in float open; uniform vec2 W; uniform float wide; out float k; out vec2 fog, q; flat out vec2 A, B;
void main() { vec4 p = M * vec4(a, 1.), r = M * vec4(b, 1.); A = p.xy / p.w * W * .5; B = r.xy / r.w * W * .5; vec2 t = normalize(B - A + 1e-5), n = vec2(-t.y, t.x); q = mix(A, B, s.x) + (t * (s.x * 2. - 1.) + n * s.y) * wide; fog = air(a); k = open * step(.5, p.w) * step(.5, r.w); gl_Position = vec4(q / W * 2., 0., 1.); }`,
`in float k; in vec2 fog, q; flat in vec2 A, B; uniform float wide; out vec4 o; void main() { vec2 d = B - A; float x = length(q - A - d * clamp(dot(q - A, d) / (dot(d, d) + 1e-5), 0., 1.)), f = (1. - .7 * fog.x) * k, e = min(x / wide, 1.); o = vec4((exp(-x * x / 1.6) * .42 + exp(-x * x / 18.) * .26 + exp(-x * x / 90.) * .16) * (1. - e * e) * f, smoothstep(.72, .22, x) * .9 * f, 0., 1.); }`];
const LAY = [`in vec2 a; out vec2 v; void main() { v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }`, `in vec2 v; uniform sampler2D layer; uniform float glow; out vec4 o; void main() { vec2 t = texture(layer, v).rg; float c = t.g * .96 * min(1., glow * 1.6); vec3 g = vec3(1., .56, .18) * t.r * glow; o = vec4(g * (1. - c) + vec3(1., .87, .62) * c, 1.); vec3 k = 1. - (1. - g) * (1. - c); o.rgb = max(o.rgb, 0.); o.a = c; }`];


const random = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const get = async f => { const r = await fetch(f); if (!r.ok) throw Error(f); return r; };
const bitmap = async f => createImageBitmap(await (await get(f)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
/** Lets the page breathe between two pieces of work. */
const gate = new MessageChannel(), queue = [], pause = () => new Promise(r => { queue.push(r); gate.port1.onmessage ||= () => queue.shift()?.(); gate.port2.postMessage(0); });
export async function createFlight(canvas, base = 'data/hills-') {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' }); if (!gl) return null;
  const names = ['peak', 'near', 'wide'], [pics, highs, marks, routes] = await Promise.all([Promise.all(names.map(n => bitmap(`${base}${n}.webp`))), Promise.all(names.map(n => bitmap(`${base}${n}-h.webp`))), get(base + 'marks.bin').then(r => r.arrayBuffer()), get('data/route-lines.json').then(r => r.json())]);
  const lost = () => gl.isContextLost(); await pause();
  const program = ([v, f]) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, COMMON + s); gl.compileShader(x); gl.attachShader(p, x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x) + s.slice(0, 80)); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u, at: n => gl.getAttribLocation(p, n) }; };
  const buffer = (d, k = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(k, b); gl.bufferData(k, d, gl.STATIC_DRAW); return b; };
  const attr = (i, n, type, norm, stride, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, stride, off); };
  const P = {}, aniso = gl.getExtension('EXT_texture_filter_anisotropic'); for (const [k, s] of Object.entries({ LAND, MARK, LINE, LAY })) { P[k] = program(s); await pause(); }
  // three squares of land, the finest in the middle; each has a hole where the finer one lies, and its rim hangs down so that no gap shows
  const lands = []; for (const [k, half, hole, drop] of [[0, 8, 0, 0], [1, 44, 7.9, 0], [2, 79, 43.6, .05]]) {
    const n = highs[k].width, cv = new OffscreenCanvas(n, n), g = cv.getContext('2d', { willReadFrequently: true, alpha: false }); g.drawImage(highs[k], 0, 0); const px = g.getImageData(0, 0, n, n).data, v = new Uint16Array(n * n * 4), h = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) { const c = i % n, r = i / n | 0, z = px[i * 4] << 8 | px[i * 4 + 1]; h[i] = z / 4 - 40; v[i * 4] = c; v[i * 4 + 1] = r; v[i * 4 + 2] = z - (c === 0 || r === 0 || c === n - 1 || r === n - 1 ? 80 : 0); }
    const at = i => Math.abs(i / (n - 1) * 2 - 1) * half, ix = new Uint32Array((n - 1) ** 2 * 6); let m = 0; for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) { if (hole && Math.max(at(c), at(c + 1), at(r), at(r + 1)) < hole) continue; const i = r * n + c; ix[m++] = i; ix[m++] = i + n; ix[m++] = i + 1; ix[m++] = i + 1; ix[m++] = i + n; ix[m++] = i + n + 1; }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buffer(v); attr(P.LAND.at('a'), 3, gl.UNSIGNED_SHORT, false, 8, 0); buffer(ix.subarray(0, m), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); await pause(); if (lost()) return null;
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, pics[k]); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    pics[k].close(); highs[k].close(); lands.push({ vao, tex, count: m, half, n, h, G: [half, n - 1, drop] }); await pause();
  }
  // soft crowns, lit from the west-southwest: a fine grain that evens out far away
  const crowns = gl.createTexture(); { const n = 256, r = random(5), blur = (f, s) => { for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]]) { const g = new Float32Array(n * n); for (let i = 0; i < n * n; i++) for (let k = -s; k <= s; k++) g[i] += f[((i / n | 0) + dy * k & n - 1) * n + (i + dx * k & n - 1)] / (2 * s + 1); f = g; } return f; }, even = f => { const m = Math.sqrt(f.reduce((a, v) => a + v * v, 0) / f.length); return f.map(v => v / m); };
    const dots = () => Float32Array.from({ length: n * n }, () => r() - .5), a = even(blur(dots(), 3)), b = even(blur(dots(), 6)), h = a.map((v, i) => v + b[i] * 1.3), at = (i, x, y) => h[((i / n | 0) + y & n - 1) * n + (i + x & n - 1)], lit = even(h.map((_, i) => at(i, -2, 1) - at(i, 2, -1) + h[i] * .35)), d = Uint8Array.from(lit, v => clamp(.5 - v * .17) * 255);
    gl.bindTexture(gl.TEXTURE_2D, crowns); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); } await pause();
  /** Height of the surface in metres, forest included. */
  const ground = (x, y) => { const m = Math.max(Math.abs(x), Math.abs(y)), l = lands[m < 7.9 ? 0 : m < 43.9 ? 1 : 2], s = (l.n - 1) / 2, u = clamp((x / l.half + 1) * s, 0, l.n - 1.001), v = clamp((1 - y / l.half) * s, 0, l.n - 1.001), i = (v | 0) * l.n + (u | 0), f = u % 1, g = v % 1; return mix(mix(l.h[i], l.h[i + 1], f), mix(l.h[i + l.n], l.h[i + l.n + 1], f), g); }, Z = h => (h - 50) * .0175;
  const fort = gl.createVertexArray(), t = new Float32Array(marks), nt = t.length / 13, cv = []; for (let i = 0; i < nt; i++) for (let k = 0; k < 3; k++) cv.push(...t.subarray(i * 13 + k * 3, i * 13 + k * 3 + 3), ...t.subarray(i * 13 + 9, i * 13 + 13)); gl.bindVertexArray(fort); buffer(new Float32Array(cv)); attr(P.MARK.at('a'), 3, gl.FLOAT, false, 28, 0); attr(P.MARK.at('n'), 3, gl.FLOAT, false, 28, 12); attr(P.MARK.at('k'), 1, gl.FLOAT, false, 28, 24);
  // the routes that come close to a hill, over the tree tops, each stretch once
  const lines = Object.values(routes).map(l => l.map(p => { const [e, n] = spot(p); return [e * 10 + OX, n * 10 + OY]; })), thread = gl.createVertexArray(), seg = gl.createBuffer(), openB = gl.createBuffer(); let spots = [], open, openV, shown = '';
  gl.bindVertexArray(thread); gl.bindBuffer(gl.ARRAY_BUFFER, seg); attr(P.LINE.at('a'), 3, gl.FLOAT, false, 32, 0); attr(P.LINE.at('b'), 3, gl.FLOAT, false, 32, 12); attr(P.LINE.at('s'), 2, gl.FLOAT, false, 32, 24); gl.bindBuffer(gl.ARRAY_BUFFER, openB); attr(P.LINE.at('open'), 1, gl.UNSIGNED_BYTE, true, 1, 0); gl.bindVertexArray(null);
  const smooth = (a, n) => { for (let k = 0; k < n; k++) a = a.map((v, i) => (a[Math.max(0, i - 1)] + v * 2 + a[Math.min(a.length - 1, i + 1)]) / 4); return a; };
  function trace(X, Y) {
    const far = 15, taken = new Set(), key = (x, y) => Math.round(x / .15) * 8192 + Math.round(y / .15), lv = []; spots = [];
    for (const l of lines.map(l => [Math.min(...l.map(p => Math.hypot(p[0] - X, p[1] - Y))), l]).filter(l => l[0] < 2).sort((a, b) => a[0] - b[0]).map(l => l[1])) {
      const d = [0]; for (let i = 1; i < l.length; i++) d.push(d[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); let pts = [], j = 0; for (let s = 0; s < d.at(-1); s += .08) { while (d[j + 1] < s) j++; const f = (s - d[j]) / (d[j + 1] - d[j] || 1); pts.push([mix(l[j][0], l[j + 1][0], f), mix(l[j][1], l[j + 1][1], f)]); }
      const xs = smooth(pts.map(p => p[0]), 2), ys = smooth(pts.map(p => p[1]), 2), fresh = xs.map((x, i) => Math.hypot(x - X, ys[i] - Y) < far && !taken.has(key(x, ys[i])));
      for (let i = 0; i < xs.length;) { if (!fresh[i]) { i++; continue; } let e = i, gap = 0; while (e < xs.length && gap < 8) { gap = fresh[e] ? 0 : gap + 1; e++; } const from = Math.max(0, i - 4), to = Math.min(xs.length, e - gap + 4); i = e; if (to - from < 50) continue;
        let top = []; for (let k = from; k < to; k++) { top.push(ground(xs[k], ys[k]) + 4); } top = smooth(top, 14).map(Z);
        const at = k => [xs[from + k], ys[from + k], top[k]]; for (let k = 0; k + 1 < top.length; k += 2) { const c = at(k), n = at(Math.min(top.length - 1, k + 2)); spots.push([...c, clamp((far - Math.hypot(c[0] - X, c[1] - Y)) / 5)]); for (const [u, v] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) lv.push(...c, ...n, u, v); } }
      for (let i = 0; i < xs.length; i++) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) taken.add(key(xs[i] + a * .15, ys[i] + b * .15));
    }
    open = new Float32Array(spots.length); openV = new Uint8Array(spots.length * 6); gl.bindBuffer(gl.ARRAY_BUFFER, seg); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lv), gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, openB); gl.bufferData(gl.ARRAY_BUFFER, openV, gl.DYNAMIC_DRAW);
  }
  /** Which parts of the routes the camera sees over the hills; changes fade in and out. */
  let turn = 0; const look = (eye, soon) => { const every = soon < 1 ? 2 : 1; turn ^= 1; for (let i = turn % every; i < spots.length; i += every) { const p = spots[i], dx = p[0] - eye[0], dy = p[1] - eye[1], dz = p[2] - eye[2], L = Math.hypot(dx, dy); let v = p[3] * clamp((L - 4) / 5); for (let s = Math.max(0, L - .7); s > 0 && v > 0; s -= Math.max(.35, (L - s) * .13)) { const t = s / L, x = eye[0] + dx * t, y = eye[1] + dy * t, z = eye[2] + dz * t; if (z > 8.2) break; v = Math.min(v, clamp(1 - (Z(ground(x, y)) + .16 - z) / .12)); } open[i] += (v - open[i]) * soon; openV.fill(open[i] * 255, i * 6, i * 6 + 6); } gl.bindBuffer(gl.ARRAY_BUFFER, openB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, openV); };
  const full = gl.createVertexArray(); gl.bindVertexArray(full); buffer(new Float32Array([-1, -1, 3, -1, -1, 3])); attr(P.LAY.at('a'), 2, gl.FLOAT, false, 8, 0); gl.bindVertexArray(null);
  let W = 0, HH = 0, ratio = 1, layer = null; const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  /** How steeply the camera must look down, on every side of a hill, to see its summit over the land around it. */
  const steep = (P, D) => { const x = P[0] * 10 + OX, y = P[1] * 10 + OY, top = Z(P[2]), d = D * 10, N = 144;
    let a = Array.from({ length: N }, (_, i) => { let t = 0; for (let k = -1; k <= 1; k++) { const w = (i + k * .5) * 360 / N * rad, s = Math.sin(w), c = Math.cos(w); for (let l = 3; l <= d + 3; l += .5) t = Math.max(t, (Z(ground(x - s * l, y - c * l) + 4) - top + mix(.5, 2.4, ease(clamp((l - d + 8) / 6)))) / Math.min(l, d)); } return Math.atan(t) / rad; });
    const raw = a; for (let k = 0; k < 24; k++) a = a.map((v, i) => Math.max(raw[i], (a[(i + N - 1) % N] + v * 2 + a[(i + 1) % N]) / 4)); for (let k = 0; k < 4; k++) a = a.map((v, i) => (a[(i + N - 1) % N] + v * 2 + a[(i + 1) % N]) / 4); return a; };
  const sides = new Map();
  const api = { info: {}, size(w, h, r) { W = w; HH = h; ratio = r; canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; },
    /** A hill, with the height the model has there. */
    pivot(p) { const [e, n] = spot(p); let z = 0; for (let a = -.06; a <= .06; a += .014) for (let b = -.06; b <= .06; b += .014) z = Math.max(z, ground((e + a) * 10 + OX, (n + b) * 10 + OY)); return [e, n, z]; },
    /** The least tilt from this side that keeps the summit in sight. */
    least(P, az, D) { const k = `${P[0]} ${D}`; if (!sides.has(k)) sides.set(k, steep(P, D)); const t = sides.get(k), u = ((az / 2.5) % 144 + 144) % 144, i = u | 0; return mix(t[i], t[(i + 1) % 144], u - i); },
    draw(at, q) {
      const a = q.az * rad, t = q.tilt * rad, sa = Math.sin(a), ca = Math.cos(a), st = Math.sin(t), ct = Math.cos(t), F = [sa * ct, ca * ct, -st], R = [ca, -sa, 0], U = [sa * st, ca * st, ct], D = q.D * 10, f = q.f, cx = q.cx, cy = q.cy, rise = UP * 10 / .0175 * q.up, X = (q.sx - cx) * D / f, Y = (cy - q.sy) * D / f, n = Math.max(.5, D * .03), fr = 1400, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const E = [at[0] * 10 + OX, at[1] * 10 + OY, Z(at[2]) * rise].map((v, i) => v - F[i] * D - R[i] * X - U[i] * Y), eye = [E[0], E[1], E[2] / rise], glow = q.glow;
      const view = new Float32Array([R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2] * rise, U[2] * rise, -F[2] * rise, 0, -dot(R, E), -dot(U, E), dot(F, E), 1]), sx = 2 * f / W, sy = 2 * f / HH, ox = 2 * cx / W - 1, oy = 1 - 2 * cy / HH, proj = new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, -ox, -oy, -(fr + n) / (fr - n), -1, 0, 0, -2 * fr * n / (fr - n), 0]), M = mul(proj, view);
      gl.viewport(0, 0, canvas.width, canvas.height); const bottom = Math.min(canvas.height, Math.ceil((q.clip ?? HH) * ratio)); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, canvas.height - bottom, canvas.width, bottom); // only what is not under the drawer
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      const use = k => { const { p, u } = P[k]; gl.useProgram(p); gl.uniformMatrix4fv(u.M, false, M); gl.uniform3fv(u.E, eye); gl.uniform2f(u.thick, Math.max(0, q.h0) * 10, q.hs); return u; }; gl.activeTexture(gl.TEXTURE0);
      use('MARK'); gl.bindVertexArray(fort); gl.drawArrays(gl.TRIANGLES, 0, nt * 3);
      let u = use('LAND'); gl.uniform1i(u.pic, 0); gl.uniform1i(u.crowns, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, crowns); gl.activeTexture(gl.TEXTURE0); for (const l of lands) { gl.bindTexture(gl.TEXTURE_2D, l.tex); gl.uniform3fv(u.G, l.G); gl.bindVertexArray(l.vao); gl.drawElements(gl.TRIANGLES, l.count, gl.UNSIGNED_INT, 0); }
      const key = `${at[0]} ${at[1]}`; if (glow > .01 && shown !== key) { shown = key; trace(at[0] * 10 + OX, at[1] * 10 + OY); }
      if (glow > .01 && spots.length) {
        const w = canvas.width, h = canvas.height; if (layer?.w !== w || layer.h !== h) { if (layer) { gl.deleteTexture(layer.t); gl.deleteFramebuffer(layer.f); } const t = gl.createTexture(), b = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); layer = { w, h, t, f: b }; }
        look(eye, q.soon ?? .3); gl.bindFramebuffer(gl.FRAMEBUFFER, layer.f); gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); u = use('LINE'); gl.uniform2f(u.W, W, HH); gl.uniform1f(u.wide, 11); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.bindVertexArray(thread); gl.drawArrays(gl.TRIANGLES, 0, spots.length * 6);
        gl.blendEquation(gl.FUNC_ADD); gl.bindFramebuffer(gl.FRAMEBUFFER, null); u = use('LAY'); gl.bindTexture(gl.TEXTURE_2D, layer.t); gl.uniform1f(u.glow, glow); gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE); gl.bindVertexArray(full); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); }
      gl.bindVertexArray(null);
    } };
  return lost() ? null : api;
}
