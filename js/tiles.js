// Many map tiles in one file: a length, an index as JSON ({ made, tiles: { "z/x/y": [from, bytes] } }), then the tiles one after the other.
// One file is one download and one entry in the offline copy, and a tile is only copied out of it when the map asks.

/** Fetches a file of the app, or takes what index.html has already asked for. */
export function grab(f) { const e = globalThis.early?.[f]; if (!e) return fetch(f); delete early[f]; return e.catch(() => fetch(f)); }

export function packTiles(tiles, more = {}) {
  const at = {}; let n = 0; for (const [id, b] of Object.entries(tiles)) { at[id] = [n, b.length]; n += b.length; }
  const head = new TextEncoder().encode(JSON.stringify({ ...more, tiles: at })), out = new Uint8Array(4 + head.length + n); new DataView(out.buffer).setUint32(0, head.length, true); out.set(head, 4);
  for (const [id, b] of Object.entries(tiles)) out.set(b, 4 + head.length + at[id][0]); return out;
}
/** Reads a pack. tile(id) gives a copy that may be handed on to a worker, or an empty one where there is nothing to draw. */
export function openTiles(buffer) {
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)));
  return { made: head.made, ids: Object.keys(head.tiles), tile(id) { const t = head.tiles[id]; return t ? buffer.slice(4 + n + t[0], 4 + n + t[0] + t[1]) : new ArrayBuffer(0); } };
}
