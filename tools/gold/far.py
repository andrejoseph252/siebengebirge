import re,numpy as np
s=open('terrain.py').read();s=s[:s.index("np.savez")]
s=s.replace('Z=14','Z=11').replace('tx(7.10)','tx(6.2)').replace('tx(7.34)','tx(8.1)').replace('ty(50.745)','ty(51.1)').replace('ty(50.60)','ty(50.0)').replace("raise\n    if o<5e8","raise\n    if o<5e8")
s=re.sub(r'mapterhorn/6-33-21.pmtiles','mapterhorn/planet.pmtiles',s)
exec(s);print(out.shape,out.min(),out.max());np.savez_compressed('far.npz',z=out,x0=X0,y0=Y0,Z=Z)
