// Two full-screen helpers for photos: a closer look, and the camera with an old photo laid over it so that the new one lines up.
const full = (cls, html, label) => { const el = document.createElement('div'); el.className = 'full ' + cls; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', label); el.innerHTML = html; document.body.append(el); el.querySelector('button')?.focus({ preventScroll: true }); return el; };
export const busy = () => !!document.querySelector('.full');

export function lookCloser(src, label, x) {
  const el = full('closer', `<button class="fx" aria-label="Close">${x}</button><img src="${src}" alt="${label}">`, label), img = el.querySelector('img'), P = new Map(); let k = 1, tx = 0, ty = 0, last = null, moved = 0, tapAt = 0;
  const put = () => { const mx = innerWidth * (k - 1) / 2, my = innerHeight * (k - 1) / 2; if (k > 1) { tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty)); } img.style.transform = `translate(${tx}px,${ty}px) scale(${k})`; el.style.background = k === 1 ? `rgba(12,18,15,${Math.max(.3, 1 - Math.abs(ty) / 500)})` : ''; };
  const mid = () => { const a = [...P.values()]; return { x: a.reduce((s, p) => s + p[0], 0) / a.length, y: a.reduce((s, p) => s + p[1], 0) / a.length, d: a.length > 1 ? Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) : 0 }; };
  const key = e => { if (e.key === 'Escape') end(); }, end = () => { removeEventListener('keydown', key); el.remove(); }; addEventListener('keydown', key); el.querySelector('.fx').onclick = end;
  img.onpointerdown = e => { img.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); last = mid(); if (P.size === 1) moved = 0; };
  img.onpointermove = e => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, [e.clientX, e.clientY]); const n = mid(); moved += Math.hypot(n.x - last.x, n.y - last.y); if (n.d && last.d) { const q = Math.max(1, Math.min(5, k * n.d / last.d)), cx = n.x - innerWidth / 2, cy = n.y - innerHeight / 2; tx = cx - (cx - tx) * q / k; ty = cy - (cy - ty) * q / k; k = q; } if (k > 1) tx += n.x - last.x; ty += n.y - last.y; last = n; put(); };
  img.onpointerup = img.onpointercancel = e => {
    P.delete(e.pointerId); if (P.size) { last = mid(); return; } if (k === 1 && Math.abs(ty) > 110) return end(); if (k === 1) { tx = ty = 0; put(); }
    if (moved < 6 && e.type === 'pointerup') { const t = performance.now(); if (t - tapAt < 320) { if (k > 1) { k = 1; tx = ty = 0; } else { k = 2.5; tx = (innerWidth / 2 - e.clientX) * 1.5; ty = (innerHeight / 2 - e.clientY) * 1.5; } put(); tapAt = 0; } else tapAt = t; }
  };
}

/** Gives back a canvas with the new photo, 'pick' to choose one from the library instead, or null. */
export async function retake(old, w, h, label, icons) {
  let stream = null; const el = full('cam', `<div class="frame"><video playsinline muted autoplay></video><img src="${old}" alt=""></div><button class="fx" aria-label="Close">${icons.x}</button><p role="status">Starting the camera</p><label class="see"><span>View</span><input type="range" min="0" max="100" value="50" aria-label="How much of the old photo shows"><span>Old photo</span></label><div class="cambar"><button data-c="pick" class="btn">From my photos</button><button data-c="shot" class="shot" aria-label="Take the photo" disabled></button><i></i></div>`, label);
  const box = el.querySelector('.frame'), v = el.querySelector('video'), ghost = el.querySelector('img'), say = el.querySelector('p');
  const size = () => { const r = Math.min(innerWidth / w, (innerHeight - 250) / h); box.style.width = w * r + 'px'; box.style.height = h * r + 'px'; }; size(); addEventListener('resize', size);
  el.querySelector('input').oninput = e => { ghost.style.opacity = e.target.value / 100; };
  const done = new Promise(ok => {
    const key = e => { if (e.key === 'Escape') ok(null); }; addEventListener('keydown', key); el.off = () => removeEventListener('keydown', key);
    el.querySelector('.fx').onclick = () => ok(null); el.querySelector('[data-c=pick]').onclick = () => ok('pick');
    el.querySelector('[data-c=shot]').onclick = () => { const a = v.videoWidth, b = v.videoHeight, k = Math.min(a / w, b / h), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(v, (a - c.width) / 2, (b - c.height) / 2, c.width, c.height, 0, 0, c.width, c.height); ok(c); };
  });
  (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 2560 }, height: { ideal: 1920 } } }); if (!el.isConnected) return stream.getTracks().forEach(t => t.stop());
      v.srcObject = stream; await v.play(); say.textContent = 'Move until the old photo and the view match'; el.querySelector('.shot').disabled = false;
    } catch { say.textContent = 'The camera is not available. Take the photo with the Camera app, then choose it here.'; }
  })();
  const out = await done; removeEventListener('resize', size); el.off(); stream?.getTracks().forEach(t => t.stop()); el.remove(); return out;
}
