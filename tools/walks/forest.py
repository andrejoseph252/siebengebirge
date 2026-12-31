"""Adds the share of forest and of vineyards to the output of measure.cjs. Usage: forest.py in.json out.json (land_use.parquet from tools/hills/ov3.py)"""
import sys
import json,shapely
from shapely.geometry import shape,Point
from shapely.strtree import STRtree
import pyarrow.parquet as pq
R=json.load(open(sys.argv[1]))
F=json.load(open('data/forest.geojson'))['features'];G=[shape(f['geometry']) for f in F];T=STRtree(G)
V=[shapely.from_wkb(x['geometry']) for x in pq.read_table('tools/hills/land_use.parquet').to_pylist() if 'vineyard' in (str(x.get('class')),str(x.get('subtype')))]
for r in R:
    P=[Point(p) for p in r['pts'][::max(1,len(r['pts'])//200)]];k={}
    for p in P:
        i=[j for j in T.query(p) if G[j].contains(p)];t=F[i[0]]['properties']['k'] if i else 'open';k[t]=k.get(t,0)+1
    r['forest']={a:round(b*100/len(P)) for a,b in k.items()}
    r['wine']=round(100*sum(any(v.distance(p)<.0003 for v in V) for p in P)/len(P));del r['pts']
json.dump(R,open(sys.argv[2],'w'))
