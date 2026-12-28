/*
 * The drawer. One panel stays on screen for the whole app and only its content changes. It has three parts that never
 * trade places: a head that stays in view, a body that scrolls, and the bar at the bottom of the screen (tabs or actions).
 * Three heights: peek shows head and bar, half is the same height on every screen, full leaves a strip of map.
 * A view with `whole` is short and shows all of itself at half height. `see` names a part that half height should reach, as
 * far as that leaves a third of the screen to the map.
 * Gestures follow OnTrack and CFB Board: below full height any vertical drag moves the drawer; at full height the body
 * scrolls, and pulling down from its top moves the drawer. At peek it floats as a card; as it rises it joins the edges.
 * It moves on its own as browser animations of position and opacity only, which stay even while the map keeps the page busy.
 * For that the card and the panel that is joined to the edges are two surfaces, one fading over the other.
 */
const GRAB = 20, OVER = 140, ORDER = ['peek', 'half', 'full'], RADIUS = 36, EDGE = 8;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Change `from` into `to` while keeping the elements that stay, so that colors, rings and switches can animate. */
export function morph(from, to) {
  const a = [...from.childNodes], b = [...to.childNodes];
  b.forEach((n, i) => {
    const o = a[i]; if (!o) return from.append(n);
    if (o.nodeName !== n.nodeName) return o.replaceWith(n);
    if (n.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
    for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
    for (const { name, value } of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
    morph(o, n);
  });
  a.slice(b.length).forEach(n => n.remove());
}

export function createSheet(el, bar, { onSnap, onBack, onDrop, onMove, canGoBack }) {
  el.innerHTML = '<div class="surface float"></div><div class="surface dock"></div><div class="pages"></div><button class="grab" aria-label="Resize panel"></button>';
  const [card, dock, pages, grab] = el.children, foot = document.createElement('i'), probe = document.createElement('div'); foot.className = 'foot'; bar.prepend(foot); el.style.visibility = 'hidden'; // until there is something to show
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;width:0;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)'; document.body.append(probe);
  let vh = 0, sb = 0, max = 0, H = { peek: 0, half: 0, full: 0 }, barTop = 0, snap = 'peek', page = null, body = null, opt = {};
  let h = 0, frame = 0, run = null, shown = 0;
  const wide = () => innerWidth >= 760;

  function measure() {
    const c = getComputedStyle(probe), st = parseFloat(c.paddingTop) || 0; sb = parseFloat(c.paddingBottom) || 0; vh = innerHeight; max = vh - st - 56;
    el.style.top = wide() ? '' : `${st + 56}px`; el.style.height = wide() ? '' : `${max + OVER}px`;
  }
  function sizes() {
    if (!page) return; const head = page.firstElementChild, inner = body.firstElementChild;
    barTop = opt.bar ? bar.offsetHeight : Math.max(sb, 12);
    const top = GRAB + head.offsetHeight, rest = inner.childElementCount ? inner.offsetHeight : 0;
    if (wide()) { body.style.height = ''; return; }
    const peek = Math.min(max, top + barTop), full = Math.min(max, peek + rest); let half = clamp(Math.max(Math.round(vh * .5), Math.min(400, vh * .62)), peek, full);
    const see = opt.see && page.querySelector(opt.see); if (see) half = clamp(Math.min(GRAB + see.getBoundingClientRect().bottom - page.getBoundingClientRect().top + body.scrollTop + barTop + 8, vh * .66), half, full);
    if (full - half < 60 || (opt.whole && full < vh * .72)) half = full; H = { peek, half, full }; body.style.height = `${full - peek}px`;
  }
  /** 0 = floating card, 1 = joined to the edges of the screen. */
  const joined = h => clamp((h - H.peek) / 90);
  const place = h => `translate3d(0,${(max - h).toFixed(2)}px,0)`, solid = p => clamp(p * 2), text = p => clamp(p * 2 - .5); // the panel is there before the words on it
  const cut = h => { const to = `${Math.max(0, h - EDGE).toFixed(1)}px`; if (card.style.height !== to) card.style.height = to; };
  const moved = () => onMove(h, clamp((h - vh * .6) / (max - vh * .6 || 1)));
  function paint(p = joined(h)) {
    if (wide()) { el.style.transform = card.style.height = body.style.opacity = ''; foot.style.opacity = 1; el.classList.remove('joined'); onMove(0); return; }
    shown = p; el.style.transform = place(h); if (p < 1) cut(h); el.classList.toggle('joined', p === 1);
    dock.style.opacity = foot.style.opacity = solid(p); body.style.opacity = text(p); moved();
  }
  /** Stop where it is now. */
  function stop() {
    cancelAnimationFrame(frame); cancelAnimationFrame(soon); frame = soon = 0; if (!run) return;
    const now = run.now(); for (const a of run.all) a.cancel(); run = null; h = now.h; paint(now.p);
  }
  /** A critically damped spring that starts at the speed of the finger, or of the motion it takes over, and can be caught at any time. */
  function settle(speed = run ? run.speed() : 0, rise = false) {
    stop(); const to = H[snap]; pages.classList.toggle('locked', !wide() && snap !== 'full'); el.dataset.snap = snap;
    if (snap !== 'full' && body?.scrollTop) body.scrollTo({ top: 0, behavior: still.matches || wide() ? 'auto' : 'smooth' });
    const x0 = h - to, p0 = shown, end = joined(to), odd = p0 - joined(h); // another page can have another low height, so the look may start a little off
    if (still.matches || wide() || (Math.abs(x0) < .3 && Math.abs(speed) < .02 && Math.abs(p0 - end) < .005)) { h = to; return paint(); }
    const w = 19, c = speed * 1000 + w * x0;
    const at = ms => { const t = ms / 1000, e = Math.exp(-w * t), h = to + (x0 + c * t) * e; return { h, p: clamp(joined(h) + odd * (1 + w * t) * e) }; };
    let ms = 300; while (ms < 1200 && (Math.abs(at(ms).h - to) > .3 || Math.abs(at(ms).p - end) > .005)) ms += 20;
    const steps = Array.from({ length: ms / 20 + 1 }, (_, i) => i * 20 < ms ? at(i * 20) : { h: to, p: end }), go = (n, f) => n.animate(steps.map(f), { duration: ms, easing: 'linear', fill: 'both' });
    const all = [go(el, s => ({ transform: place(s.h) })), go(dock, s => ({ opacity: solid(s.p) })), go(foot, s => ({ opacity: solid(s.p) })), go(body, s => ({ opacity: text(s.p) }))], time = () => Math.min(ms, +all[0].currentTime || 0);
    const me = run = { all, now: () => at(time()), speed: () => (at(time() + 1).h - at(time()).h) };
    el.classList.toggle('joined', p0 === 1 && end === 1); if (rise) cut(to);
    // Only what the page itself has to draw follows here: the lower edge of the card and the buttons over the map.
    const step = () => { if (run !== me) return; const t = time(), s = at(t); h = s.h; shown = s.p; if (s.p < 1 && !rise) cut(Math.max(h, at(t + 16).h)); moved(); frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    all[0].onfinish = () => { if (run !== me) return; cancelAnimationFrame(frame); frame = 0; run = null; h = to; paint(); for (const a of all) a.cancel(); };
  }
  function set(s, speed = 0, quiet) { const was = snap; snap = s; settle(speed); if (!quiet && was !== s) onSnap(s); }
  function release(speed) {
    if (opt.drop && (speed < -.45 || h < H.peek - 50)) return onDrop();
    if (Math.abs(speed) > .45) return set(speed < 0 ? ORDER.filter(s => H[s] < h - 4).at(-1) ?? 'peek' : ORDER.find(s => H[s] > h + 4) ?? 'full', speed);
    const s = ORDER.reduce((a, b) => Math.abs(H[b] - h) < Math.abs(H[a] - h) ? b : a); if (opt.whole && opt.drop && s === 'peek') return onDrop(); // of use only when all of it shows
    set(s, speed);
  }
  let soon = 0; // a finger can report more often than the screen draws
  const drag = raw => { h = raw > H.full ? H.full + (raw - H.full) * .22 : raw < H.peek ? H.peek - (H.peek - raw) * (opt.drop ? .8 : .22) : raw; soon ||= requestAnimationFrame(() => { soon = 0; paint(); }); };

  // ---------- touch
  let t = null, dragged = 0, edge = 0;
  const track = (e, at) => { const dt = Math.max(1, e.timeStamp - t.time); t.v = t.v * .4 + (at - t.last) / dt * .6; t.last = at; t.time = e.timeStamp; };
  const start = e => {
    if (wide() || e.touches.length !== 1 || e.target.closest('input, textarea, select, .hold')) { t = null; return; }
    const p = e.touches[0], caught = !!frame && Math.abs(h - H[snap]) > 12, side = p.clientX < 28 && canGoBack() && !e.target.closest('.chart, .daybar, .farbar') /* the start of a route is right at the edge */; if (caught) stop(); // nearly at rest: a quick tap still counts cancelAnimationFrame(glide);
    t = { x: p.clientX, y: p.clientY, h, caught, mode: side ? 'edge' : null, last: side ? p.clientX : p.clientY, time: e.timeStamp, v: 0, bar: !!e.target.closest('.grab, #bar') };
  };
  const move = e => {
    if (!t) return; const p = e.touches[0], dx = p.clientX - t.x, dy = p.clientY - t.y;
    if (t.mode === 'edge') { if (e.cancelable) e.preventDefault(); track(e, p.clientX); edge = Math.max(0, dx); page.style.transform = `translateX(${edge}px)`; page.style.opacity = clamp(1 - edge / 420, .4); return; }
    if (!t.mode) {
      if (e.cancelable && dy > 0 && dy > Math.abs(dx) && body.scrollTop <= 0) e.preventDefault(); // keep iOS from starting its own scroll before we know
      if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
      t.mode = Math.abs(dx) > Math.abs(dy) ? 'content' : t.bar || snap !== 'full' || t.caught || (body.scrollTop <= 0 && dy > 0) ? 'sheet' : 'content';
      if (t.mode === 'content' && t.caught) settle(); t.y = p.clientY; t.last = p.clientY; t.time = e.timeStamp; el.classList.toggle('dragging', t.mode === 'sheet'); return;
    }
    if (t.mode !== 'sheet') return;
    if (e.cancelable) e.preventDefault(); track(e, p.clientY);
    const raw = t.h - (p.clientY - t.y), more = body.scrollHeight - body.clientHeight;
    if (!t.bar && raw > H.full && H.full === max && more > 0) { drag(H.full); body.scrollTop = Math.min(more, raw - H.full); } // the same finger goes on to scroll the list
    else { if (body.scrollTop && !t.bar) body.scrollTop = 0; drag(raw); }
  };
  let glide = 0;
  function coast(v) { let last = performance.now(); const pg = body, step = now => { const d = Math.min(40, now - last); last = now; pg.scrollTop += v * d; v *= Math.exp(-d / 325); if (Math.abs(v) > .02 && pg === body) glide = requestAnimationFrame(step); }; glide = requestAnimationFrame(step); }
  function end(e) {
    if (!t) return; const g = t; t = null; el.classList.remove('dragging');
    if (e.timeStamp - g.time > 90) g.v = 0; // the finger rested before it let go
    if (g.mode === 'edge') {
      if (edge) dragged = performance.now(); if (e.type === 'touchend' && (edge > 90 || (edge > 30 && g.v > .4))) return onBack();
      if (edge) { page.animate([{ transform: `translateX(${edge}px)`, opacity: page.style.opacity }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' }); page.style.transform = page.style.opacity = ''; edge = 0; }
    } else if (g.mode === 'sheet') { dragged = performance.now(); if (h >= H.full - .5 && body.scrollTop > 0) { set('full'); coast(-g.v); } else release(-g.v); } else if (g.caught && !g.mode) { dragged = performance.now(); settle(); }
  }
  for (const n of [el, bar]) {
    n.addEventListener('touchstart', start, { passive: true }); n.addEventListener('touchmove', move, { passive: false }); n.addEventListener('touchend', end); n.addEventListener('touchcancel', end);
    n.addEventListener('click', e => { if (performance.now() - dragged < 60) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  // ---------- mouse and keyboard: drag the handle, or press it for the next height
  let mouse = null;
  grab.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || wide()) return; stop(); mouse = { y: e.clientY, h, on: false }; grab.setPointerCapture(e.pointerId); });
  grab.addEventListener('pointermove', e => { if (mouse && (mouse.on ||= Math.abs(e.clientY - mouse.y) > 4)) drag(mouse.h - (e.clientY - mouse.y)); });
  grab.addEventListener('pointerup', () => { if (mouse?.on) { dragged = performance.now(); release(0); } mouse = null; });
  grab.addEventListener('click', () => step());
  function step() { const up = ORDER.find(s => H[s] > H[snap] + 4); set(up || (H.half < H.full - 4 ? 'half' : 'peek')); }

  addEventListener('resize', () => { stop(); measure(); sizes(); h = H[snap]; if (page) paint(); });
  measure();

  const fill = (n, { head, body: b }) => { n.firstElementChild.innerHTML = head; n.lastElementChild.firstElementChild.innerHTML = b; };
  const blank = () => { const n = document.createElement('div'); n.className = 'page'; n.innerHTML = '<div class="head"></div><div class="body"><div class="inner"></div></div>'; return n; };
  return {
    set, step,
    get snap() { return snap; }, get page() { return page; }, get body() { return body; }, get wide() { return wide(); },
    /** The height the drawer is moving to, so that the map can aim for the space that will be free. */
    get target() { return H[snap]; }, get half() { return H.half; },
    /** Bring in new content. dir: 1 = deeper, -1 = back, 0 = another tab. */
    show(v, { dir = 0, to = 'half', scroll = 0 } = {}) {
      const old = page, speed = run ? run.speed() : 0; cancelAnimationFrame(glide); stop(); opt = v; page = blank(); fill(page, v); body = page.lastElementChild; pages.append(page);
      body.addEventListener('scroll', e => e.target.parentNode.classList.toggle('scrolled', e.target.scrollTop > 4), { passive: true });
      sizes(); if (H[to] === H.full && to !== 'peek') to = 'full'; snap = to; if (snap === 'full') body.scrollTop = scroll;
      if (old) {
        old.inert = true; old.style.pointerEvents = 'none'; const x = edge; edge = 0;
        if (still.matches) old.remove();
        else {
          old.animate([{ opacity: old.style.opacity || 1, transform: `translateX(${x}px)` }, { opacity: 0, transform: `translateX(${x ? x + 90 : -36 * dir}px)` }], { duration: 100, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => old.remove());
          page.animate([{ opacity: 0, transform: `translateX(${x ? -24 : 36 * dir}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 60, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
        }
      } else { el.style.visibility = ''; if (!still.matches) page.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 160, easing: 'ease-out', fill: 'backwards' }); } // the words come once the card is nearly in place, not over the tabs
      settle(speed, !old);
    },
    /** New facts on the same screen: change only what differs. */
    update(v) {
      opt = v; const next = blank(); fill(next, v); morph(page.firstElementChild, next.firstElementChild); morph(body.firstElementChild, next.lastElementChild.firstElementChild);
      if (t?.mode === 'sheet') return; const was = H[snap]; sizes(); if (Math.abs(H[snap] - was) > .5) settle(); else if (!run) paint();
    },
  };
}
