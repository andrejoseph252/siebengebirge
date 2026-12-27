"""Makes the forest, rock and steepness layers: data/forest.geojson, rock.webp, rock.geojson, heights.json and shade.webp.

Everything is fetched from its open source, only for the area of the map:
  forest  Tree Species Germany 2022, DLR, CC BY 4.0 (10 m)
  rock    GUEK200, BGR (1:200,000)
  heights 1 m terrain models of NRW and Rheinland-Pfalz, by way of Mapterhorn
Usage: python3 tools/build_ground.py [forest] [rock] [heights]
Run `heights` again after data/paths.json or data/route-lines.json change.
Needs: numpy scipy pillow rasterio shapely pmtiles
"""
import io, json, math, os, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio, shapely
from PIL import Image, ImageDraw
from pmtiles.reader import Reader
from rasterio.features import rasterize, shapes, sieve
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject, transform_bounds
from scipy.ndimage import convolve, distance_transform_edt, gaussian_filter, map_coordinates, zoom
from shapely.geometry import box, mapping, shape

OUT = os.path.join(os.path.dirname(__file__), '..', 'data', '')
W, S, E, N = 7.10, 50.565, 7.40, 50.77  # keep in step with AREA in js/geo.js
KX, KY = 70550, 111230
Z = 15; SIZE = 2 ** Z * 512  # 1.5 m per pixel here
col = lambda lon: (lon + 180) / 360 * SIZE
row = lambda lat: (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * SIZE
load = lambda f: json.load(open(OUT + f))


def save(name, features):
    t = json.dumps({'type': 'FeatureCollection', 'features': features}, separators=(',', ':'), ensure_ascii=False)
    open(OUT + name, 'w').write(t); print(name, len(features), 'shapes,', len(t) // 1000, 'kB')


# ---------- forest
TREES = 'https://download.geoservice.dlr.de/TREE_SPECIES_DE/files/treespecies_de_2022.tif'
# Beech and oak are one group: the source shows beech where foresters describe oak woods (Drachenfels, Nonnenstromberg).
GROUP = {5: 1, 6: 1, 7: 2, 8: 2, 9: 2, 0: 3, 1: 3, 2: 3, 3: 3, 4: 3, 666: 4}
NAMES = [None, 'beech', 'broad', 'conifer', 'cleared', 'mixed']


def forest():
    with rasterio.open('/vsicurl/' + TREES) as d:
        w = rasterio.windows.from_bounds(*transform_bounds('EPSG:4326', d.crs, W - .02, S - .015, E + .02, N + .02), d.transform).round_offsets().round_lengths()
        raw, crs, tr = d.read(1, window=w), d.crs, d.window_transform(w)
    g = np.zeros(raw.shape, 'uint8')
    for a, b in GROUP.items(): g[raw == a] = b
    # a spot takes a group only if it makes up 60% of the trees within 25 m
    yy, xx = np.mgrid[-2:3, -2:3]; K = (yy ** 2 + xx ** 2 <= 6).astype('float32'); near = lambda m: convolve(m.astype('float32'), K, mode='constant')
    share = np.stack([near(g == k) for k in range(1, 5)]) / np.maximum(near(g > 0), 1)
    c = np.where(g == 0, 0, np.where(share.max(0) >= .6, share.argmax(0) + 1, 5)).astype('uint8')
    c = sieve(c, 25, connectivity=4); c[g == 0] = 0; c = sieve(c, 12, connectivity=4)
    # smooth outlines on a finer grid
    w, h = int((E - W) * KX / 5), int((N - S) * KY / 5); T = from_bounds(W, S, E, N, w, h); best, lab = np.zeros((h, w), 'f4'), np.zeros((h, w), 'uint8')
    for k in range(6):
        o = np.zeros((h, w), 'f4'); reproject((c == k).astype('f4'), o, src_transform=tr, src_crs=crs, dst_transform=T, dst_crs='EPSG:4326', resampling=Resampling.bilinear)
        o = gaussian_filter(o, 1.8); q = o > best; best[q] = o[q]; lab[q] = k
    lab = sieve(lab, 120, connectivity=4)
    # only around the reserve and the routes, to keep the file small
    q = (h // 4, w // 4); Tq = from_bounds(W, S, E, N, q[1], q[0]); far = lambda gs: distance_transform_edt(rasterize(gs, q, transform=Tq, all_touched=True) == 0) * 20
    res = [f['geometry'] for f in load('reserve.geojson')['features'] if f['properties']['k'] == 'in']
    lines = [{'type': 'LineString', 'coordinates': [p[:2] for p in l]} for l in load('route-lines.json').values() if len(l) > 1]
    z = np.kron((far(res) < 1500) | (far(lines) < 700), np.ones((4, 4), bool)); z = np.pad(z, ((0, h - z.shape[0]), (0, w - z.shape[1])), mode='edge'); lab[~z] = 0
    got = [(shape(p), int(v)) for p, v in shapes(lab, mask=lab > 0, connectivity=4, transform=T)]
    simple = shapely.coverage_simplify(np.array([p for p, _ in got]), .0001)
    save('forest.geojson', [{'type': 'Feature', 'properties': {'k': NAMES[v]}, 'geometry': mapping(q)} for p, (_, v) in zip(simple, got) for q in shapely.get_parts(shapely.set_precision(p, 1e-5)) if q.geom_type == 'Polygon' and q.area > 0])


# ---------- rock
GUEK = 'https://services.bgr.de/arcgis/rest/services/geologie/guek200/MapServer/4/query?'
UNITS = {
    't,B': ('basalt', 'Basalt'), ',B': ('basalt', 'Basalt'), 'q,B': ('basalt', 'Young basalt'), 't,Lt': ('latite', 'Latite'), 't,Tr': ('trachyte', 'Trachyte'),
    't,Trt': ('tuff', 'Trachyte tuff'), 't,Bt': ('tuff', 'Basalt tuff'), 't,Ltt': ('tuff', 'Latite tuff'), 'q,Bt': ('tuff', 'Young basalt tuff'),
    'dso': ('devonian', 'Slate and sandstone'), 'dsm': ('devonian', 'Slate and sandstone'),
    ',,Lo': ('cover', 'Loess'), ',,Lo/H': ('cover', 'Loess over gravel'), ',,hg': ('cover', 'Slope debris'), 'ol-mi': ('cover', 'Sand and clay, with some tuff and brown coal'),
    'olo': ('cover', 'Sand, clay and gravel'), 'mi': ('cover', 'Sand and clay'), ',s': ('cover', 'Sand'), 'tpl': ('cover', 'Sand, gravel and clay'), ',S,a': ('cover', 'Blown sand'),
    ',,d': ('cover', 'Dune sand'), 'H': ('cover', 'Old Rhine gravel'), 'Mo': ('cover', 'Old Rhine gravel'), 'Mu': ('cover', 'Old Rhine gravel'), 'M': ('cover', 'Old Rhine gravel'),
    'N': ('cover', 'Rhine gravel'), ',S/N': ('cover', 'River silt over gravel'), ',U/N': ('cover', 'River silt over gravel'), ',S,f': ('cover', 'River sand'), ',L,f': ('cover', 'River silt'),
    ',,f': ('cover', 'Stream deposits'), ',,sw': ('cover', 'Stream deposits'),
}  # not drawn: filled ground (,,y) and water


ROCKS = {'basalt': '#3E4A63', 'latite': '#B0567A', 'trachyte': '#C9973F', 'tuff': '#D6BFA6', 'devonian': '#7FA897', 'cover': '#F0E8C4'}  # as in js/ground.js
SMALL = ('basalt', 'latite', 'trachyte')
BLEND = 60  # metres; a border then fades over about 200 m


def rock():
    q = urllib.parse.urlencode({'where': '1=1', 'geometry': f'{W},{S},{E},{N}', 'geometryType': 'esriGeometryEnvelope', 'inSR': 4326, 'outSR': 4326, 'spatialRel': 'esriSpatialRelIntersects', 'outFields': 'Kuerzel', 'geometryPrecision': 6, 'f': 'geojson'})
    by = {}
    for f in json.load(urllib.request.urlopen(GUEK + q, timeout=90))['features']:
        k = f['properties']['Kuerzel']
        if k in UNITS: by.setdefault(UNITS[k], []).append(shapely.make_valid(shape(f['geometry'])).intersection(box(W, S, E, N)))
        elif k.strip() and k != ',,y': print('unknown unit', k)
    F = [{'type': 'Feature', 'properties': {'k': k, 'n': n}, 'geometry': mapping(p)} for (k, n), g in sorted(by.items()) for p in shapely.get_parts(shapely.set_precision(shapely.unary_union(g).simplify(.00004), 1e-5)) if p.geom_type == 'Polygon' and p.area > 0]
    save('rock.geojson', F)  # what a tap reads
    # What the map shows: colors that run into each other over about 200 m, because the borders are no more exact than that.
    PW = 1300; PH = round(PW * (row(S) - row(N)) / (col(E) - col(W))); px = lambda c: [((col(a) - col(W)) / (col(E) - col(W)) * PW, (row(b) - row(N)) / (row(S) - row(N)) * PH) for a, b in c]; m = (E - W) * KX / PW
    lay = {k: np.zeros((PH, PW), 'f4') for k in ROCKS}
    for f in F:
        k, rings = f['properties']['k'], [px(r) for r in f['geometry']['coordinates']]; xs, ys = zip(*rings[0]); pad = round(4 * BLEND / m)
        x0, y0, x1, y1 = max(0, int(min(xs)) - pad), max(0, int(min(ys)) - pad), min(PW, int(max(xs)) + pad), min(PH, int(max(ys)) + pad)
        im = Image.new('L', (x1 - x0, y1 - y0)); d = ImageDraw.Draw(im)
        for n, r in enumerate(rings): d.polygon([(a - x0, b - y0) for a, b in r], fill=0 if n else 255)
        a = gaussian_filter(np.asarray(im, 'f4') / 255, BLEND / m); at = lay[k][y0:y1, x0:x1]
        if k in SMALL: np.maximum(at, a / max(a.max(), .08), out=at)  # small hills and dikes keep their full color in the middle
        else: at += a
    hard = sum(lay[k] for k in SMALL); fit = np.maximum(hard, 1)
    for k in ROCKS: lay[k] = lay[k] / fit if k in SMALL else lay[k] * (1 - np.minimum(hard, 1))
    sum_ = np.maximum(sum(lay.values()), 1e-4); rgb = sum(lay[k][..., None] * np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)]) for k, c in ROCKS.items()) / sum_[..., None]
    Image.fromarray(np.dstack([rgb, np.clip(sum_, 0, 1) * 255]).clip(0, 255).round().astype('uint8')).save(OUT + 'rock.webp', quality=88, alpha_quality=80, method=6)


