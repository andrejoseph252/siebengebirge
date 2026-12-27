"""Moves the permitted paths, traced from the official map 10 to 20 m off, onto the true course of the same paths in OpenStreetMap.

Input (not committed): OV, a folder with the Overture Maps extract segment (OpenStreetMap data). tools/traced_paths.json is the trace.
Usage: python3 tools/sharpen_paths.py OV        (then build_basemap.py --lines, build_details.py and build_stops.py)
Needs: numpy scipy shapely pyarrow
Writes data/paths.json with the same segments in the same order. ids are the names the segments had in the trace, which saved marks on phones use.
Where OpenStreetMap has no path nearby, the traced line stays.
"""
import json, math, os, sys
import numpy as np, shapely, pyarrow.parquet as pq
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

OV = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); K = np.array([70550, 111230.]); NEAR = 45  # metres
trace = json.load(open(f'{HERE}/traced_paths.json')); lines = [np.asarray(l, float) * K for l in trace['lines']]
key = lambda p: '%.5f,%.5f' % (p[0], p[1])

def dense(m, step=8):
    out = [m[0]]
    for a, b in zip(m, m[1:]):
        n = max(1, math.ceil(math.hypot(*(b - a)) / step)); out += [a + (b - a) * i / n for i in range(1, n + 1)]
    return np.array(out)
length = lambda m: float(np.hypot(*np.diff(m, axis=0).T).sum())

# ---- the ground: every road and path as a net of points
SKIP = ('motorway', 'trunk', 'raceway'); at = {}; pts = []; ei = []; ej = []
def node(p):
    k = (round(p[0], 1), round(p[1], 1)); i = at.get(k)
    if i is None: i = at[k] = len(pts); pts.append(p)
    return i
zone = shapely.union_all([shapely.LineString(l) for l in lines]).buffer(80); shapely.prepare(zone)
for x in pq.read_table(f'{OV}/segment.parquet', columns=['geometry', 'class', 'subtype']).to_pylist():
    if x['subtype'] != 'road' or x['class'] in SKIP: continue
    m = np.asarray(shapely.from_wkb(x['geometry']).coords)[:, :2] * K
    if not zone.intersects(shapely.LineString(m)): continue
    n = [node(p) for p in dense(m)]; ei += n[:-1]; ej += n[1:]
P = np.array(pts); ei, ej = np.array(ei), np.array(ej); tree = cKDTree(P); degree = np.bincount(np.r_[ei, ej], minlength=len(P)); by = [[] for _ in P]
for q, (a, b) in enumerate(zip(ei, ej)): by[a].append(q)

# ---- where each junction of the trace may really be
ends = [(key(l[0]), key(l[-1])) for l in trace['lines']]; J = {}
for l, (a, b) in zip(lines, ends): J.setdefault(a, l[0]); J.setdefault(b, l[-1])
def places(p):
    near = np.array(tree.query_ball_point(p, NEAR), int)
    if not len(near): return []
    d = np.hypot(*(P[near] - p).T); o = np.argsort(d); near, d = near[o], d[o]; out = [int(i) for i in near[degree[near] >= 3][:9]]
    for i in near:  # and simply the closest points, a little apart
        if len(out) >= 13: break
        if all(math.hypot(*(P[i] - P[j])) > 12 for j in out): out.append(int(i))
    return out
spot = {k: places(p) for k, p in J.items()}

# ---- each segment between every pair of places: along real paths where they stay close to the trace, else along the trace itself
def corridor(l):
    t = dense(l); T = shapely.LineString(l); near = np.unique(np.concatenate([np.array(q, int) for q in tree.query_ball_point(t, NEAR)] or [np.array([], int)])).astype(int); loc = {int(g): i for i, g in enumerate(near)}; n = len(near)
    q = [e for g in near for e in by[g] if int(ej[e]) in loc]; a = np.array([loc[int(ei[e])] for e in q], int); b = np.array([loc[int(ej[e])] for e in q], int); pos = np.vstack([P[near], t]) if n else t
    mid = (pos[a] + pos[b]) / 2 if len(q) else np.zeros((0, 2)); off = shapely.distance(shapely.points(mid), T); w = np.hypot(*(pos[a] - pos[b]).T) * (1 + (off / 22) ** 2)
    s = np.arange(len(t) - 1) + n; I = [a, s]; Jn = [b, s + 1]; W = [w, np.hypot(*np.diff(t, axis=0).T) * 3.5]
    if n:
        D = np.hypot(*(t[:, None] - P[near][None]).transpose(2, 0, 1)); c = D.argmin(1); I.append(np.arange(len(t)) + n); Jn.append(c); W.append(D[np.arange(len(t)), c] * 3.5 + 15)
    m = len(pos); i, j, w = np.concatenate(I), np.concatenate(Jn), np.concatenate(W) + .01; best = {}
    for x, y, z in zip(np.minimum(i, j), np.maximum(i, j), w):
        if x != y and z < best.get((x, y), 9e9): best[x, y] = z
    x, y = np.array(list(best)).T; z = np.array(list(best.values()))
    return coo_matrix((np.r_[z, z], (np.r_[x, y], np.r_[y, x])), (m, m)).tocsr(), pos, loc, n, len(t)
