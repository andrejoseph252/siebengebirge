"""Draws the public base map from open data. Run once; the output in data/ is committed.

Inputs (not committed):
  DEM   N50E007.hgt from https://s3.amazonaws.com/elevation-tiles-prod/skadi/N50/N50E007.hgt.gz
  OV    folder with Overture Maps parquet extracts: water, land, land_use, segment, division
Usage: python3 tools/build_basemap.py DEM OV
Needs: numpy scipy pillow contourpy shapely pyarrow
"""
import json, math, os, sys
import numpy as np, shapely, contourpy, pyarrow.parquet as pq
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image, ImageDraw

DEM, OV = sys.argv[1:3]
OUT = os.path.join(os.path.dirname(__file__), '..', 'data'); os.makedirs(OUT, exist_ok=True)
W, S, E, N = 7.10, 50.565, 7.40, 50.77  # keep in step with AREA in js/geo.js
BOX = shapely.box(W, S, E, N)
merc = lambda la: math.log(math.tan(math.pi / 4 + math.radians(la) / 2))
raw = np.fromfile(DEM, '>i2').reshape(3601, 3601).astype(float)
rd = lambda t: pq.read_table(f'{OV}/{t}.parquet').to_pylist()

# ---- elevation grid used by the app for climbs and profiles (int16, about 30 m)
r0, r1, c0, c1 = round((51 - N) * 3600), round((51 - S) * 3600), round((W - 7) * 3600), round((E - 7) * 3600)
dem = gaussian_filter(raw, .8)[r0:r1 + 1, c0:c1 + 1]
np.round(dem * 10).astype('<i2').tofile(f'{OUT}/dem.bin')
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

# ---- relief image, Web Mercator so it lines up with the map
PW = 3800; PH = round(PW * (merc(N) - merc(S)) / math.radians(E - W))
ys = np.linspace(merc(N), merc(S), PH); lat = np.degrees(2 * np.arctan(np.exp(ys)) - math.pi / 2)
lon = np.linspace(W, E, PW)
yy, xx = np.meshgrid((51 - lat) * 3600, (lon - 7) * 3600, indexing='ij')
z = map_coordinates(gaussian_filter(raw, .7), [yy, xx], order=3)
z = gaussian_filter(z, 4)
mpp = (E - W) * 70550 / PW
def mask(gs, blur):
    im = Image.new('L', (PW, PH)); d = ImageDraw.Draw(im)
    f = lambda c: [((a - W) / (E - W) * PW, (merc(N) - merc(b)) / (merc(N) - merc(S)) * PH) for a, b in c]
    for g in gs:
        for p in shapely.get_parts(g):
            if p.geom_type != 'Polygon': continue
            d.polygon(f(p.exterior.coords), fill=255)
            for h in p.interiors: d.polygon(f(h.coords), fill=0)
    return gaussian_filter(np.asarray(im, np.float32) / 255, blur)
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
RA = [(48, '#FAFBF3'), (80, '#F2F7E2'), (130, '#E4F0C8'), (190, '#D3E7AE'), (260, '#BFDC95'), (330, '#A9CE80'), (400, '#94C06D'), (460, '#82B260')]
b = np.dstack([np.interp(z, [q[0] for q in RA], [hx(q[1])[c] for q in RA]) for c in range(3)])
mix = lambda b, c, t: b + (np.asarray(c) - b) * t[..., None]
fo = mask(forest, 2.2)
b = mix(b, hx('#FBFBF0'), (1 - fo) * .50)
b = mix(b, hx('#A9D183'), fo * .22)
b = mix(b, hx('#ECEDE6'), mask(built, 2) * .75)
b = mix(b, hx('#E9E2A8'), mask(vine, 1.5) * .55)
gy, gx = np.gradient(z, mpp); gx *= 1.35; gy *= 1.35
sh = (math.sin(math.pi / 4) + gx * .5 + gy * .5) / np.sqrt(1 + gx ** 2 + gy ** 2)
q = np.clip((sh - .707) / .45, -1, 1)
b = mix(b, [24, 68, 62], .40 * np.clip(-q, 0, 1)); b = mix(b, [255, 255, 255], .36 * np.clip(q, 0, 1))
Image.fromarray(np.clip(b, 0, 255).astype('uint8')).save(f'{OUT}/relief.webp', quality=82, method=4)

