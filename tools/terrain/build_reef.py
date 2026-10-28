"""A reef's bathymetry from Sentinel-2 imagery (Copernicus Sentinel data, free and open; the L2A COGs on
AWS, Element84 earth-search), for the real coast's sea bed and the seabed the water's optics read.

Depth from the blue/green log ratio (Stumpf et al. 2003): over a bright and a dark bottom alike the ratio
rises with depth, as blue outlasts green down the water column. Fitted to Teahupo'o's known zones: its
reef flat ~1 m (ratio .985), the outer slope and the lagoon's basins ~20 m (1.18-1.23), the open ocean
past ~40 m (1.39). Breaking whitewater on the reef's rim reads as the rim (~1 m); land is left out (NIR).
The bottom's albedo comes back from the green it shows at that depth: dark coral, pale coral sand.
The median of a few clear scenes takes out the surf's foam and glints of any one day.

Off the reef's front the bubbles of the breakers read as shallows: there the floor follows the fore-reef's steep slope
down from the breaking edge instead (front_floor).

Writes public/assets/terrain/<id>/reef.png (RGB, row 0 = z0: R, G the height v = R*256 + G, metres =
v/65535 * (max - min) + min; B the bottom's coral share, 0 sand .. 255 coral) and reef.json (the
rectangle in the coast's frame, the cell, the height range, the source scenes), on the frame of
meta.json (build_coast.py). Usage:
  python tools/terrain/build_reef.py <id> <cache_dir>
"""
import sys, os, json, math
import numpy as np

# Per reef: Sentinel-2 L2A scenes (clear over the reef), the lat/lon box to read, the frame rectangle (x0 x1 z0 z1)
# and cell (m) to write, and which way the reef's front faces the sea (front_floor).
REEFS = {'teahupoo': dict(scenes=['S2B_5KRA_20250720_0_L2A', 'S2C_5KRA_20250814_0_L2A', 'S2B_5KRA_20250531_0_L2A'],
                          box=(-17.905, -17.825, -149.305, -149.220), rect=(-2600, 3400, -1000, 1800), cell=4,
                          # (Its front's outward normal in the frame: the rim runs at 303 degrees, 30 degrees off the frame's x.)
                          seaward=(.497, -.868),
                          # (The rim the game's waves break along, up the reef to its corner at the pass: real-coast.ts
                          # REAL_COASTS.teahupoo.reefRim.)
                          rim=[(-17.869629, -149.248409), (-17.866463, -149.252915)])}
# The log-ratio's fit: depth = D0 + SLOPE (ratio - R0), clamped; and the two-way attenuation of green (1/m) that
# brings the bottom's brightness back from what shows at the surface.
R0, D0, SLOPE, DMAX, K_GREEN = .985, 1., 98., 42., .14
# Off the reef's front: the fore-reef falls away this steeply (m down per m out) from its breaking edge, and the sea is
# at least this deep (m) right at the edge, down to FRONT_DEEP m. Seaward of the surf line the log ratio reads the breakers' foam and bubbles,
# not the bottom: it smeared the reef ~100 m out over water 40 m and more deep, where the photographs show the ocean
# dark blue right off the white line (the user, Oct 29 2026: waves "breaking where its 200m deep water").
FRONT_SLOPE, FRONT_EDGE, FRONT_DEEP = .75, 1.5, 120.
# (The front, from the sea: the surf's white line (foam in the scenes' median, or read as land: NIR-bright whitewater);
# where no surf breaks, a reef this shallow (m).)
FRONT_REEF = 1.2


def read_scene(item, cache, box):
    path = f'{cache}/{item}.npz'
    if not os.path.exists(path):
        import urllib.request, rasterio
        from rasterio.windows import from_bounds
        from rasterio.warp import transform
        d = json.load(urllib.request.urlopen(f'https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/{item}', timeout=60))
        la0, la1, lo0, lo1 = box;bands = {}
        for band in ['blue', 'green', 'red', 'nir']:
            with rasterio.open(d['assets'][band]['href']) as r:
                xs, ys = transform('EPSG:4326', r.crs, [lo0, lo1], [la0, la1])
                w = from_bounds(min(xs), min(ys), max(xs), max(ys), r.transform)
                bands[band] = r.read(1, window=w);tr = r.window_transform(w);crs = str(r.crs)
        os.makedirs(cache, exist_ok=True)
        np.savez_compressed(path, **bands, transform=np.array(tr)[:6], crs=crs)
    return np.load(path)


