// Photos and notes on the map. A pin has a point under it, unless its place is only roughly known (about). Those closer than a thumb's width become one stack, and zooming in deals them out again.
export const MERGE = 44;
/** Groups items by their distance on the screen. at gives the place of an item in pixels. */
export function stackUp(items, at, near = MERGE) {
  const left = items.map(o => ({ o, q: at(o) })), out = [];
  while (left.length) { const { q } = left[0], g = [], rest = []; for (const x of left) (Math.hypot(x.q[0] - q[0], x.q[1] - q[1]) < near ? g : rest).push(x); left.length = 0; left.push(...rest); out.push(g.map(x => x.o)); }
  return out;
}
export function createPins(map, tapped, size = 48) {
  const box = document.createElement('div'), els = new Map(); box.className = 'pins'; box.style.setProperty('--size', size + 'px'); map.getCanvasContainer().append(box); let items = [], sel = null, zoom = -1;
  const at = p => { const q = map.project(p); return [q.x, q.y]; };
  function group() {
    zoom = map.getZoom(); const want = new Map(); for (const g of stackUp(items, o => at(o.p), size - 4)) want.set(g.map(o => o.id + o.key).join(), g);
    for (const [k, e] of els) if (!want.has(k)) { e.el.remove(); els.delete(k); }
    for (const [k, g] of want) {
      let e = els.get(k); if (!e) {
        const el = document.createElement('button'); el.className = 'pin2'; el.type = 'button'; el.setAttribute('aria-label', g.length > 1 ? `${g.length} ${g[0].many || 'finds'}` : g[0].name);
        el.innerHTML = g.slice(0, 3).reverse().map(o => o.art).join('') + (g.length > 1 ? `<b>${g.length}</b>` : g[0].again ? `<b>${g[0].again}</b>` : '') + (g.some(o => o.ask) ? '<em>?</em>' : ''); el.onclick = () => tapped(g);
        e = { el, p: [g.reduce((s, o) => s + o.p[0], 0) / g.length, g.reduce((s, o) => s + o.p[1], 0) / g.length] }; els.set(k, e); box.append(el);
      }
      e.el.classList.toggle('on', g.some(o => o.id === sel)); e.el.classList.toggle('about', g.some(o => o.about));
    }
    place();
  }
  function place() { for (const { el, p } of els.values()) { const [x, y] = at(p), out = x < -60 || y < -20 || x > innerWidth + 60 || y > innerHeight + 90; el.style.display = out ? 'none' : ''; if (!out) { el.style.transform = `translate(${(x - size / 2).toFixed(1)}px,${(y - size - 10).toFixed(1)}px)`; const z = el.classList.contains('on') ? 9999 : Math.round(y); if (el.z !== z) el.style.zIndex = el.z = z; } } }
  map.on('move', () => { if (Math.abs(map.getZoom() - zoom) > .2) group(); else place(); }); map.on('moveend', () => { if (map.getZoom() !== zoom) group(); }); map.on('resize', place);
  let was = ''; return { quiet(on) { box.classList.toggle('quiet', on); }, set(list, chosen = null) { const key = list.map(o => o.id + o.key + o.p).join() + '|' + chosen; if (key === was) return; was = key; items = list; sel = chosen; group(); } };
}
