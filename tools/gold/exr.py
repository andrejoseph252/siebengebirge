import OpenEXR,numpy as np
def rd(f):
    with OpenEXR.File(f,separate_channels=True) as e: return {p.header.get('name').split('.',1)[-1]:np.stack([p.channels[k].pixels for k in sorted(p.channels,key=lambda s:'RGBXYZA'.index(s.rsplit('.',1)[-1]))],-1).astype('f4') for p in e.parts if not p.header.get('name').split('.',1)[-1].startswith(('Den','Noi'))}