# ---------- heights along the paths, and the hill shading
TILES = 'https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/mapterhorn/mapterhorn/6-33-21.pmtiles'


def terrain():
    seen = {}

    def get(offset, length):
        if (offset, length) in seen: return seen[offset, length]
        b = urllib.request.urlopen(urllib.request.Request(TILES, headers={'Range': f'bytes={offset}-{offset + length - 1}'}), timeout=60).read()
        if offset < 5e8: seen[offset, length] = b  # the index of the archive
        return b
    R = Reader(get); x0, x1, y0, y1 = int(col(W) // 512), int(col(E) // 512), int(row(N) // 512), int(row(S) // 512); A = np.zeros(((y1 - y0 + 1) * 512, (x1 - x0 + 1) * 512), 'f4')

    def one(t):
        a = np.asarray(Image.open(io.BytesIO(R.get(Z, *t))).convert('RGB')).astype('f4'); y, x = (t[1] - y0) * 512, (t[0] - x0) * 512
        A[y:y + 512, x:x + 512] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    one((x0, y0))
    with ThreadPoolExecutor(24) as ex: list(ex.map(one, [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]))
    return A, x0 * 512, y0 * 512


def heights():
    A, x0, y0 = terrain(); G = gaussian_filter(A, 1)

    def pack(pts):  # every 10 m, in decimetres, each as the difference from the one before
        p = np.array(pts, float)[:, :2]; c = np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]) * KX, np.diff(p[:, 1]) * KY))]; s = np.linspace(0, c[-1], max(1, round(c[-1] / 10)) + 1)
        h = np.round(map_coordinates(G, [row(np.interp(s, c, p[:, 1])) - y0 - .5, col(np.interp(s, c, p[:, 0])) - x0 - .5], order=1) * 10).astype(int); return [int(h[0]), *map(int, np.diff(h))]
    P = load('paths.json'); o = {'paths': {i: pack(l) for i, l in zip(P['ids'], P['lines'])}, 'routes': {i: pack(l) for i, l in load('route-lines.json').items()}}
    open(OUT + 'heights.json', 'w').write(json.dumps(o, separators=(',', ':'))); print('heights.json', len(o['paths']), 'paths,', len(o['routes']), 'routes')
    z = gaussian_filter(A[round(row(N)) - y0:round(row(S)) - y0, round(col(W)) - x0:round(col(E)) - x0], 5); PW = 1700; z = zoom(z, PW / z.shape[1], order=1)
    gy, gx = np.gradient(z, (E - W) * KX / PW); gx *= 1.5; gy *= 1.5; q = ((math.sin(math.pi / 4) + gx * .5 + gy * .5) / np.sqrt(1 + gx ** 2 + gy ** 2) - .707) / .5
    rgb = np.where((q < 0)[..., None], [20, 44, 40], [255, 255, 250]).astype('uint8'); a = np.where(q < 0, np.clip(-q, 0, 1) * .62, np.clip(q, 0, 1) * .5)
    Image.fromarray(np.dstack([rgb, (a * 255).astype('uint8')])).save(OUT + 'shade.webp', quality=30, alpha_quality=30, method=6)


if __name__ == '__main__':
    for k in sys.argv[1:] or ['forest', 'rock', 'heights']: {'forest': forest, 'rock': rock, 'heights': heights}[k]()
