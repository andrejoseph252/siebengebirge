import numpy as np,math,gzip,json,os,sys
from scipy.ndimage import gaussian_filter,map_coordinates,maximum_filter
from PIL import Image
from exr import rd
O='../../data/gold-';S=np.load('scene.npz');VZ=1.75;what=sys.argv[1].split(',')
def img(a,f,q=82,ll=False): Image.fromarray(a).save(O+f,**(dict(lossless=True,quality=60,method=5) if ll else dict(quality=q,method=5)))
def samp(A,xs,x,y): return map_coordinates(A,[(y-xs[0])/(xs[1]-xs[0]),(x-xs[0])/(xs[1]-xs[0])],order=1,mode='nearest')
def grid(half,n): g=np.linspace(-half,half,n);return np.meshgrid(g,g[::-1])
def height(A,xs,half,n,f,smooth=0):
    x,y=grid(half,n);a=gaussian_filter(A.astype('f8'),smooth) if smooth else A;h=np.round((samp(a,xs,x,y)+400)*32).astype('u2');b=np.dstack([h>>8,h&255,0*h]).astype('u1');img(b,f,ll=True)
if 'h' in what:
    height(np.load('d_zp.npy'),S['p_x'],.8,385,'h-p.webp',.8);height(np.load('d_zn.npy'),S['n_x'],4.4,705,'h-n.webp',1);m=np.load('d_zm.npy').astype('f8');height(m,S['m_x'],7.9,265,'h-m.webp',1.5)
    xs=S['f_x'];E=np.hypot(*np.meshgrid(xs,xs));from scipy.ndimage import median_filter;fz=np.clip(median_filter(S['f_z'],5),20,760);fz=np.maximum(np.minimum(S['f_z'],fz+60),fz-40);height(fz-E**2*.0785*.86-6,xs,46,231,'h-f.webp')
enc=lambda a,m:(np.clip(a/m,0,1)**(1/2.2)*255+.5).astype('u1')
if 'tex' in what:
    for k,q in(('p',80),('n',78),('m',80)):
        if os.path.exists(f'bk/{k}.exr'): a=rd(f'bk/{k}.exr');a=next(v for v in a.values() if v.shape[-1]>=3)[...,:3];print(k,a.shape,a.mean((0,1)),np.percentile(a,99.5));img(enc(a,1.4),f'tex-{k}.webp',q)
def chm_n(x,y):
    c=maximum_filter(S['n_c'],3)*.5+S['n_c']*.5;return samp(c,S['n_x'],x,y)
if 'maps' in what:
    # light on the tree tops: the shadow of land and forest, and how open the sky is
    n=1200;hf=7.;x,y=grid(hf,n);cell=2*hf/(n-1)*1000;T=samp(S['m_z'],S['m_x'],x,y);kk=(np.abs(x)<4.39)&(np.abs(y)<4.39);T=np.where(kk,samp(S['n_z'],S['n_x'],x,y),T);can=np.where(kk,samp(S['n_c'],S['n_x'],x,y),samp(S['m_c'],S['m_x'],x,y));can=np.where(can>4,np.clip(can*1.15+2,0,34),0);H=T+gaussian_filter(can,.8)*.9;P=T+can*.80
    a=math.radians(268);sl=math.tan(math.radians(11))/VZ;v=np.ones_like(H)
    for t in np.geomspace(14,3800,70):
        dx,dy=math.sin(a)*t/cell,-math.cos(a)*t/cell;iy,ix=np.indices(H.shape);h=map_coordinates(H,[iy+dy,ix+dx],order=1,mode='nearest');v=np.minimum(v,np.clip(.5+(P+t*sl-h)/(5+t*.012),0,1))
    b=lambda s:gaussian_filter(H,s);ao=np.clip(1-np.clip(b(3)-P,-10,40)/42-np.clip(b(14)-P,-40,90)/190,.25,1.15)
    np.savez('maps.npz',v=v,ao=ao);q=lambda a:np.clip(a*255,0,255).astype('u1');cs=slice(260,1140)  # the middle 8.8 km at full detail
    half_=lambda a:np.array(Image.fromarray(a).resize((800,800),Image.BOX));img(np.vstack([half_(q(can/40)),half_(q(v)),half_(q(ao/1.2))]),'maps.webp',66);xx,yy=grid(4.4,1500);cn=chm_n(xx,yy);img(q(np.clip(cn*1.15+2,0,40)/40*(cn>3)),'crowns.webp',52)
    from comp import MM,low;mx=S['m_x'];x,y=grid(7.9,256);img(np.vstack([q(samp(MM,mx,x,y)),q(np.clip(samp(low,mx,x,y)/6,0,1))]),'mist.webp',88)
    import re;s=open('build.py').read();s=s[s.index('import json,shapely'):s.index('ix=lambda')];exec(s);im=Image.fromarray((np.clip(fm(['conifer'])*.88+fm(['mixed'])*.38+.03,0,1)*(1-0*1)*255).astype('u1')[::-1]).resize((790,790),Image.BOX);cl=Image.fromarray((fm(['cleared'])*255).astype('u1')[::-1]).resize((790,790),Image.BOX);img(np.vstack([np.array(im),np.array(cl)]),'kinds.webp',70)
