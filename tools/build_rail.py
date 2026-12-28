"""Draws the two lines that bring walkers here: tram 66 from Bonn to Bad Honnef, and the railway along the right bank of the Rhine.

Input (not committed): OV, a folder with the Overture Maps extract segment (OpenStreetMap data).
Usage: python3 tools/build_rail.py OV
Needs: numpy scipy shapely pyarrow
Writes tools/map/rail.geojson (run `npm run tiles` afterwards) with k = tram or train. Each is one line, though most of the way has two tracks.
"""
import json, os, sys
import numpy as np, shapely, pyarrow.parquet as pq, pyarrow.compute as pc
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

OV = sys.argv[1]; DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); K = np.array([70550, 111230.])
LINES = dict(tram=(('light_rail', 'tram', 'subway'), [(7.09713, 50.73201), (7.12764, 50.73847), (7.14194, 50.72762), (7.16917, 50.71283), (7.1923, 50.67316), (7.21738, 50.64392)]),
             train=(('standard_gauge',), [(7.12764, 50.73847), (7.15931, 50.71502), (7.19334, 50.67883), (7.21009, 50.65812), (7.21966, 50.60294), (7.27602, 50.56932)]))
t = pq.read_table(f'{OV}/segment.parquet', columns=['geometry', 'subtype', 'class']); t = t.filter(pc.equal(t['subtype'], 'rail')).to_pylist(); out = []
for k, (kinds, via) in LINES.items():
    ids, pts, a, b = {}, [], [], []
    for x in t:
        if x['class'] not in kinds: continue
        n = []
        for p in np.asarray(shapely.from_wkb(x['geometry']).coords)[:, :2]:
            q = tuple(np.round(p, 6)); n.append(ids.setdefault(q, len(pts))); pts += [p] if n[-1] == len(pts) else []
        a += n[:-1]; b += n[1:]
    P = np.array(pts) * K; w = np.hypot(*(P[a] - P[b]).T); near = cKDTree(P); gaps = [(i, j) for i, j in near.query_pairs(14)]  # neighbouring tracks, so a change of track is possible
    ga, gb = np.array(gaps).T; W = np.r_[w, np.hypot(*(P[ga] - P[gb]).T) * 4 + 30]; A, B = np.r_[a, ga], np.r_[b, gb]
    order = np.argsort(W); pair = np.minimum(A, B)[order] * len(P) + np.maximum(A, B)[order]; keep = order[np.unique(pair, return_index=True)[1]]
    G = coo_matrix((np.r_[W[keep], W[keep]], (np.r_[A[keep], B[keep]], np.r_[B[keep], A[keep]])), (len(P), len(P))).tocsr(); line = []
    stops = near.query(np.array(via) * K)[1]
    for u, v in zip(stops, stops[1:]):
        D, prev = dijkstra(G, indices=u, return_predecessors=True); print(k, round(D[v]), 'm'); way = [v]
        while way[-1] != u: way.append(prev[way[-1]])
        line += way[::-1][1 if line else 0:]
    g = shapely.simplify(shapely.LineString(P[line]), 3); out.append(dict(type='Feature', properties=dict(k=k), geometry=dict(type='LineString', coordinates=[[round(x / K[0], 5), round(y / K[1], 5)] for x, y in g.coords])))
json.dump(dict(type='FeatureCollection', features=out), open(f'{DATA}/../tools/map/rail.geojson', 'w'), separators=(',', ':')); print(os.path.getsize(f'{DATA}/../tools/map/rail.geojson'), 'bytes')
