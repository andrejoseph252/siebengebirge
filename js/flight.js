/*
 * The flight from the range on Explore to one hill. The picture of the range (icons/range.webp) is one view of a real terrain model.
 * This file draws the same model with the same light and haze, so that the camera can leave the picture and go anywhere.
 * World: kilometres east and north of C, heights stretched by UP as in the picture. Screen: CSS pixels.
 */
const C = [7.2297, 50.6738], KX = 70.55, KY = 111.23, UP = 215 / 88 / 1000;
const START = { az: 151, f: 1320, d: 15, cx: .33, h: 270 / 88, top: 153 - 270 }; // the camera of tools/build_range.py
const rad = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
const VERT = `#version 300 es
precision highp float; in vec3 a; uniform vec3 P, K, S; uniform vec4 T, V; uniform vec2 W; uniform float H; out vec2 uv; out float z, high;
void main() { float hi = a.z * .25; vec2 en = (a.xy / T.y * 2. - 1.) * T.x; en.y = -en.y; vec3 r = vec3(en - P.xy, (hi - 50.) * H - P.z);
  float x = r.x * T.z - r.y * T.w, y = r.x * T.w + r.y * T.z, up = y * V.y + r.z * V.x; z = y * V.x - r.z * V.y + K.x; high = hi;
  float sx = K.y * z + V.z * x + S.x, sy = K.z * z - V.z * up + S.y; uv = a.xy / T.y;
  gl_Position = vec4(sx * 2. / W.x - z, z - sy * 2. / W.y, z * 1.02 - .4, z); }`;
const FRAG = `#version 300 es
precision highp float; uniform sampler2D pic; uniform vec2 haze; uniform float deep; in vec2 uv; in float z, high; out vec4 c;
void main() { vec3 rgb = pow(texture(pic, uv).rgb, vec3(1. + .32 * deep, 1. + .24 * deep, 1. + .3 * deep)), page = vec3(.988, .992, .98), air = vec3(.816, .871, .878); rgb = mix(rgb, vec3(dot(rgb, vec3(.3, .6, .1))), .16 * deep); float d = max(z - haze.x, 0.) * haze.y, mist = exp(-max(high - 70., 0.) / 85.);
  float a = 1. - exp(-(d * .15 + d * d * .05 * (.5 + mist))); rgb = mix(rgb, mix(air, page, clamp((d - 2.7) / 3., 0., 1.)), a); float o = 1. - smoothstep(3.6, 6.2, d); c = vec4(rgb * o, o); }`;
/** Where each flight ends: looking direction, tilt, distance in km, and how much is in view. Chosen by eye, hill by hill. */
export const ENDS = { drachenfels: { az: 72, tilt: 12, d: 3, deep: 1.5 }, wolkenburg: { az: 60, tilt: 13, d: 2.9, deep: 1.5 }, petersberg: { az: 112, tilt: 13, d: 3.4 }, nonnenstromberg: { az: 172, tilt: 14, d: 3.2, deep: 0 }, oelberg: { az: 204, tilt: 12, d: 3.5, deep: .1 }, lohrberg: { az: 134, tilt: 13, d: 3.1, deep: .6 }, loewenburg: { az: 126, tilt: 13, d: 3.2 } };

const bitmap = async f => createImageBitmap(await (await fetch(f)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
export async function createFlight(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) return null;
  const parts = await Promise.all(['near', 'wide'].map(async n => [await bitmap(`sketch/${n}.webp`), await bitmap(`sketch/${n}-h.webp`)]));
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; }, prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
  const u = Object.fromEntries(['P', 'K', 'S', 'T', 'V', 'W', 'H', 'haze', 'deep'].map(k => [k, gl.getUniformLocation(prog, k)])), aniso = gl.getExtension('EXT_texture_filter_anisotropic'); gl.enable(gl.DEPTH_TEST);
  const meshes = parts.map(([pic, high], k) => {
    const n = high.width, half = [3.6, 7.6][k], cv = new OffscreenCanvas(n, n), g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(high, 0, 0); const px = g.getImageData(0, 0, n, n).data;
    const v = new Uint16Array(n * n * 4), hole = k ? 3.6 - 15.2 / (n - 1) : 0; // the wide land has a hole where the near land lies
    for (let i = 0; i < n * n; i++) { const c = i % n, r = i / n | 0, rim = !k && (c === 0 || r === 0 || c === n - 1 || r === n - 1); v[i * 4] = c; v[i * 4 + 1] = r; v[i * 4 + 2] = (px[i * 4] << 8 | px[i * 4 + 1]) - (rim ? 120 : 0); }
    const idx = [], at = q => Math.abs(q / (n - 1) * 2 - 1) * half; for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) { if (k && Math.max(at(c), at(c + 1)) < hole && Math.max(at(r), at(r + 1)) < hole) continue; const i = r * n + c; idx.push(i, i + n, i + 1, i + 1, i + n, i + n + 1); }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.UNSIGNED_SHORT, false, 8, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, pic); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return { vao, tex, count: idx.length, n: n - 1, half, px, w: n };
  });
  /** Height in metres on the model. */
  const land = (e, n) => { const m = meshes[0], c = Math.round((e / m.half + 1) / 2 * m.n), r = Math.round((1 - n / m.half) / 2 * m.n), i = (r * m.w + c) * 4; return (m.px[i] << 8 | m.px[i + 1]) / 4; };
  let W = 0, HH = 0;
  const api = {
    size(w, h, ratio = Math.min(devicePixelRatio, 2)) { W = w; HH = h; canvas.width = w * ratio; canvas.height = h * ratio; canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; },
    pivot(p) { const e = (p[0] - C[0]) * KX, n = (p[1] - C[1]) * KY; let z = 0; for (let a = -.06; a <= .06; a += .014) for (let b = -.06; b <= .06; b += .014) z = Math.max(z, land(e + a, n + b)); return [e, n, z]; },
    /** The camera of the still picture, when that picture is `w` wide with its corner at x, y. */
    still(P, x, y, w) {
      const k = w / 402, a = START.az * rad, right = P[0] * Math.cos(a) - P[1] * Math.sin(a) - START.cx, ahead = P[0] * Math.sin(a) + P[1] * Math.cos(a), D = START.d + ahead, f = START.f * k, cx = x + 201 * k, cy = y + START.top * k;
      return { az: START.az, tilt: 0, D, f, cx, cy, sx: cx + f * right / D, sy: cy + f * (START.h - (P[2] - 50) * UP) / D, up: 1, h0: START.d - 1.2, hs: 1 };
    },
    draw(P, q) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const a = q.az * rad, t = q.tilt * rad; gl.uniform3f(u.P, P[0], P[1], (P[2] - 50) * UP * q.up); gl.uniform1f(u.H, UP * q.up); gl.uniform2f(u.W, W, HH); gl.uniform3f(u.K, q.D, q.cx, q.cy);
      gl.uniform4f(u.V, Math.cos(t), Math.sin(t), q.f, 0); gl.uniform3f(u.S, (q.sx - q.cx) * q.D, (q.sy - q.cy) * q.D, 0); gl.uniform2f(u.haze, q.h0, q.hs); gl.uniform1f(u.deep, q.deep ?? 0);
      for (const m of meshes) { gl.uniform4f(u.T, m.half, m.n, Math.cos(a), Math.sin(a)); gl.bindVertexArray(m.vao); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); }
    },
  };
  return api;
}
export { mix, clamp, ease };