STEP = 45  # metres between the waypoints that keep a match close to the shape of the trace
def cost(p, spots): return np.array([(math.hypot(*(P[i] - p)) / 11) ** 2 for i in spots] + [12.])
M = []; back = []
for l, (a, b) in zip(lines, ends):
    G, pos, loc, n, m = corridor(l); t = pos[n:]; far = np.r_[0, np.cumsum(np.hypot(*np.diff(t, axis=0).T))]; k = max(1, round(far[-1] / STEP)) if a != b else max(3, round(far[-1] / STEP))
    way = [0, *[int(np.abs(far - far[-1] * i / k).argmin()) for i in range(1, k)], m - 1]; stops = [spot[a], *[places(t[w])[:9] for w in way[1:-1]], spot[b]]
    at_ = [[loc.get(i, -1) for i in s] + [n + w] for s, w in zip(stops, way)]; C = None; steps = []
    for q in range(k):
        A, B = np.array(at_[q]), np.array(at_[q + 1]); D, prev = dijkstra(G, indices=np.maximum(A, 0), return_predecessors=True); D = D[:, np.maximum(B, 0)]; D[A < 0] = 1e6; D[:, B < 0] = 1e6; D[A[:, None] == B[None]] += 60
        D += .8 * np.hypot(*((pos[B][None] - pos[A][:, None]) - (t[way[q + 1]] - t[way[q]])).transpose(2, 0, 1))  # neighbors shift about alike
        if q < k - 1: D = D + cost(t[way[q + 1]], stops[q + 1])[None]
        if C is None: C = D; mid = None
        else: S = C[:, :, None] + D[None]; mid = S.argmin(1); C = S.min(1)
        steps.append((prev, A, B, mid))
    M.append(C); back.append((pos, n, steps))
own = {k: np.array([(math.hypot(*(P[i] - J[k])) / 9) ** 2 - (8 if degree[i] >= 3 else 0) for i in spot[k]] + [25.]) for k in J}
inc = {k: [] for k in J}
for e, (a, b) in enumerate(ends): inc[a].append((e, 0)); inc[b].append((e, 1)) if a != b else None
pick = {k: int(own[k].argmin()) for k in J}
def total(k, i): return own[k][i] + sum((M[e][i, pick[ends[e][1]] if ends[e][1] != k else i] if s == 0 else M[e][pick[ends[e][0]], i]) for e, s in inc[k])
for turn in range(30):
    moved = 0
    for k in J:
        c = [total(k, i) for i in range(len(own[k]))]; i = int(np.argmin(c))
        if c[i] < c[pick[k]] - 1e-6: pick[k] = i; moved += 1
    for e, (a, b) in enumerate(ends):  # both ends together, or a pair can block each other
        if a == b: continue
        A = np.array([own[a][i] + sum((M[f][i, pick[ends[f][1]]] if s == 0 else M[f][pick[ends[f][0]], i]) for f, s in inc[a] if f != e) for i in range(len(own[a]))])
        B = np.array([own[b][i] + sum((M[f][i, pick[ends[f][1]]] if s == 0 else M[f][pick[ends[f][0]], i]) for f, s in inc[b] if f != e) for i in range(len(own[b]))])
        if any(f != e and {*ends[f]} == {a, b} for f, _ in inc[a]): continue
        C = M[e] + A[:, None] + B[None]; i, j = np.unravel_index(C.argmin(), C.shape)
        if C[i, j] < C[pick[a], pick[b]] - 1e-6: pick[a], pick[b] = int(i), int(j); moved += 1
    if not moved: break

out = []; kept = 0; far = []
for e, (l, (a, b)) in enumerate(zip(lines, ends)):
    pos, n, steps = back[e]; i, j = pick[a], pick[b]; w = []
    for prev, A, B, mid in reversed(steps):  # walk back from the end, waypoint by waypoint
        u = i if mid is None else int(mid[i, j]); v = int(B[j]); part = [v]
        while v != A[u]: v = int(prev[u, v]); part.append(v)
        w += part[1:] if w else part; j = u
    w = w[::-1]; x = 0
    while x < len(w):  # no there and back again within a segment
        y = next((y for y in range(min(len(w) - 1, x + 9), x, -1) if w[y] == w[x]), None)
        if y and (x or y < len(w) - 1): del w[x:y]
        else: x += 1
    g = pos[w]; kept += sum(math.hypot(*(pos[x] - pos[y])) for x, y in zip(w, w[1:]) if x >= n and y >= n)
    s = shapely.simplify(shapely.LineString(g), .8); out.append([[round(x / K[0], 6), round(y / K[1], 6)] for x, y in s.coords]); far.append((shapely.hausdorff_distance(shapely.LineString(l), s, .1), length(g) / max(1, length(l)), e))
seen = {}; ids = []
for l, m in zip(trace['lines'], lines):
    i = f"{key(l[0])}|{key(l[-1])}|{math.floor(length(m) + .5)}"; n = seen.get(i, 0); seen[i] = n + 1; ids.append(i + (f'#{n}' if n else ''))
json.dump(dict(source='Permitted walking paths of the official nature reserve trail map (map copyright mr-kartographie, published by Naturpark Siebengebirge), drawn along the same paths in OpenStreetMap (© OpenStreetMap contributors, ODbL). Personal use.', ids=ids, lines=out), open(f'{HERE}/../data/paths.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(turn, 'turns;', round(sum(map(length, lines)) / 1000, 1), 'km traced,', round(sum(length(np.array(l) * K) for l in out) / 1000, 1), 'km now,', round(kept / 1000, 1), 'km stay as traced;', os.path.getsize(f'{HERE}/../data/paths.json') // 1024, 'KB')
print('furthest moved', [(round(d), round(r, 2), e) for d, r, e in sorted(far, reverse=True)[:14]]); print('odd lengths', [(round(r, 2), round(length(lines[e])), e) for d, r, e in sorted(far, key=lambda x: -abs(math.log(max(x[1], .01))))[:14]])
