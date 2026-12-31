"""Puts the sky behind the pictures of draw.cjs and writes pics/walk-*.webp. Usage: pics.py folder"""
import glob, os, sys
import numpy as np
from PIL import Image
total = 0
for f in sorted(glob.glob(sys.argv[1] + '/o-*.png')):
    a = Image.open(f).convert('RGBA'); h, w = a.height, a.width; t = np.linspace(0, 1, h)[:, None, None]
    b = Image.fromarray(np.dstack([((1 - t) * [205, 224, 232] + t * [246, 249, 246]).repeat(w, 1), np.full((h, w), 255)]).astype('u1'), 'RGBA'); b.alpha_composite(a)
    o = f'pics/walk-{os.path.basename(f)[2:-4]}.webp'; b.convert('RGB').save(o, quality=62, method=6); total += os.path.getsize(o)
print(w, h, total // 1024, 'KB')
