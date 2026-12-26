"""Paints the shaded relief that lies under the map. Used by build_basemap.py and build_surroundings.py."""
import math
import numpy as np, shapely
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image, ImageDraw

merc = lambda la: math.log(math.tan(math.pi / 4 + math.radians(la) / 2))
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
RAMP = [(48, '#FAFBF3'), (80, '#F2F7E2'), (130, '#E4F0C8'), (190, '#D3E7AE'), (260, '#BFDC95'), (330, '#A9CE80'), (400, '#94C06D'), (460, '#82B260')]


def paint(raw, west, box, PW, forest, built, vine, smooth=4):
    """raw: 1/3600 degree heights whose first column is `west` and first row 51 N. box: west, south, east, north. PW: width in pixels."""
    W, S, E, N = box; PH = round(PW * (merc(N) - merc(S)) / math.radians(E - W))  # Web Mercator, so it lines up with the map
    ys = np.linspace(merc(N), merc(S), PH); lat = np.degrees(2 * np.arctan(np.exp(ys)) - math.pi / 2)
    yy, xx = np.meshgrid((51 - lat) * 3600, (np.linspace(W, E, PW) - west) * 3600, indexing='ij')
    z = gaussian_filter(map_coordinates(gaussian_filter(raw, .7), [yy, xx], order=3), smooth)
    mpp = (E - W) * 70550 / PW

    def mask(gs, blur):
        im = Image.new('L', (PW, PH)); d = ImageDraw.Draw(im)
        f = lambda c: [((a - W) / (E - W) * PW, (merc(N) - merc(b)) / (merc(N) - merc(S)) * PH) for a, b in c]
        for g in gs:
            for p in shapely.get_parts(g):
                if p.geom_type != 'Polygon': continue
                d.polygon(f(p.exterior.coords), fill=255)
                for h in p.interiors: d.polygon(f(h.coords), fill=0)
        return gaussian_filter(np.asarray(im, np.float32) / 255, blur * smooth / 4)
    b = np.dstack([np.interp(z, [q[0] for q in RAMP], [hx(q[1])[c] for q in RAMP]) for c in range(3)])
    mix = lambda b, c, t: b + (np.asarray(c) - b) * t[..., None]
    fo = mask(forest, 2.2)
    b = mix(b, hx('#FBFBF0'), (1 - fo) * .50)
    b = mix(b, hx('#A9D183'), fo * .22)
    b = mix(b, hx('#ECEDE6'), mask(built, 2) * .75)
    b = mix(b, hx('#E9E2A8'), mask(vine, 1.5) * .55)
    gy, gx = np.gradient(z, mpp); gx *= 1.35; gy *= 1.35
    q = np.clip(((math.sin(math.pi / 4) + gx * .5 + gy * .5) / np.sqrt(1 + gx ** 2 + gy ** 2) - .707) / .45, -1, 1)
    b = mix(b, [24, 68, 62], .40 * np.clip(-q, 0, 1)); b = mix(b, [255, 255, 255], .36 * np.clip(q, 0, 1))
    return Image.fromarray(np.clip(b, 0, 255).astype('uint8'))
