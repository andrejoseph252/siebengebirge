"""Finds the bus, tram and train stops around the hills and the walk from them to every route.

Inputs (not committed): OV, a folder with the Overture Maps extracts infrastructure and segment (OpenStreetMap data),
and TIMES, the open timetable that tools/timetable.py describes.
Usage: python3 tools/build_stops.py OV TIMES        (run again after changing data/route-lines.json or data/paths.json)
Needs: numpy scipy shapely pyarrow
Writes data/times.json (see tools/timetable.py) and data/stops.json:
  stops   id (the number in the VRS timetable, where there is one), n name, p place, m kind (train, tram or bus), l lines, f times served on a normal Tuesday, Saturday and Sunday
  routes  for each official route the closest stops as { s stop, d metres, w the walk from the stop to the route }.
          Loops may be joined anywhere. One-way routes have two lists, for the start (a) and the end (b).
  net     for stops close to the permitted paths, the walk to them; suggested loops start this way
"""
import collections, json, os, re, sys
import timetable
import numpy as np, shapely, pyarrow.parquet as pq
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree

OV, TIMES = sys.argv[1:3]; HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.join(HERE, '..', 'data')
read = lambda f: json.load(open(os.path.join(DATA, f)))
K = np.array([70550, 111230.]); xy = lambda p: np.asarray(p, float)[..., :2] * K  # metres, as in js/geo.js
NAMES = json.load(open(os.path.join(HERE, 'stop_names.json')))  # better names than the ones on the map
BOX = (7.12, 50.555, 7.38, 50.765)

# ---- stops: the signs, platforms and stopping points of one stop become one
found = []
for x in pq.read_table(f'{OV}/infrastructure.parquet').to_pylist():
    if x['subtype'] != 'transit' or not x['names'] or x['class'] not in ('bus_stop', 'railway_station', 'railway_halt', 'stop_position', 'platform', 'bus_station'): continue
    t = dict(x['source_tags'] or []); c = shapely.from_wkb(x['geometry']).centroid; n = x['names']['primary']
    if not (BOX[0] < c.x < BOX[2] and BOX[1] < c.y < BOX[3]): continue
    if re.search(r'^KD |Schulbus|Ersatz|^AST$|Ausstieg|Drachenfelsbahn|^Drachenfels$|Drachenburg$|Taxi|^Gleis|^Brauerei$', n): continue
    ref = t.get('VRS:ref') or (t.get('ref:IFOPT', '').split(':') + ['', '', ''])[2]
    kind = 'train' if (t.get('train') == 'yes' or 'uic_ref' in t) and 'Kalenborn' not in n else 'tram' if t.get('tram') == 'yes' or t.get('light_rail') == 'yes' else 'bus'
    found.append(dict(ref=ref if re.fullmatch(r'\d{5,6}', ref or '') else '', n=t.get('VRS:name') or n, plain=n, p=[c.x, c.y], kind=kind, own=x['class'] in ('railway_station', 'railway_halt', 'bus_station')))
by = collections.defaultdict(list)
for f in found:
    if f['ref']: by[f['ref']].append(f)
for f in found:  # a sign without a number belongs to the numbered stop beside it
    if f['ref']: continue
    near = min(((min(np.hypot(*(xy(g['p']) - xy(f['p']))) for g in v), k) for k, v in by.items()), default=(9e9, ''))
    by[near[1] if near[0] < 130 else '?' + f['n']].append(f)
RANK = dict(train=0, tram=1, bus=2); stops = []
for ref, v in by.items():
    name = collections.Counter(f['plain'] for f in v).most_common(1)[0][0]
    p = next((f['p'] for f in v if f['own']), np.mean([f['p'] for f in v], 0).tolist())
    stops.append(dict(id=ref.strip('?'), n=NAMES.get(ref, name), p=[round(q, 5) for q in p], m=min((f['kind'] for f in v), key=RANK.get)))
timetable.read(TIMES, stops)
stops = [s for s in stops if any(s.get('f', [not s['id'].startswith('5')]))]  # nobody calls there. Stops across the state border are not all in the timetable, so they may stay
def dull(s):  # metres worth walking further for a stop with better service
    f = s.get('f'); return 1800 if not f else (0 if f[2] >= 8 else 900) - 60 * min(3, len(s.get('l', [])))
DULL = np.array([dull(s) for s in stops])

byid = {s['id']: s for s in stops}

# ---- ground to walk on: roads and paths, but inside the reserve only the permitted ones and the official routes
paths = read('paths.json')['lines']; reserve = shapely.make_valid(shapely.geometry.shape(next(f for f in read('../tools/map/reserve.geojson')['features'] if f['properties']['k'] == 'in')['geometry']))
allowed = shapely.union_all([shapely.LineString(xy(l)) for l in [*paths, *read('route-lines.json').values()]]).buffer(22); inside = shapely.transform(reserve, lambda a: a * K)
shapely.prepare(allowed); shapely.prepare(inside)
ids = {}; pts = []; ei = []; ej = []; ew = []
def node(p):
    k = (round(p[0], 6), round(p[1], 6)); i = ids.get(k)
    if i is None: i = ids[k] = len(pts); pts.append(p)
    return i
