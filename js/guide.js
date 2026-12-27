// The field guide: what grows, lives and lies on each rock. The link between rock and plants follows the excursion guide of
// Wald und Holz NRW; hills by rock follow that guide and the Geological Survey of NRW. Months are the usual flowering time.
export const TOPICS = { rock: ['Rock', 'rock', '#6B5F4C'], forest: ['Forest', 'tree', '#2E7D3A'], life: ['Animals', 'bird', '#B5124F'], people: ['People', 'castle', '#5B6470'] };
const g = (id, name, topic, art, text, months) => ({ id, name, topic, art, text, months });
export const GUIDE = [
  { rock: 'basalt', title: 'On basalt', text: 'Dark rock that carries a richer beech forest.', items: [
    g('basalt', 'Basalt', 'rock', 'columns', 'Dark gray to black and so fine that you see no crystals. Often split into columns with five or six sides.'),
    g('barley', 'Wood barley', 'forest', 'barley', 'A tall grass with a bristly ear, like slim barley. It stands in loose groups in the shade.', [6, 7]),
    g('lords', 'Lords-and-ladies', 'forest', 'lords', 'Arrow-shaped leaves and a pale hood around a dark spike. In late summer only a stalk of red berries is left. Poisonous.', [4, 5]),
    g('mercury', 'Dog’s mercury', 'forest', 'mercury', 'A low green carpet with toothed leaves in pairs and tiny green flowers on thin stalks. Poisonous.', [3, 4, 5])] },
  { rock: 'latite', title: 'On latite', text: 'Beech forest with a spring carpet.', items: [
    g('latite', 'Latite', 'rock', 'stone', 'Gray and in between: paler than basalt, with smaller crystals than trachyte.'),
    g('woodruff', 'Woodruff', 'forest', 'woodruff', 'Narrow leaves in rings around the stem and small white stars on top. It smells of hay when it wilts.', [4, 5]),
    g('anemone', 'Wood anemone', 'forest', 'anemone', 'One white flower per stem above three cut leaves. It is over before the beeches close their roof.', [3, 4, 5]),
    g('coral', 'Coralroot', 'forest', 'coral', 'Pale purple flowers with four petals. Look for the small dark beads where the leaves meet the stem.', [5, 6])] },
  { rock: 'trachyte', title: 'On trachyte', text: 'Thin, acidic soil. The beech forest is open underneath.', items: [
    g('trachyte', 'Trachyte', 'rock', 'stone', 'Pale and coarse, with flat, glassy crystals of sanidine. At the Perlenhardt they reach 8 cm.'),
    g('rush', 'White wood-rush', 'forest', 'rush', 'Grass-like tufts with long white hairs along the leaf edges and loose whitish flowers.', [6, 7]),
    g('sedge', 'Pill sedge', 'forest', 'sedge', 'Low, dense tufts. The round fruits sit close together on stems that bend to the ground.', [4, 5])] },
  { rock: null, title: 'Anywhere in the forest', text: 'These move. Listen first.', items: [
    g('salamander', 'Fire salamander', 'life', 'salamander', 'Black with yellow marks. It comes out when it is mild and wet, mostly at night and on rainy mornings.', [3, 4, 5, 6, 7, 8, 9, 10]),
    g('black', 'Black woodpecker', 'life', 'black', 'As big as a crow, all black, with a red crown. Its holes in old beeches are oval.'),
    g('spotted', 'Middle spotted woodpecker', 'life', 'spotted', 'Black and white with a red crown all year. It searches old, rough bark and calls more than it drums.')] },
];
export const ITEMS = GUIDE.flatMap(c => c.items.map(i => ({ ...i, rock: c.rock })));
/** Without months an item can be found all year. */
export const inSeason = (item, month) => !item.months || item.months.includes(month);

