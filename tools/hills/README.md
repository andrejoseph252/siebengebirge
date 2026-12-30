# The calm hills

These scripts paint soft daylight into the land for `js/flight.js` and write `data/hills-*` (about 1.1 MB). Run them in this folder, in this order. The large working files stay here and are not part of the app.

1. `terrain.py`, `far.py`: 1 m terrain of the reserve (`t.npz`) and coarser land around it (`far.npz`), from [Mapterhorn](https://mapterhorn.com/attribution).
2. `chm.py`: tree heights, 1 m (`chm.npz`, [Meta and WRI](https://registry.opendata.aws/dataforgood-fb-forests/), CC BY 4.0). `ov.py`, `ov3.py`: houses, water and land use ([Overture Maps](https://docs.overturemaps.org/attribution/)).
3. `paint.py`: land, light, heights and landmarks, about 30 seconds. It reads the first part of `prep.py`, and three small files kept here: `bld.npy` (houses as boxes), `rows.npy` (vineyard rows), `d_castle.npy` (ruin and Schloss Drachenburg).
4. `range.cjs`: the picture at the top of Explore, `icons/range.webp`. Always make it again after a change to the drawing or the data, or the flight no longer starts on the picture.

`var.py "oelberg:28:2.9:9 ..."` (hill, direction, distance in km, tilt) puts views side by side for choosing `ENDS`. `clear.cjs` flies to all seven hills and turns once around each: the camera must stay above the land.

Needs `pip install numpy scipy pillow shapely pyarrow pmtiles`, playwright, and the repository served on port 8080. The first scripts were written in a scratch folder, so check their paths before a new run.

True: the ground, where the forest stands and how high it is, outlines of houses, the river, the routes. Not true: the ruins, Schloss Drachenburg and the hotel on the Petersberg are simple shapes.
