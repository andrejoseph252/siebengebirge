"""Finds the forks and crossings along everything the app can lead you on, for the directions in js/ways.js.

Input (not committed): OV, a folder with the Overture Maps extract segment (columns id, geometry, subtype, class, subclass, names, connectors).
Usage: python3 tools/build_junctions.py OV
Needs: numpy shapely pyarrow
Writes data/junctions.json: names, a list of names of ways, and nodes, one list per junction: lon, lat, then for each way that leaves it
its compass direction, its kind (0 road, 1 track, 2 path, 3 steps) and its name (a place in names, or -1).
"""
import collections, json, math, os, sys
import numpy as np, shapely, pyarrow.parquet as pq

OV = sys.argv[1]; DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); K = np.array([70550, 111230.])
read = lambda f: json.load(open(f'{DATA}/{f}'))
stops = read('stops.json'); ways = [*read('paths.json')['lines'], *read('route-lines.json').values(), *[n['w'] for n in stops['net'].values()]]
for r in stops['routes'].values(): ways += [w['w'] for w in (r if isinstance(r, list) else [*r.get('a', []), *r.get('b', [])])]
tree = shapely.STRtree([shapely.LineString(np.array(w) * K) for w in ways if len(w) > 1])
KIND = dict(track=1, path=2, bridleway=2, footway=2, cycleway=2, steps=3)
SKIP = {'motorway', 'trunk'}; MINOR = {'sidewalk', 'crosswalk', 'driveway', 'parking_aisle', 'link', 'cycle_crossing'}

t = pq.read_table(f'{OV}/segment.parquet').to_pylist()
t = [x for x in t if x['subtype'] == 'road' and x['class'] not in SKIP and x['subclass'] not in MINOR and x['connectors']]
lines = shapely.transform(shapely.from_wkb([x['geometry'] for x in t]), lambda a: a[:, :2] * K)
near = set(tree.query(lines, 'dwithin', 25)[0].tolist())
names, index, arms, spot = [], {}, collections.defaultdict(list), {}
for i, (x, g) in enumerate(zip(t, lines)):
    if i not in near: continue
    n = (x['names'] or {}).get('primary'); L = g.length
    if n and n not in index: index[n] = len(names); names.append(n)
    for c in x['connectors']:
        at = c['at'] * L; p = g.interpolate(at); spot[c['connector_id']] = p
        for q in (at - 18, at + 18):
            if (q < at and at < 1) or (q > at and L - at < 1): continue
            e = g.interpolate(max(0, min(L, q))); arms[c['connector_id']].append((round(math.degrees(math.atan2(e.x - p.x, e.y - p.y))) % 360, KIND.get(x['class'], 0), index.get(n, -1)))
ids = [k for k, a in arms.items() if len(a) > 2]; pts = [spot[k] for k in ids]; ok = sorted(set(tree.query(pts, 'dwithin', 20)[0].tolist()))
used = sorted({a[2] for i in ok for a in arms[ids[i]] if a[2] >= 0}); new = {o: i for i, o in enumerate(used)}
nodes = sorted([round(pts[i].x / K[0], 5), round(pts[i].y / K[1], 5), *[v for a in sorted(arms[ids[i]]) for v in (a[0], a[1], new.get(a[2], -1))]] for i in ok)
json.dump(dict(names=[names[i] for i in used], nodes=nodes), open(f'{DATA}/junctions.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(nodes), 'junctions,', len(used), 'names,', os.path.getsize(f'{DATA}/junctions.json') // 1024, 'KB')
