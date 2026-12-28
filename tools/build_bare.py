"""Draws the bare ground: the shape of the land without its trees, from the 1 m laser terrain models.

  python3 tools/build_bare.py [folder]     writes map tiles to bare/{z}/{x}/{y}.webp and their list to data/bare.json

Heights: 1 m terrain models of NRW and Rheinland-Pfalz, by way of Mapterhorn (https://mapterhorn.com/attribution).
The land is lit from the northwest. Hollows are drawn darker and ridges lighter, whole dark hillsides are evened out, and nothing
is drawn that is not in the heights. The tiles cover the reserve and the places in data/traces.json. Run `npm run stamp` afterwards.
Needs: numpy scipy pillow shapely pmtiles
"""
import hashlib, io, json, math, os, shutil, sys, urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from pmtiles.reader import Reader
from scipy.ndimage import gaussian_filter, zoom
from shapely.geometry import Point, shape
from shapely import transform
from shapely.ops import unary_union

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', ''); OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else ROOT + 'bare') + '/'
SOURCE = 'https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/mapterhorn/mapterhorn/6-33-21.pmtiles'
Z, LOW, T = 16, 10, 512; SIZE = 2 ** Z * T; M = 40075016.7 * math.cos(math.radians(50.68)) / SIZE  # metres per pixel, 0.76
KX, KY = 70550, 111230; REACH, SOFT = 320, 70  # metres drawn beyond the reserve and the places, and the width of the soft edge
BLOCK, PAD = 4, 190  # tiles per block, and the pixels read around it so that blocks meet without a seam
px = lambda lon, lat: ((lon + 180) / 360 * SIZE, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * SIZE)


def land():
    f = [shape(g['geometry']) for g in json.load(open(ROOT + 'tools/map/reserve.geojson'))['features'] if g['properties']['k'] == 'in']
    m = [transform(g, lambda q: q * [KX, KY]) for g in f] + [Point(p['p'][0] * KX, p['p'][1] * KY).buffer(p['r']) for p in json.load(open(ROOT + 'data/traces.json'))]
    g = unary_union(m).buffer(REACH).simplify(5)
    return [[px(x / KX, y / KY) for x, y in a.exterior.coords] for a in getattr(g, 'geoms', [g])]


def reader():
    seen = {}

    def get(o, l):
        if (o, l) in seen: return seen[o, l]
        for k in range(4):
            try: b = urllib.request.urlopen(urllib.request.Request(SOURCE, headers={'Range': f'bytes={o}-{o + l - 1}'}), timeout=60).read(); break
            except OSError:
                if k == 3: raise
        if o < 5e8: seen[o, l] = b  # the index of the archive
        return b
    return Reader(get)


def lit(z, az, alt, up=1.6):
    gy, gx = np.gradient(z, M); gx = gx * up; gy = gy * up; a, h = math.radians(az), math.radians(alt)
    return np.clip((math.sin(h) + math.cos(h) * (-gx * math.sin(a) + gy * math.cos(a))) / np.sqrt(1 + gx * gx + gy * gy), 0, 1)


def horizon(z, sign, reach=12, n=16, steps=8):
    """How high the ground around a spot stands above it, on average (or below it, with sign -1)."""
    H, W = z.shape; out = np.zeros_like(z); R = int(reach / M) + 2; p = np.pad(z, R, mode='edge')
    for k in range(n):
        t = 2 * math.pi * k / n; best = np.full_like(z, -9)
        for q in np.unique(np.round(np.linspace(1, reach / M, steps)).astype(int)):
            dx, dy = round(q * math.cos(t)), round(q * math.sin(t)); best = np.maximum(best, sign * (p[R + dy:R + dy + H, R + dx:R + dx + W] - z) / (math.hypot(dx, dy) * M))
        out += np.arctan(best)
    return out / n


STOPS = [0, .25, .5, .72, .88, 1]; COLORS = np.array([[22, 40, 38], [62, 88, 76], [128, 150, 122], [196, 207, 172], [236, 239, 218], [255, 254, 246]], float)


def block(args):
    z, bx, by = args; z = gaussian_filter(z, .75 / M)
    s = .5 * lit(z, 315, 42) + .2 * lit(z, 270, 42) + .2 * lit(z, 0, 42) + .1 * lit(z, 135, 60)
    q = gaussian_filter(zoom(s, .25, order=1), 45 / M / 4); wide = zoom(q, (s.shape[0] / q.shape[0], s.shape[1] / q.shape[1]), order=1)
    t = np.clip((s - .55 * (wide - .7) - .7) * 1.25 + .74 + .9 * np.clip((horizon(z, -1) - horizon(z, 1)) * 1.1, -.35, .35), 0, 1)[PAD:-PAD, PAD:-PAD]
    return bx, by, np.dstack([np.interp(t, STOPS, COLORS[:, i]) for i in range(3)]).round().astype('u1')


