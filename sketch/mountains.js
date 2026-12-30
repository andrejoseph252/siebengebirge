// Three ways to draw the mountains on Explore. Only on this branch, opened with ?look=1, 2 or 3.
const LOOK = new URLSearchParams(location.search).get('look') || '1', P = await fetch(`sketch/m${LOOK}.json`).then(r => r.json());
const STEP = { oelberg: 20, lohrberg: 33, loewenburg: 46, nonnenstromberg: 59, petersberg: 72, wolkenburg: 85, drachenfels: 98 };
const SIDE = { oelberg: [0, 21, 'middle'], lohrberg: [-10, 4, 'end'], loewenburg: [13, 3, 'start'], nonnenstromberg: [-13, 5, 'end'], petersberg: [16, 6, 'start'], wolkenburg: [-14, 4, 'end'], drachenfels: [2, -9, 'middle'] };
const PLACE = { oelberg: [-28, -9, 'start'], lohrberg: [-14, -20, 'start'], loewenburg: [8, 1, 'start'], nonnenstromberg: [21, -8, 'end', 1], petersberg: [6, -8, 'middle', 1], wolkenburg: [-4, -9, 'middle'], drachenfels: [9, 0, 'start'] };
export function mountains(HILLS) {
  const name = id => HILLS.find(h => h.id === id).name;
  if (LOOK === '4') return `<div class="m4"><img src="sketch/m4.webp" alt=""><svg viewBox="0 0 402 156">${Object.entries(P).map(([id, [x, y]]) => { const [dx, dy, a, w] = PLACE[id]; return `<circle cx="${x}" cy="${y}" r="2"/><text x="${x + dx}" y="${y + dy}" text-anchor="${a}" class="${w ? 'w' : ''}">${name(id)}</text>`; }).join('')}</svg></div>`;
  if (LOOK === '5') return `<div class="m1 m5"><img src="sketch/m5.webp" alt=""><svg viewBox="0 0 402 190">${Object.entries(P).map(([id, [x, y]], i) => `<path class="u" d="M${x},${y - 3}V${10 + i * 14}"/><path d="M${x},${y - 3}V${10 + i * 14}"/><circle cx="${x}" cy="${y - 1}"/><text x="${x + 6}" y="${20 + i * 14}">${name(id)}</text>`).join('')}</svg></div>`;
  if (LOOK === '2') return `<div class="m2"><img src="sketch/m2.svg" alt=""><svg viewBox="0 0 402 190">${Object.entries(P).map(([id, [x, y]]) => { const [dx, dy, a] = SIDE[id]; return `<text x="${x + dx}" y="${y + dy}" text-anchor="${a}">${name(id)}</text>`; }).join('')}</svg></div>`;
  return `<div class="m1"><img src="sketch/m${LOOK}.${LOOK === '1' ? 'webp' : 'svg'}" alt=""><svg viewBox="0 0 402 190">${Object.entries(P).map(([id, [x, y]]) => `<path d="M${x},${y - 3}V${STEP[id] - 9}"/><circle cx="${x}" cy="${y - 1}" r="2.200"/><text x="${x + 5}" y="${STEP[id]}">${name(id)}</text>`).join('')}</svg></div>`;
}
