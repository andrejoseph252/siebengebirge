/*
 * The drawer. One panel stays on screen for the whole app and only its content changes.
 * Gestures follow OnTrack and CFB Board: three heights (peek, half, full); below full height any
 * vertical drag moves the drawer; at full height the content scrolls, and pulling down from its top moves the drawer.
 * At its lowest the drawer is a floating card. As it rises it widens until it meets the edges of the screen.
 */
const GRAB = 26, OVER = 140, ORDER = ['peek', 'half', 'full'], RADIUS = 36;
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

export function createSheet(el, { onSnap, onBack, onDrop, onMove, canGoBack }) {
  el.innerHTML = '<div class="surface"></div><div class="pages"></div><button class="grab" aria-label="Resize panel"></button>';
  const [surface, pages, grab] = el.children, probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;width:0;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)'; document.body.append(probe);
  let vh = 0, sb = 0, max = 0, H = { peek: 0, half: 0, full: 0 }, inset = 0, snap = 'peek', page = null, opt = {};
  let h = 0, frame = 0, from = null, shown = { p: 0, inset: 0 };
  const wide = () => innerWidth >= 760;

  function measure() {
    const c = getComputedStyle(probe), st = parseFloat(c.paddingTop) || 0; sb = parseFloat(c.paddingBottom) || 0; vh = innerHeight; max = vh - st - 74;
    el.style.top = wide() ? '' : `${st + 74}px`; el.style.height = wide() ? '' : `${max + OVER}px`; el.style.setProperty('--page', `${max - GRAB}px`);
  }
  function sizes() {
    if (!page) return; const inner = page.firstElementChild, lead = inner.querySelector('.lead'), low = lead ? GRAB + lead.offsetTop + lead.offsetHeight + 16 : 0;
    inset = opt.root ? Math.max(sb - 12, 12) + 74 : Math.max(sb - 12, 10);
    if (opt.float) { const all = Math.min(max, GRAB + inner.offsetHeight + inset); H = { peek: opt.fold && lead ? low + inset : all, half: all, full: all }; return; }
    const full = Math.min(max, GRAB + inner.offsetHeight), peek = Math.min(full, low + inset); let half = clamp(Math.round(vh * (opt.half || .54)), peek, full);
    if (full - half < 70) half = full; H = { peek, half, full };
  }
  /** 0 = floating card, 1 = joined to the edges of the screen. */
  const joined = () => opt.float ? 0 : clamp((h - H.peek) / 100);
  function paint() {
    if (wide()) { el.style.transform = pages.style.clipPath = surface.style.cssText = ''; document.body.classList.toggle('joined', !!opt.root); onMove(0); return; }
    let p = joined(), i = inset; if (from) { p = from.p + (p - from.p) * from.k; i = from.inset + (i - from.inset) * from.k; } shown = { p, inset: i };
    const m = 8 * (1 - p), tall = p === 1 ? max + OVER : h - i + (i + 60) * p;
    el.style.transform = `translate3d(0,${(max - h).toFixed(2)}px,0)`;
    surface.style.cssText = `left:${m}px;right:${m}px;height:${tall}px;--a:${(.9 + .1 * p).toFixed(3)}`; surface.classList.toggle('solid', p === 1); document.body.classList.toggle('joined', p > .5 && !!opt.root);
    pages.style.clipPath = p === 1 ? '' : `inset(0 ${m}px ${Math.max(0, max + OVER - tall)}px ${m}px round ${RADIUS}px)`;
    onMove(h, clamp((h - vh * .62) / (max - vh * .62 || 1)));
  }
  function stop() { cancelAnimationFrame(frame); frame = 0; }
  /** A critically damped spring that starts at the speed of the finger and can be caught at any time. */
  function settle(speed = 0) {
    stop(); const to = H[snap]; pages.classList.toggle('locked', !wide() && snap !== 'full'); el.dataset.snap = snap;
    if (snap !== 'full' && page?.scrollTop) page.scrollTo({ top: 0, behavior: still.matches || wide() ? 'auto' : 'smooth' });
    if (still.matches || wide()) { h = to; from = null; return paint(); }
    const w = 15, x0 = h - to, c = speed * 1000 + w * x0, t0 = performance.now(); from = { ...shown, k: 0 };
    const step = now => {
      const t = Math.max(0, now - t0) / 1000, e = Math.exp(-w * t), x = (x0 + c * t) * e; h = to + x; from.k = 1 - (1 + w * t) * e;
      if (t > .3 && Math.abs(x) < .3 && from.k > .995) { h = to; from = null; frame = 0; return paint(); }
      paint(); frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
  function set(s, speed = 0, quiet) { const was = snap; snap = s; settle(speed); if (!quiet && was !== s) onSnap(s); }
  function release(speed) {
    if (opt.drop && (speed < -.45 || h < H.peek - 50)) return onDrop();
    if (Math.abs(speed) > .45) return set(speed < 0 ? ORDER.filter(s => H[s] < h - 4).at(-1) ?? 'peek' : ORDER.find(s => H[s] > h + 4) ?? 'full', speed);
    set(ORDER.reduce((a, b) => Math.abs(H[b] - h) < Math.abs(H[a] - h) ? b : a), speed);
  }
  const drag = raw => { from = null; h = raw > H.full ? H.full + (raw - H.full) * .22 : raw < H.peek ? H.peek - (H.peek - raw) * (opt.drop ? .8 : .22) : raw; paint(); };

  // ---------- touch
  let t = null, dragged = 0, edge = 0;
  const track = (e, at) => { const dt = Math.max(1, e.timeStamp - t.time); t.v = t.v * .4 + (at - t.last) / dt * .6; t.last = at; t.time = e.timeStamp; };
  el.addEventListener('touchstart', e => {
    if (wide() || e.touches.length !== 1 || e.target.closest('input, textarea, select')) { t = null; return; }
    const p = e.touches[0], caught = !!frame; if (caught) stop(); cancelAnimationFrame(glide);
    t = { x: p.clientX, y: p.clientY, h, caught, mode: p.clientX < 28 && canGoBack() ? 'edge' : null, last: p.clientX < 28 && canGoBack() ? p.clientX : p.clientY, time: e.timeStamp, v: 0, bar: !!e.target.closest('.grab') };
  }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (!t) return; const p = e.touches[0], dx = p.clientX - t.x, dy = p.clientY - t.y;
    if (t.mode === 'edge') { if (e.cancelable) e.preventDefault(); track(e, p.clientX); edge = Math.max(0, dx); page.style.transform = `translateX(${edge}px)`; page.style.opacity = clamp(1 - edge / 420, .4); return; }
    if (!t.mode) {
      if (e.cancelable && dy > 0 && dy > Math.abs(dx) && page.scrollTop <= 0) e.preventDefault(); // keep iOS from starting its own scroll before we know
      if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
      t.mode = !t.bar && Math.abs(dx) > Math.abs(dy) ? 'content' : t.bar || snap !== 'full' || t.caught || (page.scrollTop <= 0 && dy > 0) ? 'sheet' : 'content';
      if (t.mode === 'content' && t.caught) settle(); t.y = p.clientY; t.last = p.clientY; t.time = e.timeStamp; el.classList.toggle('dragging', t.mode === 'sheet'); return;
    }
    if (t.mode !== 'sheet') return;
    if (e.cancelable) e.preventDefault(); track(e, p.clientY);
    const raw = t.h - (p.clientY - t.y), more = page.scrollHeight - page.clientHeight;
    if (!t.bar && raw > H.full && H.full === max && more > 0) { drag(H.full); page.scrollTop = Math.min(more, raw - H.full); } // the same finger goes on to scroll the list
    else { if (page.scrollTop && !t.bar) page.scrollTop = 0; drag(raw); }
  }, { passive: false });
  let glide = 0;
  function coast(v) { let last = performance.now(); const pg = page, step = now => { const d = Math.min(40, now - last); last = now; pg.scrollTop += v * d; v *= Math.exp(-d / 325); if (Math.abs(v) > .02 && pg === page) glide = requestAnimationFrame(step); }; glide = requestAnimationFrame(step); }
  function end(e) {
    if (!t) return; const g = t; t = null; el.classList.remove('dragging');
    if (e.timeStamp - g.time > 90) g.v = 0; // the finger rested before it let go
    if (g.mode === 'edge') {
      if (edge) dragged = performance.now(); if (e.type === 'touchend' && (edge > 90 || (edge > 30 && g.v > .4))) return onBack();
      if (edge) { page.animate([{ transform: `translateX(${edge}px)`, opacity: page.style.opacity }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' }); page.style.transform = page.style.opacity = ''; edge = 0; }
    } else if (g.mode === 'sheet') { dragged = performance.now(); if (h >= H.full - .5 && page.scrollTop > 0) { set('full'); coast(-g.v); } else release(-g.v); } else if (g.caught && !g.mode) settle();
  }
  el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  el.addEventListener('click', e => { if (performance.now() - dragged < 60) { e.stopPropagation(); e.preventDefault(); } }, true);

  // ---------- mouse and keyboard: drag the handle, or press it for the next height
  let mouse = null;
  grab.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || wide()) return; stop(); mouse = { y: e.clientY, h, on: false }; grab.setPointerCapture(e.pointerId); });
  grab.addEventListener('pointermove', e => { if (mouse && (mouse.on ||= Math.abs(e.clientY - mouse.y) > 4)) drag(mouse.h - (e.clientY - mouse.y)); });
  grab.addEventListener('pointerup', () => { if (mouse?.on) { dragged = performance.now(); release(0); } mouse = null; });
  grab.addEventListener('click', () => step());
  function step() { const up = ORDER.find(s => H[s] > H[snap] + 4); set(up || (H.half < H.full - 4 ? 'half' : 'peek')); }

  addEventListener('resize', () => { measure(); sizes(); stop(); h = H[snap]; from = null; paint(); });
  measure();

  return {
    set, step,
    get snap() { return snap; }, get page() { return page; }, get wide() { return wide(); },
    /** The height the drawer is moving to, so that the map can aim for the space that will be free. */
    get target() { return H[snap]; }, get half() { return H.half; },
    /** Bring in new content. dir: 1 = deeper, -1 = back, 0 = the first screen. */
    show(html, o, { dir = 0, near = false, to = 'half', scroll = 0 } = {}) {
      const old = page; cancelAnimationFrame(glide); opt = o; page = document.createElement('div'); page.className = 'page' + (o.root ? ' root' : '') + (o.float ? ' float' : ''); page.innerHTML = `<div class="inner">${html}</div>`;
      pages.append(page); el.dataset.root = !!o.root; sizes();
      if (H[to] === H.full && to !== 'peek') to = 'full'; snap = to; if (snap === 'full') page.scrollTop = scroll;
      const first = !old, d = near ? 18 : 44;
      if (old) {
        old.inert = true; old.style.pointerEvents = 'none'; const x = edge; edge = 0;
        if (still.matches) old.remove();
        else {
          old.animate([{ opacity: old.style.opacity || 1, transform: `translateX(${x}px)` }, { opacity: 0, transform: `translateX(${x ? x + 90 : -d * dir}px)` }], { duration: 150, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => old.remove());
          page.animate([{ opacity: 0, transform: `translateX(${x ? -24 : d * dir}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 50, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
        }
      }
      if (first) { h = 0; shown = { p: 0, inset }; } settle();
    },
    /** New facts on the same screen: change only what differs. */
    update(html, o) { opt = o; const next = document.createElement('div'); next.innerHTML = html; morph(page.firstElementChild, next); if (t?.mode === 'sheet') return; const was = H[snap]; sizes(); if (Math.abs(H[snap] - was) > .5) settle(); },
  };
}