def main():
    rings = land(); xs, ys = zip(*sum(rings, [])); x0, x1, y0, y1 = int(min(xs) // T), int(max(xs) // T), int(min(ys) // T), int(max(ys) // T)
    nx, ny = x1 - x0 + 1, y1 - y0 + 1
    mask = Image.new('L', (nx * T // 4, ny * T // 4))
    for ring in rings: ImageDraw.Draw(mask).polygon([((x - x0 * T) / 4, (y - y0 * T) / 4) for x, y in ring], fill=255)
    mask = np.clip((gaussian_filter(np.asarray(mask, 'f4'), SOFT / M / 4 / 2) - 128) / 100, 0, 1)  # soft edge, inside the line
    need = {(x, y) for y in range(ny) for x in range(nx) if mask[y * T // 4:(y + 1) * T // 4, x * T // 4:(x + 1) * T // 4].max() > 0}
    R = reader(); A = np.zeros((ny * T, nx * T), 'f4'); get = {(x + a, y + b) for x, y in need for a in (-1, 0, 1) for b in (-1, 0, 1) if 0 <= x + a < nx and 0 <= y + b < ny}

    def one(t):
        d = R.get(Z, t[0] + x0, t[1] + y0)
        if d: a = np.asarray(Image.open(io.BytesIO(d)).convert('RGB')).astype('f4'); A[t[1] * T:t[1] * T + T, t[0] * T:t[0] * T + T] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    get = sorted(get); one(get[0])
    with ThreadPoolExecutor(32) as ex: list(ex.map(one, get))
    print(len(get), 'height tiles')
    full = np.zeros((ny * T, nx * T, 3), 'u1'); n = BLOCK * T
    jobs = [(bx, by) for by in range(0, ny * T, n) for bx in range(0, nx * T, n) if any((x, y) in need for x in range(bx // T, bx // T + BLOCK) for y in range(by // T, by // T + BLOCK))]
    cut = lambda bx, by: np.pad(A[max(0, by - PAD):by + n + PAD, max(0, bx - PAD):bx + n + PAD], ((max(0, PAD - by), max(0, by + n + PAD - ny * T)), (max(0, PAD - bx), max(0, bx + n + PAD - nx * T))), mode='edge')
    with ProcessPoolExecutor(os.cpu_count()) as ex:
        for bx, by, im in ex.map(block, ((cut(*j), *j) for j in jobs)): full[by:by + n, bx:bx + n] = im[:ny * T - by, :nx * T - bx]
    shutil.rmtree(OUT, ignore_errors=True); files = {}; img = Image.fromarray(full); al = Image.fromarray((mask * 255).astype('u1')).resize(img.size, Image.BILINEAR)
    ox, oy = x0, y0  # the first tile at the zoom in work
    for z in range(Z, LOW - 1, -1):
        if z < Z:  # half the size, after filling up to whole tiles of the next zoom
            l, t = ox % 2 * T, oy % 2 * T; w, h = (img.width + l + 2 * T - 1) // (2 * T) * 2 * T, (img.height + t + 2 * T - 1) // (2 * T) * 2 * T
            a, b = Image.new('RGB', (w, h), (196, 207, 172)), Image.new('L', (w, h)); a.paste(img, (l, t)); b.paste(al, (l, t)); img, al = a.reduce(2), b.reduce(2); ox //= 2; oy //= 2

        def write(xy):
            x, y = xy; b = (x * T, y * T, x * T + T, y * T + T); a = al.crop(b)
            if a.getextrema()[1] == 0: return
            i = img.crop(b); edge = a.getextrema()[0] < 255
            if edge: i.putalpha(a)
            f = f'{z}/{ox + x}/{oy + y}'; os.makedirs(OUT + os.path.dirname(f), exist_ok=True); i.save(OUT + f + '.webp', quality=52 if z == Z else 60, alpha_quality=70, method=4); return f, open(OUT + f + '.webp', 'rb').read()
        with ThreadPoolExecutor(os.cpu_count()) as ex: got = [g for g in ex.map(write, [(x, y) for y in range(img.height // T) for x in range(img.width // T)]) if g]
        files.update(got); print('zoom', z, len(got), 'tiles', sum(len(b) for _, b in got) // 1000, 'kB')
    lon = lambda x: x * T / SIZE * 360 - 180; lat = lambda y: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y * T / SIZE))))
    json.dump({'v': hashlib.sha256(b''.join(files[f] for f in sorted(files))).hexdigest()[:10], 'kb': sum(map(len, files.values())) // 1000, 'min': LOW, 'max': Z,
               'bounds': [round(v, 5) for v in (lon(x0), lat(y1 + 1), lon(x1 + 1), lat(y0))], 'tiles': sorted(files)}, open(ROOT + 'data/bare.json', 'w'), separators=(',', ':'))


if __name__ == '__main__': main()
