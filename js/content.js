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
  H('oelberg', 'Großer Ölberg', 461, 50.68207, 7.24817, 'The highest point of the range, with an inn on the summit.', { seven: 1, extra: ['Open question', 'Official sources disagree about the rock here: one names trachyte, the other basalt columns. Weigh it in your notebook.'] }),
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
