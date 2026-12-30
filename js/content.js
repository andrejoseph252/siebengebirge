// Places and notes. Facts come from the Siebengebirge trail reference and app plan documents.
// Rock of the hills: excursion guide of Wald und Holz NRW and the Geological Survey of NRW (geotope GK-5209-005).
// Summit positions: OpenStreetMap. Heights: list of hills in the nature park (Wikipedia).
export const ROCKS = {
  trachyte: { name: 'Trachyte', text: 'Thick, sticky magma that pushed up into the ash and set. Pale and coarse. It makes thin, acidic soil.', forest: 'Hainsimsen-Buchenwald', forestText: 'Acidic beech forest, open underneath.', look: 'White wood-rush, pill sedge', at: 'Drachenfels, Lohrberg' },
  latite: { name: 'Latite', text: 'A close cousin of trachyte that carries a richer forest.', forest: 'Waldmeister-Buchenwald', forestText: 'Richer beech forest with a spring carpet.', look: 'Woodruff, wood anemone, coralroot', at: 'Stenzelberg, Wolkenburg, Rosenau, Hirschberg' },
  basalt: { name: 'Basalt', text: 'Dark, runnier magma, mostly 25 to 23 million years old. Often set in columns.', forest: 'Richer beech forest', forestText: 'With small patches of wood-barley beech forest.', look: 'Wood barley, lords-and-ladies, dog’s mercury', at: 'Petersberg, Nonnenstromberg, Weilberg, Dollendorfer Hardt' },
  tuff: { name: 'Tuff', text: 'Soft rock made of volcanic ash. It once buried the whole area, and has mostly washed away around the harder hills.', at: 'Hölle, Nachtigallental' },
  devonian: { name: 'Devonian sediments', text: 'Old seabed rock, far older than the volcanoes.', forest: 'Hainsimsen-Buchenwald', forestText: 'Acidic beech forest.', look: 'White wood-rush, pill sedge', at: 'The south of the area' },
};
const H = (id, name, h, lat, lon, text, x = {}) => ({ id, name, h, p: [lon, lat], text, ...x });
export const HILLS = [
  H('oelberg', 'Großer Ölberg', 461, 50.68207, 7.24817, 'The highest point of the range, with an inn on the summit.', { seven: 1, extra: ['Two rocks', 'A steep plug of basalt with upright columns forms the summit. Beside it lies a wide mass of trachyte.'] }),
  H('loewenburg', 'Löwenburg', 455, 50.66406, 7.25028, 'A castle ruin with an all-round view. The highest point of the Rheinsteig.', { seven: 1 }),
  H('lohrberg', 'Lohrberg', 433, 50.67195, 7.24869, 'Wooded, with a ring path around it.', { seven: 1, rock: 'trachyte' }),
  H('petersberg', 'Petersberg', 336, 50.68606, 7.20794, 'A grand hotel, a chapel and a Celtic ring wall. Cistercian monks settled here in 1189 before moving down to Heisterbach.', { seven: 1, rock: 'basalt' }),
  H('nonnenstromberg', 'Nonnenstromberg', 336, 50.68545, 7.22029, 'Old woodland left to itself. Wilderness route N crosses it.', { seven: 1, rock: 'basalt' }),
  H('wolkenburg', 'Wolkenburg', 324, 50.66858, 7.21392, 'A former castle site and quarry. The magma broke the surface here. The paths pass below the top, so passing by counts.', { seven: 1, rock: 'latite', reach: 260 }),
  H('drachenfels', 'Drachenfels', 321, 50.66518, 7.21023, 'A castle ruin above the Rhine. The magma here never reached the surface.', { seven: 1, rock: 'trachyte', extra: ['People and stone', 'The Romans opened quarries here. Stone from these hills went into Cologne Cathedral from 1248 to 1560. Prussia bought the hill in 1836 to stop quarrying from bringing down the ruin.'], forestNote: 'A rare oak forest grows on the hill itself.' }),
  H('broderkonsberg', 'Broderkonsberg', 378, 50.6416, 7.28398, 'The east top of the Himmerich ridge.'),
  H('himmerich', 'Himmerich', 367, 50.64334, 7.27322, 'A viewpoint with benches above Bad Honnef.'),
  H('leyberg', 'Leyberg', 359, 50.63292, 7.26629, 'A rocky top with one of the best views in the range.', { rock: 'basalt' }),
  H('mittelberg', 'Mittelberg', 352, 50.64083, 7.2772, 'The middle top of the Himmerich ridge.'),
  H('kloelberg', 'Kleiner Ölberg', 332, 50.68798, 7.25008, 'The northern side top of the Großer Ölberg.', { extra: ['Rock', 'Nepheline basanite, a dark rock closely related to basalt.'] }),
  H('rosenau', 'Rosenau', 322, 50.68364, 7.2307, 'A small castle ruin at the end of a short, steep climb.', { rock: 'latite' }),
  H('breiberg', 'Großer Breiberg', 313, 50.66341, 7.22986, 'A shelter on the Rheinsteig and a short climb to a viewpoint.'),
  H('stenzelberg', 'Stenzelberg', 287, 50.69115, 7.22687, 'A former quarry with free-standing rock towers. Climbing them is not allowed.', { rock: 'latite' }),
  H('hirschberg', 'Hirschberg', 257, 50.67321, 7.20889, 'Wooded, above the Nachtigallental.', { rock: 'latite' }),
  H('hardt', 'Dollendorfer Hardt', 247, 50.70353, 7.19895, 'The northernmost main hill, with vineyards on its slope.', { rock: 'basalt' }),
  H('weilberg', 'Weilberg', 242, 50.69866, 7.22048, 'A famous quarry face that shows basalt pushed into tuff.', { rock: 'basalt' }),
  H('paffelsberg', 'Paffelsberg', 195, 50.71495, 7.19141, 'In the Ennert woods.'),
  H('kuckstein', 'Kuckstein', 190, 50.71586, 7.17744, 'In the Ennert woods, above the Rabenlay cliff.'),
  H('roeckesberg', 'Röckesberg', 165, 50.72383, 7.173, 'In the Ennert woods.'),
  H('ennert', 'Ennert', 151, 50.73185, 7.1588, 'At the northern end of the reserve.'),
  H('holtorferhardt', 'Holtorfer Hardt', 151, 50.73453, 7.17255, 'At the northern end of the reserve.'),
];
// shut: the weekdays an inn is normally closed, Sunday is 0
const S = (id, name, kind, lat, lon, text, shut) => ({ id, name, kind, p: [lon, lat], text, shut });
// Bars: names, kinds and rest days from the list of Tourismus Siebengebirge, each compared with a second source on 30 December 2026. Where
// that was not possible (Domstein, Lichtenberg, Bungertshof), the place is left out. Positions: Overture Maps. No shut: open in summer only.
const Bar = (id, name, what, town, lat, lon, text, shut, url) => ({ ...S(id, name, 'Bar', lat, lon, text, shut || undefined), what, town, url }), BOARD = 'https://www.siebengebirge.com/index.php/gastronomie';
export const SPOTS = [
  S('milch', 'Milchhäuschen', 'Inn', 50.67221, 7.22299, 'Between Drachenfels and Margarethenhöhe. Closed Monday to Wednesday.', [1, 2, 3]),
  S('lhof', 'Löwenburger Hof', 'Inn', 50.66571, 7.252, 'On the saddle below the Löwenburg. Closed Monday and Tuesday.', [1, 2]),
  S('waid', 'Waidmannsruh', 'Inn', 50.68695, 7.22595, 'Between Stenzelberg and Rosenau. Closed Monday and Tuesday.', [1, 2]),
  S('oelinn', 'Gasthaus auf dem Oelberg', 'Inn', 50.68223, 7.24823, 'On the summit. Closed Monday and Tuesday.', [1, 2]),
  S('winzer', 'Winzerhäuschen', 'Inn', 50.66989, 7.20504, 'On the way up the Drachenfels. Closed Monday and Tuesday.', [1, 2]),
  S('schaaff', 'Schaaffhausenkanzel', 'Viewpoint', 50.65518, 7.22736, 'Looks over Bad Honnef and the Rhine.'),
  S('dreiseen', 'Drei-Seen-Blick', 'Viewpoint', 50.67, 7.24559, 'A hut on the Erpelntalskopf.'),
  S('rabenlay', 'Rabenlay', 'Viewpoint', 50.71863, 7.17299, 'A platform above Oberkassel, on a basalt wall.'),
  S('heister', 'Heisterbach', 'Ruin', 50.6953, 7.21281, 'The surviving choir of a Cistercian abbey church begun in 1202.'),
  S('drachenburg', 'Schloss Drachenburg', 'Building', 50.6687, 7.2064, 'A villa-castle built from 1882 to 1884, halfway up the Drachenfels.'),
  S('drachenburgblick', 'Drachenburgblick', 'Viewpoint', 50.67021, 7.21056, 'Looks over to Schloss Drachenburg.'),
  S('loewenburgblick', 'Löwenburgblick', 'Viewpoint', 50.67118, 7.23851, 'Looks over to the Löwenburg.'),
  S('kuckuckstein', 'Kuckuckstein', 'Viewpoint', 50.66847, 7.23089, 'A small top southeast of the Milchhäuschen.'),
  S('dittmann', 'Dittmanns Ruh', 'Viewpoint', 50.68284, 7.25172, 'On the east side of the Großer Ölberg.'),
  S('oelbruch', 'Basalt quarry view', 'Viewpoint', 50.68215, 7.25017, 'Beside an old quarry on the Großer Ölberg.'),
  S('heimatblick', 'Heimatblick', 'Viewpoint', 50.70251, 7.22407, 'North of the Weilberg.'),
  S('skywalk', 'Rabenlay Skywalk', 'Viewpoint', 50.71537, 7.17625, 'At the old Oberkassel quarry.'),
  S('elsberg', 'Elsberg', 'Viewpoint', 50.60073, 7.22433, 'Above Unkel, south of the reserve.'),
  S('stux', 'Stux', 'Viewpoint', 50.59698, 7.22656, 'On the Stuxberg, south of the reserve.'),
  S('quelle', 'Drachenfelsquelle', 'Spring', 50.65943, 7.21296, 'Marked as drinking water in OpenStreetMap. Check the sign at the spring before you drink.'),
  S('fruehmess', 'Frühmesseiche', 'Tree', 50.66705, 7.26567, 'An oak with a name of its own. Two official routes are named after it.'),
  S('kaisereiche', 'Kaisereiche', 'Tree', 50.65446, 7.23317, 'An oak with a name of its own, above Bad Honnef.'),
  S('dickerstein', 'Dicker Stein', 'Rock', 50.67831, 7.2265, 'A rock with a name of its own, north of the Schallenberg.'),
  S('nacht', 'Nachtigallental', 'Valley', 50.67515, 7.20168, 'A shady ravine laid out as a promenade in 1861. Old wine cellars are cut into its soft rock.'),
  S('bahn', 'Drachenfelsbahn', 'Building', 50.67426, 7.19851, 'The valley station of the rack railway, which has climbed the Drachenfels since 1883.'),
  S('nibel', 'Nibelungenhalle', 'Building', 50.67087, 7.20396, 'A domed hall from 1913 in honor of Richard Wagner, with a reptile zoo next to it.'),
  S('esel', 'Eselsbrunnen', 'Landmark', 50.67359, 7.19168, 'The donkey fountain in Königswinter, where the old donkey road to the Drachenfels begins.'),
  S('geisberg', 'Geisberg', 'Viewpoint', 50.6704, 7.23081, 'A small rocky top with a view, up a short and steep path.'),
  S('jungfern', 'Jungfernhardt', 'Viewpoint', 50.67218, 7.23822, 'A wooded top beside the main path from the Margarethenhöhe to the Milchhäuschen.'),
  S('wasserfall', 'Wasserfall', 'Viewpoint', 50.67865, 7.23692, 'A hilltop, despite the name. It looks over to the Großer Ölberg.'),
  S('huelle', 'Hülle', 'Viewpoint', 50.70221, 7.18999, 'Above the vineyards of Oberdollendorf.'),
  S('adenauer', 'Adenauerhaus', 'Building', 50.65836, 7.21639, 'The home of Konrad Adenauer, the first chancellor of West Germany. Now a museum.'),
  S('waldfriedhof', 'Waldfriedhof', 'Landmark', 50.66404, 7.21923, 'The woodland cemetery of Rhöndorf, where Konrad Adenauer is buried.'),
  S('ulanen', 'Ulanendenkmal', 'Landmark', 50.66109, 7.21242, 'A war memorial between the Drachenfels and its vineyards.'),
  S('elise', 'Glückliche Elise', 'Water', 50.65933, 7.26356, 'A pond by the remains of an ore mine that closed in 1868. Do not enter old tunnels.'),
  S('servatius', 'St. Servatius', 'Chapel', 50.65071, 7.29017, 'A chapel in the woods by the Servatiushof.'),
  S('nikolaus', 'Nikolauskapelle', 'Chapel', 50.69595, 7.23043, 'The chapel of Heisterbacherrott, beside Haus Schlesien.'),
  S('hartenberg', 'Hartenberg', 'Chapel', 50.715, 7.25686, 'A small chapel on an open hilltop, seen from far away.'),
  S('gottes', 'Auge Gottes', 'Landmark', 50.62593, 7.2733, 'A forest crossroads and resting place above Rheinbreitbach.'),
  S('burgrb', 'Untere Burg', 'Ruin', 50.6171, 7.23072, 'The restored ruin of a moated castle in the center of Rheinbreitbach.'),
  S('kaskade', 'Kaskade von Unkel', 'Water', 50.59953, 7.22675, 'An artificial waterfall where the path up the Hähnerbach begins.'),
  S('brauerei', 'Alte Brauerei', 'Landmark', 50.59242, 7.25833, 'An old brewery with an inn in the Kasbach valley. Check its opening times before you count on it.'),
  S('ley', 'Erpeler Ley', 'Viewpoint', 50.58233, 7.24575, 'A flat-topped volcanic plug high above the Rhine, opposite the bridge towers of Remagen.'),
  Bar('tubak', 'Im Tubak', 'Pub', 'Königswinter', 50.67475, 7.19347, 'On the Hauptstraße. Closed Sunday.', [0], 'https://www.tubak.de/Kontakt.htm'),
  Bar('kabinett', 'Kabinett 1695', 'Wine bar', 'Königswinter', 50.67192, 7.19491, 'Closed Wednesday and Thursday.', [3, 4], 'https://www.kabinett1695.de'),
  Bar('faehr', 'Altes Fährhaus', 'Wine bar', 'Königswinter', 50.67174, 7.19372, 'By the Rhine. Closed Tuesday and Wednesday.', [2, 3], 'http://www.altes-faehrhaus.net/'),
  Bar('boellchen', 'Zum Böllchen', 'Wine tavern', 'Rhöndorf', 50.6583, 7.21242, 'Closed Sunday and Monday.', [0, 1], 'http://www.weinwirtschaftzumboellchen.de/'),
  Bar('suelz', 'Gut Sülz', 'Wine garden', 'Oberdollendorf', 50.6998, 7.19172, 'A wine estate that once belonged to Heisterbach abbey. Closed Monday and Tuesday.', [1, 2], 'https://www.gut-suelz.de/kontakt'),
  Bar('muehle', 'Weinmühle', 'Wine tavern', 'Oberdollendorf', 50.69841, 7.18799, 'Serves food in an old half-timbered house. Closed Monday and Tuesday.', [1, 2], 'https://www.weinmühle.net'),
  Bar('jupp', 'Zum Küfer Jupp', 'Corner pub', 'Bad Honnef', 50.64732, 7.22747, 'Opens in the evening. Closed Sunday and Tuesday.', [0, 2], BOARD),
  Bar('petersb', 'Biergarten Petersberg', 'Beer garden', 'on the Petersberg', 50.68678, 7.20642, 'On the summit, beside the hotel. Open from April to September when the weather is good.', null, BOARD),
];
/** Stops offered first when the app suggests a loop. Any other stop near the paths can be chosen from its own page. */
export const STARTS = ['56401', '56851', '56201', '56536', '56535', '56841', '56341', '56162', '56511', '68811'];
export const THEMES = [
  ['Woodland life', 'The largest unbroken beech forest in the Rhineland. Black and middle spotted woodpeckers live here. Fire salamanders and ground-nesting woodcock are two reasons to stay on the path.'],
  ['Old mines and bats', 'The Ofenkaulen tunnels are an important winter roost, and greater mouse-eared bats winter in the old tunnels. Going in is not allowed.'],
  ['Forest in change', 'The 2019 drought and bark beetles hit the planted spruce, mostly in the south. You can watch what grows back.'],
  ['Left to grow wild', 'Since 2010 parts of the forest have been left to themselves. Five wilderness routes lead through them.'],
];
export const RULES = [
  ['Red triangle', 'You may walk here. A path without one is closed, even if it looks like a path.'],
  ['Yellow triangle', 'Cycling is allowed too.'],
  ['Dogs', 'On a lead.'],
  ['Plants and mushrooms', 'Pick nothing.'],
  ['Dusk and night', 'The park asks people to stay out, when animals need quiet.'],
  ['Also not allowed', 'Climbing, entering tunnels, camping, fires and drones.'],
];
/** Where the summits are in the picture of the range on Explore, 402 wide (printed by tools/build_range.py), and where each name stands: its row above the hills and its middle. No pin runs through a name. */
export const RANGE = [
  { id: 'oelberg', x: 30.5, y: 66.8, row: 0, mid: 62 },
  { id: 'lohrberg', x: 84.1, y: 60.8, row: 1, mid: 83 },
  { id: 'loewenburg', x: 115.8, y: 47.8, row: 0, mid: 146 },
  { id: 'nonnenstromberg', x: 164.2, y: 113.9, row: 1, mid: 174 },
  { id: 'petersberg', x: 236.5, y: 122.4, row: 0, mid: 238 },
  { id: 'wolkenburg', x: 282.6, y: 94.5, row: 1, mid: 278 },
  { id: 'drachenfels', x: 317.2, y: 92.3, row: 0, mid: 334 },
];
