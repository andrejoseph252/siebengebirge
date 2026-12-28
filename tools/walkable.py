"""The ground one may walk on: roads and paths, but inside the reserve only the permitted ones and the official routes. Shared by build_stops.py and build_streets.py."""
import collections, json, os
import numpy as np, shapely, pyarrow.parquet as pq
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
read = lambda f: json.load(open(os.path.join(DATA, f)))
K = np.array([70550, 111230.]); xy = lambda p: np.asarray(p, float)[..., :2] * K  # metres, as in js/geo.js
WAY = dict(primary=1.5, secondary=1.35, tertiary=1.15)  # busy roads only where nothing better is near
Ground = collections.namedtuple('Ground', 'P G tree inside')  # places, the lengths between them, a search tree of the places that lead somewhere, and the reserve

def ground(ov):
    paths = read('paths.json')['lines']; reserve = shapely.make_valid(shapely.geometry.shape(next(f for f in read('../tools/map/reserve.geojson')['features'] if f['properties']['k'] == 'in')['geometry']))
    allowed = shapely.union_all([shapely.LineString(xy(l)) for l in [*paths, *read('route-lines.json').values()]]).buffer(22); inside = shapely.transform(reserve, lambda a: a * K)
    shapely.prepare(allowed); shapely.prepare(inside)
    ids = {}; pts = []; ei = []; ej = []; ew = []
    def node(p):
        k = (round(p[0], 6), round(p[1], 6)); i = ids.get(k)
        if i is None: i = ids[k] = len(pts); pts.append(p)
        return i
    for x in pq.read_table(f'{ov}/segment.parquet').to_pylist():
        c = x['class']
        if x['subtype'] != 'road' or c in ('motorway', 'trunk', 'raceway', 'bridleway'): continue
        if any(r['access_type'] == 'denied' and not (r.get('when') or {}).get('mode') and not (r.get('when') or {}).get('heading') and not (r.get('when') or {}).get('vehicle') for r in x['access_restrictions'] or []): continue
        g = shapely.from_wkb(x['geometry']); a = np.asarray(g.coords)[:, :2]; m = shapely.LineString(xy(a))
        if c in ('path', 'track', 'footway', 'steps', 'cycleway', 'service', 'pedestrian', 'unknown') and inside.intersects(m) and m.intersection(inside).difference(allowed).length > 15: continue
        w = WAY.get(c, 1); n = [node(p) for p in a]; d = np.hypot(*np.diff(xy(a), axis=0).T)
        ei += n[:-1]; ej += n[1:]; ew += (d * w + .01).tolist()
    P = np.array(pts); G = coo_matrix((ew + ew, (ei + ej, ej + ei)), (len(P), len(P))).tocsr(); part = connected_components(G)[1]; main = part == np.bincount(part).argmax()
    # coo adds up doubled lines, which only makes a rare parallel way look longer
    return Ground(P, G, cKDTree(np.where(main[:, None], xy(P), 1e9)), inside)  # small islands lead nowhere
