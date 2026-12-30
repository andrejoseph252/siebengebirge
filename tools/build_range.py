"""The picture of the range on the Explore screen (icons/range.webp) and the land for the flight to a hill (data/land-*.webp): looking south-southeast from above the Rhine, late sun from the right.
Shapes come from the 1 m terrain models (Mapterhorn), heights stretched about two and a half times. Forest, vineyards, water and houses come from the map data in this repository.
Prints the summit positions, which go into RANGE in js/content.js. Needs: pip install numpy scipy pillow pmtiles. Takes a few minutes."""
import io, json, math, re, urllib.request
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
C=(7.2297,50.6738);KX,KY=70.55,111.23
R=str(Path(__file__).resolve().parent.parent)+'/'
HILLS=dict(oelberg=('Großer Ölberg',7.2487,50.6817),lohrberg=('Lohrberg',0,0),loewenburg=('Löwenburg',7.25028,50.66406),nonnenstromberg=('Nonnenstromberg',0,0),petersberg=('Petersberg',7.20794,50.68606),wolkenburg=('Wolkenburg',0,0),drachenfels=('Drachenfels',7.21023,50.66518))
for m in re.finditer(r"H\('(\w+)', '([^']+)', (\d+), ([\d.]+), ([\d.]+)",open(R+'js/content.js').read()):
    if m[1] in HILLS: HILLS[m[1]]=(m[2],float(m[5]),float(m[4]),int(m[3]))
def px(lon,lat):
    lat=np.radians(lat);return ((lon+180)/360*n-X0)*512,((1-np.arcsinh(np.tan(lat))/math.pi)/2*n-Y0)*512
class View:
    def __init__(s,az,cx=0): a=math.radians(az);s.r=(math.cos(a),-math.sin(a));s.f=(math.sin(a),math.cos(a));s.cx=cx
    def ll(s,x,d): x=x+s.cx;return C[0]+(x*s.r[0]+d*s.f[0])/KX,C[1]+(x*s.r[1]+d*s.f[1])/KY
    def xd(s,lon,lat): e=(np.asarray(lon)-C[0])*KX;m=(np.asarray(lat)-C[1])*KY;return e*s.r[0]+m*s.r[1]-s.cx,e*s.f[0]+m*s.f[1]
    def grid(s,x,d,soft=0):
        X,Dd=np.meshgrid(x,d);u,v=px(*s.ll(X,Dd));z=map_coordinates(Zr,[v,u],order=1,mode='nearest');return gaussian_filter(z,soft) if soft else z
    def mask(s,x,d,polys):
        sx=(len(x)-1)/(x[-1]-x[0]);sd=(len(d)-1)/(d[-1]-d[0]);im=Image.new('L',(len(x),len(d)));g=ImageDraw.Draw(im)
        for p in polys:
            p=np.array(p);a,b=s.xd(p[:,0],p[:,1]);g.polygon(list(zip((a-x[0])*sx,(b-d[0])*sd)),fill=255)
        return np.asarray(im)/255.
def polys(f,k):
    o=[]
    for g in json.load(open(R+f'tools/map/{f}.geojson'))['features']:
        if g['properties'].get('k')!=k: continue
        t=g['geometry'];o+= [t['coordinates'][0]] if t['type']=='Polygon' else [q[0] for q in t['coordinates']] if t['type']=='MultiPolygon' else []
    return o
