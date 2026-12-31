# Siebengebirge

A personal field atlas and hiking companion for the Siebengebirge: one map of the whole area, what you have walked, where to go next, and why the landscape looks the way it does.

It is a plain website with no build step, no accounts and no server. After the first visit it works offline.

## Your data

Walks, saved routes, notes and photos stay in your browser and are never sent anywhere. The weather is asked for at two fixed spots, never for where the phone is. `.gitignore` and a test keep GPX files, photos and backups out of this repository. A backup with photos is a ZIP file with `data.json` and the pictures.

## Work on it

    npm start        # serve on http://localhost:8080
    npm test         # logic, data and offline list
    npm run tiles    # after a change in tools/map/ (first: npm i --no-save geojson-vt vt-pbf)
    npm run stamp    # after any change, so phones pick up the new version

| Where | What |
| --- | --- |
| `js/net.js` | Path network: coverage, routing, loop suggestions |
| `js/geo.js` | Distances, elevation, GPX |
| `js/map.js` | Map style and layers |
| `js/tiles.js`, `data/far.tiles`, `data/near.tiles` | The lines of the map as vector tiles, many in one file: one for the overview, one for a closer look |
| `tools/map/`, `tools/build_tiles.js` | What those tiles are cut from (roads, water, contours, buildings and so on), and the cutting. A test tells when the tiles are out of date |
| `js/app.js` | Screens and actions |
| `js/sheet.js` | The drawer: a head that stays, a body that scrolls, three heights, gestures |
| `js/colors.js` | Route and rock colors. `node tools/color_routes.js` hands them out so that neighboring routes differ |
| `sw.js`, `js/update.js` | The offline copy, and how a phone gets a newer one: by itself, by the notice, or with the button in settings. Only changed files are downloaded, and each is checked |
| `js/plan.js` | Walks from stop to stop, German time, calendar entries |
| `js/times.js` | The timetable: departures at a stop, and rides with changes, worked out on the phone |
| `tools/timetable.py` | Packs the open VRS timetable into `data/times.json`. **It ends on 31 August 2027**; run it again with a fresh file before then |
| `tools/build_stops.py` | Finds the stops that are really served, and the way from them to each route (`data/stops.json`) |
| `tools/sharpen_paths.py` | Moves the traced permitted paths (`tools/traced_paths.json`) onto the same paths in OpenStreetMap, and keeps their old names so saved marks stay valid |
| `tools/build_details.py` | Buildings, wood edges, rock faces, viewpoints and benches for a close look |
| `tools/measure_routes.js` | Measures the routes so lists and pages show the same figures |
| `js/ways.js` | Directions: finds the turns on any line from the forks and crossings it passes |
| `tools/build_streets.py` | Collects the streets that lead from the stops to the permitted paths into `data/streets.json`. `tools/walkable.py` holds the ground one may walk on, which it shares with `tools/build_stops.py` |
| `tools/build_junctions.py` | Collects those forks and crossings, with the names of the ways, into `data/junctions.json` |
| `data/about.json` | A short description of each official route: `t` what it is like, `u` what is underfoot, `s` signs on the way, `p` other people's pages about the same walk with photos (`u` address, `w` site, `n` how it compares). Written for this app from the facts on the official pages; their own texts and photos may not be copied |
| `data/pics.json`, `pics/` | Photos of places, all from Wikimedia Commons under free licences: `at` the place, `f` the file, `t` caption, `by` photographer, `ln` and `lic` licence, `src` the original's page, `p` its pin on the map, `x` set when that is the recorded spot of the camera, `o` what is known about the spot. Only photos that may be reused belong here |
| `js/content.js` | Hills, places, bars with their rest days, rock, forest and rules. A bar is only listed when two sources agree on its rest days; look at them again once a year |
| `js/pick.js`, `data/walks.json`, `pics/walk-*.webp` | Choosing a walk on the Routes tab: three walks for a time and a wish. `walks.json` holds for each route the minutes from stop to stop, one line on why to walk it, what it offers with a label as proof, and the inns. Made by `tools/walks/` |
| `icons/range.webp`, `tools/hills/range.cjs` | The range at the top of Explore, a picture of the model in `js/flight.js`. Its names and summits are `RANGE` in `js/content.js`. Below it, a word lights up its places on the map (`act.pick`), and `topic()` tells the map what is chosen |
| `js/flight.js`, `js/fly.js`, `data/hills-*` | The flight from that picture to a hill. `flight.js` draws the hills in soft daylight (WebGL) for any camera: one calm surface of land and forest with the light painted in, a few landmarks, and the routes that go to the top. Its first view is the picture itself. The hills are made ready in the background once the map stands still; a tap before that sets out with the picture, and the model takes over on the way. `tools/hills/` makes the data. `fly.js` moves the camera, the drawer's edge and the name. `ENDS` says how each hill is seen |
| `js/notebook.js` | The notebook: numbered records, cross-sections, the field guide, open questions and sources |
| `js/reach.js`, `js/glow.js` | "How far can I get?": the time there and back for every point of the permitted paths from a stop, with climbs, and the layer that lights them up on the map's own canvas. Dragging the time only changes one number for the graphics chip |
| `js/sky.js` | The weather: reads the forecast of [Open-Meteo](https://open-meteo.com/en/docs/dwd-api) for a spot by the Rhine and one on the Großer Ölberg, and says in a few words how long it stays dry. The last forecast is kept in `localStorage.sky` |
| `js/light.js`, `js/sun.js` | Where the sun stands, and where it gets past the hills. `light.js` runs as a worker: a coarse picture while the finger moves, the full one when it rests |
| `js/scrub.js` | A finger along a height profile or cross-section, shown on the map at the same time. The profile comes first on a page so that both fit at half height; from full height the drawer comes down |
| `js/section.js`, `js/site.js` | A walk measured every 25 m for height, rock and trees, and the readings of one spot |
| `js/problems.js`, `js/refs.js` | The published questions, and the numbered list of sources behind every statement |
| `data/sightings.json` | iNaturalist open data of 27 November 2026, research grade: sightings per month, and by mapped rock where the position is exact to 100 m and inside the reserve |
| `js/finds.js`, `js/guide.js` | Facts about records, and the guide with its line drawings |
| `js/pins.js` | Photos on the map, stacked when they are close |
| `js/photos.js`, `js/zip.js`, `js/camera.js` | Storing photos and reading when and where they were taken, backups with photos, and taking a photo again over the old one |
| `js/ground.js` | The colorings of the map (forest, rock, bare ground): what each color means, its source, and how far to trust it |
| `icons/look-*.webp`, `tools/build_looks.cjs` | The pictures in the layers menu, taken from the app itself. Run it again when the map style changes |
| `js/near.js` | What the rock map says at a spot, and which rocks a close border leaves open |
| `tools/build_ground.py` | Makes the forest and rock maps and the hill shading under them |
| `data/traces.json` | Quarries, sunken lanes, castles and lost buildings that show in the bare ground: `k` kind, `when`, `p` spot, `r` rough size in meters, `s` `spot` when the record gives the spot and `match` when it was matched from the record's description, `t` what it is, `look` what to look for, `a` access, `x` set when closed, `u` the records. Only places with a record belong here |
| `js/bare.js`, `bare/` | The tiles of the bare ground (10 MB). They are not in the offline list; a tile stays on the phone once seen, and the page of the layer can fetch all |
| `tools/build_bare.py` | Draws those tiles from the 1 m terrain models. Run it again when a place in `traces.json` lies outside the drawn area |
| `tools/build_basemap.py` | Draws the base map in `tools/map/` and the relief in `data/` from open data |
| `tools/build_surroundings.py` | Draws the plainer map around the detailed one |
| `tools/build_rail.py` | Draws tram 66 and the railway along the Rhine (`tools/map/rail.geojson`) |

## Keeping it fast

- The first view needs little: `far.tiles`, two small pictures of the relief, the paths, routes and stops. Everything else comes in after it, see `start()` in `js/app.js`. A new file that is only needed later belongs there too.
- The first view is kept as a picture in the browser. `index.html` shows it at once, and the live map takes its place when it is ready.
- `index.html` names every file in `js/`, so that all of them load side by side. A test checks the list.
- Pictures on the map stay in memory unpacked (4 bytes per pixel), so they are no larger than they need to be, and those of a layer are only added when it is switched on.
- The drawer moves as browser animations of position and opacity (`settle()` in `js/sheet.js`), which stay even while the map keeps the page busy. Do not move it, or change its size, frame by frame from a script.
- The land for the flight to a hill is unpacked half a second after Explore opens, never at the start. The map only moves once the flight is over, and a phone that drops frames gets a softer picture (`pace()` in `js/fly.js`). Trees are planted in short slices, far ones are fewer and wider, and the full sharpness only comes once the picture rests.
- The lines of the Routes tab are built shortly after the app has opened and only faded in when the tab is pressed.

A path segment counts as walked when a track stays within 40 m of it for at least 80% of its length.

## Sources and licences

- Permitted paths (`data/paths.json`): traced from the [official reserve trail map](https://naturpark-rheinland.de/wp-content/uploads/Faltblatt_Wanderwege.pdf), © mr-kartographie, and drawn along the same paths in OpenStreetMap. Used here for a personal project; ask them before reusing it.
- Official route lines (`data/route-lines.json`): GPX files published by [Tourismus Siebengebirge](https://www.siebengebirge.com/index.php/wandern) and the [VVS](https://www.vv-siebengebirge.de/wege-zur-wildnis/). They state no licence, so ask before reusing them.
- Base map vectors in `tools/map/` and `data/*.tiles` are derived from [Overture Maps](https://docs.overturemaps.org/attribution/) and © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
- Timetable: [Verkehrsverbund Rhein-Sieg](https://www.vrs.de/fahren/fahrplanauskunft/opendata-/-openservice), Datenlizenz Deutschland Zero 2.0.
- Terrain: [Mapzen terrain tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- Forest (`data/forest.geojson`): [Tree Species Germany 2022](https://doi.org/10.15489/smh8w3j8i962), DLR, CC BY 4.0. Species were grouped and edges smoothed.
- Rock (`data/rock.webp`, `data/rock.geojson`): GÜK200, © BGR, Hannover, 2015. Units were grouped and borders blended.
- Places in the bare ground (`data/traces.json`): facts from [KuLaDig](https://www.kuladig.de), Landschaftsverband Rheinland, and the Heisterbach report of 2002 by its archaeologists, in our own words. Each entry names its record.
- The hills on Explore (`icons/range.webp`, `data/hills-*`): tree heights from the 1 m canopy map of [Meta and the World Resources Institute](https://registry.opendata.aws/dataforgood-fb-forests/) (CC BY 4.0), smoothed into one surface; houses, water and land use from Overture Maps and OpenStreetMap.
- Hill shading, bare ground and the range on Explore (`data/shade.webp`, `bare/`, `icons/range.webp`, `data/hills-*`): 1 m terrain models of Geobasis NRW (Datenlizenz Deutschland Zero 2.0) and © GeoBasis-DE / LVermGeoRP 2025 (dl-de/by-2-0), by way of [Mapterhorn](https://mapterhorn.com/attribution).
- Weather: German Weather Service (DWD), by way of [Open-Meteo](https://open-meteo.com/en/terms), CC BY 4.0, free for non-commercial use.
- Map display: [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js), BSD 3-Clause.
