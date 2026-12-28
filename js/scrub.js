// One finger along a drawing: sideways moves along it, up and down still moves the drawer or scrolls the page.
const FAR = 6, HOLD = 110;
/** Called on every drawing of a page: the element keeps its listeners and only gets the newest actions. start: the gesture is meant for the drawing. move: the finger's x. tap: true when the tap was for something else. */
export function slide(el, actions) {
  const known = el.slide; el.slide = actions; if (known) return;
  let g = null; const stop = () => { clearTimeout(g?.wait); g = null; };
  const begin = () => { if (!g || g.on) return; clearTimeout(g.wait); g.on = true; el.slide.start?.(); el.slide.move(g.x); };
  el.addEventListener('pointerdown', e => {
    if (e.button || g && !e.isPrimary) return; el.setPointerCapture(e.pointerId); stop(); g = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, on: false, wait: setTimeout(begin, HOLD) };
  });
  el.addEventListener('pointermove', e => {
    if (!g) { if (e.pointerType === 'mouse') el.slide.move(e.clientX); return; }
    if (e.pointerId !== g.id) return; g.x = e.clientX; if (g.on) return el.slide.move(g.x);
    const dx = Math.abs(e.clientX - g.x0), dy = Math.abs(e.clientY - g.y0); if (Math.max(dx, dy) < FAR) return; if (dx > dy) begin(); else stop();
  });
  el.addEventListener('pointerup', e => { if (g?.id !== e.pointerId) return; const near = Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < FAR + 1; if (!(near && el.slide.tap?.(e))) begin(); stop(); });
  el.addEventListener('pointercancel', stop);
  el.addEventListener('touchmove', e => { if (g?.on) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); } }, { passive: false }); // once it is on, the drawer stays where it is
}
