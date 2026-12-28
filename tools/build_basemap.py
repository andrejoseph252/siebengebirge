"""Draws the public base map from open data. Run once; the output in data/ is committed.

Inputs (not committed):
  DEM   N50E007.hgt from https://s3.amazonaws.com/elevation-tiles-prod/skadi/N50/N50E007.hgt.gz
  OV    folder with Overture Maps parquet extracts: water, land, land_use, segment, division
Usage: python3 tools/build_basemap.py DEM OV [--lines]      (--lines leaves the painted relief as it is)
Run it again after tools/sharpen_paths.py: other paths are only drawn where they are not a permitted path.
Needs: numpy scipy pillow contourpy shapely pyarrow
"""
import json, os, sys
import numpy as np, shapely, contourpy, pyarrow.parquet as pq
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image
from relief import paint

DEM, OV = sys.argv[1:3]
OUT = os.path.join(os.path.dirname(__file__), '..', 'data'); os.makedirs(OUT, exist_ok=True); MAP = os.path.join(os.path.dirname(__file__), 'map')  # run `npm run tiles` after a change there
W, S, E, N = 7.10, 50.565, 7.40, 50.77  # keep in step with AREA in js/geo.js
BOX = shapely.box(W, S, E, N)
raw = np.fromfile(DEM, '>i2').reshape(3601, 3601).astype(float)
rd = lambda t: pq.read_table(f'{OV}/{t}.parquet').to_pylist()

# ---- elevation grid used by the app for climbs and profiles (int16, about 30 m)
r0, r1, c0, c1 = round((51 - N) * 3600), round((51 - S) * 3600), round((W - 7) * 3600), round((E - 7) * 3600)
dem = gaussian_filter(raw, .8)[r0:r1 + 1, c0:c1 + 1]
d = np.diff(np.diff(np.round(dem * 10).astype(int), axis=0, prepend=0), axis=1, prepend=0); d = np.where(d < 0, -2 * d - 1, 2 * d)  # small numbers pack well; makeDem in js/geo.js undoes it
open(f'{OUT}/dem.bin', 'wb').write((d & 255).astype('u1').tobytes() + (d >> 8).astype('u1').tobytes())
json.dump(dict(west=W, north=N, step=1 / 3600, cols=dem.shape[1], rows=dem.shape[0], scale=.1), open(f'{OUT}/dem.json', 'w'))

# ---- land features
land, use, water, segs, divs = (rd(t) for t in ('land', 'land_use', 'water', 'segment', 'division'))
geo = lambda x: shapely.make_valid(shapely.from_wkb(x['geometry']))
polys = lambda rows, ok: [g for x in rows if ok(x) for g in [geo(x).intersection(BOX)] if g.area > 0]
forest = polys(land, lambda x: x['subtype'] == 'forest')
built = polys(use, lambda x: x['subtype'] in ('residential', 'developed', 'education'))
vine = polys(use, lambda x: x['class'] == 'vineyard')
lakes = polys(water, lambda x: x['class'] in ('water', 'pond', 'lake', 'reservoir', 'river', 'basin'))
reserve = shapely.union_all([geo(x) for x in use if x['class'] == 'species_management_area' and x['names'] and x['names']['primary'] == 'Siebengebirge'])