const Q = 'https://www.wald-und-holz.nrw.de/fileadmin/Naturschutz/Dokumente/Naturwaldzellen/Exkursionsfuehrer_Siebengebirge_50_Jahre_NWZ_in_NRW_red.pdf';
/** The question that is there from the start. Two official sources disagree. */
export const FIRST_QUESTION = { id: 'oelberg', text: 'Is the Großer Ölberg trachyte or basalt?', hill: 'oelberg', a: { name: 'Trachyte', sub: 'Pale and coarse', rock: 'trachyte' }, b: { name: 'Basalt', sub: 'Dark, in columns', rock: 'basalt' },
  sources: [{ text: 'Names it as a place where trachyte comes to the surface', by: 'Excursion guide, Wald und Holz NRW', url: Q, side: 'a' }, { text: 'Lists it with the basalts and notes its well-formed columns', by: 'Geological Survey of NRW', url: 'https://www.gd.nrw.de/wms_html/geotope/GK-5209-005.pdf', side: 'b' }] };

/** Line drawings for what is still to be found. */
export function plate(k, c) {
  const g = '#4F7D4A', s = (d, w = 2, col = g) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, leaf = (x, y, a, l, w, f = '#A9C79B') => `<path transform="translate(${x},${y}) rotate(${a})" d="M0,0C${l * .3},${-w} ${l * .75},${-w * .8} ${l},0C${l * .75},${w * .8} ${l * .3},${w} 0,0Z" fill="${f}" stroke="${g}" stroke-width="1.200"/>`, petals = (x, y, n, l, w, f, o = 0) => Array.from({ length: n }, (_, i) => `<path transform="translate(${x},${y}) rotate(${o + i * 360 / n})" d="M0,0C${l * .3},${-w} ${l * .9},${-w} ${l},0C${l * .9},${w} ${l * .3},${w} 0,0Z" fill="${f}" stroke="#8b9a86" stroke-width=".9"/>`).join('');
  const P = {
    woodruff: () => s('M50,108V22') + [34, 58, 84].map((y, i) => [-172, -150, -30, -8, 14, 166].map(a => leaf(50, y, a, 20 + i * 3, 4)).join('')).join('') + [[42, 18], [50, 12], [58, 18], [50, 22]].map(p => petals(...p, 4, 5, 2.2, '#fff')).join(''),
    anemone: () => s('M50,108V40') + [-160, -90, -20].map(a => a === -90 ? '' : [-22, 0, 22].map(q => leaf(50, 74, a + q, 27, 5)).join('')).join('') + [60, 120].map(a => leaf(50, 74, a, 20, 5)).join('') + petals(50, 34, 6, 21, 8, '#fff', 15) + '<circle cx="50" cy="34" r="4.500" fill="#E3B93B"/>',
    coral: () => s('M50,108C49,80 51,60 50,30') + [[92, 28], [74, 25], [56, 20]].flatMap(([y, l]) => [-165, -190, -15, 10].map(a => leaf(50, y, a, l, 5))).join('') + [[40, 28], [58, 24], [50, 14]].map(p => petals(...p, 4, 9, 4, '#DDB4DB', 45)).join(''),
    barley: () => s('M46,110C48,80 50,60 62,34') + leaf(47, 96, -140, 40, 3.500) + leaf(49, 80, -30, 42, 3.500) + leaf(47, 104, -58, 46, 3.500) + Array.from({ length: 8 }, (_, i) => { const x = 58 + i * 1.5, y = 46 - i * 4.500; return s(`M${x},${y}l-13,-9 M${x},${y}l14,-7`, 1.200) + leaf(x, y, -120, 8, 2) + leaf(x, y, -30, 8, 2); }).join(''),
    lords: () => s('M38,110C36,90 32,84 30,72 M60,110V76', 2.500) + `<path d="M30,76C8,82 10,58 30,28C46,52 52,76 30,76Z" fill="#A9C79B" stroke="${g}" stroke-width="1.500"/>` + s('M30,74V38', 1) + `<path d="M60,82C44,70 50,40 66,16C82,44 80,72 60,82Z" fill="#DCE7BF" stroke="${g}" stroke-width="1.500"/><path d="M62,72V42" stroke="#6E3E5C" stroke-width="6" stroke-linecap="round"/>`,
    mercury: () => s('M50,110V24') + [[88, 30], [66, 30], [44, 25], [28, 16]].map(([y, l]) => leaf(50, y, -158, l, 8) + leaf(50, y, -22, l, 8)).join('') + s('M50,44L62,18 M50,44L38,18', 1.200) + [[62, 18], [60, 24], [57, 30], [38, 18], [40, 24], [43, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.300" fill="#DCE7BF" stroke="${g}"/>`).join(''),
    rush: () => [-150, -130, -110, -62, -42, -24].map((a, i) => leaf(50, 110, a, 50 + i % 3 * 8, 3)).join('') + s('M50,110C50,80 52,56 54,36 M54,40L38,22 M54,40L52,14 M54,40L70,22 M54,44L76,36', 1.500) + [[38, 22], [34, 26], [52, 14], [57, 16], [70, 22], [74, 25], [76, 36], [44, 18]].map(p => petals(...p, 6, 5, 1.800, '#fff')).join(''),
    sedge: () => [-155, -135, -112, -66, -44, -22].map((a, i) => leaf(50, 110, a, 46 + i % 3 * 9, 2.600)).join('') + s('M50,110C50,80 54,50 56,18', 1.600) + `<ellipse cx="57" cy="18" rx="3" ry="8" fill="#B79B63" stroke="${g}"/>` + [[51, 34], [60, 40], [52, 47]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#C8D79F" stroke="${g}"/>`).join(''),
    stone: () => `<path d="M16,84L26,46L52,28L80,42L88,76L70,96L30,98Z" fill="${c}" opacity=".28"/>` + s('M16,84L26,46L52,28L80,42L88,76L70,96L30,98Z M26,46L50,60L80,42 M50,60L46,97 M50,60L88,76', 2, c),
    columns: () => [[18, 30], [34, 16], [50, 24], [66, 12], [82, 34]].map(([x, y], i) => `<path d="M${x - 8},${y}L${x - 3},${y - 6}H${x + 4}L${x + 8},${y}V106H${x - 8}Z" fill="${c}" opacity="${[.3, .42, .26, .38, .3][i]}"/>` + s(`M${x - 8},106V${y}L${x - 3},${y - 6}H${x + 4}L${x + 8},${y}V106 M${x - 8},${y}L${x - 3},${y + 5}H${x + 4}L${x + 8},${y} M${x - 8},${y + 34 + i * 4}l8,3 8,-3`, 1.5, c)).join(''),
    salamander: () => '<path d="M50,12C60,12 63,22 59,31C68,42 68,62 60,74C54,86 62,96 52,110C44,98 46,88 41,76C33,62 33,42 41,31C37,22 40,12 50,12Z" fill="#23282A"/>' + s('M39,38C30,36 26,30 20,32 M61,38C70,36 74,42 81,38 M39,68C30,70 26,78 19,76 M61,68C70,70 73,64 81,68', 5, '#23282A') + [[45, 19, 3], [56, 19, 3], [43, 40, 4], [57, 47, 5], [44, 58, 5], [56, 66, 4], [49, 80, 4], [53, 96, 2.5]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.4}" fill="#F2C230"/>`).join(''),
    bird: (w) => `<path d="M72,8H92V116H70Z" fill="#CDBB9A"/>` + s('M72,8L70,116 M82,20v20 M80,60v26', 1.500, '#8E7A57') + `<path d="M66,30C58,18 44,20 40,30L22,33L40,38C40,54 36,66 40,82L34,108L48,98C64,90 70,62 66,30Z" fill="${w ? '#38413C' : '#2B302D'}"/><path d="M41,27C46,15 60,16 65,27C56,23 48,24 41,27Z" fill="#C8371E"/><circle cx="48" cy="31" r="2" fill="#fff"/>` + (w ? '<path d="M52,48C60,50 62,60 58,72C50,66 48,56 52,48Z" fill="#fff"/><path d="M44,40C48,46 47,54 44,58" stroke="#fff" stroke-width="4" fill="none"/>' : '') + s('M64,84l9,4 M64,78l9,1', 2, '#6b6b60'),
  };
  return `<svg width="100" height="118" viewBox="0 0 100 118">${k === 'black' ? P.bird(0) : k === 'spotted' ? P.bird(1) : P[k]()}</svg>`;
}
