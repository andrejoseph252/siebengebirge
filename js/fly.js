/*
 * Tapping a hill in the range on Explore: the hills rise out of the drawer, the camera flies to the hill and swings around it, and
 * its name glides into the title of its page. Going back flies out again. Everything hangs on two springs, so it can turn around at any moment.
 */
import { createFlight, ENDS, mix, clamp, ease } from './flight.js';
const still = matchMedia('(prefers-reduced-motion: reduce)');
/** A critically damped spring towards 0 or 1. */
const spring = w => ({ w, x: 0, v: 0, to: 0, step(dt) { const w = this.w, y = this.x - this.to, c = this.v + w * y, e = Math.exp(-w * dt); this.x = this.to + (y + c * dt) * e; this.v = (c - w * (y + c * dt)) * e; if (Math.abs(this.x - this.to) < 4e-4 && Math.abs(this.v) < 2e-3) { this.x = this.to; this.v = 0; return false; } return true; } });
const offset = (el, up) => { let x = 0, y = 0; for (let e = el; e && e !== up; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };

export function createFly({ sheet, drawer, map, icon, hills }) {
  const box = document.createElement('div'); box.id = 'fly'; box.hidden = true; box.innerHTML = `<i class="sky"></i><canvas></canvas><button class="glass round" aria-label="Show on the map">${icon('map')}</button>`;
  const back = document.createElement('div'); back.id = 'flyAgain'; back.hidden = true; back.innerHTML = `<button class="glass round" aria-label="Show the hill">${icon('hill')}</button>`; document.querySelector('#tools').after(box, back);
  const [sky, canvas, toMap] = box.children, tag = document.createElement('b'); tag.id = 'flyName'; tag.hidden = true; document.body.append(tag);
  let F = null, now = null, frame = 0, last = 0;
  const p = spring(4.6), q = spring(13), m = spring(5.5);
  const top = () => sheet.getBoundingClientRect().top;
  /** Where part of the drawer will be once the drawer has come to rest. */
  const rest = el => { const [x, y] = offset(el, sheet); return { x, y: innerHeight - drawer.target + y }; };
  const strip = el => ({ ...rest(el), w: el.offsetWidth, h: el.offsetHeight });

  function pose() {
    const s = F.still(now.P, now.strip.x, now.strip.y, now.strip.w), end = ENDS[now.id], w = innerWidth, free = Math.min(top(), innerHeight), k = Math.min(w, 520) / 402 * clamp(free / 437, .8, 1.35), t = p.x, late = t < 0 ? t : t ** 1.35;
    const a = { az: mix(s.az, end.az, late) + (now.turn + now.drift) * clamp(t), tilt: mix(s.tilt, end.tilt, ease(clamp(t))), D: Math.exp(mix(Math.log(s.D), Math.log(end.d), t)), f: mix(s.f, 760 * k, t), cx: mix(s.cx, w / 2, t), cy: mix(s.cy, free * .44, t), sx: mix(s.sx, w / 2 + (end.x || 0) * k, t), sy: mix(s.sy, free * .43, t), up: 1, h0: 0, hs: mix(1, end.haze || 2, t), deep: clamp(t) * (end.deep ?? 1) };
    a.h0 = mix(s.h0 - s.D, .3, t) + a.D; if (!m.x) return a;
    // Down onto the map: the camera climbs until it looks straight down, with north up and at the scale of the map.
    const u = m.x, e = ease(clamp(u)), g = map(), at = g.project(now.p), one = g.project([now.p[0], now.p[1] + 1 / 111.23]), scale = Math.hypot(one.x - at.x, one.y - at.y), D = Math.exp(mix(Math.log(a.D), Math.log(14), e)), px = Math.exp(mix(Math.log(a.f / a.D), Math.log(scale), e));
    const az = ((a.az % 360) + 540) % 360 - 180;
    return { az: mix(az, 0, e), tilt: mix(a.tilt, 90, e), D, f: px * D, cx: mix(a.cx, at.x, e), cy: mix(a.cy, at.y, e), sx: mix(a.sx, at.x, e), sy: mix(a.sy, at.y, e), up: mix(1, .4, e), h0: D + mix(a.h0 - a.D, 3, e), hs: mix(a.hs, 0, e), deep: a.deep };
  }
  function paint() {
    const t = clamp(q.x), W = innerWidth, y = top(), landed = q.to === 1 && q.x > .995, b = mix(now.strip.y + now.strip.h, y, t), r = 36 * t;
    box.style.zIndex = landed ? 1 : 3; box.style.clipPath = landed ? '' : `path("M0 0H${W}V${(b + r).toFixed(1)}A${r} ${r} 0 0 0 ${(W - r).toFixed(1)} ${b.toFixed(1)}H${r.toFixed(1)}A${r} ${r} 0 0 0 0 ${(b + r).toFixed(1)}Z")`;
    const over = 1 - clamp((m.x - .72) / .26); sky.style.opacity = clamp(t * 1.6) * over; canvas.style.opacity = over * now.fade; toMap.style.opacity = clamp(p.x * 4 - 3) * (1 - clamp(m.x * 4)); toMap.style.pointerEvents = p.to && !m.to ? 'auto' : 'none';
    document.body.classList.toggle('flown', p.to === 1 && m.x < .9); F.draw(now.P, pose());
    if (!tag.hidden) { const n = clamp(q.x), a = now.from, c = now.title; tag.style.opacity = p.to ? 1 : clamp(n * 2.5 - 1.5); tag.style.transform = `translate(${mix(a.x, c.x, n)}px,${mix(a.y, c.y, n) - Math.sin(n * Math.PI) * 10}px) scale(${mix(a.size / c.size, 1, n)})`; }
  }
  function land(on) { tag.hidden = true; if (now.h1) now.h1.style.visibility = ''; if (now.label) now.label.style.visibility = ''; }
  function tick(t) {
    frame = 0; if (!now) return; const dt = Math.min(.034, Math.max(0, (t - last) / 1000 || 0)); last = t; let busy = q.step(dt); busy = p.step(dt) || busy; busy = m.step(dt) || busy;
    if (p.to && p.x > .5 && !m.to && !now.held) { const left = now.way * 9 - now.drift; if (Math.abs(left) > .05) { now.drift += left * dt / 4.5; busy = true; } } // it comes to rest slowly
    if (now.spin) { now.turn += now.spin * dt; now.spin *= Math.exp(-dt * 3); if (Math.abs(now.spin) < .3) now.spin = 0; busy = true; }
    if (Math.abs(top() - now.top) > .3) { now.top = top(); busy = true; }
    if (!tag.hidden && Math.abs(q.x - q.to) < .004) land();
    if (now.img) now.img.nextElementSibling.style.opacity = clamp(1.2 - p.x * 6);
    if (!p.to && p.x < .012) { now.img.style.opacity = 1; now.fade = Math.max(0, now.fade - dt / .12); busy = true; if (!now.fade) return stop(); }
    paint(); back.hidden = !(m.to && m.x > .9);
    if (busy) wake(); else if (p.to && !still.matches) setTimeout(() => now && wake(), 250); // the drawer may move
  }
  const wake = () => { frame ||= requestAnimationFrame(tick); };
  function stop() { land(); if (now?.img) now.img.style.opacity = now.img.nextElementSibling.style.opacity = ''; document.body.classList.remove('flown'); box.hidden = back.hidden = true; now = null; }
  function name(from, title, text) { const s = getComputedStyle(title); tag.textContent = text; tag.hidden = false; now.from = from; now.title = { ...rest(title), size: parseFloat(s.fontSize) }; }

  box.addEventListener('pointerdown', e => { if (e.target.closest('button') || !now || !p.to) return; now.held = { x: e.clientX, t: e.timeStamp, v: 0 }; now.spin = 0; box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', e => { const h = now?.held; if (!h) return; const d = (h.x - e.clientX) * .28, dt = Math.max(1, e.timeStamp - h.t); now.turn += d; h.v = h.v * .5 + d / dt * 500; h.x = e.clientX; h.t = e.timeStamp; wake(); });
  for (const k of ['pointerup', 'pointercancel']) box.addEventListener(k, () => { if (!now?.held) return; now.spin = now.held.v; now.held = null; now.way = 0; now.turn += now.drift; now.drift = 0; wake(); });
  toMap.onclick = () => { m.to = 1; last = performance.now(); wake(); }; back.firstChild.onclick = () => { m.to = 0; box.hidden = back.hidden = true; box.hidden = false; last = performance.now(); wake(); };

  return {
    /** Fetch the land once Explore is open, so that the first tap finds it ready. */
    ready: () => createFlight(canvas).then(f => { F = f; }).catch(e => console.warn(e)), get F() { return F; }, get now() { return now; }, p, q, m, wake,
    /** Before the drawer changes. Returns what to do once the new page is in place. */
    turn(path) {
      if (!F || drawer.wide) return; const id = path.startsWith('place/') && path.slice(6), old = drawer.page, img = old?.querySelector('.range:not([hidden]) img');
      if (id && ENDS[id] && img && ui().tapped) {
        const label = old.querySelector(`.range g[data-arg="${path}"] text`), a = label.getBoundingClientRect(), s = img.getBoundingClientRect(), flying = now?.id === id, hill = hills.find(h => h.id === id);
        now = { id, p: hill.p, P: F.pivot(hill.p), strip: { x: s.x, y: s.y, w: s.width, h: s.height }, turn: 0, drift: 0, way: Math.sign(ENDS[id].az - 151), fade: 1, spin: 0, top: 0 }; if (!flying) { p.x = p.v = q.x = q.v = 0; } m.x = m.v = m.to = 0; m.w = 5.5; p.to = q.to = 1; p.w = 4.6; F.size(innerWidth, innerHeight); box.hidden = false; back.hidden = true; img.style.visibility = label.style.visibility = 'hidden';
        return page => { const h1 = page.querySelector('h1'); now.h1 = h1; h1.style.visibility = 'hidden'; name({ x: a.x, y: a.y, size: 12.5 * s.width / 402 }, h1, hill.name); if (still.matches) { p.x = q.x = 1; land(); } last = performance.now(); paint(); wake(); };
      }
      if (now && path === 'explore') {
        p.to = q.to = 0; m.to = 0; p.w = 6; m.w = 7; now.spin = 0; const id0 = now.id; box.hidden = false; back.hidden = true;
        return page => { const img = page.querySelector('.range img'); if (!img || page.querySelector('.range').hidden) return stop(); const s = strip(img), label = page.querySelector(`.range g[data-arg="place/${id0}"] text`), svg = label.ownerSVGElement, k = s.w / 402, bb = label.getBBox(); now.strip = s; now.label = label; now.img = img; img.style.opacity = 0; img.nextElementSibling.style.opacity = 0; 
          const h1 = now.title; tag.hidden = false; now.from = { x: s.x + bb.x * k, y: s.y + bb.y * k, size: 12.5 * k }; if (still.matches) return stop(); last = performance.now(); wake(); };
      }
      if (now) { const was = box; was.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200 }).onfinish = () => stop(); }
    },
  };
  function ui() { return { tapped: true }; }
}
