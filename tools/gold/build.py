import bpy,numpy as np,math,sys
from scipy.ndimage import gaussian_filter,map_coordinates
S=np.load('scene.npz');VZ=1.75;Z0=50;rng=np.random.default_rng(3)
Zs=lambda h:(h-Z0)*VZ/100
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;col=sc.collection
def mesh(nm,v,f,mat=None,smooth=True,attrs={}):
    """f: (n,k) int array"""
    m=bpy.data.meshes.new(nm);v=np.asarray(v,'f4');f=np.asarray(f,'i4');m.vertices.add(len(v));m.vertices.foreach_set('co',v.ravel())
    m.loops.add(f.size);m.loops.foreach_set('vertex_index',f.ravel());m.polygons.add(len(f));m.polygons.foreach_set('loop_start',np.arange(0,f.size,f.shape[1],dtype='i4'))
    if smooth: m.polygons.foreach_set('use_smooth',np.ones(len(f),bool))
    else: m.polygons.foreach_set('use_smooth',np.zeros(len(f),bool))
    for k,(dom,a) in attrs.items():
        a=np.asarray(a,'f4');t={1:'FLOAT',3:'FLOAT_VECTOR'}[1 if a.ndim==1 else a.shape[1]];q=m.attributes.new(k,t,dom);q.data.foreach_set('value' if t=='FLOAT' else 'vector',a.ravel())
    m.update();o=bpy.data.objects.new(nm,m);col.objects.link(o)
    if mat: m.materials.append(mat)
    return o
def mat(nm):
    m=bpy.data.materials.new(nm);m.use_nodes=True;t=m.node_tree;return m,t,t.nodes['Principled BSDF'] if 'Principled BSDF' in t.nodes else next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED')
def attr(t,name,kind='GEOMETRY'): a=t.nodes.new('ShaderNodeAttribute');a.attribute_name=name;a.attribute_type=kind;return a
lin=lambda c:tuple(((v/255)/12.92 if v/255<.04045 else ((v/255+.055)/1.055)**2.4) for v in c)
def rgbs(c): return np.array(lin(c))
# --- land
ml,t,b=mat('land');a=attr(t,'col');t.links.new(a.outputs['Vector'],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.95;b.inputs['Specular IOR Level'].default_value=.1
def fbm(shape,s,seed):
    r=np.random.default_rng(seed);o=np.zeros(shape,'f4')
    for k in range(4): g=gaussian_filter(r.standard_normal(shape).astype('f4'),s/2**k,mode='wrap');o+=g/g.std()/1.7**k
    return o/o.std()
def ground(p,z,cell):
    sh=z.shape;c=np.empty(sh+(3,));n1=fbm(sh,120/cell,1);n2=fbm(sh,25/cell,2)
    t=np.clip(.5+.25*n1+.12*n2,0,1)[...,None];c[:]=rgbs((104,132,62))*(1-t)+rgbs((136,152,84))*t
    def lay(k,colr,amt=1,var=.0):
        nonlocal c;m=(S[p+k].astype('f4')*amt)[...,None];cc=rgbs(colr)*(1+var*n2[...,None]);c=c*(1-m)+cc*m
    lay('S_agriculture',(120,144,70),.7,.12);lay('farmland',(166,160,96),.75,.1);lay('meadow',(112,144,64),.9,.12);lay('S_residential',(96,116,72),.85,.2);lay('S_developed',(130,128,112),.8,.1);lay('vineyard',(122,140,58),1)
    gy,gx=np.gradient(gaussian_filter(z,1),cell);sl=np.hypot(gx,gy);can=np.clip(S[p+'c']/8,0,1)
    f=can[...,None];c=c*(1-f)+rgbs((38,56,26))*f
    r=(np.clip((sl-.75)/.35,0,1))[...,None]*(1-.6*f);c=c*(1-r)+rgbs((150,138,118))*(1+.18*n2[...,None])*r
    return np.clip(c,0,1)
def grid(nm,xs,z,cols,drop=None,hole=0,m=ml):
    N=len(xs);X,Y=np.meshgrid(xs,xs);v=np.c_[X.ravel()*10,Y.ravel()*10,Zs(z).ravel()];i=np.arange(N*N).reshape(N,N)
    f=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)
    if hole: cx=(X[:-1,:-1]+X[1:,1:]).ravel()/2;cy=(Y[:-1,:-1]+Y[1:,1:]).ravel()/2;f=f[~((np.abs(cx)<hole)&(np.abs(cy)<hole))]
    return mesh(nm,v,f,m,True,{'col':('POINT',cols.reshape(-1,3))})
