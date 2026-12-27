// A backup with photos is an ordinary ZIP file, so it also opens without this app. Photos are already compressed and go in as they are.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = u => { let c = ~0; for (let i = 0; i < u.length; i++) c = TABLE[(c ^ u[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
const head = (sig, fields) => { const v = new DataView(new ArrayBuffer(4 + fields.reduce((n, [s]) => n + s, 0))); v.setUint32(0, sig, true); let o = 4; for (const [s, x] of fields) { s === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += s; } return new Uint8Array(v.buffer); };

/** files gives [name, bytes] one after the other, so that only one photo is in memory at a time. */
export async function zip(files, date = new Date()) {
  const parts = [], dir = []; let at = 0, n = 0; const t = date.getHours() << 11 | date.getMinutes() << 5 | date.getSeconds() >> 1, d = date.getFullYear() - 1980 << 9 | date.getMonth() + 1 << 5 | date.getDate();
  for await (const [name, body] of files) {
    const u = body instanceof Uint8Array ? body : new Uint8Array(body), nm = new TextEncoder().encode(name), same = [[2, 20], [2, 0x800], [2, 0], [2, t], [2, d], [4, crc(u)], [4, u.length], [4, u.length], [2, nm.length], [2, 0]];
    dir.push(head(0x02014b50, [[2, 20], ...same, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), nm); const h = head(0x04034b50, same); parts.push(h, nm, new Blob([u])); at += h.length + nm.length + u.length; n++;
  }
  const size = dir.reduce((s, u) => s + u.length, 0); return new Blob([...parts, ...dir, head(0x06054b50, [[2, 0], [2, 0], [2, n], [2, n], [4, size], [4, at], [2, 0]])], { type: 'application/zip' });
}
/** The files in a ZIP, each read only when it is asked for. */
export async function unzip(blob) {
  const bad = () => new Error('This backup is damaged.'), tail = Math.max(0, blob.size - 65600), end = new DataView(await blob.slice(tail).arrayBuffer()); let e = end.byteLength - 22; while (e >= 0 && end.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw bad();
  const n = end.getUint16(e + 10, true), size = end.getUint32(e + 12, true), at = end.getUint32(e + 16, true), v = new DataView(await blob.slice(at, at + size).arrayBuffer()), out = new Map(); if (v.byteLength < size) throw bad();
  for (let i = 0, o = 0; i < n; i++) {
    if (v.getUint32(o, true) !== 0x02014b50) throw bad(); const how = v.getUint16(o + 10, true), sum = v.getUint32(o + 16, true), len = v.getUint32(o + 20, true), nl = v.getUint16(o + 28, true), off = v.getUint32(o + 42, true), name = new TextDecoder().decode(new Uint8Array(v.buffer, o + 46, nl));
    out.set(name, async () => {
      const h = new DataView(await blob.slice(off, off + 30).arrayBuffer()), from = off + 30 + h.getUint16(26, true) + h.getUint16(28, true); let b = blob.slice(from, from + len);
      if (how === 8) b = await new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob(); else if (how) throw bad(); // packed again by another program
      const u = await b.arrayBuffer(); if (crc(new Uint8Array(u)) !== sum) throw bad(); return u;
    });
    o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
  }
  return out;
}