# ---- relief image, and a small copy for the pictures in lists
if '--lines' not in sys.argv:
    im = paint(raw, 7, (W, S, E, N), 3800, forest, built, vine)
    im.resize((im.width // 2, round(im.height / 2)), Image.LANCZOS).save(f'{OUT}/relief.webp', quality=84, method=6)  # it is so soft that half the size looks the same, and a phone holds 47 MB less in memory
    im.resize((900, round(900 * im.height / im.width)), Image.LANCZOS).save(f'{OUT}/relief-small.webp', quality=80, method=6)

# ---- vector layers
def rnd(g, tol): return shapely.set_precision(shapely.simplify(g, tol), 1e-5)
def fc(name, feats):
    p = f'{MAP}/{name}.geojson'
    json.dump(dict(type='FeatureCollection', features=feats), open(p, 'w'), separators=(',', ':'), ensure_ascii=False)
    print(name, len(feats), os.path.getsize(p) // 1024, 'KB')
def F(g, **p): return dict(type='Feature', properties=p, geometry=json.loads(shapely.to_geojson(g)))
zz = gaussian_filter(raw, 1.1)[r0:r1 + 1, c0:c1 + 1]
near = reserve.buffer(.004)
zz = map_coordinates(zz, np.mgrid[0:zz.shape[0] - .99:.25, 0:zz.shape[1] - .99:.25], order=3)
cg = contourpy.contour_generator(np.linspace(W, E, zz.shape[1]), np.linspace(N, S, zz.shape[0]), zz)
wet = shapely.union_all(lakes).buffer(.0002); cs = []
for h in range(60, 470, 10):  # smooth around the reserve, plainer and only every 20 m further out
    ls = [shapely.LineString(l) for l in cg.lines(h) if len(l) >= 48]; ls = shapely.get_parts(shapely.union_all(ls).difference(wet)) if ls else []
    for close in (True, False):
        if not close and h % 20: continue
        for l in ls:
            g = l.intersection(near) if close else l.difference(near)
            for p in shapely.get_parts(shapely.line_merge(g) if g.geom_type == 'MultiLineString' else g):
                if p.geom_type == 'LineString' and p.length > (.0012 if close else .003): cs.append(F(rnd(p, 1e-5 if close else 4e-5), e=h, k=2 if h % 100 == 0 else 1 if h % 20 == 0 else 0))
fc('contours', cs)
wide = shapely.union_all(lakes)
fc('water', [F(rnd(g, 1e-5), k='a') for g in shapely.get_parts(wide) if g.area > 3e-8] +
   [F(rnd(g, 1.5e-5), k='s', n=(x['names'] or {}).get('primary') or '') for x in water if x['class'] in ('stream', 'river', 'canal')
    for g in [geo(x).intersection(BOX).difference(wide)] if 'Line' in g.geom_type and g.length > .0006])
RK = dict(motorway=1, trunk=1, primary=2, secondary=2, tertiary=3, unclassified=4, residential=4, living_street=4)
rs = []; ps = []
M = np.array([70550, 111230.]); shown = shapely.transform(shapely.union_all([shapely.LineString(np.array(l) * M) for l in json.load(open(f'{OUT}/paths.json'))['lines']]).buffer(7), lambda a: a / M)  # drawn as permitted paths
shapely.prepare(shown)
for x in segs:
    c = x['class']; g = geo(x).intersection(BOX)
    if g.is_empty or 'Line' not in g.geom_type: continue
    if x['subtype'] == 'rail' and c in ('standard_gauge', 'light_rail', 'narrow_gauge', 'tram'): rs.append(F(rnd(g, 2e-5), k=9))
    elif c in RK:
        if RK[c] == 4 and not g.intersects(near): continue
        rs.append(F(rnd(g, 2e-5), k=RK[c]))
    elif c in ('path', 'track', 'footway', 'steps', 'bridleway') and g.intersects(near) and x['subclass'] not in ('sidewalk', 'crosswalk') and g.length > .0004:
        ps += [F(rnd(p, 1e-5)) for p in shapely.get_parts(g.difference(shown) if shown.intersects(g) else g) if p.length > .0003]
fc('roads', rs); fc('tracks', ps)
edge = rnd(reserve, 1e-5)
fc('reserve', [F(edge, k='in'), F(shapely.box(6, 50, 8.5, 51.5).difference(edge), k='out')])  # 'out' is the soft veil over everything outside
T = {'Königswinter': 1, 'Bad Honnef': 1, 'Bonn': 1, 'Rhöndorf': 2, 'Oberkassel': 2, 'Niederdollendorf': 2, 'Oberdollendorf': 2, 'Heisterbacherrott': 2, 'Thomasberg': 2, 'Ittenbach': 2,
     'Aegidienberg': 2, 'Margarethenhöhe': 3, 'Bad Godesberg': 1, 'Mehlem': 2, 'Rheinbreitbach': 2, 'Unkel': 2, 'Erpel': 2, 'Kasbach': 3, 'Eudenbach': 3, 'Bruchhausen': 3, 'Linz am Rhein': 2, 'Vinxel': 3, 'Oberpleis': 2, 'Selhof': 3, 'Küdinghoven': 3, 'Holzlar': 3, 'Stieldorf': 3, 'Rolandseck': 3, 'Oberholtorf': 3, 'Himberg': 3, 'Rottbitze': 3}
seen = set(); ts = []
for x in sorted(divs, key=lambda x: x['subtype'] != 'locality'):
    n = (x['names'] or {}).get('primary'); p = shapely.from_wkb(x['geometry'])
    if n in T and n not in seen and BOX.contains(p): seen.add(n); ts.append(F(shapely.set_precision(p, 1e-5), n=n, k=T[n]))
fc('towns', ts); print('towns missing', set(T) - seen)
for n in ('dem.bin',): print(n, os.path.getsize(f'{OUT}/{n}') // 1024, 'KB')
print('reserve km2', round(reserve.area * 70.55 * 111.2, 1))
