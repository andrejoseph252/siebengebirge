import numpy as np,json,math,re,shapely,pyarrow.parquet as pq
from scipy.ndimage import map_coordinates,gaussian_filter,maximum_filter
from PIL import Image,ImageDraw
O=(7.21023,50.66518);KX,KY=70.55,111.23
D=np.load('t.npz');Zr=D['z'];X0,Y0=int(D['x0']),int(D['y0']);n=2**14
F=np.load('far.npz');Zf=F['z'];Xf,Yf=int(F['x0']),int(F['y0']);nf=2**11
def pix(lon,lat,n,X0,Y0): return ((lon+180)/360*n-X0)*512-.5,((1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n-Y0)*512-.5
def ll(x,y): return O[0]+x/KX,O[1]+y/KY   # km
def hnear(x,y): u,v=pix(*ll(x,y),n,X0,Y0);return map_coordinates(Zr,[v,u],order=1,mode='nearest')
def hfar(x,y): u,v=pix(*ll(x,y),nf,Xf,Yf);return map_coordinates(Zf,[v,u],order=1,mode='nearest')
B=np.load('chm.npz');ca=B['a'];cb=B['b']
def chm(a,x,y):
    lo,la=ll(x,y);mx=lo*111319.49079;my=np.arcsinh(np.tan(np.radians(la)))*6378137
    u=(mx-cb[0])/(cb[2]-cb[0])*a.shape[1]-.5;v=(cb[3]-my)/(cb[3]-cb[1])*a.shape[0]-.5;return map_coordinates(a,[v,u],order=1,mode='constant')
R='../../'
def polys_mask(polys,xs,ys):
    im=Image.new('L',(len(xs),len(ys)));g=ImageDraw.Draw(im);sx=(len(xs)-1)/(xs[-1]-xs[0]);sy=(len(ys)-1)/(ys[-1]-ys[0])
    for p in polys:
        for q in ([p] if p.geom_type=='Polygon' else getattr(p,'geoms',[])):
            if q.geom_type!='Polygon': continue
            t=lambda r:[((a-O[0])*KX*sx-xs[0]*sx,(b-O[1])*KY*sy-ys[0]*sy) for a,b in np.array(r.coords)[:,:2]]
            g.polygon(t(q.exterior),fill=255);[g.polygon(t(i),fill=0) for i in q.interiors]
    return np.asarray(im)/255.
wt=pq.read_table('water.parquet').to_pylist();lu=pq.read_table('land_use.parquet').to_pylist()
W=[shapely.from_wkb(r['geometry']) for r in wt];W=[g for g,r in zip(W,wt) if g.geom_type.endswith('Polygon') and r['subtype'] in('river','lake','pond','reservoir','canal')]
big=[g for g in W if g.area*KX*KY>.15];print('water',len(W),len(big))
fo=json.load(open(R+'data/forest.geojson'))['features'];con=[shapely.geometry.shape(f['geometry']) for f in fo if f['properties']['k']=='conifer'];mix=[shapely.geometry.shape(f['geometry']) for f in fo if f['properties']['k']=='mixed'];bee=[shapely.geometry.shape(f['geometry']) for f in fo if f['properties']['k']=='beech']
import collections;print(collections.Counter((r['subtype'],r['class']) for r in lu).most_common(30))
G={}
for r in lu:
    g=shapely.from_wkb(r['geometry'])
    if g.geom_type.endswith('Polygon'): G.setdefault(r['class'],[]).append(g);G.setdefault('S_'+r['subtype'],[]).append(g)
out={}
for nm,cx,cy,half,N in [('p',0,0,.8,1067),('n',0,0,4.4,1761),('m',0,0,7.9,1055)]:
    xs=np.linspace(cx-half,cx+half,N);ys=np.linspace(cy-half,cy+half,N);X,Y=np.meshgrid(xs,ys)
    z=hnear(X,Y) if nm in 'pn' else np.where((ll(X,Y)[1]>50.601)&(ll(X,Y)[1]<50.755)&(ll(X,Y)[0]>7.095)&(ll(X,Y)[0]<7.335),hnear(X,Y),hfar(X,Y))
    w=polys_mask(W,xs,ys);rh=polys_mask(big,xs,ys)
    k=1 if nm=='n' else 1;lev=gaussian_filter(np.where(rh>0,np.clip(z,40,56),0),30)/np.maximum(gaussian_filter(rh,30 if nm!='p' else 5),1e-4)
    out.update({nm+'_x':xs,nm+'_z':z.astype('f4'),nm+'_w':w.astype('f4'),nm+'_r':rh.astype('f4'),nm+'_lev':np.where(gaussian_filter(rh,30 if nm!='p' else 5)>1e-3,lev,0).astype('f4'),nm+'_c':chm(gaussian_filter(ca.astype('f4'),2),X,Y).astype('f4')})
    for k_ in ['vineyard','farmland','meadow','residential','grass','S_residential','S_agriculture','S_developed','S_park','S_golf','quarry']: out[nm+'_'+k_]=polys_mask(G.get(k_,[]),xs,ys).astype('f2')
xs=np.linspace(-46,46,461);X,Y=np.meshgrid(xs,xs);out.update(f_x=xs,f_z=hfar(X,Y).astype('f4'))
# trees: the tops in the canopy height model
s=gaussian_filter(ca.astype('f4'),1.3);jit=np.random.default_rng(1).random(s.shape)*.02;t=s+jit
top=(t==maximum_filter(t,5))&(s>4.5);r,c=np.nonzero(top);mx=cb[0]+(c+.5)/ca.shape[1]*(cb[2]-cb[0]);my=cb[3]-(r+.5)/ca.shape[0]*(cb[3]-cb[1])
x=(mx/111319.49079-O[0])*KX;y=(np.degrees(np.arctan(np.sinh(my/6378137)))-O[1])*KY;h=s[r,c]
gx=np.linspace(-7,7,2801);cm=polys_mask(con,gx,gx)+.4*polys_mask(mix,gx,gx);bm=polys_mask(bee,gx,gx);samp=lambda m:m[np.clip(((y+7)/14*2800).round().astype(int),0,2800),np.clip(((x+7)/14*2800).round().astype(int),0,2800)]
wm=samp(polys_mask(W,gx,gx));k=wm<.5;print('trees',len(x),k.sum())
out['trees']=np.c_[x,y,hnear(x,y),h,samp(cm),samp(bm)][k].astype('f4')
# buildings
bt=pq.read_table('building.parquet').to_pylist();b=[]
for r in bt:
    g=shapely.from_wkb(r['geometry'])
    if g.geom_type!='Polygon': continue
    p=(np.array(g.exterior.coords)[:,:2]-O)*[KX,KY];
    if np.abs(p.mean(0)).max()>6.5: continue
    q=shapely.Polygon(p);m=np.array(shapely.minimum_rotated_rectangle(q).exterior.coords)[:4]
    if q.area<2.5e-5: continue
    e1,e2=m[1]-m[0],m[2]-m[1];l1,l2=np.hypot(*e1),np.hypot(*e2)
    if l1<l2: e1,e2,l1,l2=e2,e1,l2,l1
    c=m.mean(0);b.append((c[0],c[1],l1,l2,math.atan2(e1[1],e1[0]),q.area/(l1*l2),r['height'] or (r['num_floors'] or 0)*3.1))
b=np.array(b);out['bld']=np.c_[b,hnear(b[:,0],b[:,1])].astype('f4');print('buildings',len(b))
L=json.load(open(R+'data/route-lines.json'))
for k_,l in L.items():
    p=np.array(l,float)[:,:2] if not isinstance(l[0][0],list) else np.concatenate([np.array(q)[:,:2] for q in l]);p=(p-O)*[KX,KY]
    if np.abs(p).max(1).min()<4.2: out['R_'+k_]=p
np.savez('scene.npz',**out);print({k:v.shape for k,v in out.items() if k[:2]!='n_'})

# vineyard rows, down the slope
V_=[shapely.transform(g,lambda a:(a-np.array(O))*[KX,KY]) for g in G['vineyard']];rows=[]
for g in V_:
    if np.hypot(*np.array(g.centroid.coords[0]))>3: continue
    cx,cy=g.centroid.coords[0];e=.04;gx_=hnear(np.array([cx+e]),np.array([cy]))[0]-hnear(np.array([cx-e]),np.array([cy]))[0];gy_=hnear(np.array([cx]),np.array([cy+e]))[0]-hnear(np.array([cx]),np.array([cy-e]))[0];a=math.atan2(gy_,gx_);d=np.array([math.cos(a),math.sin(a)]);q=np.array([-d[1],d[0]])
    for t in np.arange(-.6,.6,.0052):
        l=shapely.LineString([np.array([cx,cy])+q*t-d*.8,np.array([cx,cy])+q*t+d*.8]).intersection(g.buffer(-.003))
        for s_ in getattr(l,'geoms',[l]):
            if s_.geom_type=='LineString' and s_.length>.02: rows.append(np.array(s_.coords)[[0,-1]].ravel())
rows=np.array(rows);print('rows',len(rows));np.save('rows.npy',rows)
