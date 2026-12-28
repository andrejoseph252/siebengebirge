// The paths within reach, drawn straight on the map's own canvas. The time is one number for the graphics chip, so the light follows a finger without the map cutting its lines again.
import { MercatorCoordinate } from '../vendor/maplibre-gl.mjs';

const VERT = `#version 300 es
in vec2 corner; in vec4 ab; in vec3 mw; uniform vec2 size, origin; uniform float scale, width, street; out vec2 at; flat out vec2 b; flat out vec2 m; flat out float r, path;
void main() { vec2 a = ab.xy * scale; b = ab.zw * scale - a; path = mw.z; r = width * mix(street, 1., path) * .5; float l = max(length(b), 1e-4); vec2 u = b / l, n = vec2(-u.y, u.x); float e = r + 1.;
  at = u * mix(-e, l + e, corner.x) + n * corner.y * e; m = mw.xy; vec2 p = (origin + a + at) / size * 2. - 1.; gl_Position = vec4(p.x, -p.y, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 at; flat in vec2 b; flat in vec2 m; flat in float r, path; uniform float time, dusk, px, calm; uniform vec4 edge; uniform vec3 near, far, lead, nearDark, farDark; out vec4 color;
void main() { float h = clamp(dot(at, b) / max(dot(b, b), 1e-6), 0., 1.), t = mix(m.x, m.y, h); if (t > time || r <= 0.) discard; float a = clamp((r - length(at - b * h)) * px + .5, 0., 1.); if (a <= 0.) discard;
  if (edge.a > 0.) { color = vec4(mix(edge.rgb, vec3(.55, .5, .38), calm), 1.) * a; return; } float k = clamp(t / max(time, 1.), 0., 1.); vec3 c = mix(mix(near, far, k), mix(nearDark, farDark, k), smoothstep(dusk - 1., dusk + 1., t)); c = mix(c, lead, smoothstep(time - 7., time, t) * .8 * path); c = mix(c, vec3(.97, .94, .82), max(calm * .62, (1. - path) * .35)); color = vec4(c, 1.) * a; }`;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const wide = (z, [a, b, c]) => { const f = (z0, z1, u, v) => u + (v - u) * (1.5 ** (z - z0) - 1) / (1.5 ** (z1 - z0) - 1); return z <= 11 ? a : z < 14 ? f(11, 14, a, b) : z < 17 ? f(14, 17, b, c) : c; };

export function glow() {
  let map, gl, prog, vao, buf, count = 0, lines = null, o = null, U; const state = { time: 0, dusk: 1e9, calm: 0 };
  const load = () => {
    const f = new Float32Array(lines.length * 7); o = MercatorCoordinate.fromLngLat(lines[0][0]);
    lines.forEach(([a, b, ta, tb, path], i) => { const p = MercatorCoordinate.fromLngLat(a), q = MercatorCoordinate.fromLngLat(b); f.set([(p.x - o.x) * 65536, (p.y - o.y) * 65536, (q.x - o.x) * 65536, (q.y - o.y) * 65536, ta, tb, path ? 1 : 0], i * 7); });
    count = lines.length; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, null);
  };
  return {
    id: 'glow', type: 'custom', renderingMode: '2d', state,
    /** [[a, b, minutes at a, minutes at b, on a permitted path]] */
    lines(l) { lines = l; if (gl && l) load(); if (!l) count = 0; map?.triggerRepaint(); },
    onAdd(m, g) {
      map = m; gl = g; const sh = (t, s) => { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); return q; };
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return console.error(gl.getProgramInfoLog(prog));
      U = Object.fromEntries(['size', 'origin', 'scale', 'width', 'street', 'time', 'dusk', 'calm', 'px', 'edge', 'near', 'far', 'lead', 'nearDark', 'farDark'].map(k => [k, gl.getUniformLocation(prog, k)]));
      const at = k => gl.getAttribLocation(prog, k), quad = gl.createBuffer(); vao = gl.createVertexArray(); buf = gl.createBuffer(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(at('corner')); gl.vertexAttribPointer(at('corner'), 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const [k, n, off] of [['ab', 4, 0], ['mw', 3, 16]]) { gl.enableVertexAttribArray(at(k)); gl.vertexAttribPointer(at(k), n, gl.FLOAT, false, 28, off); gl.vertexAttribDivisor(at(k), 1); }
      gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); if (lines) load();
    },
    render() {
      if (!count || !U || state.time <= 0) return; const z = map.getZoom(), c = gl.canvas, w = map.getContainer().clientWidth, h = map.getContainer().clientHeight, p = map.project(o.toLngLat());
      gl.useProgram(prog); gl.bindVertexArray(vao); gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.colorMask(true, true, true, true);
      gl.uniform2f(U.size, w, h); gl.uniform2f(U.origin, p.x, p.y); gl.uniform1f(U.scale, 512 * 2 ** z / 65536); gl.uniform1f(U.px, c.width / w); gl.uniform1f(U.time, state.time); gl.uniform1f(U.dusk, state.dusk); gl.uniform1f(U.calm, state.calm);
      for (const [k, v] of Object.entries({ near: '#D96500', far: '#FFD13B', lead: '#FFF8D6', nearDark: '#3F478F', farDark: '#8C95E4' })) gl.uniform3fv(U[k], rgb(v));
      gl.uniform1f(U.width, wide(z, [3.8, 6.4, 13.4])); gl.uniform1f(U.street, 0); gl.uniform4f(U.edge, .27, .22, .13, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.uniform1f(U.width, wide(z, [2.6, 4.6, 10.6])); gl.uniform1f(U.street, .42); gl.uniform4f(U.edge, 0, 0, 0, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); gl.bindVertexArray(null);
    },
  };
}
