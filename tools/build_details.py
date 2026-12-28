"""Draws what the map shows close up: buildings, the edges of woods and vineyards, rock faces, and small things a walker looks for.

Input (not committed): OV, a folder with the Overture Maps extracts building, infrastructure, land and land_use.
Usage: python3 tools/build_details.py OV
Needs: numpy shapely pyarrow
Writes tools/map/detail.geojson (run `npm run tiles` afterwards) with k = building, wood, vine or cliff, and data/places.geojson with k = view, water, toilet, shelter, table or bench and n, a name.
"""
import json, os, sys
import numpy as np, shapely, pyarrow.parquet as pq, pyarrow.compute as pc

OV = sys.argv[1]; DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); K = np.array([70550, 111230.])
read = lambda f: json.load(open(f'{DATA}/{f}'))
ways = shapely.MultiLineString([np.array(l) * K for l in [*read('paths.json')['lines'], *read('route-lines.json').values()]])
reserve = shapely.transform(shapely.make_valid(shapely.geometry.shape(next(f for f in read('../tools/map/reserve.geojson')['features'] if f['properties']['k'] == 'in')['geometry'])), lambda a: a * K)
close, wide = ways.buffer(130), shapely.union(reserve, ways.simplify(20).buffer(400)); shapely.prepare(close); shapely.prepare(wide)
def rows(name, ok, zone, more=()):
    t = pq.read_table(f'{OV}/{name}.parquet', columns=['geometry', 'subtype', 'class', 'names', *more]); t = t.filter(ok(t)); out = []
    for i in range(0, t.num_rows, 20000):
        p = t.slice(i, 20000); g = shapely.from_wkb(p['geometry'].to_numpy(zero_copy_only=False)); g = shapely.transform(g, lambda a: a[:, :2] * K); hit = shapely.intersects(zone, g); rest = p.drop(['geometry']).filter(hit).to_pylist()
        out += list(zip(g[hit], rest))
    return out
isin = lambda c, *v: lambda t: pc.is_in(t[c], value_set=__import__('pyarrow').array(v))
feats = []
def add(g, tol, digits=5, **p):
    g = shapely.transform(shapely.simplify(g, tol), lambda a: np.round(a / K, digits))
    if not g.is_empty: feats.append(dict(type='Feature', properties=p, geometry=json.loads(shapely.to_geojson(g))))
house = shapely.make_valid(np.array([g for g, _ in rows('building', lambda t: pc.is_valid(t['geometry']), close) if g.area > 25])); house = shapely.union_all(house[shapely.get_type_id(house) != 1])
for g in shapely.get_parts(house): add(g, .6, 6 if g.area < 60 else 5, k='building')
n = len(feats)
wood = shapely.union_all(shapely.make_valid([g for g, _ in rows('land', isin('subtype', 'forest'), wide)])).buffer(3).buffer(-3).intersection(wide)
for g in shapely.get_parts(wood.boundary.difference(wide.boundary.buffer(2))):
    if g.length > 40: add(g, 1.5, k='wood')
for g, _ in rows('land_use', isin('class', 'vineyard'), wide): add(shapely.make_valid(g), 1.5, k='vine')
for g, _ in rows('land', isin('class', 'cliff'), wide):
    if 'Line' in g.geom_type: add(g, 1, k='cliff')
json.dump(dict(type='FeatureCollection', features=feats), open(f'{DATA}/../tools/map/detail.geojson', 'w'), separators=(',', ':'))

KIND = dict(viewpoint='view', observation='view', drinking_water='water', toilets='toilet', shelter='shelter', picnic_table='table', bench='bench'); out = []
for g, x in rows('infrastructure', isin('class', *KIND), close):
    c = shapely.centroid(g); k = KIND[x['class']]; name = (x['names'] or {}).get('primary') or ''
    if k != 'bench' or reserve.contains(c): out.append((k, name, [round(c.x / K[0], 5), round(c.y / K[1], 5)]))
json.dump(dict(type='FeatureCollection', features=[dict(type='Feature', properties=dict(k=k, n=n), geometry=dict(type='Point', coordinates=p)) for k, n, p in out]), open(f'{DATA}/places.geojson', 'w'), ensure_ascii=False, separators=(',', ':'))
import collections; print(n, 'buildings,', len(feats) - n, 'edges,', os.path.getsize(f'{DATA}/../tools/map/detail.geojson') // 1024, 'KB;', collections.Counter(k for k, _, _ in out), os.path.getsize(f'{DATA}/places.geojson') // 1024, 'KB')
