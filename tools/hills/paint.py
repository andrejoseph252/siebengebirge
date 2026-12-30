"""The hills in soft daylight: one calm surface of land and forest, with the light painted in. Writes data/hills-*. Usage: paint.py [n p m h marks]"""
import sys,math,json,time,numpy as np
from scipy.ndimage import gaussian_filter as G,map_coordinates,zoom,maximum_filter
from PIL import Image
what=sys.argv[1:] or ['n','p','m','h','marks'];OUT='/home/user/siebengebirge/data/hills-'
src=open('prep.py').read();exec(src[:src.index('out={}')].replace("G.setdefault","G_.setdefault").replace("G={}","G_={}"))
rows=np.load('rows.npy');bld=np.load('scene.npz')['bld'];ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));C=lambda *t:np.array(t,'f4')
V=1.75;SUN=np.array([math.sin(math.radians(248))*math.cos(math.radians(30)),math.cos(math.radians(248))*math.cos(math.radians(30)),math.sin(math.radians(30))])
def wide(a,s):
    k=max(1,int(s/3))
    if k==1: return G(a,s)
    n=a.shape[0];b=np.asarray(Image.fromarray(a.astype('f4')).resize((n//k,n//k),Image.BOX));return np.asarray(Image.fromarray(G(b,s/k)).resize((n,n),Image.BICUBIC))
def land(half,N):
    """Ground, forest and masks, row 0 in the south. half in km."""
    xs=np.linspace(-half,half,N).astype('f8');X,Y=np.meshgrid(xs,xs);inn=(ll(X,Y)[1]>50.601)&(ll(X,Y)[1]<50.755)&(ll(X,Y)[0]>7.095)&(ll(X,Y)[0]<7.335)
    z=hnear(X,Y).astype('f4') if half<5 else np.where(inn,hnear(X,Y),hfar(X,Y)).astype('f4');px=2*half*1000/(N-1)
    c=chm(G(ca.astype('f4'),1.2 if half<5 else 3),X,Y).astype('f4');w=polys_mask(W,xs,xs).astype('f4');vine=polys_mask(G_.get('vineyard',[]),xs,xs).astype('f4')
    b=Image.new('L',(N,N));g=ImageDraw.Draw(b);q=lambda p:[((a+half)/(2*half)*(N-1),(d+half)/(2*half)*(N-1)) for a,d in p]
    for x,y,l,wd,a,f,h,z0 in bld:
        if abs(x)<half and abs(y)<half:
            co,si=math.cos(a),math.sin(a);l,wd=l*math.sqrt(f)*.9,wd*math.sqrt(f)*.9;g.polygon(q([(x+u*l/2*co-v*wd/2*si,y+u*l/2*si+v*wd/2*co) for u,v in ((-1,-1),(1,-1),(1,1),(-1,1))]),fill=255)
    fo=lambda k:G(polys_mask([shapely.geometry.shape(f['geometry']) for f in globals()['fo'] if f['properties']['k'] in k],xs,xs).astype('f4'),18/px)
    c=c*(1-ss(.02,.3,wide(w,14/px)));soft=wide(c,7/px);wood=ss(3.5,8,soft)*(1-ss(.1,.9,w));mass=ss(.42,.72,wide(wood,24/px));wood0=wood;wood=wood*mass
    if half>5: gy,gx=np.gradient(G(z,3),px);o_=1-inn*1.;wood=np.maximum(wood,G(o_,2)*ss(.10,.2,G(np.hypot(gx,gy),2))*(1-w));soft=np.maximum(soft,18*wood*(o_>0))
    return dict(wood0=wood0,xs=xs,px=px,z=z,c=c,w=w,vine=vine,b=np.asarray(b)/255.,wood=wood,soft=soft,con=fo(['conifer']),mix=fo(['mixed']),cut=fo(['cleared']))
def shade(z,px,up):
    gy,gx=np.gradient(z*up,px);return (-gx*SUN[0]-gy*SUN[1]+SUN[2])/np.sqrt(1+gx*gx+gy*gy)
def noise(n,s,seed):
    r=np.random.default_rng(seed);k=max(1,int(s/3));m=n//k+8;a=G(r.standard_normal((m,m)).astype('f4'),s/k);a/=a.std();return np.asarray(Image.fromarray(a).resize((n,n),Image.BICUBIC,box=(0,0,n/k,n/k)))
def paint(half,N,name,q):
    t0=time.time();L=land(half,N);z,c,px,wood,w,vine,b=[L[k] for k in 'z c px wood w vine b'.split()];n1=noise(N,60/px,1);n2=noise(N,220/px,2)
    # the top of the forest is a soft blanket: its large folds from the real heights, the crowns only a faint grain
    top=z+wood*np.clip(L['soft'],0,30)*.62
    big=shade(G(top,9/px),px,V);fine=shade(G(z+wood*c*.9,2.2/px),px,1.15);grain=np.clip(fine-wide(fine,14/px),-.4,.4)
    lit=np.clip(big,0,1)+grain*(.85*wood+.16*(1-wood))
    # shadow of the hills, very soft
    S_=max(1,int(round(8/px)));zz=np.asarray(Image.fromarray(top).resize((N//S_,N//S_),Image.BOX));p2=2*half*1000/zz.shape[0];sh=np.ones_like(zz);fl=math.hypot(SUN[0],SUN[1]);iy,ix=np.indices(zz.shape)
    for t in np.geomspace(20,1500,44): h=map_coordinates(zz,[iy+SUN[1]/fl*t/p2,ix+SUN[0]/fl*t/p2],order=1,mode='nearest');sh=np.minimum(sh,np.clip(1-(h-zz-SUN[2]/fl*t/V)/(9+t*.08),0,1))
    sh=np.asarray(Image.fromarray(G(sh,1.5).astype('f4')).resize((N,N),Image.BICUBIC));ao=np.clip(1+(top-wide(top,45/px))/70*.45+(top-wide(top,170/px))/210*.5,.7,1.16)
    # colors: deep green forest, fresh meadows, quiet towns
    f=lambda a:a[...,None]
    beech,broad,conif,cut=C(33,76,40),C(45,86,40),C(25,60,42),C(72,108,58);v=np.clip(.45+.22*n1+.16*n2,0,1);A=f(1-v)*beech+f(v)*broad;kc=np.clip(L['con']+.45*L['mix'],0,1);A=A*f(1-kc)+conif*f(kc);k=f(np.clip(L['cut'],0,1)*(1-ss(10,16,L['soft'])));A=A*(1-k)+cut*k
    m=np.clip(.5+.2*n1+.2*n2,0,1);M=f(1-m)*C(102,148,88)+f(m)*C(122,162,98);gy,gx=np.gradient(G(z,4/px),px);sl=np.hypot(gx,gy);rock=ss(.95,1.35,sl)*(1-ss(5,13,c))
    M=M*f(1-vine)+f(vine)*C(118,158,90);town=wide(b,28/px);M=M*f(1-np.clip(town*1.3,0,.4))+f(np.clip(town*1.3,0,.4))*C(150,168,132)
    M=M*(1-f(L['wood0'])*.62)+f(L['wood0'])*.62*C(84,126,68);e=f(wood);A=M*(1-e)+A*e;A=A*f(1-rock)+f(rock)*C(140,138,124)*f(1+np.clip(shade(G(z,1.2/px),px,1.6)-shade(G(z,9/px),px,1.6),-.5,.5)*.9)
    if px<1.6: # vineyard rows, near the Drachenfels only
        im=Image.new('L',(N,N));g=ImageDraw.Draw(im);[g.line([((x+half)/(2*half)*(N-1),(y+half)/(2*half)*(N-1)) for x,y in ((r[0],r[1]),(r[2],r[3]))],fill=255,width=2) for r in rows];r=f(G(np.asarray(im)/255.,.8)*.8*(1-wood));A=A*(1-r)+r*C(92,132,70)
    hb=f(G(b,.8/px)*(1-wood*.8));A=A*(1-hb*.75)+hb*.75*C(212,206,192)
    d=(np.clip(lit*1.32-.16,0,1.25)*(.42+.58*sh))[...,None]*C(1.12,1.03,.82)*.84+(ao*(.62+.38*np.clip(big,0,1)))[...,None]*C(.92,1.0,.95)*.36
    o=A*d;o=255*(1-np.exp(-np.clip(o,0,None)/255*1.12))/(1-math.exp(-1.12))
    wt=f(ss(.2,.8,G(w,2/px)));o=o*(1-wt)+wt*(C(126,164,182)+f(n2)*1.5)
    g_=o@C(.3,.59,.11);o=f(g_)+(o-f(g_))*(.90-.04*wt);Image.fromarray(np.clip(o,0,255)[::-1].astype('u1')).save(OUT+name+'.webp',quality=q,method=6);print(name,px,round(time.time()-t0,1))
def high(half,N,name,s):
    K=int(max(1,round(2*half*1000/(N-1)/4)));n=(N-1)*K+1;L=land(half,n);t=G(L['z'],s/L['px'])*(1-L['wood'])+L['wood']*(G(L['z'],s/L['px'])+np.clip(L['soft'],0,30)*.62);t=G(t,s*.6/L['px'])[::K,::K][::-1]
    h=np.round((t+40)*4).astype('u2');fo_=np.clip(G(L['wood'],3)[::K,::K][::-1]*255,0,255).astype('u1');Image.fromarray(np.dstack([h>>8,h&255,0*h]).astype('u1')).save(OUT+name+'.webp',lossless=True,quality=100,method=6);print(name,L['px']*K)
if 'n' in what: paint(4.4,2560,'near',66)
if 'p' in what: paint(.8,1536,'peak',70)
if 'm' in what: paint(7.9,1024,'wide',70)
if 'h' in what: high(4.4,577,'near-h',9);high(.8,321,'peak-h',2.2);high(7.9,193,'wide-h',40)
if 'marks' in what:
    # the ruin on the Drachenfels, Schloss Drachenburg, the houses on the Petersberg and on the Ölberg, and the walls on the Löwenburg: simple shapes in the right places
    T=[np.load('d_castle.npy').astype('f4')];Zm=lambda h:(h-50)*.0175
    def box(x,y,l,w,z0,z1,a,k,roof=0):
        co,si=math.cos(a),math.sin(a);p=lambda u,v,h:np.array([(x+(u*l/2*co-v*w/2*si)/1000)*10,(y+(u*l/2*si+v*w/2*co)/1000)*10,Zm(h)]);q=[(-1,-1),(1,-1),(1,1),(-1,1)]
        def tri(a_,b_,c_,k):
            n=np.cross(b_-a_,c_-a_);T.append(np.r_[a_,b_,c_,n/max(np.linalg.norm(n),1e-9),k][None].astype('f4'))
        for i in range(4):
            (a1,b1),(a2,b2)=q[i],q[(i+1)%4];A,B,Cc,D_=p(a1,b1,z0),p(a2,b2,z0),p(a2,b2,z1),p(a1,b1,z1);tri(A,B,Cc,k);tri(A,Cc,D_,k)
        if roof:
            r=[p(-1,0,z1+roof),p(1,0,z1+roof)];c=[p(*t,z1) for t in q]
            for t in ((c[0],c[1],r[1]),(c[0],r[1],r[0]),(c[2],c[3],r[0]),(c[2],r[0],r[1])): tri(*t,1)
            tri(c[1],c[2],r[1],k);tri(c[3],c[0],r[0],k)
        else: c=[p(*t,z1) for t in q];tri(c[0],c[1],c[2],3);tri(c[0],c[2],c[3],3)
    km=lambda lo,la:((lo-O[0])*KX,(la-O[1])*KY)
    for lo,la,rad in ((7.20794,50.68606,.16),(7.2487,50.6817,.07)):
        X_,Y_=km(lo,la)
        for x,y,l,wd,a,f,h,z0 in bld:
            if math.hypot(x-X_,y-Y_)<rad and l*wd*1e6>60: print(round(l*1000),round(wd*1000),h);f_=math.sqrt(f);box(x,y,l*1000*f_,wd*1000*f_,z0-8,z0+(h or 9)*.9,a,2,0 if l*wd*1e6>700 else 4)
    lo=np.linspace(-.06,.06,61);X_,Y_=km(7.25028,50.66406);gx,gy=np.meshgrid(X_+lo,Y_+lo);g=hnear(gx,gy);i=np.unravel_index(g.argmax(),g.shape);x,y,t=gx[i],gy[i],g.max();print('Loewenburg',t);a=.4;box(x,y,11,11,t-8,t+8,a,0)
    for u,v,l,w,h in ((0,-17,40,2,3.5),(19,0,2,34,4),(-20,3,2,30,2.5),(3,18,34,2,3)): box(x+(u*math.cos(a)-v*math.sin(a))/1000,y+(u*math.sin(a)+v*math.cos(a))/1000,l,w,t-14,t+h-2,a,0)
    c=np.concatenate(T);print(c.shape);c.astype('f4').tofile(OUT+'marks.bin')