WAY = dict(primary=1.5, secondary=1.35, tertiary=1.15)  # busy roads only where nothing better is near
for x in pq.read_table(f'{OV}/segment.parquet').to_pylist():
    c = x['class']
    if x['subtype'] != 'road' or c in ('motorway', 'trunk', 'raceway', 'bridleway'): continue
    if any(r['access_type'] == 'denied' and not (r.get('when') or {}).get('mode') and not (r.get('when') or {}).get('heading') and not (r.get('when') or {}).get('vehicle') for r in x['access_restrictions'] or []): continue
    g = shapely.from_wkb(x['geometry']); a = np.asarray(g.coords)[:, :2]; m = shapely.LineString(xy(a))
    if c in ('path', 'track', 'footway', 'steps', 'cycleway', 'service', 'pedestrian', 'unknown') and inside.intersects(m) and m.intersection(inside).difference(allowed).length > 15: continue
    w = WAY.get(c, 1); n = [node(p) for p in a]; d = np.hypot(*np.diff(xy(a), axis=0).T)
    ei += n[:-1]; ej += n[1:]; ew += (d * w + .01).tolist()
P = np.array(pts); G = coo_matrix((ew + ew, (ei + ej, ej + ei)), (len(P), len(P))).tocsr(); part = connected_components(G)[1]; main = part == np.bincount(part).argmax(); tree = cKDTree(np.where(main[:, None], xy(P), 1e9))  # small islands lead nowhere
print(len(stops), 'stops,', len(P), 'places to walk')
# coo adds up doubled lines, which only makes a rare parallel way look longer

at = tree.query(xy([s['p'] for s in stops]))  # a stop's nearest place on the ground
def dense(l):
    l = xy(l); out = [l[:1]]
    for a, b in zip(l, l[1:]): out.append(np.linspace(a, b, max(2, int(np.hypot(*(b - a)) / 15) + 1))[1:])
    return np.vstack(out)
def walks(line, most, limit):
    """The closest stops to a line, each with the walk from the stop to it."""
    spots = np.vstack([dense(l) for l in line]); src = next((s for m in (18, 60, 150) if (s := sorted({i for q in tree.query_ball_point(spots, m) for i in q}))), [])
    if not src: return []
    D, prev, _ = dijkstra(G, indices=src, min_only=True, return_predecessors=True, limit=limit * 1.6); out = []; best = {}
    for k in np.argsort(D[at[1]] + DULL):
        i = at[1][k]
        if not np.isfinite(D[i]) or at[0][k] > 90: continue
        if len(out) >= most and (stops[k]['m'] == 'bus' or any(o['m'] != 'bus' for o in out)): continue  # one tram or train stop as well, if any is in reach
        w = [P[i]]
        while prev[i] >= 0: i = prev[i]; w.append(P[i])
        end = spots[np.argmin(np.hypot(*(spots - xy(w[-1])).T))] / K; w = [stops[k]['p']] + [q.tolist() for q in w] + [end.tolist()]
        m = xy(w); d = float(np.hypot(*np.diff(m, axis=0).T).sum())
        if d > limit or (len(out) >= most and d > 2500): continue
        s = shapely.simplify(shapely.LineString(w), 3e-5); out.append(dict(s=stops[k]['id'], m=stops[k]['m'], d=round(d), w=[[round(a, 5), round(b, 5)] for a, b in s.coords]))
    return sorted([{k: v for k, v in o.items() if k != 'm'} for o in out], key=lambda o: o['d'] + dull(byid[o['s']]))
routes = {}
for id, l in read('route-lines.json').items():
    m = xy(l); length = np.hypot(*np.diff(m, axis=0).T).sum(); loop = np.hypot(*(m[0] - m[-1])) < max(120, length * .05)  # the same rule as facts() in js/app.js
    routes[id] = walks([l], 2, 4000) if loop else dict(a=walks([l[:1] * 2], 2, 4000), b=walks([l[-1:] * 2], 2, 4000))
near = {s['s']: dict(d=s['d'], w=s['w']) for s in walks(paths, 400, 1500)}
used = {w['s'] for r in routes.values() for w in (r if isinstance(r, list) else r['a'] + r['b'])} | set(near)
if '--list' in sys.argv:
    N = {s['id']: s for s in stops}
    for i in sorted(used): print(i, N[i]['n'], N[i]['m'], near.get(i, {}).get('d'), sum(any(w['s'] == i for w in (r if isinstance(r, list) else r['a'] + r['b'])) for r in routes.values()))
    names = {r['id']: r['name'] for r in read('routes.json')}
    for i, r in routes.items(): print(names[i], '|', ', '.join(f"{N[w['s']]['n']} {w['d']}" for w in r) if isinstance(r, list) else {k: [(N[w['s']]['n'], w['d']) for w in v] for k, v in r.items()})
    sys.exit()
kept = [s for s in stops if s['id'] in used]; timetable.write(TIMES, kept)
json.dump(dict(stops=kept, routes=routes, net=near), open(f'{DATA}/stops.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(used), 'stops kept,', os.path.getsize(f'{DATA}/stops.json') // 1024, 'KB')
