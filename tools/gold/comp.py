import numpy as np,json,sys
from exr import rd
from sky import sky,P as SK,fbm
from scipy.ndimage import gaussian_filter,map_coordinates,zoom
from PIL import Image
S=np.load('scene.npz');VZ=1.75;mx=S['m_x']*10;mz=(S['m_z']-50)*VZ/100;wide=gaussian_filter(mz,42);low=gaussian_filter(np.minimum(mz,gaussian_filter(mz,6)),5)
hol=np.clip((wide-mz)/1.0,0,1);U,V=np.meshgrid(mx,mx);n1=fbm(U*.16+40,V*.16+7,5);n2=fbm(U*.5+4,V*.5+70,4)
MM=gaussian_filter(np.clip(hol*.75-.55*gaussian_filter(S['m_r'],4),0,1)*np.clip((n1*.65+n2*.35-.40)/.22,0,1.3),1.5)
def look(M,x,y): q=(np.stack([y,x])-mx[0])/(mx[1]-mx[0]);return map_coordinates(M,q,order=1,mode='nearest')
def blur(a,s):
    k=max(1,int(s/3));b=a[:a.shape[0]//k*k,:a.shape[1]//k*k].reshape(a.shape[0]//k,k,a.shape[1]//k,k,-1).mean((1,3)) if k>1 else a
    b=np.stack([gaussian_filter(b[...,i],s/k,mode='nearest') for i in range(b.shape[-1])],-1)
    if k==1: return b
    yy,xx=np.meshgrid((np.arange(a.shape[0])+.5)/k-.5,(np.arange(a.shape[1])+.5)/k-.5,indexing='ij');return np.stack([map_coordinates(b[...,i],[yy,xx],order=1,mode='nearest') for i in range(b.shape[-1])],-1)
LOOK=dict(
 dusk=dict(spill=1.,rglow=1.0,route2=1.0,ec=(.62,.90,1.36),hc=(.80,.90,1.15),ex=.84,env=1.0,sun=1.5,lamp=.5,route=1.0,haze=.0085,H=2.6,mist=.42,mh=.33,amb=(.27,.29,.47),glow=.9,lg=1.0,bloom=.05,con=1.12,sat=1.12,lift=(.004,.006,.014)),
 gold=dict(spill=.6,route2=.85,rglow=.6,ex=1.0,env=.85,sun=1.35,lamp=0.0,route=.55,haze=.0085,H=2.8,mist=.13,mh=.33,amb=(.80,.80,.80),glow=1.0,lg=.55,bloom=.05,con=1.10,sat=1.12,lift=(.004,.005,.006)))
def rays(n,h,w):
    c=json.load(open(f'out/{n}.json'));m=np.array(c['m']);t=np.tan(np.radians(c['fov'])/2);X=((np.arange(w)+.5)/w-.5+c['sx'])*2*t;Y=((.5*h-np.arange(h)-.5)/w+c['sy'])*2*t;X,Y=np.meshgrid(X,Y)
    d=X[...,None]*m[:3,0]+Y[...,None]*m[:3,1]-m[:3,2];return m[:3,3],d/np.linalg.norm(d,axis=-1,keepdims=True)
def comp(n,mood,save,**o):
    kk=o.pop("kk",None)
    L={**LOOK[mood],**o};pas={k:rd(f'out/{n}-{k}.exr') for k in ([mood+'-env',mood+'-sun','routes','windows','line'])}
    e=pas[mood+'-env'];al=e['Combined'][...,3:];pos=e['Position'];h,w=al.shape[:2];o_,d=rays(n,h,w);k=kk or w/402
    land=e['Combined'][...,:3]*L['env']*np.array(L.get('ec',(1,1,1)))+pas[mood+'-sun']['Combined'][...,:3]*L['sun'];rt=pas['routes']['Combined'][...,:3]*L['route'];lamp=pas['windows']['Combined'][...,:3]*L['lamp'];land=land+np.minimum(rt*1.1*L['spill'],.26*L['spill'])*np.array([1,.9,.8])
    hit=al[...,0]>.5;D=np.where(hit,np.linalg.norm(pos-o_,axis=-1),900.);D=np.where(D<1,900.,D)
    # air: haze that thins with height, and mist lying in the hollows and over the river
    az=np.degrees(np.arctan2(d[...,0],d[...,1]));g=np.abs((az-SK[mood]['az']+180)%360-180)
    dz=d[...,2];zt=np.clip(dz*D/L['H'],-30,30);tau=L['haze']*np.exp(-np.maximum(o_[2],0)/L['H'])*D*np.where(np.abs(zt)>1e-3,(1-np.exp(-zt))/np.where(np.abs(zt)>1e-3,zt,1),1)
    s=max(1,int(round(k)));dd=d[::s,::s];DD=np.minimum(D[::s,::s],75);N=44;mt=np.zeros(DD.shape);q=((np.arange(N)+.5)/N)
    for i in range(N):
        t=DD*q[i];p=o_+dd*t[...,None];mt+=look(MM,p[...,0],p[...,1])*np.exp(-np.maximum(p[...,2]-look(low,p[...,0],p[...,1])-.05,0)**1.5/L['mh']**1.5)*DD/N
    yy,xx=np.meshgrid(np.arange(h)/s,np.arange(w)/s,indexing='ij');mt=map_coordinates(mt,[yy,xx],order=1,mode='nearest')*L['mist']
    flat=np.stack([d[...,0],d[...,1],np.full_like(dz,.025)],-1);flat/=np.linalg.norm(flat,axis=-1,keepdims=True);hz=sky(flat,mood,False)
    warm=np.exp(-(g/50)**2)[...,None];hazec=hz*(.55+.30*warm)*np.array(L.get('hc',(1,1,1)));mistc=np.array(L['amb'])*(1-.35*warm)+hz*.35*(1+warm)*.8
    T1=np.exp(-tau)[...,None];T2=np.exp(-mt)[...,None];bgd=sky(d,mood)
    im=land/np.maximum(al,1e-3)*(al>0);im=im*T1+hazec*(1-T1);im=im*T2+mistc*(1-T2)*.92
    skyc=bgd*T2+mistc*(1-T2)*.92;im=im*al+skyc*(1-al)
    lp=lamp*(.35+.65*T1*T2);im=im+lp
    # what shines spreads a little
    hot=np.minimum(lp,6.);im=im+L['glow']*(.30*blur(hot,2.0*k)+.30*blur(hot,6*k)+.22*blur(hot,17*k))*np.array([1.0,.72,.5])
    B=np.maximum(im-.85,0);B=np.minimum(B,3);im=im+L['bloom']*(blur(B,5*k)+blur(B,18*k)*1.5)+.035*blur(np.minimum(im,2),30*k)
    im=np.maximum(im*L['ex'],0)
    a,b,c_,dd_,ee=2.51,.03,2.43,.59,.14;x=im*.62;y=np.clip((x*(a*x+b))/(x*(c_*x+dd_)+ee),0,1)
    y=y+np.array(L['lift'])*(1-y);lu=(y*[.25,.65,.10]).sum(-1,keepdims=True);y=np.clip(lu+(y-lu)*L['sat'],0,1);y=y**(1/2.2);y=np.clip(.5+(y-.46)*L['con']-.02,0,1);y=y*y*(3-2*y)*.25+y*.75
    # the routes: a fine bright thread with an amber glow, laid on after the picture is developed
    rl=np.minimum(pas['line']['Combined'][...,:3].max(-1,keepdims=True),55)/55*L['route2'];r1=np.clip(rl*(.35+.65*T1*T2),0,1);core=np.clip(r1*1.15,0,1)*.96;gl=np.clip(1.1*blur(r1,1.3*k)+1.5*blur(r1,4*k)+1.9*blur(r1,12*k),0,1)*L['rglow']
    amber=np.array(L.get('amber',(1.,.52,.16)));y=1-(1-y)*(1-np.clip(gl*amber,0,1));y=y*(1-core)+np.array((1.,.85,.58))*core
    out=Image.fromarray((np.clip(y+np.random.default_rng(0).normal(0,.004,y.shape),0,1)*255+.5).astype('u1'));out.save(save);return out
def passes(mood):
    if mood=='routes': return [dict(k='routes'),dict(k='line',spp=24)]
    if mood=='windows': return [dict(k=mood)]
    if mood=='dusk': return [dict(k='dusk-env',env='sky-dusk.exr',es=1.0),dict(k='dusk-sun',sun=[302,2.2],e=2.8,c=(1,.40,.19),soft=5,shade=2.3)]
    return [dict(k='gold-env',env='sky-gold.exr',es=.8),dict(k='gold-sun',sun=[268,11],e=6.5,c=(1,.60,.27),soft=.8)]