cell=5.;zn=S['n_z'].copy();zn-=np.clip(gaussian_filter(S['n_r'],1.6)*2.2-.7,-.1,1)*4;np.save('d_zn.npy',zn);grid('near',S['n_x'],zn,ground('n_',S['n_z'],cell),hole=.78)
zp=S['p_z'].astype('f8');sl=np.hypot(*np.gradient(gaussian_filter(zp,2),1.5));rk=np.clip((sl-.8)/.5,0,1)*np.clip(1-S['p_c']/14,.25,1);rk=gaussian_filter(rk,1)
def rid(sx,sy,seed): r=np.random.default_rng(seed).standard_normal(zp.shape);g=gaussian_filter(r,(sy,sx));g/=g.std();return 1-np.abs(g)
crag=.9*rid(5,5,1)+.55*rid(2.2,2.2,2)+.3*rid(1.1,1.1,3);wz=gaussian_filter(np.random.default_rng(5).standard_normal(zp.shape),14);wz/=wz.std();q_=(zp+wz*5+crag*2.5)/11.;st_=np.floor(q_)+np.clip((q_-np.floor(q_)-.15)/.45,0,1);zp2=zp+rk*((st_-q_+.25)*11*.62+(crag-.9)*2.6)-gaussian_filter(S['p_r'],4)*4;ledge=np.clip(np.abs(q_-np.floor(q_)-.80)*-5+1,0,1)
cp=ground('p_',zp,1.5);rc_=rgbs((146,141,132))[None,None]*(1-.45*ledge[...,None])*(1+.30*(crag-crag.mean())[...,None])*(1-.25*np.clip(fbm(zp.shape,9,77),-1,1)[...,None]*np.array([.9,1,1.1]));mm=np.clip(rk*1.6,0,1)[...,None];moss=np.clip(fbm(zp.shape,6,78)-.5,0,1)[...,None];rc_=rc_*(1-moss)+rgbs((86,104,58))*moss;cp=np.clip(cp*(1-mm)+rc_*mm,0,1)
mr,t,b=mat('landrock');a=attr(t,'col');rk_=attr(t,'rock');pos=t.nodes.new('ShaderNodeNewGeometry')
mp=t.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1,1,.75);t.links.new(pos.outputs['Position'],mp.inputs[0])
ns=t.nodes.new('ShaderNodeTexNoise');ns.inputs['Scale'].default_value=7;ns.inputs['Detail'].default_value=7;ns.inputs['Roughness'].default_value=.68;t.links.new(mp.outputs[0],ns.inputs['Vector'])
vo=t.nodes.new('ShaderNodeTexVoronoi');vo.feature='DISTANCE_TO_EDGE';vo.inputs['Scale'].default_value=9;wa=t.nodes.new('ShaderNodeVectorMath');wa.operation='MULTIPLY_ADD';t.links.new(ns.outputs[1],wa.inputs[0]);wa.inputs[1].default_value=(.16,.16,.16);t.links.new(mp.outputs[0],wa.inputs[2]);t.links.new(wa.outputs[0],vo.inputs['Vector'])
def M(op,x,y): q=t.nodes.new('ShaderNodeMath');q.operation=op;[t.links.new(v,q.inputs[i]) if hasattr(v,'links') else setattr(q.inputs[i],'default_value',v) for i,v in enumerate((x,y))];return q.outputs[0]
crk=M('MINIMUM',M('MULTIPLY',vo.outputs[0],9.),1.);hgt=M('ADD',M('MULTIPLY',crk,.16),M('MULTIPLY',ns.outputs[0],1.9));tone=M('ADD',M('MULTIPLY',crk,.10),M('MULTIPLY',ns.outputs[0],1.25));fac=M('ADD',M('MULTIPLY',M('SUBTRACT',tone,.72),1.7),1.);one=M('ADD',M('MULTIPLY',M('SUBTRACT',fac,1.),rk_.outputs['Fac']),1.)
sc_=t.nodes.new('ShaderNodeVectorMath');sc_.operation='SCALE';t.links.new(a.outputs['Vector'],sc_.inputs[0]);t.links.new(one,sc_.inputs['Scale']);t.links.new(sc_.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.95;b.inputs['Specular IOR Level'].default_value=.1
bm_=t.nodes.new('ShaderNodeBump');t.links.new(rk_.outputs['Fac'],bm_.inputs['Strength']);bm_.inputs['Distance'].default_value=.13;t.links.new(hgt,bm_.inputs['Height']);t.links.new(bm_.outputs['Normal'],b.inputs['Normal'])
np.save('d_zp.npy',zp2);fo_=grid('fine',S['p_x'],zp2,cp,m=mr);q=fo_.data.attributes.new('rock','FLOAT','POINT');q.data.foreach_set('value',np.clip(rk*1.6,0,1).astype('f4').ravel())
zm=S['m_z'].copy();zm-=S['m_r']*4;zm=zm-np.where((np.abs(S['m_x'])[None]<4.37)&(np.abs(S['m_x'])[:,None]<4.37),6,0);np.save('d_zm.npy',zm);grid('mid',S['m_x'],zm,ground('m_',S['m_z'],15.),hole=4.32)
zf=S['f_z'];cf=np.empty(zf.shape+(3,));q=fbm(zf.shape,5,8)[...,None];cf[:]=rgbs((72,98,52))*(1+.25*q);E=np.hypot(*np.meshgrid(S['f_x'],S['f_x']));grid('far',S['f_x'],zf-(E**2)*.0785*.86-6,np.clip(cf,0,1),hole=7.5)
# --- water
mw,t,b=mat('water');b.inputs['Base Color'].default_value=(*lin((14,34,44)),1);b.inputs['Roughness'].default_value=.03;b.inputs['IOR'].default_value=1.9
nz=t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=16;nz.inputs['Detail'].default_value=3;bp=t.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.05;bp.inputs['Distance'].default_value=.02;g=t.nodes.new('ShaderNodeNewGeometry');t.links.new(g.outputs['Position'],nz.inputs['Vector']);t.links.new(nz.outputs[0],bp.inputs['Height']);t.links.new(bp.outputs['Normal'],b.inputs['Normal'])
xs=S['m_x'];r=gaussian_filter(S['m_r'],2.)>.004;N=len(xs);X,Y=np.meshgrid(xs,xs);i=np.arange(N*N).reshape(N,N);f=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1)[(r[:-1,:-1]|r[1:,1:]|r[1:,:-1]|r[:-1,1:])].reshape(-1,4)
u,inv=np.unique(f,return_inverse=True);v=np.c_[X.ravel()*10,Y.ravel()*10,Zs(S['m_lev']-.6).ravel()][u];np.savez('d_water.npz',v=v,f=inv.reshape(-1,4));mesh('rhine',v,inv.reshape(-1,4),mw)
# --- trees
def ico(s): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=s);o=bpy.context.object;v=np.array([p.co[:] for p in o.data.vertices]);f=np.array([list(p.vertices) for p in o.data.polygons]);bpy.data.objects.remove(o);return v,f
mt,t,b=mat('tree');a=attr(t,'tint','INSTANCER');ao=attr(t,'low');mx=t.nodes.new('ShaderNodeVectorMath');mx.operation='SCALE';t.links.new(a.outputs['Vector'],mx.inputs[0]);t.links.new(ao.outputs['Fac'],mx.inputs['Scale']);t.links.new(mx.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.75;b.inputs['Specular IOR Level'].default_value=.25
b.inputs['Subsurface Weight'].default_value=0
lib=bpy.data.collections.new('lib');v1,f1=ico(2);kinds=[]
for k in range(5):
    r=np.random.default_rng(10+k);V=[];F_=[];n=0
    for j in range(9):
        a_=r.uniform(0,6.28);rad=0 if j==0 else r.uniform(.22,.34);s=.34 if j==0 else r.uniform(.17,.27);h=.62 if j==0 else r.uniform(.42,.80);q=v1*(1+.10*r.standard_normal((len(v1),1)))*[s,s,s*.85]+[rad*math.cos(a_),rad*math.sin(a_),h];V.append(q);F_.append(f1+n);n+=len(q)
    V=np.concatenate(V);o=mesh(f'a{k}',V,np.concatenate(F_),mt,True,{'low':('POINT',np.clip(.45+.75*(V[:,2]-.25)/.7,.35,1.25))});kinds.append(o)
for k in range(3):
    r=np.random.default_rng(30+k);V=[];F_=[];n=0
    for j in range(5):
        m=11;z=.1+j*.17;R_=.26*(1-j/5.6);an=np.arange(m)*2*math.pi/m+r.uniform(0,1);rr=R_*(1+.22*np.where(np.arange(m)%2,1,-1)*.8+.06*r.standard_normal(m));V.append(np.r_[np.c_[rr*np.cos(an),rr*np.sin(an),z+r.uniform(-.02,.02,m)],[[0,0,z+.32]]]);F_.append(np.array([[n+q,n+(q+1)%m,n+m] for q in range(m)]));n+=m+1
    V=np.concatenate(V);kinds.append(mesh(f'b{k}',V,np.concatenate(F_),mt,False,{'low':('POINT',np.clip(.5+.7*np.hypot(V[:,0],V[:,1])/.2,.5,1.2))}))
for o in kinds: col.objects.unlink(o);lib.objects.link(o)
B=S['trees'];Cc=S['m_c'];smp=lambda A,x,y,xs:map_coordinates(A,[(y-xs[0])/(xs[1]-xs[0]),(x-xs[0])/(xs[1]-xs[0])],order=1)
pts=[B]
for half,st,inner in [(4.3,.0088,0),(7.6,.0165,4.3)]:
    g=np.arange(-half,half,st);X,Y=np.meshgrid(g,g);x=(X+rng.uniform(-.45,.45,X.shape)*st).ravel();y=(Y+rng.uniform(-.45,.45,X.shape)*st).ravel();k=np.maximum(np.abs(x),np.abs(y))>inner;x,y=x[k],y[k]
    nn=inner==0;h=smp(S['n_c'] if nn else Cc,x,y,S['n_x'] if nn else xs);k=(h>5.5)&(np.hypot(x,y)>.0)&(y>-7.4);x,y,h=x[k],y[k],h[k];z=smp(S['n_z'] if nn else S['m_z'],x,y,S['n_x'] if nn else xs)
    pts.append(np.c_[x,y,z,h,h*0-1,h*0].astype('f4'))
P=np.concatenate(pts);
_x,_y=np.meshgrid(S['p_x'],S['p_x']);_k=(np.abs(gaussian_filter(S['p_z'],2)*0+1)>0)&(np.hypot(*np.gradient(gaussian_filter(S['p_z'].astype('f8'),2),1.5))>.8)&(S['p_c']<6)&(rng.random(_x.shape)<.030*(1+1.2*np.clip(fbm(_x.shape,12,91),-.8,1.5)))
P=np.concatenate([P,np.c_[_x[_k],_y[_k],S['p_z'][_k]-1,rng.uniform(3,9,_k.sum()),_x[_k]*0,_x[_k]*0].astype('f4')]);print('shrubs',_k.sum());P=P[smp(gaussian_filter(S['m_r'],1.),P[:,0],P[:,1],xs)<.12]
# conifer from the forest map for the filled ones
import json,shapely
from PIL import Image,ImageDraw
gx=np.linspace(-7.9,7.9,3161)
def fm(ks):
    im=Image.new('F',(3161,3161));d=ImageDraw.Draw(im)
    for f in json.load(open('../../data/forest.geojson'))['features']:
        if f['properties']['k'] in ks: d.polygon([(((a-7.21023)*70.55+7.9)*200,((c-50.66518)*111.23+7.9)*200) for a,c in f['geometry']['coordinates'][0]],fill=1.)
    return np.asarray(im)
ix=lambda v:np.clip(((v+7.9)*200).round().astype(int),0,3160);cn=fm(['conifer'])[ix(P[:,1]),ix(P[:,0])];mi=fm(['mixed'])[ix(P[:,1]),ix(P[:,0])];cl=fm(['cleared'])[ix(P[:,1]),ix(P[:,0])]
P=P[~((cl>0)&(rng.random(len(P))<.75))];cn=fm(['conifer'])[ix(P[:,1]),ix(P[:,0])];mi=fm(['mixed'])[ix(P[:,1]),ix(P[:,0])]
# keep houses and the castle hill top free
P_=P;isC=rng.random(len(P))<(.03+.85*cn+.35*mi);n=len(P);print('trees',n)
far=np.maximum(np.abs(P[:,0]),np.abs(P[:,1]))>4.3
hh=np.clip(P[:,3],3,34)*(1+.12*rng.standard_normal(n))*1.15+2
w=np.where(isC,hh*.95,np.clip(hh*.95,5,24))*np.where(far,1.35,1.0)*(1+.12*rng.standard_normal(n))
big=fbm((790,790),14,5)[np.clip(((P[:,1]+7.9)*50).astype(int),0,789),np.clip(((P[:,0]+7.9)*50).astype(int),0,789)]
c0,c1,c2,cc=map(rgbs,[(46,94,40),(84,124,44),(112,134,52),(26,66,46)])
u=np.clip(.38+.22*big+.24*rng.standard_normal(n),0,1)[:,None];tint=np.where(u<.6,c0*(1-u/.6)+c1*(u/.6),c1*(1-(u-.6)/.4)+c2*((u-.6)/.4));tint=np.where(isC[:,None],cc*(1+.2*rng.standard_normal((n,1))),tint)*(1+.10*rng.standard_normal((n,1)))
np.savez('trees.npz',P=P,w=w,hh=hh)
pc=bpy.data.meshes.new('pts');pc.vertices.add(n);pc.vertices.foreach_set('co',np.c_[P[:,0]*10,P[:,1]*10,Zs(P[:,2])-.01].astype('f4').ravel())
def at(k,t,a,key): q=pc.attributes.new(k,t,'POINT');q.data.foreach_set(key,np.ascontiguousarray(a).ravel())
at('sc','FLOAT_VECTOR',np.c_[w,w,hh*VZ*.92].astype('f4')/100,'vector');at('rz','FLOAT_VECTOR',np.c_[0*w,0*w,rng.uniform(0,6.28,n)].astype('f4'),'vector');at('id','INT',np.where(isC,5+rng.integers(0,3,n),rng.integers(0,5,n)).astype('i4'),'value');at('tint','FLOAT_VECTOR',np.clip(tint,.003,1).astype('f4'),'vector')
to=bpy.data.objects.new('forest',pc);col.objects.link(to)
g=bpy.data.node_groups.new('gn','GeometryNodeTree');g.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry');g.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
N_=g.nodes;I=N_.new('NodeGroupInput');Ou=N_.new('NodeGroupOutput');ip=N_.new('GeometryNodeInstanceOnPoints');ci=N_.new('GeometryNodeCollectionInfo');ci.inputs['Collection'].default_value=lib;ci.inputs['Separate Children'].default_value=True;ci.inputs['Reset Children'].default_value=True
def na(k,t): q=N_.new('GeometryNodeInputNamedAttribute');q.data_type=t;q.inputs['Name'].default_value=k;return next(s for s in q.outputs if s.enabled and s.name=='Attribute')
e2=N_.new('FunctionNodeEulerToRotation');L=g.links.new
L(I.outputs[0],ip.inputs['Points']);L(ci.outputs[0],ip.inputs['Instance']);ip.inputs['Pick Instance'].default_value=True;L(na('id','INT'),ip.inputs['Instance Index']);L(na('sc','FLOAT_VECTOR'),ip.inputs['Scale']);L(na('rz','FLOAT_VECTOR'),e2.inputs[0]);L(e2.outputs[0],ip.inputs['Rotation']);L(ip.outputs[0],Ou.inputs[0])
md=to.modifiers.new('gn','NODES');md.node_group=g
# --- vines
mv,t,b=mat('vine');b.inputs['Base Color'].default_value=(*rgbs((92,122,40)),1);b.inputs['Roughness'].default_value=.8
RW=np.load('rows.npy');vv=[];ff=[];nn=0
for x0,y0,x1,y1 in RW:
    ln=math.hypot(x1-x0,y1-y0);q=max(3,int(ln/.004));x=np.linspace(x0,x1,q);y=np.linspace(y0,y1,q);z=smp(S['n_z'],x,y,S['n_x']);px,py=-(y1-y0)/ln*.0011,(x1-x0)/ln*.0011;j=1+.35*rng.standard_normal(q)
    vv.append(np.concatenate([np.c_[(x+px*j)*10,(y+py*j)*10,Zs(z-1)],np.c_[(x+px*.6*j)*10,(y+py*.6*j)*10,Zs(z+2.4+.5*j)],np.c_[(x-px*.6*j)*10,(y-py*.6*j)*10,Zs(z+2.4+.5*j)],np.c_[(x-px*j)*10,(y-py*j)*10,Zs(z-1)]]));i=np.arange(q-1)
    ff+=[np.c_[i+k*q,i+1+k*q,i+1+(k+1)*q,i+(k+1)*q]+nn for k in range(3)];nn+=4*q
mesh('vines',np.concatenate(vv),np.concatenate(ff),mv)
# --- houses
H=S['bld'];H=H[(np.abs(H[:,0])<6.4)&(np.abs(H[:,1])<6.4)];m=len(H);c,s=np.cos(H[:,4]),np.sin(H[:,4]);a2,b2=H[:,2]*5,H[:,3]*5;ar=H[:,2]*H[:,3]*1e6
wall=np.where(H[:,6]>2.5,np.clip(H[:,6],3,30),np.where(ar>700,8,np.where(ar<45,2.6,6.2+rng.uniform(-1,1.5,m))));roof=np.where(ar>700,.6,np.clip(H[:,3]*1000*.42,1,6));z0=Zs(H[:,7])-.03;z1=Zs(H[:,7]+wall);z2=Zs(H[:,7]+wall+roof)
keep=~((np.hypot(H[:,0],H[:,1])<.07));  # the ruin is modelled by hand
def P3(u,v,z): return np.stack([H[:,0]*10+u*c-v*s,H[:,1]*10+u*s+v*c,z],1)
V=np.stack([P3(-a2,-b2,z0),P3(a2,-b2,z0),P3(a2,b2,z0),P3(-a2,b2,z0),P3(-a2,-b2,z1),P3(a2,-b2,z1),P3(a2,b2,z1),P3(-a2,b2,z1)],1);o=.012
RV=np.stack([P3(-a2-o,-b2-o,z1),P3(a2+o,-b2-o,z1),P3(a2+o,b2+o,z1),P3(-a2-o,b2+o,z1),P3(-a2-o,0*b2,z2),P3(a2+o,0*b2,z2)],1)
V,RV=V[keep],RV[keep];m2=len(V);base=np.arange(m2)[:,None,None]
wf=(np.array([[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])[None]+base*8).reshape(-1,4);rf=(np.array([[0,1,5,4],[2,3,4,5]])[None]+base*6).reshape(-1,4);gf=(np.array([[1,2,5],[3,0,4]])[None]+base*6).reshape(-1,3)
mh,t,b=mat('wall');a=attr(t,'col');t.links.new(a.outputs['Vector'],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.9
wc=np.array([rgbs(x) for x in [(236,230,214),(226,214,190),(214,202,184),(240,238,230),(196,170,140)]])[rng.integers(0,5,m2)]
rc=np.array([rgbs(x) for x in [(66,68,76),(74,74,80),(122,74,58),(104,66,54),(86,82,82)]])[rng.integers(0,5,m2)]
np.savez('d_house.npz',H=H[keep],wall=wall[keep],roof=roof[keep],z0=H[keep,7],wc=wc,rc=rc);mesh('walls',V.reshape(-1,3),wf,mh,False,{'col':('FACE',np.repeat(wc,4,0))});mesh('roofs',RV.reshape(-1,3),rf,mh,False,{'col':('FACE',np.repeat(rc,2,0))});mesh('gables',RV.reshape(-1,3),gf,mh,False,{'col':('FACE',np.repeat(wc,2,0))})
# windows: small warm panes on the walls
ew=[];wv=[]
A4=[(0,1),(1,2),(2,3),(3,0)]
for (i0,i1) in A4:
    ln=np.hypot(*(V[:,i1,:2]-V[:,i0,:2]).T);nx=np.stack([(V[:,i1,1]-V[:,i0,1]),-(V[:,i1,0]-V[:,i0,0])],1)/ln[:,None]
    for pos in (.25,.5,.75):
        k=(rng.random(m2)<.17)&(ln>.05);p=V[k,i0]+(V[k,i1]-V[k,i0])*pos;d=(V[k,i1]-V[k,i0])/ln[k,None]*np.minimum(.011,ln[k]*.12)[:,None];p[:,:2]+=nx[k]*.004;hz=(V[k,4,2]-V[k,0,2]);p[:,2]=V[k,0,2]+hz*rng.choice([.45,.75],k.sum())
        up=np.array([0,0,.014]);wv.append(np.stack([p-d-up,p+d-up,p+d+up,p-d+up],1))
wv=np.concatenate(wv);mo,t,b=mat('window');b.inputs['Base Color'].default_value=(0,0,0,1);b.inputs['Emission Color'].default_value=(1,.55,.2,1);b.inputs['Emission Strength'].default_value=26
mesh('windows',wv.reshape(-1,3),np.arange(len(wv)*4).reshape(-1,4),mo,False);print('windows',len(wv))
np.save('zn.npy',S['n_z'])
exec(open('castle.py').read())
ex=[]
for o in list(bpy.data.objects):
    if o.name.split('.')[0] in('c','cy','co','hr','hg'):
        me=o.data;me.calc_loop_triangles();col_=me.materials[0].name
        for tr in me.loop_triangles: ex.append([*(c for i in tr.vertices for c in me.vertices[i].co),*tr.normal,{'stone':0,'slate':1,'cream':2}[col_]])
np.save('d_castle.npy',np.array(ex,'f4'));print('castle',len(ex))
if '--data' in sys.argv: sys.exit()
exec(open('routes.py').read())
bpy.ops.wm.save_as_mainfile(filepath='s.blend',compress=False);print('saved')