# The look. S and K are the scale across and in depth, V the scale of heights, H the height in points
A=dict(Dc=15,az=151,cx=.33,S=88,H=188,sun=(.85,-.12,.42),foot=0,riv=(100,140,162),riv2=(160,188,200),green=1,field=(142,166,112),grass=(118,150,94),house=(190,188,172),hb=4,low=(0,3,6),K=18,V=.215,y0=153,cool=(.64,.71,.73),sat=1.02,sky=.75,sunp=.79,hz=.15,front=.12,deep=dict(beech=(56,100,51),broad=(69,108,52),conifer=(35,77,49),cleared=(90,120,68),mixed=(50,94,50)))
az,cx,S,Dc,K,V,H,y0,sun=[A[k] for k in 'az cx S Dc K V H y0 sun'.split()];W=402;q=4;PAGE=np.array([252,253,250.])
C3=lambda *t:np.array(t,float)
def paint(v,x,d,ahead,sun):
    """The land from above, lit, without haze. ahead: how far each spot lies in the direction of the picture, in km. sun: across, ahead and up, seen from v."""
    c=x[1]-x[0];z0=v.grid(x,d,1.0)
    rng=np.random.default_rng(4);N=lambda s:(lambda g:g/g.std())(gaussian_filter(rng.standard_normal(z0.shape).astype('f4'),s))
    F={k:[] for k in 'beech broad conifer cleared mixed'.split()}
    for g in json.load(open(R+'data/forest.geojson'))['features']: F[g['properties']['k']].append(g['geometry']['coordinates'][0])
    M={k:gaussian_filter(v.mask(x,d,p),9) for k,p in F.items()};tot=sum(M.values());allw=gaussian_filter(v.mask(x,d,sum(F.values(),[])),1.5);M={k:m/np.maximum(tot,1e-3) for k,m in M.items()};wood=np.clip(allw,0,1)
    water=gaussian_filter(v.mask(x,d,polys('water','a')+polys('around','a')),1.2);vine=gaussian_filter(v.mask(x,d,polys('detail','vine')),1.5);build=v.mask(x,d,polys('detail','building'))
    wood*=1-water;fine,mid,big=N(1.0),N(3.2),N(26)
    z=z0+wood*(12+3.2*fine+2.6*mid)*np.where(M['cleared']>.5,.45,1)+build*A.get('hb',6)
    def shade(z,up):
        gd,gx=np.gradient(z*up,c*1000);L=math.sqrt(sum(t*t for t in sun));return np.clip((-gx*sun[0]-gd*sun[1]+sun[2])/np.sqrt(1+gx*gx+gd*gd)/L,0,1)
    land=shade(gaussian_filter(z0,2),1.7);tex=shade(z,1.25);lit=np.clip(land+.42*(tex-gaussian_filter(tex,7)),0,1)
    sh=np.ones_like(z0);flat=math.hypot(sun[0],sun[1])
    zz=gaussian_filter(z0,1.5)+wood*12
    for t in np.geomspace(.03,1.9,34):
        ix,iy=int(round(sun[0]/flat*t/c)),int(round(sun[1]/flat*t/c));r=zz[np.clip(np.arange(len(d))+iy,0,len(d)-1)][:,np.clip(np.arange(len(x))+ix,0,len(x)-1)];rise=zz+sun[2]/flat*t*1000/1.7;sh=np.minimum(sh,np.clip(1-(r-rise)/(8+t*22),0,1))
    sh=gaussian_filter(sh,2.5)
    def wide(a,s): k=6;return zoom(gaussian_filter(a[::k,::k],s/k),(a.shape[0]/a[::k,::k].shape[0],a.shape[1]/a[::k,::k].shape[1]),order=1)[:a.shape[0],:a.shape[1]]
    ao=np.clip(1+(z0-wide(z0,28))/75*.55+(z0-wide(z0,90))/190*.45,.55,1.18)
    alb=np.empty(z0.shape+(3,));field=C3(*A.get('field',(208,204,168)));grass=C3(*A.get('grass',(176,190,136)))
    t=np.clip(.5+.28*big+.10*mid,0,1)[...,None];alb[:]=field*(1-t)+grass*t
    col=dict(beech=C3(104,136,84),broad=C3(118,143,86),conifer=C3(80,114,82),cleared=C3(136,150,100),mixed=C3(99,131,86))
    G=A.get('green',0);deep={k:C3(*t) for k,t in A.get('deep',dict(beech=(62,102,56),broad=(74,110,58),conifer=(40,80,54),cleared=(98,124,74),mixed=(56,96,55))).items()};col={k:col[k]*(1-G)+deep[k]*G for k in col}
    wc=sum(m[...,None]*col[k] for k,m in M.items());alb=alb*(1-wood[...,None])+wood[...,None]*wc
    alb*=(1+wood*(.055*mid+.045*fine+.05*big))[...,None]
    alb=alb*(1-vine[...,None])+vine[...,None]*C3(*A.get('vine',(150,160,98)));b=build[...,None];alb=alb*(1-b)+b*C3(*A.get('house',(206,198,182)))
    gd_,gx_=np.gradient(gaussian_filter(z0,2),c*1000);steep=(np.clip((np.hypot(gx_,gd_)-.42)/.3,0,1)*(1-wood)*(1-np.clip(build,0,1)))[...,None];alb=alb*(1-steep)+steep*C3(*A.get('rock',(136,138,116)))
    lit=lit*wood+(1-wood)*np.minimum(lit,.62+.22*lit)
    warm=C3(*A.get('warm',(1.16,1.05,.86)));cool=C3(*A.get('cool',(.60,.70,.80)))
    E=(np.clip(lit*1.25-.12,0,1.2)*(.06+.94*sh))[...,None]*warm*A.get('sunp',.98)+(ao**1.5*(.5+.2*land))[...,None]*cool*A.get('sky',.62)
    rgb=alb*E
    rgb=255*(1-np.exp(-np.clip(rgb,0,None)/255*1.0))/(1-math.exp(-1.0))
    g_=rgb.mean(2,keepdims=True);rgb=g_+(rgb-g_)*A.get('sat',.8);t_=np.clip(g_/255,0,1);rgb=rgb*(1+(t_-.45)*np.array([.20,.09,-.14]))+(1-t_)**2*np.array(A.get('low',[-3,4,12.]))
    rgb*=(1-A.get('front',.0)*np.clip((-ahead-1.0)/2.2,0,1))[...,None]
    # the river: sky in it, a little deeper toward the viewer
    dep=np.clip((ahead+2.2)/4.5,0,1)[...,None];riv=C3(*A.get('riv',(150,190,202)))*(1-dep)+C3(*A.get('riv2',(176,202,210)))*dep;w=np.clip(water*1.0,0,1)[...,None]
    rgb=rgb*(1-w)+w*(riv+(big*1.2)[...,None])
    top=gaussian_filter(z0,.8)+wood*(9+2.2*fine+1.6*mid)+build*A.get('hb',6)*.8
    return z0,rgb,top
