stone,t,b=mat('stone');b.inputs['Base Color'].default_value=(*lin((176,158,132)),1);b.inputs['Roughness'].default_value=.95
slate,t,b=mat('slate');b.inputs['Base Color'].default_value=(*lin((70,74,86)),1);b.inputs['Roughness'].default_value=.6
cream,t,b=mat('cream');b.inputs['Base Color'].default_value=(*lin((226,206,170)),1)
def ht(x,y): return float(smp(S['n_z'],np.array([x]),np.array([y]),S['n_x'])[0])
def box(cx,cy,l,w,z0,z1,ang,m,top=None,nm='c'):
    """metres around the summit; heights above sea; top: heights of the four upper corners"""
    f_=lambda h:th+(h-th)*.72 if h>th else h
    if cx*cx+cy*cy<4e3: z1=f_(z1);top=[f_(h) for h in top] if top else None
    c,s=math.cos(ang),math.sin(ang);q=[(-l/2,-w/2),(l/2,-w/2),(l/2,w/2),(-l/2,w/2)];xy=[((cx+u*c-v*s)/100,(cy+u*s+v*c)/100) for u,v in q];tp=top or [z1]*4
    v=[(x,y,Zs(z0)) for x,y in xy]+[(x,y,Zs(h)) for (x,y),h in zip(xy,tp)];mesh(nm,v,[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]],m,False)
def cyl(cx,cy,r,z0,z1,m,cone=0,mc=None,n=14):
    a=np.arange(n)*2*math.pi/n;x=(cx+r*np.cos(a))/100;y=(cy+r*np.sin(a))/100;v=np.r_[np.c_[x,y,0*x+Zs(z0)],np.c_[x,y,0*x+Zs(z1)]];mesh('cy',v,[[i,(i+1)%n,n+(i+1)%n,n+i] for i in range(n)],m,True)
    if cone: x=(cx+1.12*r*np.cos(a))/100;y=(cy+1.12*r*np.sin(a))/100;mesh('co',np.r_[np.c_[x,y,0*x+Zs(z1)],[[cx/100,cy/100,Zs(z1+cone)]]],[[i,(i+1)%n,n] for i in range(n)],mc or slate,True)
sm=S['n_z'];ys_,xs_=np.unravel_index(np.argmax(np.where((np.abs(S['n_x'])[None]<.12)&(np.abs(S['n_x'])[:,None]<.12),sm,0)),sm.shape);tx,ty=S['n_x'][xs_]*1000,S['n_x'][ys_]*1000;th=sm[ys_,xs_];print('summit',tx,ty,th)
# what still stands of the keep: a broken square tower, a tall sliver of wall and low walls around it
A_=.5;box(tx,ty,11,9.5,th-6,th+19,A_,stone,[th+21,th+16,th+19,th+25]);box(tx+7,ty+2.5,3,6,th-6,th+10,A_,stone,[th+13,th+7,th+6,th+12]);box(tx-11,ty-7,14,1.8,th-8,th+5,A_+.1,stone,[th+4,th+7,th+7,th+4]);box(tx-15,ty+4,1.8,17,th-9,th+3,A_,stone,[th+3,th+3,th+6,th+5]);box(tx+13,ty-6,10,1.6,th-9,th+2,A_+.5,stone)
# Schloss Drachenburg: hall, the big north tower, two round towers
dx,dy=(7.2064-7.21023)*70550,(50.6687-50.66518)*111230;dh=ht(dx/1000,dy/1000);a_=1.05;ca_,sa_=math.cos(a_),math.sin(a_);R2=lambda u,v:(dx+u*ca_-v*sa_,dy+u*sa_+v*ca_)
def hall(u,v,l,w,h,rf):
    x,y=R2(u,v);box(x,y,l,w,dh-6,dh+h,a_,cream);c,s=ca_,sa_;L_,W_=l/2+.6,w/2+.6;q=[(-L_,-W_,h),(L_,-W_,h),(L_,W_,h),(-L_,W_,h),(-L_+2,0,h+rf),(L_-2,0,h+rf)];vv=[((x+p*c-r_*s)/100,(y+p*s+r_*c)/100,Zs(dh+z)) for p,r_,z in q];mesh('hr',vv,[[0,1,5,4],[2,3,4,5]],slate,False);mesh('hg',vv,[[1,2,5],[3,0,4]],slate,False)
hall(0,0,44,15,15,9);hall(-14,-8,11,16,17,10);hall(14,-8,11,16,17,10)
x,y=R2(27,2);box(x,y,10,10,dh-6,dh+34,a_,cream);cyl(x,y,6.4,dh+34,dh+36,cream,17)
for u,v,r,h in [(-24,-7,4,24),(-24,8,3.6,22),(6,9,3,22),(21,-13,2.6,25)]: x,y=R2(u,v);cyl(x,y,r,dh-6,dh+h,cream,12)
castle_xy=[(tx,ty),(dx,dy)]
