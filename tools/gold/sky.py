import numpy as np
from scipy.ndimage import map_coordinates
_r=np.random.default_rng(11);G=[_r.random((256,256)).astype('f4') for _ in range(8)]
def noise(u,v,k):
    x=np.floor(u);y=np.floor(v);fx=u-x;fy=v-y;fx=fx*fx*fx*(fx*(fx*6-15)+10);fy=fy*fy*fy*(fy*(fy*6-15)+10);x=x.astype(int)&255;y=y.astype(int)&255;x1=(x+1)&255;y1=(y+1)&255;g=G[k%8]
    return (g[y,x]*(1-fx)+g[y,x1]*fx)*(1-fy)+(g[y1,x]*(1-fx)+g[y1,x1]*fx)*fy
def fbm(u,v,o=6,gain=.52,ridge=False):
    s=0;a=1;t=0;c,sn=.8,.6
    for k in range(o):
        n=noise(u+k*17.3,v+k*9.1,k);n=1-abs(2*n-1) if ridge else n;s=s+a*n;t+=a;a*=gain;u,v=(c*u-sn*v)*2.03,(sn*u+c*v)*2.03
    return s/t
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def ramp(e,stops):
    xs=[s[0] for s in stops];return np.stack([np.interp(e,xs,[s[1][k] for s in stops]) for k in range(3)],-1)
P=dict(
 dusk=dict(az=316,fast=.75,
  near=[(-3,(1.05,.40,.16)),(0,(1.35,.50,.17)),(3,(1.30,.56,.24)),(7,(.98,.50,.33)),(13,(.56,.38,.42)),(22,(.25,.27,.44)),(38,(.11,.16,.34)),(90,(.05,.085,.21))],
  away=[(-3,(.20,.21,.32)),(0,(.24,.24,.36)),(3,(.36,.29,.41)),(8,(.42,.31,.43)),(15,(.30,.28,.43)),(28,(.17,.21,.38)),(45,(.09,.14,.29)),(90,(.04,.075,.19))],
  lit=(1.55,.50,.27),lit2=(.80,.30,.36),dark=(.17,.16,.29),cov=.565,wide=62),
 gold=dict(az=276,fast=.5,
  near=[(-3,(1.25,.66,.28)),(0,(1.45,.80,.36)),(4,(1.15,.74,.42)),(10,(.70,.64,.58)),(20,(.42,.56,.72)),(40,(.20,.38,.66)),(90,(.09,.22,.50))],
  away=[(-3,(.80,.54,.36)),(0,(.98,.66,.42)),(4,(.74,.61,.52)),(10,(.42,.54,.68)),(20,(.23,.41,.66)),(40,(.13,.29,.57)),(90,(.08,.20,.46))],
  lit=(1.9,1.10,.56),lit2=(1.45,.92,.60),dark=(.42,.43,.54),cov=.52,wide=75))
def sky(d,mood,clouds=True):
    """d: (...,3) unit directions, east north up. linear light"""
    p=P[mood];x,y,z=d[...,0],d[...,1],d[...,2];e=np.degrees(np.arcsin(np.clip(z,-1,1)));a=np.degrees(np.arctan2(x,y));g=np.abs((a-p['az']+180)%360-180)
    w=np.exp(-(g/p['wide'])**2*1.0)[...,None];f=1+p['fast']*np.exp(-(e/30)**2);c=ramp(e*f,p['near'])*w+ramp(e*f,p['away'])*(1-w)
    sa=np.radians(p['az']);sd=np.array([np.sin(sa),np.cos(sa)]);
    if not clouds: return c
    zz=np.maximum(z,0)+.035;u,v=x/zz,y/zz;r=np.radians(p['az']+68);U=u*np.sin(r)+v*np.cos(r);V=u*np.cos(r)-v*np.sin(r)  # streaks run across the light
    def dens(U,V):
        w1=fbm(U*.22+3,V*.22+8,3);w2=fbm(U*.22+31,V*.22+2,3);q=fbm(U*.20+1.9*w1,V*.55+1.9*w2,7,.55);b=fbm(U*.07+5,V*.13+1,3);return q*.72+b*.38
    q=dens(U,V);du,dv=sd[0]*np.sin(r)+sd[1]*np.cos(r),sd[0]*np.cos(r)-sd[1]*np.sin(r);q2=dens(U+du*.35,V+dv*.35)
    cv=p['cov'];al=ss(cv+.02,cv+.17,q);thick=ss(cv+.05,cv+.30,q);edge=np.clip(.5+(q-q2)*6.5,0,1)
    L=np.exp(-(g/85)**2)[...,None];lit=np.array(p['lit'])*L+np.array(p['lit2'])*(1-L);k=np.clip(edge*(1-.55*thick)+.12,0,1)[...,None];cc=np.array(p['dark'])*(1-k)+lit*k
    al=(al*ss(1.0,5.5,e)*(.93))[...,None];hz=np.clip(1-e/11,0,1)[...,None]*.45;cc=cc*(1-hz)+c*hz*1.05
    return c*(1-al)+cc*al
def pano(mood,f,w=1536):
    import OpenEXR;h=w//2;lon=(np.arange(w)+.5)/w*2*np.pi-np.pi;lat=np.pi/2-(np.arange(h)+.5)/h*np.pi;lo,la=np.meshgrid(lon,lat)
    # blender: u=.5 looks along +X?  direction = (cos(la)*cos(-lo'), ...): phi=atan2(-y? ) handled by the test in __main__
    d=np.stack([-np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],-1);im=sky(d,mood).astype('f4');OpenEXR.File({'type':OpenEXR.scanlineimage},{'RGB':im}).write(f);return im
if __name__=='__main__':
    from PIL import Image
    for m in P: pano(m,f'sky-{m}.exr')
    out=[]
    for m in P:
        f=750/402;X,Y=np.meshgrid((np.arange(640)-320)/640*.9,(150-np.arange(300))/640*.9+.22);a=np.radians(345);d=np.stack([X*np.cos(a)+np.sin(a),-X*np.sin(a)+np.cos(a),Y],-1);d/=np.linalg.norm(d,axis=-1,keepdims=True);c=sky(d,m);out.append(np.clip(1-np.exp(-c*1.25),0,1)**(1/2.2))
    Image.fromarray((np.vstack(out)*255).astype('u1')).save('sky.png')
