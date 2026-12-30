# The hills at golden hour

These scripts paint the light into the land for `js/flight.js` and write `data/gold-*`. Run them in this folder, in this order. Working files stay here and are not part of the app.

1. `terrain.py`, `far.py`: 1 m terrain of the reserve and coarser land around it ([Mapterhorn](https://mapterhorn.com/attribution)).
2. `chm.py`: tree heights, 1 m ([Meta and WRI](https://registry.opendata.aws/dataforgood-fb-forests/), CC BY 4.0). `ov.py`, `ov3.py`: houses, water and land use ([Overture Maps](https://docs.overturemaps.org/attribution/)).
3. `prep.py`, then `build.py` (with `castle.py`): the scene in Blender. `sky.py`: the sky, sun low in the west-southwest.
4. `bake.py`: light and shadow on the land, seen from above. `bake64.py`: eight kinds of trees from 16 sides and three heights. At most two at a time, more run out of memory. About an hour on four cores.
5. `pack.py h,tex,maps,sky,tree,things`: everything into `data/gold-*`.
6. `range.cjs`: the picture at the top of Explore, `icons/range.webp`, taken from the finished model.

Needs `pip install bpy numpy scipy pillow pmtiles`. The scripts were written in a scratch folder and moved here afterwards, so check the paths before a new run.

True: the ground, where the forest stands and how high it is, outlines of houses, the river, the routes. Not true: the exact place of most single trees, heights of many houses, and the ruin on the Drachenfels, Schloss Drachenburg and the hotel on the Petersberg are simple shapes.
