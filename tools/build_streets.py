"""Streets and lanes that join the stops to the permitted paths, and the paths to each other where the reserve ends.

Without them every walk would have to begin where a stop's shortest way meets the paths. "How far can I get?" (js/reach.js) walks on both.
Input (not committed): OV, a folder with the Overture Maps extract segment (OpenStreetMap data).
Usage: python3 tools/build_streets.py OV        (run again after changing data/paths.json, data/route-lines.json or data/stops.json)
Needs: numpy scipy shapely pyarrow
Writes data/streets.json:
  lines   ways between places where streets meet or join a path
  gates   the places where a street joins a path
  stops   for each stop near the paths the place on the streets where a walk from it begins. A few are only reached along a busy road; the app then takes the way in data/stops.json
"""
import collections, json, os, sys
import numpy as np, shapely
from scipy.sparse.csgraph import dijkstra
from walkable import DATA, K, ground, read, xy

ON, FROM_STOP, BETWEEN, BESIDE = 12, 3500, 1200, 150  # metres: what lies this close to a path is the path; how far streets may lead from a stop, and between two paths; how far one may follow a busy road through the reserve
P, G, tree, inside = ground(sys.argv[1]); X = xy(P); S = read('stops.json')
net = shapely.union_all([shapely.LineString(xy(l)) for l in read('paths.json')['lines']]); shapely.prepare(net)
G = G.tocoo(); on = shapely.dwithin(net, shapely.points(X), ON); mid = shapely.dwithin(net, shapely.points((X[G.row] + X[G.col]) / 2), ON)
keep = ~(on[G.row] & on[G.col] & mid); street = type(G)((G.data[keep], (G.row[keep], G.col[keep])), G.shape).tocsr()  # the paths themselves come from data/paths.json
busy = (street.tocoo().data > 1.1 * np.hypot(*(X[street.tocoo().row] - X[street.tocoo().col]).T) + .1) & shapely.contains(inside, shapely.points((X[street.tocoo().row] + X[street.tocoo().col]) / 2))
street = street.tocoo(); street.data[busy] *= 4; loud = {(int(i), int(j)) for i, j in zip(street.row[busy], street.col[busy])}; street = street.tocsr()
gates = np.flatnonzero(on & (np.diff(street.indptr) > 0)); starts = {i: tree.query(X0)[1] for i in S['net'] if (X0 := xy(next(s['p'] for s in S['stops'] if s['id'] == i))) is not None}

# Of all streets only those stay that are part of a shortest way from a stop to a path, or from path to path.
used = set(); isgate = np.zeros(len(P), bool); isgate[gates] = True
def ways(src, limit):
    for k in range(0, len(src), 200):
        some = src[k:k + 200]; D, prev = dijkstra(street, indices=some, limit=limit, return_predecessors=True)
        for r, s in enumerate(some):
            for t in gates[np.isfinite(D[r][gates])]:
                j = t; w = []
                while j != s:
                    i = prev[r][j]; w.append((min(i, j), max(i, j))); j = i
                    if isgate[j] and j != s: w = None; break  # another path comes first, and from there the way is known
                if w: used.update(w)
ways(np.array(sorted(set(starts.values()))), FROM_STOP); print(len(used), 'pieces from the stops'); ways(gates, BETWEEN); print(len(used), 'with the ways between paths,', len(gates), 'gates')

# Pieces in a row become one line.
near = collections.defaultdict(list)
for i, j in used: near[i].append(j); near[j].append(i)
ends = {i for i, n in near.items() if len(n) != 2 or isgate[i]} | {s for s in starts.values() if s in near}; seen = set(); lines = []; at = lambda i: [round(float(q), 5) for q in P[i]]
for a in ends:
    for b in near[a]:
        if (a, b) in seen: continue
        l = [a, b]
        while l[-1] not in ends: l.append(next(n for n in near[l[-1]] if n != l[-2]))
        seen |= {(a, b), (l[-1], l[-2])}
        if sum(np.hypot(*(X[i] - X[j])) for i, j in zip(l, l[1:]) if (i, j) in loud) > BESIDE: continue
        s = shapely.simplify(shapely.LineString(P[l]), 3e-5); lines.append([[round(x, 5), round(y, 5)] for x, y in s.coords])
out = dict(lines=lines, gates=[at(g) for g in gates if g in near], stops={i: at(s) for i, s in starts.items() if s in near or isgate[s]})
json.dump(out, open(f'{DATA}/streets.json', 'w'), separators=(',', ':'))
print(len(lines), 'lines,', round(sum(np.hypot(*np.diff(xy(l), axis=0).T).sum() for l in lines) / 1000), 'km,', len(out['stops']), 'of', len(S['net']), 'stops,', os.path.getsize(f'{DATA}/streets.json') // 1024, 'KB')
