/*
 * Tapping a hill in the range on Explore: the hills rise out of the drawer, the camera flies to the hill and swings around it, and its name
 * glides into the title of its page. A drag turns the hill, a button tilts the camera down onto the map, and closing the page flies back out.
 * Everything hangs on three springs (p the flight, q the frame around it, m the way down to the map), so it can turn around at any moment.
 */
import { createFlight, ENDS, still, from, mix, clamp, ease } from './flight.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** A critically damped spring towards 0 or 1. w is its speed. */
const spring = w => ({ w, x: 0, v: 0, to: 0, step(dt) { const { w } = this, y = this.x - this.to, c = this.v + w * y, e = Math.exp(-w * dt); this.x = this.to + (y + c * dt) * e; this.v = (c - w * (y + c * dt)) * e; if (Math.abs(this.x - this.to) < 4e-4 && Math.abs(this.v) < 2e-3) { this.x = this.to; this.v = 0; return false; } return true; }, set(x) { this.x = this.to = x; this.v = 0; } });
const blend = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, k === 'D' ? Math.exp(mix(Math.log(a.D), Math.log(b.D), t)) : mix(a[k], b[k], t)]));

export function createFly({ sheet, drawer, map, icon, hills, landed }) {
  const box = document.createElement('div'); box.id = 'fly'; box.hidden = true; box.innerHTML = `<i class="sky"></i><canvas aria-hidden="true"></canvas><button class="glass round" aria-label="Show on the map">${icon('map')}</button>`;
  const again = document.createElement('button'); again.id = 'flyAgain'; again.className = 'glass round'; again.hidden = true; again.ariaLabel = 'Show the hill'; again.innerHTML = icon('hill'); const tools = document.querySelector('#tools'); tools.after(box, again);
  const [sky, canvas, toMap] = box.children, tag = document.createElement('b'); tag.id = 'flyName'; tag.hidden = true; tag.ariaHidden = true; document.body.append(tag);
  let F = null, now = null, frame = 0, last = 0, asked = 0, coming = null, held = null, sharp = Math.min(devicePixelRatio, 2), dots = 0, slow = 0, drawn = 0; const best = Math.min(devicePixelRatio, 2.5);
  const p = spring(4.6), q = spring(13), m = spring(5.5), top = () => sheet.getBoundingClientRect().top;
  /** Where part of the drawer will be once the drawer has come to rest. */
  const rest = el => { let x = 0, y = 0; for (let e = el; e && e !== sheet; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y: innerHeight - drawer.target + y - (drawer.body.contains(el) ? drawer.body.scrollTop : 0) }; };

  /** How many dots a pixel gets: fewer while something moves, all of them once it rests. */
  const fit = r => { if (r !== dots) F.size(innerWidth, innerHeight, dots = r); };
  function pose() {
    const s = now.start, end = ENDS[now.id], w = innerWidth, free = Math.min(now.top, innerHeight), k = Math.min(w, 520) / 402 * clamp(free / 437, .8, 1.35), t = p.x, u = clamp(t);
    const aside = clamp(1 - Math.abs(now.turn + now.drift) / 70), hero = { az: end.az, tilt: end.tilt, D: end.d, f: 777 * k, cx: w / 2, cy: free * .5, sx: w * mix(.5, end.sx ?? .5, aside), sy: free * (end.sy ?? .34), up: .7163, h0: 0, hs: 1, veil: 0, glow: .62 };
    const a = blend(s, hero, t); a.az = mix(s.az, hero.az, u ** 1.35) + (now.turn + now.drift) * u; a.tilt = mix(s.tilt, Math.max(hero.tilt, F.least(now.P, a.az, end.d)), ease(u)); a.h0 = a.D * mix(s.h0 / s.D, 0, u); a.veil = clamp(a.veil); a.glow = .62 * clamp(t * 3 - 2); if (!m.x) return a;
    // Down onto the map: the camera climbs until it looks straight down, with north up and at the scale of the map.
    const g = map(), at = g.project(now.p), one = g.project([now.p[0], now.p[1] + 1 / 111.23]), D = 14, e = ease(clamp(m.x)), b = blend(a, { az: 0, tilt: 90, D, f: Math.hypot(one.x - at.x, one.y - at.y) * D, cx: at.x, cy: at.y, sx: at.x, sy: at.y, up: .3, h0: 0, hs: 0, veil: 0, glow: a.glow }, e);
    b.az = mix(((a.az % 360) + 540) % 360 - 180, 0, e); b.f = Math.exp(mix(Math.log(a.f / a.D), Math.log(Math.hypot(one.x - at.x, one.y - at.y)), e)) * b.D; return b;
  }
  function paint() {
    const t = clamp(q.x), W = innerWidth, y = now.top, there = q.to === 1 && q.x > .995, b = mix(now.edge, y, t), r = 36 * t, over = 1 - clamp((m.x - .72) / .26), down = m.to === 1 && over === 0;
    box.style.zIndex = there ? 1 : 3; box.style.clipPath = there ? '' : `path("M0 0H${W}V${(b + r).toFixed(1)}A${r} ${r} 0 0 0 ${(W - r).toFixed(1)} ${b.toFixed(1)}H${r.toFixed(1)}A${r} ${r} 0 0 0 0 ${(b + r).toFixed(1)}Z")`;
    sky.style.opacity = clamp(t * 1.6) * over; canvas.style.opacity = over * now.fade; toMap.style.opacity = clamp(p.x * 4 - 3) * (1 - clamp(m.x * 4)) * clamp((y - 100) / 100); toMap.style.pointerEvents = p.to && !m.to && y > 120 ? '' : 'none';
    box.hidden = down; if (again.hidden === down) { again.hidden = !down; again.style.top = `${tools.getBoundingClientRect().bottom + 12}px`; } document.body.classList.toggle('flown', p.to === 1 && !down);
    if (!down && y > 60) { fit(now.rest ? best : sharp); F.draw(now.P, { ...(now.pose = pose()), clip: there && y > innerHeight * .7 ? innerHeight : b + r }); }
    if (!tag.hidden) { const a = now.name, c = now.title; tag.style.opacity = p.to ? 1 : clamp(t * 2.5 - 1.5); tag.style.transform = `translate(${mix(a.x, c.x, t)}px,${mix(a.y, c.y, t) - Math.sin(t * Math.PI) * 10}px) scale(${mix(a.size / c.size, 1, t)})`; }
    if (now.img) { now.img.style.opacity = +(now.fade < 1); now.img.nextElementSibling.style.opacity = clamp(1.2 - p.x * 6); }
  }
  const show = () => { tag.hidden = true; if (now?.h1) now.h1.style.visibility = ''; };
  function stop() { show(); if (now?.img) now.img.style.opacity = now.img.nextElementSibling.style.opacity = ''; if (now) clearTimeout(now.late); now = null; cancelAnimationFrame(frame); frame = 0; box.hidden = again.hidden = true; document.body.classList.remove('flown'); p.set(0); q.set(0); m.set(0); F?.size(1, 1, dots = 1); }
  /** A phone that cannot keep up gets a slightly softer picture. */
  function pace(ms) { if (ms > 200 || p.x < .02) return; drawn++; if (ms > 24) slow++; if (drawn < 24) return; if (slow > 9 && sharp > 1.5) { sharp = Math.max(1.5, sharp * .85); } drawn = slow = 0; }
  function tick(t) {
    frame = 0; if (!now) return; const ms = Math.max(0, t - last), dt = Math.min(.05, ms / 1000); last = t; let busy = q.step(dt); busy = p.step(dt) || busy; busy = m.step(dt) || busy; if (now.warm) pace(ms); now.warm = true;
    if (p.to && p.x > .5 && !m.to && !now.held) { const left = now.way * 9 - now.drift; if (Math.abs(left) > .25) { now.drift += left * dt / 4.5; busy = true; } } // it goes on turning a little and comes to rest
    if (now.spin) { now.turn += now.spin * dt; now.spin *= Math.exp(-dt * 3); if (Math.abs(now.spin) < .3) now.spin = 0; busy = true; }
    if (!p.to && now.bent) { now.start = blend(now.start, now.home, 1 - Math.exp(-dt * 9)); busy = true; }
    now.top = top(); if (!tag.hidden && Math.abs(q.x - q.to) < .004) show();
    if (!p.to && p.x < .012) { now.fade = Math.max(0, now.fade - dt / .12); busy = true; if (!now.fade) return stop(); }
    now.rest = !busy && !now.held && !m.x; paint(); if (busy) wake(true); else now.warm = false;
  }
  const wake = on => { if (!on && !frame) last = performance.now(); frame ||= requestAnimationFrame(tick); };

  box.addEventListener('pointerdown', e => { if (e.target.closest('button') || !now || !p.to || m.to || now.held) return; now.held = { x: e.clientX, t: e.timeStamp, v: 0, id: e.pointerId }; now.spin = 0; box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', e => { const h = now?.held; if (h?.id !== e.pointerId) return; const d = (h.x - e.clientX) * .28, dt = Math.max(1, e.timeStamp - h.t); now.turn += d; h.v = h.v * .5 + d / dt * 500; h.x = e.clientX; h.t = e.timeStamp; wake(); });
  for (const k of ['pointerup', 'pointercancel']) box.addEventListener(k, e => { const h = now?.held; if (h?.id !== e.pointerId) return; now.spin = e.timeStamp - h.t > 90 ? 0 : clamp(h.v, -160, 160); now.held = null; now.way = 0; now.turn += now.drift; now.drift = 0; wake(); });
  toMap.onclick = () => { landed(); m.w = 5.5; m.to = 1; wake(); }; again.onclick = () => { m.to = 0; wake(); };
  canvas.addEventListener('webglcontextlost', () => { F = null; asked = 0; stop(); });
  addEventListener('resize', () => { if (!now) return; if (drawer.wide || !p.to) return stop(); dots = 0; fit(sharp); now.top = top(); wake(); });

  return {
    get busy() { return !!now; }, get state() { return now && { ...now, p: p.x, q: q.x, m: m.x, sharp }; }, get ready() { return !!F; }, /** The map is out of sight. */ get covers() { return !!now && q.x > .9 && !m.x; },
    /** Fetch the land soon after Explore opens, so that a tap finds it ready. Without it, or with reduced motion, a tap simply opens the page. */
    want() { if (F || asked || drawer.wide || calm.matches) return; asked = 1; coming = new Promise(r => setTimeout(r, 300)).then(() => createFlight(canvas)).then(f => { F = f; if (f && !now) { f.size(8, 8, 1); f.draw([0, 0, 50], still([0, 0, 50], 0, 0, 8)); f.size(1, 1, 1); } }).catch(() => { asked = 0; }).then(() => { coming = null; }); },
    /** A tap on a hill before the land is there: its name breathes until the flight can start, for five seconds at most. Any other tap calls it off. */
    hold(path, go) {
      held?.(); const label = coming && !drawer.wide && !calm.matches && drawer.page?.querySelector(`.range:not([hidden]) g[data-arg="${path}"]`); if (!label) return false; const page = drawer.page;
      label.classList.add('soon'); const off = held = () => { held = null; label.classList.remove('soon'); }; Promise.race([coming, new Promise(r => setTimeout(r, 5000))]).then(() => { if (held !== off) return; off(); if (drawer.page === page) go(); }); return true;
    },
    /** The drawer moved. */
    moved() { if (now && !frame) wake(); },
    /** Before the drawer changes to `path`. Returns what to do once the new page is in place, if there is a flight. */
    turn(path) {
      if (!F || drawer.wide || calm.matches) return; const id = path.startsWith('place/') ? path.slice(6) : '', old = drawer.page, range = old?.querySelector('.range:not([hidden])'), hill = hills.find(h => h.id === id);
      if (ENDS[id] && range) {
        const img = range.firstElementChild, label = range.querySelector(`g[data-arg="${path}"] text`), a = label.getBoundingClientRect(), s = img.getBoundingClientRect(); if (s.bottom < 80 || s.top > innerHeight - 60) return;
        const P = F.pivot(hill.p), flying = now && now.pose, start = flying ? from(now.pose, now.P, P) : still(P, s.x, s.y, s.width), edge = flying ? mix(now.edge, now.top, clamp(q.x)) : s.bottom;
        if (now) { show(); clearTimeout(now.late); } now = { id, p: hill.p, P, start, bent: !!flying, edge, top: top(), turn: 0, drift: 0, way: Math.sign(ENDS[id].az - start.az), fade: 1, spin: 0 };
        p.set(0); q.set(0); m.set(0); p.to = q.to = 1; p.w = 4.6; dots = 0; fit(sharp); again.hidden = true; img.style.visibility = label.style.visibility = 'hidden';
        return page => {
          const h1 = page.querySelector('h1'); now.h1 = h1; h1.style.visibility = 'hidden'; tag.textContent = hill.name; tag.hidden = false; now.name = { x: a.x, y: a.y, size: 12.5 * s.width / 402 }; now.title = { ...rest(h1), size: parseFloat(getComputedStyle(h1).fontSize) };
          paint(); wake(); now.late = setTimeout(landed, 1300); // the map under it moves once the flight no longer needs the phone
        };
      }
      if (now && path === 'explore') return page => {
        const range = page.querySelector('.range:not([hidden])'); if (!range) return stop(); const img = range.firstElementChild, s = { ...rest(img), w: img.offsetWidth, h: img.offsetHeight }; if (s.y + s.h < 80) return stop();
        const label = range.querySelector(`g[data-arg="place/${now.id}"] text`), k = s.w / 402, b = label.getBBox(); clearTimeout(now.late); now.home = still(now.P, s.x, s.y, s.w); now.edge = s.y + s.h; now.img = img; now.name = { x: s.x + b.x * k, y: s.y + b.y * k, size: 12.5 * k };
        if (p.x > .98) now.start = now.home; else now.bent = true; p.to = q.to = 0; m.to = 0; p.w = 6; m.w = 7; now.spin = 0; now.held = null; tag.hidden = false; paint(); wake();
      };
      if (now) { clearTimeout(now.late); show(); const was = now; box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).onfinish = e => { e.target.cancel(); if (now === was) stop(); }; }
    },
  };
}