c=.0045;v=View(az,cx);x=np.arange(-3.9,3.9,c);d=np.arange(-5.2,6.2,c);z0,rgb,zd=paint(v,x,d,np.repeat(d[:,None],len(x),1),sun)
# air between the ridges, thicker in the valleys behind
air=C3(208,222,224);dist=np.clip(d+1.2,0,None)[:,None];mist=np.exp(-np.clip(z0-70,0,None)/85)
a=1-np.exp(-(dist*A.get('hz',.13)+dist**2*.05*(.5+1.0*mist)));a=np.clip(a,0,1)[...,None]
tone=air*(1-np.clip((d-1.5)/3,0,1)[:,None,None])+PAGE*np.clip((d-1.5)/3,0,1)[:,None,None];rgb=rgb*(1-a)+a*tone
out=np.clip((d-A.get('far',2.6))/2.6,0,1)[:,None,None]**1.0;rgb=rgb*(1-out)+out*PAGE
# seen from a height, with a little perspective
w_=W*q;h_=H*q;px_=np.arange(w_);img=np.tile(PAGE,(h_,w_,1));cur=np.full(w_,float(h_));A0=K*Dc
for i in range(len(d)):
    f=Dc/(Dc+d[i]);xs=(px_/q-W/2)/(S*f);j=(xs-x[0])/c;j0=np.clip(j.astype(int),0,len(x)-2);u=j-j0;zz_=zd[i][j0]*(1-u)+zd[i][j0+1]*u
    y=(y0-A0+A0*f-(zz_-50)*V*f)*q;new=np.minimum(cur,y);a_=np.ceil(new).astype(int);n_=np.minimum(np.ceil(cur).astype(int),h_)-a_;mx=n_.max()
    if mx>0:
        cc=rgb[i][j0]*(1-u[:,None])+rgb[i][j0+1]*u[:,None]
        for k in range(mx): s=(k<n_)&(a_+k>=0);img[a_[s]+k,px_[s]]=cc[s]
    cur=new
Y=np.arange(h_)/q;foot=0*Y if A.get('foot')==0 else np.clip((Y-(H-max(A.get('foot',26),1)))/max(A.get('foot',26),1),0,1)**1.5;img=img*(1-foot[:,None,None])+foot[:,None,None]*PAGE
im=Image.fromarray(np.clip(img,0,255).astype('u1')).resize((W*3,H*3),Image.LANCZOS);im.save(R+'icons/range.webp',quality=80)
P={}
for k,(nm,lo,la,hh) in HILLS.items(): a,b=map(float,v.xd(lo,la));f=Dc/(Dc+b);P[k]=(round(a*S*f+W/2,1),round(y0-A0+A0*f-(hh-50)*V*f,1))
print(P) # summit positions for RANGE in js/content.js

# The same land for the flight to a hill (js/flight.js), north up: a square of 7.2 km in detail and one of 15.2 km around it.
# land-*.webp is the light and color, land-*-h.webp the height in quarter metres, split over red (high) and green (low).
a=math.radians(az);f=(math.sin(a),math.cos(a));r=(f[1],-f[0]);turned=(sun[0]*r[0]+sun[1]*f[0],sun[0]*r[1]+sun[1]*f[1],sun[2])
for name,half,size,side,quality in [('near',3.6,2048,513,78),('wide',7.6,1024,193,74)]:
    x=np.linspace(-half,half,size);z0,rgb,top=paint(View(0),x,x,x[None]*f[0]+x[:,None]*f[1],turned)
    Image.fromarray(np.clip(rgb,0,255)[::-1].astype('u1')).save(R+f'data/land-{name}.webp',quality=quality,method=6)
    i=np.linspace(0,size-1,side);u,w=np.meshgrid(i,i[::-1]);h=np.round(map_coordinates(gaussian_filter(top,size/side*.35),[w,u],order=1)*4).astype('u2')
    Image.fromarray(np.dstack([h>>8,h&255,h*0]).astype('u1')).save(R+f'data/land-{name}-h.webp',lossless=True,quality=100,method=6)
