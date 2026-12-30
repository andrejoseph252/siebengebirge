"""The 1 m terrain (Mapterhorn) that everything in this folder starts from: writes t.npz."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
from PIL import Image, ImageDraw
from concurrent.futures import ThreadPoolExecutor
from pmtiles.reader import Reader
S='https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/mapterhorn/mapterhorn/6-33-21.pmtiles'
seen={}
def get(o,l):
    if (o,l) in seen: return seen[o,l]
    for k in range(4):
        try: b=urllib.request.urlopen(urllib.request.Request(S,headers={'Range':f'bytes={o}-{o+l-1}'}),timeout=40).read();break
        except OSError:
            if k==3: raise
    if o<5e8: seen[o,l]=b
    return b
T=Reader(get);Z=14;n=2**Z
tx=lambda lon:(lon+180)/360*n
ty=lambda lat:(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
x0,x1=int(tx(7.10)),int(tx(7.34));y0,y1=int(ty(50.745)),int(ty(50.60))
out=np.zeros(((y1-y0+1)*512,(x1-x0+1)*512),'f4')
def one(a):
    x,y=a;b=T.get(Z,x,y)
    if not b: return a,None
    i=np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype('f4');return a,i[...,0]*256+i[...,1]+i[...,2]/256-32768
T.get(Z,x0,y0)
with ThreadPoolExecutor(12) as p:
    for (x,y),h in p.map(one,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]):
        if h is not None:
            if h.shape[0]!=512: h=np.kron(h,np.ones((512//h.shape[0],)*2))
            out[(y-y0)*512:(y-y0+1)*512,(x-x0)*512:(x-x0+1)*512]=h
Zr=out;X0=x0;Y0=y0
np.savez_compressed('t.npz',z=out,x0=X0,y0=Y0)