# ---- vector layers
def rnd(g, tol): return shapely.set_precision(shapely.simplify(g, tol), 1e-5)
def fc(name, feats):
    p = f'{OUT}/{name}.geojson'
    json.dump(dict(type='FeatureCollection', features=feats), open(p, 'w'), separators=(',', ':'), ensure_ascii=False)
    print(name, len(feats), os.path.getsize(p) // 1024, 'KB')
def F(g, **p): return dict(type='Feature', properties=p, geometry=json.loads(shapely.to_geojson(g)))
zz = gaussian_filter(raw, 1.1)[r0:r1 + 1, c0:c1 + 1]
zz = map_coordinates(zz, np.mgrid[0:zz.shape[0] - .99:.5, 0:zz.shape[1] - .99:.5], order=3)
cg = contourpy.contour_generator(np.linspace(W, E, zz.shape[1]), np.linspace(N, S, zz.shape[0]), zz)
wet = shapely.union_all(lakes).buffer(.0002); cs = []
for h in range(60, 470, 10):
    for l in cg.lines(h):
        if len(l) < 24: continue
        g = rnd(shapely.LineString(l), 2.5e-5).difference(wet)
        for p in shapely.get_parts(g):
            if p.geom_type == 'LineString' and p.length > .002: cs.append(F(p, e=h, k=2 if h % 100 == 0 else 1 if h % 20 == 0 else 0))
fc('contours', cs)
wide = shapely.union_all(lakes)
fc('water', [F(rnd(g, 1e-5), k='a') for g in shapely.get_parts(wide) if g.area > 3e-8] +
   [F(rnd(g, 1.5e-5), k='s', n=(x['names'] or {}).get('primary') or '') for x in water if x['class'] in ('stream', 'river', 'canal')
    for g in [geo(x).intersection(BOX).difference(wide)] if 'Line' in g.geom_type and g.length > .0006])
RK = dict(motorway=1, trunk=1, primary=2, secondary=2, tertiary=3, unclassified=4, residential=4, living_street=4)
rs = []; ps = []
near = reserve.buffer(.004)
for x in segs:
    c = x['class']; g = geo(x).intersection(BOX)
    if g.is_empty or 'Line' not in g.geom_type: continue
    if x['subtype'] == 'rail' and c in ('standard_gauge', 'light_rail', 'narrow_gauge', 'tram'): rs.append(F(rnd(g, 2e-5), k=9))
    elif c in RK:
        if RK[c] == 4 and not g.intersects(near): continue
        rs.append(F(rnd(g, 2e-5), k=RK[c]))
    elif c in ('path', 'track', 'footway', 'steps', 'bridleway') and g.intersects(near) and x['subclass'] not in ('sidewalk', 'crosswalk') and g.length > .0004:
        ps.append(F(rnd(g, 1.5e-5)))
fc('roads', rs); fc('tracks', ps)
fc('reserve', [F(rnd(reserve, 1e-5))])
T = {'Königswinter': 1, 'Bad Honnef': 1, 'Bonn': 1, 'Rhöndorf': 2, 'Oberkassel': 2, 'Niederdollendorf': 2, 'Oberdollendorf': 2, 'Heisterbacherrott': 2, 'Thomasberg': 2, 'Ittenbach': 2,
     'Aegidienberg': 2, 'Margarethenhöhe': 3, 'Bad Godesberg': 1, 'Mehlem': 2, 'Rheinbreitbach': 2, 'Unkel': 2, 'Erpel': 2, 'Kasbach': 3, 'Eudenbach': 3, 'Bruchhausen': 3, 'Linz am Rhein': 2, 'Vinxel': 3, 'Oberpleis': 2, 'Selhof': 3, 'Küdinghoven': 3, 'Holzlar': 3, 'Stieldorf': 3, 'Rolandseck': 3, 'Oberholtorf': 3, 'Himberg': 3, 'Rottbitze': 3}
seen = set(); ts = []
for x in sorted(divs, key=lambda x: x['subtype'] != 'locality'):
    n = (x['names'] or {}).get('primary'); p = shapely.from_wkb(x['geometry'])
    if n in T and n not in seen and BOX.contains(p): seen.add(n); ts.append(F(shapely.set_precision(p, 1e-5), n=n, k=T[n]))
fc('towns', ts); print('towns missing', set(T) - seen)
for n in ('relief.webp', 'dem.bin'): print(n, os.path.getsize(f'{OUT}/{n}') // 1024, 'KB')
print('reserve km2', round(reserve.area * 70.55 * 111.2, 1))
