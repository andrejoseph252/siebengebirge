// Keeping the app current. The phone runs a stored copy (sw.js), and this file notices when a newer one is out.
import { VERSION } from './version.js';
const sw = navigator.serviceWorker, on = !!sw && (location.protocol === 'https:' || location.search.includes('offline'));
let ready = false, reloading = false, asked = false, reg = null;
export const reload = () => { if (!reloading) { reloading = true; location.reload(); } };

/** Look for a new version when the app opens, when it comes back to the screen, and now and then while it stays open.
    A new one starts by itself when busy() is false and nothing has been touched yet; otherwise found() is called.
    On the very first visit the copy waits for drawn, so that it does not slow down the map. */
export function watch({ busy, found, first: drawn }) {
  if (!on) return; if (window.swapped) return reload(); let first = !sw.controller, touched = false; // the very first copy is no news
  addEventListener('pointerdown', () => { touched = true; }, { once: true });
  const look = () => reg?.update().catch(() => {}), swap = () => { if (ready && !busy()) reload(); };
  sw.addEventListener('controllerchange', () => { if (first) { first = false; return; } ready = true; if (!asked) touched || busy() ? found() : reload(); });
  document.addEventListener('visibilitychange', () => { swap(); if (!document.hidden) look(); }); setInterval(look, 20 * 60000);
  (first ? drawn : Promise.resolve()).then(() => sw.register('sw.js', { updateViaCache: 'none' })).then(r => { reg = r; }).catch(() => {});
}

/** The button: brings the newest version, whatever state the stored copy is in. Gives back 'same', 'offline' or 'soon' (not fully published yet), or reloads the app. */
export async function bring(progress) {
  let text; try { const r = await fetch(`sw.js?${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw 0; text = await r.text(); } catch { return 'offline'; }
  const newest = text.match(/VERSION = '(\w+)'/)?.[1]; if (!newest) return 'offline'; if (newest === VERSION) return 'same';
  asked = true; const hear = e => { if (e.data?.share != null) progress(e.data.share); }; sw?.addEventListener('message', hear);
  try {
    const r = on && await sw.getRegistration(); if (!r) throw 0; await r.update(); const w = r.installing || r.waiting;
    if (w) await new Promise((ok, no) => { const see = () => w.state === 'activated' ? ok() : w.state === 'redundant' && no(); w.addEventListener('statechange', see); see(); setTimeout(no, 90000); });
    const c = await caches.open('siebengebirge-' + newest); if (!await c.match('files.json')) throw 0;
  } catch { // the phone does not renew the copy by itself, so do it from here
    try { await renew(JSON.parse(text.match(/^const FILES = (.*);$/m)[1])); } catch { asked = false; return navigator.onLine ? 'soon' : 'offline'; } finally { sw?.removeEventListener('message', hear); }
  }
  reload(); return 'reload';
}
/** Put every changed file into the copy in use. All are fetched and checked first, so the app never runs on a mix. */
async function renew(files) {
  const name = 'siebengebirge-' + VERSION, own = await caches.has(name) && await caches.open(name), had = own && await own.match('files.json').then(r => r?.json()) || {};
  const fresh = await Promise.all(Object.entries(files).filter(([f, h]) => had[f] !== h).map(async ([f, h]) => {
    const r = await fetch(own ? `${f}?v=${h}` : f, { cache: own ? 'no-store' : 'reload' }), b = await r.arrayBuffer(), sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 5).map(x => x.toString(16).padStart(2, '0')).join('');
    if (!r.ok || sum !== h) throw new Error(f); return [f, new Response(b, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } })];
  }));
  if (own) { for (const [f, r] of fresh) await own.put(f, r); await own.put('files.json', new Response(JSON.stringify(files))); }
}
