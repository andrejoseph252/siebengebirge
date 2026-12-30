import math,rasterio,numpy as np
from rasterio.windows import from_bounds
from rasterio.warp import transform_bounds
def qk(lon,lat,z=9):
    n=2**z;x=int((lon+180)/360*n);y=int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
    return ''.join(str(((x>>i)&1)+2*((y>>i)&1)) for i in range(z-1,-1,-1)),x,y
print(qk(7.12,50.72),qk(7.30,50.60))
q=qk(7.21,50.665)[0]
u=f'/vsis3/dataforgood-fb-data/forests/v1/alsgedi_global_v6_float/chm/{q}.tif'
import os;os.environ.update(AWS_NO_SIGN_REQUEST='YES',AWS_REGION='us-east-1',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MULTIRANGE='YES',GDAL_CACHEMAX='800')
with rasterio.open(u) as d:
    print(d.crs,d.shape,d.res,d.bounds,d.overviews(1),d.dtypes)
    b=transform_bounds('EPSG:4326',d.crs,7.125,50.60,7.30,50.72);w=from_bounds(*b,d.transform);print(w)
    s=2;a=d.read(1,window=w,out_shape=(int(w.height/s),int(w.width/s)),boundless=True,fill_value=0);t=d.window_transform(w)
    np.savez_compressed('chm.npz',a=a.astype('u1'),b=np.array(b));print(a.shape,a.mean(),a.max())
