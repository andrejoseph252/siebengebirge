"""The hills beyond the model of the app, for pictures of routes in the south, east and north: writes painting scripts with a shifted middle. Run in a copy of tools/hills with wider downloads (7.08 to 7.42 east, 50.54 to 50.755 north), then run bldX.py and paintX.py n p m h for X = S, E, N. Check the paths first."""
import re,sys,numpy as np
S={'S':(3,-8.2),'E':(8.2,3),'N':(3.5,4.5)}
for k,(dx,dy) in S.items():
    p=open('prep.py').read().replace('O=(7.21023,50.66518)',f'O=({7.21023+dx/70.55},{50.66518+dy/111.23})').replace("R='../../'","R='/home/user/siebengebirge/'")
    open(f'prep{k}.py','w').write(p)
    a=p[:p.index("out={}")]; b=p[p.index('# buildings\n'):p.index("b=np.array(b)")].replace('>6.5','>8')
    open(f'bld{k}.py','w').write(a+b+f"b=np.array(b);np.save('bld{k}.npy',np.c_[b,hnear(b[:,0],b[:,1])]);print(len(b))")
    q=open('paint.py').read().replace("open('prep.py')",f"open('prep{k}.py')").replace("OUT='../../data/hills-'",f"OUT='/home/user/w/wide/{k}-'").replace("'bld.npy'",f"'bld{k}.npy'").replace("rows=np.load('rows.npy')",f"rows=np.load('rows.npy')-np.array([{dx},{dy}]*2)")
    q=re.sub(r"inn=\(ll.*?<7\.335\)","inn=(ll(X,Y)[1]>50.542)&(ll(X,Y)[1]<50.768)&(ll(X,Y)[0]>7.075)&(ll(X,Y)[0]<7.424)",q)
    open(f'paint{k}.py','w').write(q)
    m=np.fromfile('/home/user/siebengebirge/data/hills-marks.bin','f4').reshape(-1,13).copy();m[:,[0,3,6]]-=dx*10;m[:,[1,4,7]]-=dy*10;m.tofile(f'/home/user/w/wide/{k}-marks.bin')
