import { ROCK_COLOR } from './colors.js';
// The three ways to color the map: what each color means, where it comes from and how far to trust it.
// The classes are [color, name, text]. tools/build_ground.py makes the data.
export const LIMITS = [10, 15, 25]; // percent, the lower ends of the steepness classes
const link = (url, t) => `<a href="${url}" target="_blank" rel="noopener">${t}</a>`;
export const GROUND = {
  forest: {
    name: 'Forest', icon: 'tree', sub: 'Which trees lead, seen from space in 2022', none: 'No forest here, or too little to tell.',
    classes: {
      beech: ['#5FA644', 'Beech and oak', 'The natural forest of these hills, and more than half of the woods. Beech leads almost everywhere. Oak joins in on dry, warm slopes and tops.'],
      broad: ['#D3CB45', 'Other broadleaf', 'Ash, maple, alder, birch, cherry, lime and others. Most common right beside the streams.'],
      conifer: ['#1D5F62', 'Conifers', 'Pine, larch, Douglas fir and the last spruce, all planted.'],
      cleared: ['#D99A5B', 'Lost, regrowing', 'Woods that lost their canopy between 2017 and 2023, mostly spruce killed by drought and bark beetles. Young growth covers much of it by now.'],
      mixed: ['#A3BC9C', 'Mixed', 'No group makes up 60% of the trees around the spot.'],
    },
    trust: [
      ['How sure is it?', 'Broadleaf, conifer and lost woods are solid. Compared with satellite pictures from March 2022, 96% of the broadleaf woods on this map stood leafless, as they should. The line between beech and oak and other broadleaf trees is less certain.'],
      ['Why beech and oak share a color', 'The source keeps them apart, but it shows beech on the Drachenfels and the Nonnenstromberg, where foresters describe oak woods. So the two are shown together here.'],
      ['What it leaves out', 'It sees the tops of the tallest trees, in squares of 10 m, not what grows below them. Patches under about a third of a hectare are merged into their surroundings.'],
    ],
    source: `Source: ${link('https://doi.org/10.15489/smh8w3j8i962', 'Tree Species Germany 2022')}, German Aerospace Center (DLR), ${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. Species were grouped and edges smoothed for this map.`,
  },
  rock: {
    name: 'Rock', icon: 'rock', sub: 'What lies under your feet, down to 2 m', none: 'Filled or quarried ground, or water.',
    classes: {
      basalt: [ROCK_COLOR.basalt, 'Basalt', 'Dark and hard, often in columns. It makes many of the steep, round tops.'],
      latite: [ROCK_COLOR.latite, 'Latite', 'Gray, between trachyte and basalt. Wolkenburg, Stenzelberg and Hirschberg.'],
      trachyte: [ROCK_COLOR.trachyte, 'Trachyte', 'Pale, with large crystals. Drachenfels and Lohrberg.'],
      tuff: ['#D6BFA6', 'Tuff', 'Volcanic ash turned to soft rock. It fills the space between the hills.'],
      devonian: ['#7FA897', 'Slate and sandstone', 'Old seabed, about 400 million years old. Everything else sits on top of it.'],
      cover: ['#F0E8C4', 'Loess and gravel', 'Loose ground that covers the rock, also sand and clay.'],
    },
    trust: [
      ['How sure is it?', 'It was checked against separate geological studies of 18 hills. On 14 the summit has the same rock. On the Rosenau, Leyberg and Broderkonsberg the right rock is drawn just beside the summit, up to 160 m away. The Löwenburg is a question of names, see below. The borders are not exact. The map was drawn at 1:200,000, so a border can be 100 to 200 m off, and small outcrops are missing. That is why the colors run into each other here, and why a tap near a border names every rock it could be. A blended color is not a rock of its own.'],
      ['Two special hills', 'The Löwenburg is drawn as latite. Newer lab work puts its rock between latite and basalt. The Großer Ölberg really is both: a basalt top with trachyte beside it.'],
    ],
    source: `Source: ${link('https://www.bgr.bund.de/EN/Themen/Sammlungen-Grundlagen/GG_geol_Info/Karten/Deutschland/GUEK200/guek200_node_en.html', 'GÜK200')}, © BGR, Hannover, 2015, sheet CC 5502 Köln. Units were grouped for this map.`,
  },
  steep: {
    name: 'Steepness', icon: 'hill', sub: 'How steep the permitted paths are',
    classes: {
      1: ['#E5A3D3', '10 to 15%', 'A climb you notice.'],
      2: ['#B0489F', '15 to 25%', 'Steep. You slow down, and wet leaves get slippery.'],
      3: ['#4F0F5C', 'Over 25%', 'Very steep. Take it slowly, above all downhill.'],
    },
    trust: [
      ['How sure is it?', 'Good. The heights come from a laser survey with a point every meter. On the 23 hills in this app it is within 4 m of the listed height, and mostly within 1 m.'],
      ['What it leaves out', 'Steepness is measured over 40 m of path, so a short flight of steps can be missed. Where the path on the map runs a few meters beside the real one, a stretch can land one color too high or too low. That is about one stretch in eight.'],
    ],
    source: `Source: 1 m terrain models of ${link('https://www.opengeodata.nrw.de/produkte/geobasis/hm/dgm1_tiff/dgm1_tiff/', 'Geobasis NRW')} (Datenlizenz Deutschland Zero 2.0) and © GeoBasis-DE / LVermGeoRP 2025 (dl-de/by-2-0), by way of ${link('https://mapterhorn.com/attribution', 'Mapterhorn')}.`,
  },
};
