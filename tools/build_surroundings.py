"""Draws the country around the detailed map, so that the map never ends in a blank edge. Run once; the output in data/ is committed.

Inputs (not committed): like build_basemap.py, but DEM is a folder with N50E006.hgt and N50E007.hgt and OV covers the wider BOX.
Usage: python3 tools/build_surroundings.py DEM OV
"""
import json, os, sys
import numpy as np, shapely, pyarrow.parquet as pq
from PIL import Image
from relief import paint

DEM, OV = sys.argv[1:3]
OUT = os.path.join(os.path.dirname(__file__), '..', 'data')
WIDE = (6.95, 50.38, 7.51, 50.87); INNER = shapely.box(7.10, 50.565, 7.40, 50.77)  # keep in step with js/geo.js
BOX = shapely.box(*WIDE)
hgt = lambda n: np.fromfile(f'{DEM}/{n}.hgt', '>i2').reshape(3601, 3601).astype(float)
raw = np.hstack([hgt('N50E006')[:, :-1], hgt('N50E007')])
rd = lambda t: pq.read_table(f'{OV}/{t}.parquet').to_pylist()
geo = lambda x: shapely.make_valid(shapely.from_wkb(x['geometry']))
polys = lambda rows, ok: [g for x in rows if ok(x) for g in [geo(x).intersection(BOX)] if g.area > 0]
land, use, water, segs, divs = (rd(t) for t in ('land', 'land_use', 'water', 'segment', 'division'))
paint(raw, 6, WIDE, 2400, polys(land, lambda x: x['subtype'] == 'forest'), polys(use, lambda x: x['subtype'] in ('residential', 'developed', 'education')),
      polys(use, lambda x: x['class'] == 'vineyard'), 1.6).resize((1200, 1655), Image.LANCZOS).save(f'{OUT}/relief-wide.webp', quality=84, method=6)

rnd = lambda g, tol: shapely.set_precision(shapely.simplify(g, tol), 1e-5)
F = lambda g, **p: dict(type='Feature', properties=p, geometry=json.loads(shapely.to_geojson(g)))
lakes = shapely.union_all(polys(water, lambda x: x['class'] in ('water', 'pond', 'lake', 'reservoir', 'river', 'basin'))).difference(INNER)
fs = [F(rnd(g, 4e-5), k='a') for g in shapely.get_parts(lakes) if g.area > 4e-6]
RK = dict(motorway=1, trunk=1, primary=2, secondary=2)
lines = {}
for x in segs:
    k = RK.get(x['class']) or (9 if x['subtype'] == 'rail' and x['class'] == 'standard_gauge' else None)
    if k: lines.setdefault(k, []).append(geo(x).intersection(BOX).difference(INNER))
for k, gs in lines.items():
    m = shapely.line_merge(shapely.union_all([p for g in gs for p in shapely.get_parts(g) if p.geom_type == 'LineString']))
    fs += [F(rnd(p, 6e-5), k=k) for p in shapely.get_parts(m) if p.length > .002]
TOWNS = {'Bonn': 1, 'Remagen': 1, 'Linz am Rhein': 1, 'Hennef': 1, 'Hennef (Sieg)': 1, 'Sankt Augustin': 1, 'Siegburg': 1, 'Asbach': 1, 'Wachtberg': 2, 'Troisdorf': 1, 'Sinzig': 1, 'Bad Breisig': 1, 'Meckenheim': 1, 'Buchholz (Westerwald)': 2, 'Vettelschoß': 2}
seen = set()
for x in divs:
    n = (x['names'] or {}).get('primary'); p = shapely.from_wkb(x['geometry'])
    if n in TOWNS and n not in seen and BOX.contains(p) and not INNER.contains(p): seen.add(n); fs.append(F(shapely.set_precision(p, 1e-4), n=n.split(' (')[0], k=TOWNS[n]))
p = os.path.join(os.path.dirname(__file__), 'map', 'around.geojson')  # run `npm run tiles` afterwards
json.dump(dict(type='FeatureCollection', features=fs), open(p, 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(fs), 'features,', os.path.getsize(p) // 1024, 'KB; relief', os.path.getsize(f'{OUT}/relief-wide.webp') // 1024, 'KB; towns', seen)