if 'sky' in what:
    from sky import sky
    w,h=3072,512;az=(np.arange(w)+.5)/w*2*np.pi;el=np.radians(58-(np.arange(h)+.5)/h*60);A,E=np.meshgrid(az,el);d=np.stack([np.sin(A)*np.cos(E),np.cos(A)*np.cos(E),np.sin(E)],-1);a=sky(d,'gold');print('sky',a.max());img(enc(a,2.),'sky.webp',84)
if 'tree' in what:
    R=[];mc=[]
    for el in(6,32,64):
        rows=np.zeros((8*96,16*64,4),'f4')
        for y in range(16):
            s,k=[next(iter(rd(f'bk/t-{el}-{y}-{q}.exr').values())) for q in('sun','sky')];f=lambda a:a;s,k=f(s),f(k);al=s[...,3:]
            mc.append(k[...,:3].sum((0,1))/al.sum());L=np.concatenate([s[...,:3].mean(-1,keepdims=True)/np.maximum(al,.02),k[...,:3].mean(-1,keepdims=True)/np.maximum(al,.02),0*al,al],-1)
            for i in range(8): rows[i*96:(i+1)*96,y*64:(y+1)*64]=L[:,i*64:(i+1)*64]
        R.append(rows)
    A=np.vstack(R);print('sky tint',np.mean(mc,0)/np.mean(mc),A[...,0].max(),A[...,1].max())
    # carry the light a little past the edge, so that small trees keep their color
    al=A[...,3:];w=al.copy();c=A[...,:3]*al
    for s in(1,2.5):
        cc=np.stack([gaussian_filter(c[...,i],s) for i in range(3)],-1);ww=gaussian_filter(w,(s,s,0));A[...,:3]=np.where(al>.02,A[...,:3],np.where(ww>1e-3,cc/np.maximum(ww,1e-3),A[...,:3]))
    o=np.concatenate([np.sqrt(np.clip(A[...,:1]/1.3,0,1)),np.sqrt(np.clip(A[...,1:2]/1.3,0,1)),0*al,al],-1);Image.fromarray((o*255+.5).astype('u1'),'RGBA').save(O+'trees.webp',quality=86,method=5)
if 'things' in what:
    D=np.load('d_house.npz');H=D['H'];k=(np.abs(H[:,0])<5.4)&(np.abs(H[:,1])<5.4);u=lambda a,m,t:np.clip(np.round(a*m),0,2**(8*np.dtype(t).itemsize)-1).astype(t)
    cx=H[k,0]+8;cy=H[k,1]+8;pal=np.array([0,1,2,3,4]);lum=D['wc'][k];n=k.sum()
    cols=np.sqrt(np.concatenate([D['wc'][k],D['rc'][k]],1));rec=[u(cx,4000,'u2'),u(cy,4000,'u2'),u(D['z0'][k],100,'u2'),u(H[k,2],1000,'u1'),u(H[k,3],1000,'u1'),u((H[k,4]%math.pi)/math.pi,255,'u1'),u(D['wall'][k],5,'u1'),u(D['roof'][k],20,'u1')]
    b=b''.join(r.tobytes() for r in rec);W=np.load('d_water.npz');v=W['v'];f=W['f'];q=v[f];keep=(np.abs(q[:,0,0])<79);
    # the river: rows of the grid joined into long strips
    f=f[keep];vx=v[f][:,[0,2]];ys={}
    for a in vx: ys.setdefault(round(float(a[0,1]),3),[]).append((a[0,0],a[1,0],a[1,1],a[:,2].mean()))
    st=[]
    for y0,l in ys.items():
        l.sort();s=list(l[0])
        for t in l[1:]:
            if abs(t[0]-s[1])<.01 and t[1]-s[0]<4: s[1]=t[1]
            else: st.append((s[0],y0,s[1],s[2],s[3]));s=list(t)
        st.append((s[0],y0,s[1],s[2],s[3]))
    # one level along the river, so that the strips meet
    st=np.array(st,'f4');p=np.polyfit(st[:,1],st[:,4],3);print('river',np.abs(np.polyval(p,st[:,1])-st[:,4]).max(),p);riv=np.array([[a,b_,c,d_,np.polyval(p,b_),np.polyval(p,d_)] for a,b_,c,d_,z in st],'f4')
    ca=np.load('d_castle.npy');gz=gzip.compress(np.array([n,len(riv),len(ca)],'u4').tobytes()+riv.tobytes()+ca.tobytes()+b,9);open(O+'things.gz','wb').write(gz);print('houses',n,'river',len(riv),len(gz))
    L={k_[2:]:np.round(S[k_],4).tolist() for k_ in S.files if k_.startswith('R_') and k_[2:] in('o-adenauer-wanderweg','o-5-der-wanderklassiker-drachenfels-loop','o-d-drachenfels')};json.dump(L,open(O+'routes.json','w'),separators=(',',':'))
os.system('ls -la '+O)