def blur(a, k):
    for _ in range(k): a = (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5
    return a


def masked_blur(a, mask, k):
    # (A blur of the cells in mask alone: the deep water's smoothing pulled the reef's shallows out over the drop-off.)
    m = mask.astype(np.float32);return blur(a * m, k) / np.maximum(blur(m, k), 1e-6)


def to_frame(F, lat, lon):
    # (meta.json's frame from lat/lon: the inverse of main's cell to lat/lon.)
    e = (np.asarray(lon) - F['lon0']) * 111320 * math.cos(math.radians(F['lat0']));n = (np.asarray(lat) - F['lat0']) * 111320
    u = e * F['c'][0] + n * F['c'][1];w = e * F['s'][0] + n * F['s'][1] - F['wc']
    return F['xp'] + u * math.cos(F['th']) - w * math.sin(F['th']), F['zp'] + u * math.sin(F['th']) + w * math.cos(F['th'])


def front_floor(h, surf, reef, X, Z, seaward, line=None):
    """The sea's floor off the reef's front, in the frame's grid (cells at X, Z): across the coast in strips 4 m wide
    square to `seaward` (the front's outward normal, in the frame), in each strip the surf's white line furthest out to
    sea; where no surf breaks, carried across a pass's mouth from the reef either side (the furthest out within 160 m
    along the coast), or with no surf within reach the reef cell furthest out; beyond it the fore-reef's slope. Along
    `line` (two frame points, the rim the game's waves break on: real-coast.ts reefRim), the front is that line itself,
    easing into the surf's over 150 m past either end: the foam of a big day's breakers spread up to 90 m out from it.
    Strips with no front within reach are left."""
    nx_, nz_ = seaward;out_s = X * nx_ + Z * nz_;along = -X * nz_ + Z * nx_
    a0 = along.min();k = np.floor((along - a0) / 4).astype(int);nk = k.max() + 1;span = int(160 / 4)
    def front(mask):
        f = np.full(nk, -np.inf);np.maximum.at(f, k[mask], out_s[mask])
        near = np.array([f[max(0, i - span):i + span + 1].max() for i in range(nk)])
        return np.where(np.isfinite(f), f, near)
    white, shallow = front(surf), front(reef);edge = np.where(np.isfinite(white), white, shallow);ruled = np.zeros(nk, bool)
    if line is not None:
        (xa, za), (xb, zb) = line;ta, tb = sorted([-xa * nz_ + za * nx_, -xb * nz_ + zb * nx_])
        sa, sb = (xa * nx_ + za * nz_, xb * nx_ + zb * nz_) if -xa * nz_ + za * nx_ <= -xb * nz_ + zb * nx_ else (xb * nx_ + zb * nz_, xa * nx_ + za * nz_)
        t = a0 + (np.arange(nk) + .5) * 4;rim = sa + (sb - sa) * (t - ta) / (tb - ta)
        w = np.clip(1 - np.maximum(ta - t, t - tb) / 150, 0, 1);w = w * w * (3 - 2 * w)
        with np.errstate(invalid='ignore'):edge = np.where(np.isfinite(edge), edge + (rim - edge) * w, np.where(w > 0, rim, -np.inf))
        ruled = w > 0
    # (Only the sea: land seaward of a found front stays land. Off the rim's own line nothing is land: whitewater read as
    # it there, NIR-bright.)
    edge = edge[k];out = out_s - edge;off = np.isfinite(edge) & (out > 0) & ((h < 0) | ruled[k])
    floor = -np.minimum(FRONT_DEEP, FRONT_EDGE + FRONT_SLOPE * np.where(off, out, 0))
    # (Eased in, so the strips leave no steps on the floor.)
    deeper = blur(np.where(off, np.minimum(h, floor) - h, 0.), 4)
    return np.where(off, h + deeper, h)


def main(bid, cache):
    from rasterio.warp import transform
    from affine import Affine
    from PIL import Image
    R = REEFS[bid];out = f'public/assets/terrain/{bid}'
    meta = json.load(open(f'{out}/meta.json'));F = meta['frame']
    scenes = [read_scene(s, cache, R['box']) for s in R['scenes']]
    tr = Affine(*scenes[0]['transform']);crs = str(scenes[0]['crs'])
    band = {k: np.median(np.stack([s[k].astype(np.float32) for s in scenes]), 0) for k in ['blue', 'green', 'red', 'nir']}
    B, G, Rd, N = (np.maximum(band[k], 2.) for k in ['blue', 'green', 'red', 'nir'])
    foam = (B > 1800) & (G > 1600)
    land = (N > 900) & (N > 1.4 * G) & ~foam
    ratio = np.log(B) / np.log(G)
    depth = np.clip(D0 + SLOPE * (ratio - R0), .3, DMAX)
    depth = np.where(foam, 1., depth)
    # (Glints and swell on the deep water: smoothed hard where it's deep, the shallows kept sharp.)
    deep = masked_blur(depth, depth > 12, 6);depth = np.where(depth > 12, deep, depth)
    depth = blur(depth, 1)
    # The bottom's brightness at the surface, brought back up through the water: dark coral, pale coral sand.
    bottom = G * np.exp(K_GREEN * np.minimum(depth, 10))
    coral = np.clip((1700 - bottom) / 1100, 0, 1)
    # (Under the whitewater the rim itself: dark coral and coralline rock, as behind the wave in photographs.)
    coral = np.where(foam, .85, coral)
    # The frame's grid (x down the line, z shoreward), each cell's lat/lon, then the scene's pixel.
    x0, x1, z0, z1 = R['rect'];cell = R['cell']
    xs = np.arange(x0, x1 + 1, cell, dtype=np.float64);zs = np.arange(z0, z1 + 1, cell, dtype=np.float64);X, Z = np.meshgrid(xs, zs)
    dx, dz = X - F['xp'], Z - F['zp'];u = dx * math.cos(F['th']) + dz * math.sin(F['th']);w = -dx * math.sin(F['th']) + dz * math.cos(F['th']) + F['wc']
    e = u * F['c'][0] + w * F['s'][0];n = u * F['c'][1] + w * F['s'][1]
    lat = F['lat0'] + n / 111320;lon = F['lon0'] + e / (111320 * math.cos(math.radians(F['lat0'])))
    ex, ny = transform('EPSG:4326', crs, lon.ravel(), lat.ravel());ex = np.array(ex).reshape(X.shape);ny = np.array(ny).reshape(X.shape)
    inv = ~tr;col = inv.a * ex + inv.b * ny + inv.c;row = inv.d * ex + inv.e * ny + inv.f

    def sample(a):
        c = np.clip(col - .5, 0, a.shape[1] - 1.001);r = np.clip(row - .5, 0, a.shape[0] - 1.001)
        i = np.floor(r).astype(int);j = np.floor(c).astype(int);fy = r - i;fx = c - j
        return a[i, j] * (1 - fx) * (1 - fy) + a[i, j + 1] * fx * (1 - fy) + a[i + 1, j] * (1 - fx) * fy + a[i + 1, j + 1] * fx * fy
    h = -sample(depth);k = sample(coral);dry = sample(land.astype(np.float32)) > .5
    # (Land: left at 1 m for the coast's builder to replace with the elevation data.)
    h = np.where(dry, 1., h)
    # The fore-reef: off the breaking edge the floor drops away steeply (front_floor).
    surf = dry | (sample(foam.astype(np.float32)) > .3)
    rim = R.get('rim');line = [to_frame(F, *p) for p in rim] if rim else None
    h = front_floor(h, surf, surf | (h > -FRONT_REEF), X, Z, R['seaward'], line)
    lo, hi = float(h.min()), float(h.max());q = np.round((h - lo) / (hi - lo) * 65535).astype(np.uint16)
    Image.fromarray(np.stack([q >> 8, q & 255, np.round(k * 255).astype(np.uint16)], -1).astype(np.uint8)).save(f'{out}/reef.png')
    json.dump({'x0': x0, 'x1': x1, 'z0': z0, 'z1': z1, 'step': cell, 'nx': len(xs), 'nz': len(zs), 'min': lo, 'max': hi,
               'source': 'Sentinel-2 L2A (Copernicus Sentinel data, ESA), blue/green log-ratio depth', 'scenes': R['scenes']},
              open(f'{out}/reef.json', 'w'), indent=1)
    print(f'{bid}: reef {len(xs)}x{len(zs)} cells of {cell} m, heights {lo:.1f}..{hi:.1f} m')


if __name__ == '__main__': main(*sys.argv[1:3])
