# var.py "id:az:d:tilt[:sx:sy] ..." : full size views, four to a sheet
import sys,json,subprocess
from PIL import Image
def sky(i):
    i=i.convert('RGBA');w,h=i.size;import numpy as np;y=np.arange(h)/h*.54;st=[(0,(211,227,234)),(.24,(238,244,243)),(.42,(252,253,250)),(1,(252,253,250))];g=np.stack([np.interp(y,[a for a,_ in st],[c[k] for _,c in st]) for k in range(3)],-1);a=np.asarray(i).astype(float);A=a[...,3:]/255
    return Image.fromarray(np.clip(np.where(A>0,a[...,:3],0)*A+g[:,None]*(1-A),0,255).astype('u1'))
V=[v.split(':') for v in sys.argv[1].split()];r=2;P=[];J=[]
for i,v in enumerate(V):
    e=dict(az=float(v[1]),d=float(v[2]),tilt=float(v[3]))
    if len(v)>4: e.update(sx=float(v[4]),sy=float(v[5]))
    J.append(dict(n=f'v_{i}',id=v[0],w=402,h=470,r=r,e=e))
P=[subprocess.Popen(['node','../h.cjs',json.dumps(J[i::3])],stdout=subprocess.PIPE,text=True) for i in range(3)]
for p in P: print('\n'.join(l[:90] for l in p.communicate()[0].splitlines() if 'ReadPix' not in l))
for k in range(0,len(V),4):
    c=Image.new('RGB',(3216,940))
    for j in range(k,min(k+4,len(V))): c.paste(sky(Image.open(f'v_{j}.png')),((j-k)*804,0))
    c.resize((2000,585),3).save(f's{k//4+1}.png')
