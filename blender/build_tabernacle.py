"""
Builds the Tabernacle of Moses in Blender and exports it for the website
(public/models/tabernacle.glb + components/three/temple/tabernacleLayout.json).

Run:  python blender/build_tabernacle.py        (with the `bpy` package installed)
  or: blender --background --python blender/build_tabernacle.py

Units: 1 Blender unit = 1 cubit (about 45 cm; the exact length of the cubit is uncertain).
X = east (+) / west (−): the entrance faces east. Y = north (+). Z = height.

What follows the text, and what does not
----------------------------------------
From Scripture (Exodus 25–27, 30, 36–40; Leviticus 24:6):
  * the court: 100 × 50 cubits, linen hangings 5 cubits high; 20 pillars on the south and
    north, 10 on the west; on the east 15 cubits of hangings with 3 pillars on each side of a
    gate of 20 cubits with 4 pillars; sockets of bronze, hooks and fillets of silver (27:9–18).
  * boards of acacia overlaid with gold, 10 × 1.5 cubits: 20 on the south, 20 on the north,
    6 on the west and 2 for the corners; two silver sockets under every board; five bars a
    side, the middle bar reaching from end to end (26:15–29).
  * ten curtains of fine twined linen, blue, purple and scarlet with cherubim, 28 × 4, joined
    five and five with 50 gold clasps; eleven of goats' hair, 30 × 4, the sixth doubled at the
    front; a covering of rams' skins dyed red and one of tachash skins above (26:1–14).
  * the veil on four pillars (gold, silver sockets), hung under the clasps; the screen of the
    door on five pillars (gold, bronze sockets) (26:31–37).
  * the ark 2.5 × 1.5 × 1.5, the mercy seat 2.5 × 1.5 with two cherubim of beaten gold facing
    one another, wings spread upward (25:10–22); the table 2 × 1 × 1.5 (25:23–30) with twelve
    loaves in two rows (Lev 24:5–6); the lampstand of one talent of pure gold, three branches
    out of each side, seven lamps (25:31–40); the altar of incense 1 × 1 × 2 (30:1–6); the
    altar of burnt offering 5 × 5 × 3, hollow, with horns and a bronze grating (27:1–8); the
    bronze laver between the tent and the altar (30:18).
  * table on the north side, lampstand on the south (26:35).
Not in the text (reconstruction):
  * the inner width of 10 cubits and so the most holy place of 10 × 10 × 10: inferred from
    the boards and from the veil hanging under the clasps.
  * the thickness of the boards, the spacing of the bars, the shape of sockets and pillars.
  * where the tent stands in the court, and exactly where each vessel stands.
  * the form of the cherubim, the height and the curve of the lampstand's branches, the size
    and shape of the laver, the shape of the loaves, the pattern of the woven work.
  * the material of the court pillars (acacia is assumed), the size of the two skin coverings.
  * tachash: the meaning of the word is uncertain (KJV "badgers' skins").
"""
import json
import math
import os
import sys

import bpy  # noqa: I001
import bmesh
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from build_ark import Builder, fbm_tile, make_image, material, wood_images  # noqa: E402

OUT_GLB = os.path.join(ROOT, "public", "models", "tabernacle.glb")
OUT_JSON = os.path.join(ROOT, "components", "three", "temple", "tabernacleLayout.json")

# the court (Exod 27:18)
CL, CW, CH = 100.0, 50.0, 5.0
GATE = 20.0
# the tent (Exod 26)
TX0, TX1 = -40.0, -10.0  # west end, east end (entrance); position in the court is not in the text
TW = 10.0  # inner width (inferred)
TH = 10.0  # board height
BT = 0.5  # board thickness (not in the text)
VEIL_X = TX1 - 20.0  # under the clasps: 5 curtains × 4 cubits from the front (26:33)
ALTAR_X, LAVER_X = 25.0, 4.0


# ---------------------------------------------------------------- textures
def normal_from(hgt, k=1.5):
    dx = np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)
    dy = np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)
    n = np.dstack([-dx * k, -dy * k, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def metal_images(prefix, base, seed, hammer=0.6, size=512):
    """Beaten metal: soft hammer dimples, faint tarnish in the hollows."""
    dimple = fbm_tile(size, size, 2.2, seed)
    fine = fbm_tile(size, size, 1.0, seed + 1)
    tarnish = fbm_tile(size, size, 1.6, seed + 2)
    col = np.array(base, np.float32)[None, None, :] * (0.9 + 0.14 * tarnish)[..., None]
    rough = np.clip(0.22 + 0.14 * tarnish + 0.1 * fine, 0, 1)
    return (
        make_image(prefix + "_albedo", np.clip(col, 0, 1)),
        make_image(prefix + "_normal", normal_from(dimple * hammer + fine * 0.05, 2.0), True),
        make_image(prefix + "_rough", np.dstack([rough] * 3), True),
    )


def cloth_images(prefix, ground, seed, threads=96, motif=None, size=512, coarse=0.0):
    """Woven cloth: warp and weft threads; `motif(u, v)` returns (mask, rgb) layers woven in."""
    v = np.linspace(0, 1, size, endpoint=False)[:, None] * np.ones((1, size), np.float32)
    u = np.linspace(0, 1, size, endpoint=False)[None, :] * np.ones((size, 1), np.float32)
    warp = 0.5 + 0.5 * np.sin(u * threads * 2 * np.pi)
    weft = 0.5 + 0.5 * np.sin(v * threads * 2 * np.pi)
    weave = np.where((np.floor(u * threads) + np.floor(v * threads)) % 2 == 0, warp, weft)
    slub = fbm_tile(size, size, 1.2, seed, ax=0.2, ay=6.0) * 0.5 + fbm_tile(size, size, 1.2, seed + 1, ax=6.0, ay=0.2) * 0.5
    blot = fbm_tile(size, size, 1.8, seed + 2)
    col = np.ones((size, size, 3), np.float32) * np.array(ground, np.float32)
    if motif:
        for mask, rgb in motif(u, v):
            col = col * (1 - mask[..., None]) + np.array(rgb, np.float32) * mask[..., None]
    col *= (0.74 + 0.2 * weave + 0.16 * (slub - 0.5) + 0.12 * (blot - 0.5))[..., None]
    hgt = weave * 0.5 + slub * (0.5 + coarse)
    rough = np.clip(0.86 + 0.1 * slub, 0, 1)
    return (
        make_image(prefix + "_albedo", np.clip(col, 0, 1)),
        make_image(prefix + "_normal", normal_from(hgt, 1.2 + coarse * 2), True),
        make_image(prefix + "_rough", np.dstack([rough] * 3), True),
    )


# the three dyes named in the text (hues are a reconstruction: tekhelet, argaman, tola'at shani)
BLUE, PURPLE, SCARLET, LINEN = (0.035, 0.06, 0.3), (0.2, 0.03, 0.22), (0.5, 0.03, 0.04), (0.82, 0.78, 0.68)


def woven_motif(u, v):
    """Blue, purple and scarlet worked into linen: a lozenge diaper with borders (pattern not in the text)."""
    k = 12.0
    a = np.abs(((u + v) * k) % 1.0 - 0.5)
    b = np.abs(((u - v) * k) % 1.0 - 0.5)
    lattice = np.clip(1 - np.minimum(a, b) / 0.045, 0, 1)
    cell = (np.floor((u + v) * k) + np.floor((u - v) * k)) % 2
    dot = np.clip(1 - np.hypot(((u + v) * k) % 1.0 - 0.5, ((u - v) * k) % 1.0 - 0.5) / 0.16, 0, 1) ** 0.7
    edge = np.abs((v * 2) % 1.0 - 0.5)
    band = ((edge > 0.455) & (edge < 0.485)).astype(np.float32)
    return [
        (np.full_like(u, 0.94), BLUE),
        ((cell == 1).astype(np.float32) * 0.85, PURPLE),
        (dot * 0.9, SCARLET),
        (lattice * 0.45, LINEN),
        (band, SCARLET),
        ((edge >= 0.485).astype(np.float32) * 0.9, LINEN),
    ]


def leather_images(prefix, base, seed, size=512):
    pores = fbm_tile(size, size, 0.9, seed)
    blot = fbm_tile(size, size, 2.0, seed + 1)
    crease = np.abs(fbm_tile(size, size, 1.6, seed + 2) - 0.5) * 2
    col = np.array(base, np.float32)[None, None, :] * (0.6 + 0.6 * blot)[..., None] * (0.8 + 0.2 * crease)[..., None]
    rough = np.clip(0.6 + 0.3 * pores, 0, 1)
    return (
        make_image(prefix + "_albedo", np.clip(col, 0, 1)),
        make_image(prefix + "_normal", normal_from(pores * 0.3 - (1 - crease) ** 6 * 0.8, 2.0), True),
        make_image(prefix + "_rough", np.dstack([rough] * 3), True),
    )


def sand_images(seed, size=1024):
    ripple = fbm_tile(size, size, 1.4, seed, ax=0.25, ay=5.0)
    waves = 0.5 + 0.5 * np.sin((np.linspace(0, 1, size)[:, None] * 46 + ripple * 5) * 2 * np.pi)
    grain = fbm_tile(size, size, 0.4, seed + 1)
    blot = fbm_tile(size, size, 2.2, seed + 2)
    col = np.array((0.62, 0.48, 0.32), np.float32)[None, None, :] * (0.72 + 0.3 * blot + 0.1 * waves + 0.14 * (grain - 0.5))[..., None]
    return (
        make_image("sand_albedo", np.clip(col, 0, 1)),
        make_image("sand_normal", normal_from(waves * 0.6 + grain * 0.25, 1.6), True),
        make_image("sand_rough", np.dstack([np.clip(0.9 + 0.1 * grain, 0, 1)] * 3), True),
    )


# ---------------------------------------------------------------- geometry helpers
def grid(b, mat, pts, uvs):
    """A sheet through an (n, m) grid of points with matching (u, v) pairs."""
    bm = b.bm
    n, m = len(pts), len(pts[0])
    vs = [[bm.verts.new(pts[i][j]) for j in range(m)] for i in range(n)]
    mi = b.mats.index(mat)
    for i in range(n - 1):
        for j in range(m - 1):
            idx = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            try:
                f = bm.faces.new([vs[a][c] for a, c in idx])
            except ValueError:
                continue
            f.material_index = mi
            f.smooth = True
            for loop, (a, c) in zip(f.loops, idx):
                loop[b.uv].uv = uvs[a][c]


def tube(b, mat, path, r, segs=8, uvscale=2.0):
    """A round bar swept along a list of points; `r` may be one radius or one per point."""
    bm = b.bm
    path = [Vector(p) for p in path]
    rs = r if isinstance(r, (list, tuple)) else [r] * len(path)
    mi = b.mats.index(mat)
    rings = []
    up = Vector((0, 0, 1))
    dist = 0.0
    for i, p in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        side = t.cross(up)
        if side.length < 1e-4:
            side = t.cross(Vector((1, 0, 0)))
        side.normalize()
        nrm = side.cross(t).normalized()
        if i:
            dist += (p - path[i - 1]).length
        rings.append(([bm.verts.new(p + (side * math.cos(a) + nrm * math.sin(a)) * rs[i]) for a in [2 * math.pi * k / segs for k in range(segs)]], dist))
    for i in range(len(rings) - 1):
        for k in range(segs):
            (r0, d0), (r1, d1) = rings[i], rings[i + 1]
            f = bm.faces.new([r0[k], r0[(k + 1) % segs], r1[(k + 1) % segs], r1[k]])
            f.material_index = mi
            f.smooth = True
            for j, loop in enumerate(f.loops):
                kk = k + (1 if j in (1, 2) else 0)
                loop[b.uv].uv = (kk / segs, (d1 if j in (2, 3) else d0) / uvscale)
    for ring, _ in (rings[0], rings[-1]):
        try:
            f = bm.faces.new(ring)
            f.material_index = mi
        except ValueError:
            pass


def ball(b, mat, c, r, segs=10, squash=1.0):
    prof = [(max(math.sin(math.pi * i / 6) * r, 1e-3), -math.cos(math.pi * i / 6) * r * squash) for i in range(7)]
    b.lathe(mat, c[0], c[1], c[2], prof, segs=segs)


def pillar(b, wood, base, cap, x, y, h, r=0.22, base_s=0.7):
    """A pillar in its socket, with a fillet and capital of another metal."""
    b.box(base, x, y, 0.2, base_s, base_s, 0.4, uvscale=2.0)
    b.lathe(wood, x, y, 0.4, [(r, 0), (r, h - 0.75), (r * 0.9, h - 0.4)], segs=10, uvscale=2.0)
    b.lathe(cap, x, y, h - 0.75, [(r * 1.25, 0), (r * 1.25, 0.12), (r, 0.16), (r, 0.4), (r * 1.5, 0.55), (r * 1.5, 0.7), (0.02, 0.75)], segs=10)


def hanging(b, mat, p0, p1, z0, z1, folds=1.0, amp=0.12, seed=0.0, tile=4.0):
    """A cloth hung between two points: gathered at the top, falling in loose folds."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    ln = d.length
    nrm = Vector((-d.y, d.x, 0)).normalized()
    n = max(int(ln * 3), 6)
    m = 8
    pts, uvs = [], []
    for i in range(n + 1):
        s = i / n
        row, uvr = [], []
        for j in range(m + 1):
            t = j / m
            z = z1 + (z0 - z1) * t
            wav = math.sin(s * ln * folds * 2.2 + seed) * 0.6 + math.sin(s * ln * folds * 5.1 + seed * 1.7) * 0.4
            sag = -math.sin(s * math.pi) * 0.06 * (1 - t)
            p = p0 + d * s + nrm * (wav * amp * (0.25 + 0.75 * t))
            row.append((p.x, p.y, z + sag))
            uvr.append((s * ln / tile, (z1 - z) / tile))
        pts.append(row)
        uvs.append(uvr)
    grid(b, mat, pts, uvs)


def drape(b, mat, x0, x1, half_w, top, drop, back_drop, off, seed, tile=4.0, front_fold=0.0):
    """A covering laid over the frame: across the roof, down both sides and down the west end."""
    rng = np.random.default_rng(seed)
    hw, zt = half_w + off, top + off
    # cross-section from the south hem, over the roof, to the north hem
    prof = [(-hw, zt - drop)] + [(-hw, zt - drop * k) for k in (0.66, 0.33)] + [(-hw, zt - 0.15), (-hw + 0.2, zt)]
    prof += [(-hw + (2 * hw) * k, zt - 0.1 * math.sin(k * math.pi)) for k in (0.25, 0.5, 0.75)]
    prof += [(hw - 0.2, zt), (hw, zt - 0.15)] + [(hw, zt - drop * k) for k in (0.33, 0.66)] + [(hw, zt - drop)]
    arc = [0.0]
    for (a, c), (d, e) in zip(prof, prof[1:]):
        arc.append(arc[-1] + math.hypot(d - a, e - c))
    xs = list(np.linspace(x0 - off, x1 + front_fold, int((x1 - x0) / 1.5) + 2))
    pts, uvs = [], []
    for x in xs:
        row, uvr = [], []
        for (y, z), s in zip(prof, arc):
            side = abs(y) > hw - 0.25 and z < zt - 0.2
            bulge = (0.08 * math.sin(x * 1.3 + seed) + rng.uniform(-0.03, 0.03)) * (1.0 if side else 0.3)
            row.append((x, y + math.copysign(bulge, y) if side else y, z + (0 if side else bulge)))
            uvr.append((x / tile, s / tile))
        pts.append(row)
        uvs.append(uvr)
    grid(b, mat, pts, uvs)
    # the west end
    if back_drop > 0:
        ys = list(np.linspace(-hw, hw, 9))
        pts, uvs = [], []
        for k in range(6):
            t = k / 5
            row, uvr = [], []
            for y in ys:
                row.append((x0 - off - 0.05 * math.sin(y * 1.7 + seed) * t, y, zt - back_drop * t))
                uvr.append((y / tile, t * back_drop / tile))
            pts.append(row)
            uvs.append(uvr)
        grid(b, mat, pts, uvs)


def horned(b, mat, cx, cy, top, half, size):
    """The four horns at the corners of an altar."""
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = cx + sx * (half - size * 0.5), cy + sy * (half - size * 0.5)
            b.lathe(mat, x, y, top, [(size * 0.5, 0), (size * 0.42, size * 0.6), (size * 0.2, size * 1.3), (0.02, size * 1.6)], segs=8)


# ---------------------------------------------------------------- the model
def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    gold = material("Gold", metal_images("gold", (1.0, 0.74, 0.3), 3), rough=0.3, metal=1.0)
    gold_plain = material("GoldFine", metal_images("goldfine", (1.0, 0.76, 0.33), 5, hammer=0.25), rough=0.22, metal=1.0)
    silver = material("Silver", metal_images("silver", (0.86, 0.86, 0.84), 7, hammer=0.3), rough=0.32, metal=1.0)
    bronze = material("Bronze", metal_images("bronze", (0.72, 0.42, 0.18), 9), rough=0.4, metal=1.0)
    acacia = material("Acacia", wood_images("acacia", (0.5, 0.3, 0.15), (0.2, 0.1, 0.05), 11, boards=2, size=512, blotch=0.1), rough=0.6)
    linen = material("Linen", cloth_images("linen", LINEN, 13), rough=0.9)
    woven = material("Woven", cloth_images("woven", LINEN, 17, threads=128, motif=woven_motif, size=1024), rough=0.85)
    goat = material("GoatHair", cloth_images("goat", (0.07, 0.055, 0.045), 19, threads=40, coarse=0.8), rough=0.97)
    ram = material("RamSkin", leather_images("ram", (0.5, 0.07, 0.04), 23), rough=0.7)
    tachash = material("Tachash", leather_images("tachash", (0.3, 0.24, 0.19), 29), rough=0.75)
    sand = material("Sand", sand_images(31), rough=0.95)
    bread = material("Bread", color=(0.72, 0.5, 0.24), rough=0.9)
    flame = material("Flame", color=(1.0, 0.7, 0.4), emission=(1.0, 0.62, 0.28), strength=8.0)
    ember = material("Ember", color=(0.9, 0.3, 0.08), emission=(1.0, 0.3, 0.06), strength=5.0)
    water = material("Water", color=(0.05, 0.09, 0.1), rough=0.05, metal=0.6)

    # --- the ground -------------------------------------------------------
    b = Builder("Ground", [sand])
    n = 48
    rng = np.random.default_rng(1)
    dune = fbm_tile(n + 1, n + 1, 2.2, 41)
    pts, uvs = [], []
    for i in range(n + 1):
        row, uvr = [], []
        for j in range(n + 1):
            x, y = -600 + 1200 * i / n, -600 + 1200 * j / n
            far = max(0.0, (math.hypot(x, y * 1.4) - 90) / 500)
            row.append((x, y, -0.02 + far ** 1.5 * 60 * (dune[i][j] - 0.35) + rng.uniform(-0.02, 0.02) * far))
            uvr.append((x / 12, y / 12))
        pts.append(row)
        uvs.append(uvr)
    grid(b, sand, pts, uvs)
    b.finish()

    # --- the court (Exod 27:9–18) -------------------------------------------
    b = Builder("Court", [acacia, bronze, silver, linen])
    hx, hy = CL / 2, CW / 2
    posts = []
    south = [(-hx + 5 * i, -hy) for i in range(20)]  # 20 on the south
    north = [(hx - 5 * i, hy) for i in range(20)]  # 20 on the north
    west = [(-hx, hy - 5 * i) for i in range(10)]  # 10 on the west
    east_s = [(hx, -hy + 5 * i) for i in range(3)]  # 3 south of the gate
    gate = [(hx, -GATE / 2 + GATE / 4 * i + GATE / 8) for i in range(4)]  # 4 for the gate (spacing reconstructed)
    east_n = [(hx, hy - 5 * i) for i in range(3)]
    for x, y in south + north + west + east_s + east_n + gate:
        pillar(b, acacia, bronze, silver, x, y, CH + 0.4)
        posts.append((x, y))
    # hangings of fine twined linen, five cubits high
    runs = [((-hx, -hy), (hx, -hy)), ((hx, hy), (-hx, hy)), ((-hx, hy), (-hx, -hy)), ((hx, -hy), (hx, -GATE / 2)), ((hx, GATE / 2), (hx, hy))]
    for k, (p0, p1) in enumerate(runs):
        d = Vector((p1[0] - p0[0], p1[1] - p0[1], 0))
        steps = max(int(round(d.length / 5)), 1)
        for i in range(steps):
            a = Vector((p0[0], p0[1], 0)) + d * (i / steps)
            c = Vector((p0[0], p0[1], 0)) + d * ((i + 1) / steps)
            hanging(b, linen, a, c, 0.15, CH + 0.1, seed=k * 3.1 + i * 1.3, amp=0.1)
    # silver rods (fillets) along the top
    for p0, p1 in runs + [((hx, -GATE / 2), (hx, GATE / 2))]:
        tube(b, silver, [(p0[0], p0[1], CH + 0.18), (p1[0], p1[1], CH + 0.18)], 0.04, segs=6)
    b.finish()

    b = Builder("Gate", [woven])  # the screen of the gate: blue, purple, scarlet and linen, needlework (27:16)
    for i in range(4):
        hanging(b, woven, (hx, -GATE / 2 + GATE / 4 * i, 0), (hx, -GATE / 2 + GATE / 4 * (i + 1), 0), 0.15, CH + 0.1, seed=i * 2.3, amp=0.14)
    b.finish()

    # --- the frame: boards, sockets, bars (Exod 26:15–29) --------------------
    b = Builder("Frame", [gold, silver, gold_plain])
    yo = TW / 2 + BT / 2
    for side in (-1, 1):
        for i in range(20):
            x = TX0 + 0.75 + 1.5 * i
            b.box(gold, x, side * yo, TH / 2 + 0.25, 1.46, BT, TH - 0.5, uvscale=3.0)
            for s in (-0.38, 0.38):  # two sockets under one board (26:19)
                b.box(silver, x + s, side * yo, 0.25, 0.7, BT + 0.35, 0.5, uvscale=2.0)
        # five bars; the middle one from end to end (26:26–28)
        for k, z in enumerate((1.6, 3.4, 5.2, 7.0, 8.8)):
            y = side * (yo + BT / 2 + 0.12)
            if k == 2:
                tube(b, gold_plain, [(TX0 - 0.4, y, z), (TX1, y, z)], 0.12, segs=8)
            else:
                half = (TX1 - TX0) / 2
                a = TX0 - 0.4 if k % 2 == 0 else TX0 + half
                tube(b, gold_plain, [(a, y, z), (a + half + (0.4 if k % 2 == 0 else 0), y, z)], 0.1, segs=8)
            for i in range(0, 20, 2):  # gold rings for the bars
                b.box(gold_plain, TX0 + 0.75 + 1.5 * i, y, z, 0.12, 0.34, 0.34)
    for i in range(6):  # six boards on the west, and two for the corners (26:22–23)
        y = -4.5 + 1.5 * i + 0.75
        b.box(gold, TX0 - BT / 2, y, TH / 2 + 0.25, BT, 1.46, TH - 0.5, uvscale=3.0)
        for s in (-0.38, 0.38):
            b.box(silver, TX0 - BT / 2, y + s, 0.25, BT + 0.35, 0.7, 0.5, uvscale=2.0)
    for side in (-1, 1):
        b.box(gold, TX0 - BT / 2, side * (TW / 2 + 0.02), TH / 2 + 0.25, BT, 1.0 + BT, TH - 0.5, uvscale=3.0)
        b.box(silver, TX0 - BT / 2, side * (TW / 2), 0.25, BT + 0.35, 1.2, 0.5, uvscale=2.0)
    for k, z in enumerate((1.6, 3.4, 5.2, 7.0, 8.8)):
        tube(b, gold_plain, [(TX0 - BT - 0.24, -yo, z), (TX0 - BT - 0.24, yo, z)], 0.1, segs=8)
    b.finish()

    # --- pillars of the veil (4, silver sockets) and of the door (5, bronze sockets) ---
    b = Builder("Pillars", [gold, silver, bronze, gold_plain])
    veil_posts = [-TW / 2 + TW * (i + 0.5) / 4 for i in range(4)]
    door_posts = [-TW / 2 + 0.35 + (TW - 0.7) * i / 4 for i in range(5)]
    for y in veil_posts:
        pillar(b, gold, silver, gold_plain, VEIL_X, y, TH, r=0.3, base_s=0.9)
    for y in door_posts:
        pillar(b, gold, bronze, gold_plain, TX1 + 0.3, y, TH, r=0.3, base_s=0.9)
    tube(b, gold_plain, [(VEIL_X, -TW / 2, TH - 0.4), (VEIL_X, TW / 2, TH - 0.4)], 0.06, segs=6)
    tube(b, gold_plain, [(TX1 + 0.3, -TW / 2, TH - 0.4), (TX1 + 0.3, TW / 2, TH - 0.4)], 0.06, segs=6)
    b.finish()

    # --- the veil and the screen of the door (Exod 26:31–37) -----------------
    b = Builder("Veil", [woven])
    hanging(b, woven, (VEIL_X + 0.35, -TW / 2, 0), (VEIL_X + 0.35, TW / 2, 0), 0.05, TH - 0.4, folds=1.4, amp=0.16, seed=2.0, tile=5.0)
    b.finish()
    b = Builder("Screen", [woven])
    hanging(b, woven, (TX1 + 0.65, -TW / 2, 0), (TX1 + 0.65, TW / 2, 0), 0.05, TH - 0.4, folds=1.4, amp=0.16, seed=5.0, tile=5.0)
    b.finish()

    # --- the four coverings (Exod 26:1–14) -------------------------------------
    ow = TW / 2 + BT  # half the outer width of the frame
    covers = [
        # name, material, width across, length, extra over the front
        ("Cover_Linen", woven, 28.0, 40.0, 0.0, 0.32),
        ("Cover_Goat", goat, 30.0, 44.0, 0.6, 0.4),
        ("Cover_Ram", ram, 30.0, 42.0, 0.3, 0.48),
        ("Cover_Tachash", tachash, 30.0, 42.0, 0.3, 0.56),
    ]
    cover_info = {}
    for name, mat, width, length, fold, off in covers:
        drop = min((width - 2 * ow) / 2, TH + 0.2)
        back = min(length - (TX1 - TX0), TH + 0.2)
        b = Builder(name, [mat])
        drape(b, mat, TX0 - BT, TX1, ow, TH + 0.25, drop, back, off, seed=len(name), front_fold=fold)
        b.finish()
        cover_info[name] = dict(width=width, length=length, drop=round(drop, 2))

    # --- the ark of the testimony and the mercy seat (Exod 25:10–22) ------------
    ax, ay = TX0 + 5.0, 0.0  # the middle of the most holy place (placement not in the text)
    b = Builder("Ark", [gold, gold_plain])
    b.box(gold, ax, ay, 0.2 + 0.75, 1.5, 2.5, 1.5, uvscale=1.5)
    for z in (0.2 + 1.5 - 0.05,):  # the crown of gold round about
        for sy in (-1, 1):
            tube(b, gold_plain, [(ax - 0.8, ay + sy * 1.3, z), (ax + 0.8, ay + sy * 1.3, z)], 0.06, segs=6)
        for sx in (-1, 1):
            tube(b, gold_plain, [(ax + sx * 0.8, ay - 1.3, z), (ax + sx * 0.8, ay + 1.3, z)], 0.06, segs=6)
    for sx in (-1, 1):  # four feet with rings, and the staves through them
        for sy in (-1, 1):
            b.box(gold_plain, ax + sx * 0.68, ay + sy * 1.15, 0.1, 0.16, 0.16, 0.2)
            b.box(gold_plain, ax + sx * 0.82, ay + sy * 0.95, 1.0, 0.14, 0.22, 0.22)
        tube(b, gold, [(ax + sx * 0.82, ay - 2.4, 1.0), (ax + sx * 0.82, ay + 2.4, 1.0)], 0.07, segs=8)
    b.finish()

    b = Builder("MercySeat", [gold_plain])
    zt = 0.2 + 1.5
    b.box(gold_plain, ax, ay, zt + 0.06, 1.5, 2.5, 0.12, uvscale=1.5)
    for sy in (-1, 1):  # two cherubim, one at each end, facing one another (form not in the text)
        cy = ay + sy * 1.0
        b.lathe(gold_plain, ax, cy, zt + 0.12, [(0.26, 0), (0.3, 0.12), (0.2, 0.45), (0.15, 0.75), (0.17, 0.9), (0.06, 1.0)], segs=10)
        ball(b, gold_plain, (ax, cy - sy * 0.05, zt + 1.2), 0.13)
        for sx in (-1, 1):  # wings spread upward, covering the mercy seat
            pts, uvs = [], []
            for i in range(9):
                t = i / 8
                tip = Vector((ax + sx * (0.2 + 0.5 * math.sin(t * math.pi)), cy - sy * t * 0.98, zt + 0.95 + 0.85 * math.sin(t * math.pi * 0.62)))
                chord = 0.34 * (1 - 0.75 * t) + 0.05
                row, uvr = [], []
                for j in range(4):
                    s = j / 3
                    p = tip
                    row.append((p.x + sx * chord * s * 0.4, p.y, p.z - chord * s * (0.6 + 0.4 * t)))
                    uvr.append((t, s))
                pts.append(row)
                uvs.append(uvr)
            grid(b, gold_plain, pts, uvs)
    b.finish()

    # --- the table of showbread (Exod 25:23–30; Lev 24:5–6) -----------------
    tx, ty = VEIL_X + 9.0, 3.2  # on the north side (26:35)
    b = Builder("Table", [gold, gold_plain, bread])
    b.box(gold, tx, ty, 1.44, 2.0, 1.0, 0.12, uvscale=1.5)
    b.box(gold_plain, tx, ty, 1.3, 1.84, 0.84, 0.17)  # the border of a handbreadth
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.lathe(gold, tx + sx * 0.88, ty + sy * 0.4, 0.0, [(0.09, 0), (0.07, 0.15), (0.06, 1.1), (0.09, 1.22), (0.08, 1.4)], segs=8)
            b.box(gold_plain, tx + sx * 0.88, ty + sy * 0.52, 1.25, 0.18, 0.1, 0.18)
        tube(b, gold_plain, [(tx - 1.0, ty + sx * 0.5, 1.5), (tx + 1.0, ty + sx * 0.5, 1.5)], 0.035, segs=6)
    for sy in (-1, 1):
        tube(b, gold, [(tx - 1.9, ty + sy * 0.58, 1.25), (tx + 1.9, ty + sy * 0.58, 1.25)], 0.05, segs=8)
    for row in (-1, 1):  # twelve loaves, two rows, six in a row
        for k in range(6):
            b.lathe(bread, tx + row * 0.45, ty, 1.5 + k * 0.085, [(0.02, 0), (0.33, 0.01), (0.36, 0.04), (0.33, 0.075), (0.02, 0.085)], segs=12, squash=0.95)
    b.finish()

    # --- the lampstand (Exod 25:31–40) -----------------------------------------
    mx, my = VEIL_X + 9.0, -3.4  # on the south side (26:35)
    b = Builder("Lampstand", [gold_plain, flame])
    MH = 3.0  # height: not in the text
    b.lathe(gold_plain, mx, my, 0.0, [(0.55, 0), (0.55, 0.06), (0.4, 0.14), (0.16, 0.3), (0.09, 0.45), (0.07, 0.6)], segs=14)

    def cup(c, r=0.11):  # a cup like an almond blossom, with its knop and flower
        b.lathe(gold_plain, c[0], c[1], c[2], [(r * 0.5, -0.02), (r * 0.9, 0.03), (r * 0.55, 0.08), (r * 0.6, 0.11), (r, 0.19), (r * 1.15, 0.22)], segs=10)

    shaft = [(mx, my, 0.6 + (MH - 0.6) * k / 8) for k in range(9)]
    tube(b, gold_plain, shaft, 0.065, segs=8)
    for k in (2, 4, 6, 8):
        cup(shaft[k - 1] if k < 8 else (mx, my, MH - 0.22))
    lamps = [(mx, my, MH)]
    for i, zb in enumerate((1.0, 1.4, 1.8)):  # three branches out of each side (25:32)
        rad = 1.5 - i * 0.5
        for side in (-1, 1):
            path = []
            for k in range(13):
                a = math.pi / 2 * k / 12
                path.append((mx + side * rad * math.sin(a), my, zb + (MH - zb - 0.05) * (1 - math.cos(a))))
            tube(b, gold_plain, path, 0.05, segs=8)
            for k in (4, 8, 12):
                cup((path[k][0], path[k][1], path[k][2] - (0.2 if k == 12 else 0.1)), r=0.09)
            lamps.append((mx + side * rad, my, MH))
    for lx, ly, lz in lamps:  # seven lamps (25:37)
        b.lathe(gold_plain, lx, ly, lz, [(0.03, 0), (0.12, 0.02), (0.14, 0.07), (0.11, 0.1)], segs=10, squash=0.75)
        b.lathe(flame, lx, ly, lz + 0.1, [(0.01, 0), (0.035, 0.04), (0.02, 0.1), (0.004, 0.16)], segs=6)
    b.finish()

    # --- the altar of incense (Exod 30:1–6) -------------------------------------
    ix, iy = VEIL_X + 2.2, 0.0  # before the veil (30:6)
    b = Builder("IncenseAltar", [gold, gold_plain, ember])
    b.box(gold, ix, iy, 1.0, 1.0, 1.0, 2.0, uvscale=1.5)
    for sx in (-1, 1):
        tube(b, gold_plain, [(ix + sx * 0.52, iy - 0.52, 1.95), (ix + sx * 0.52, iy + 0.52, 1.95)], 0.045, segs=6)
        tube(b, gold_plain, [(ix - 0.52, iy + sx * 0.52, 1.95), (ix + 0.52, iy + sx * 0.52, 1.95)], 0.045, segs=6)
        b.box(gold_plain, ix, iy + sx * 0.56, 1.7, 0.2, 0.1, 0.2)
    horned(b, gold_plain, ix, iy, 2.0, 0.5, 0.2)
    b.lathe(ember, ix, iy, 2.0, [(0.02, 0), (0.22, 0.02), (0.18, 0.06), (0.02, 0.08)], segs=10)
    b.finish()

    # --- the altar of burnt offering (Exod 27:1–8) -------------------------------
    b = Builder("BronzeAltar", [bronze, ember])
    t = 0.2
    for sx, sy, w, d in ((1, 0, t, 5.0), (-1, 0, t, 5.0), (0, 1, 5.0, t), (0, -1, 5.0, t)):  # hollow with boards (27:8)
        b.box(bronze, ALTAR_X + sx * (2.5 - t / 2), sy * (2.5 - t / 2), 1.5, w, d, 3.0, uvscale=2.5)
    horned(b, bronze, ALTAR_X, 0.0, 3.0, 2.5, 0.55)
    for k in range(11):  # the grating of network of bronze, under the ledge, midway (27:4–5)
        o = -2.3 + 4.6 * k / 10
        tube(b, bronze, [(ALTAR_X + o, -2.3, 1.5), (ALTAR_X + o, 2.3, 1.5)], 0.035, segs=5)
        tube(b, bronze, [(ALTAR_X - 2.3, o, 1.5), (ALTAR_X + 2.3, o, 1.5)], 0.035, segs=5)
    for sy in (-1, 1):  # the ledge round about, rings and staves
        b.box(bronze, ALTAR_X, sy * 2.6, 1.5, 5.4, 0.2, 0.14, uvscale=2.5)
        b.box(bronze, ALTAR_X + sy * 2.6, 0.0, 1.5, 0.2, 5.4, 0.14, uvscale=2.5)
        tube(b, bronze, [(ALTAR_X - 4.2, sy * 2.85, 1.5), (ALTAR_X + 4.2, sy * 2.85, 1.5)], 0.09, segs=8)
        for sx in (-1, 1):
            b.box(bronze, ALTAR_X + sx * 2.0, sy * 2.85, 1.5, 0.14, 0.3, 0.3)
    rng = np.random.default_rng(5)
    for _ in range(40):  # wood and coals on the grate
        a = rng.uniform(0, math.pi)
        px, py = ALTAR_X + rng.uniform(-1.9, 1.9), rng.uniform(-1.9, 1.9)
        ln = rng.uniform(0.5, 1.2)
        tube(b, ember, [(px - math.cos(a) * ln, py - math.sin(a) * ln, 1.62 + rng.uniform(0, 0.5)), (px + math.cos(a) * ln, py + math.sin(a) * ln, 1.62 + rng.uniform(0, 0.5))], rng.uniform(0.07, 0.13), segs=5)
    b.finish()

    # --- the laver (Exod 30:17–21) ---------------------------------------------
    b = Builder("Laver", [bronze, water])
    b.lathe(bronze, LAVER_X, 0.0, 0.0, [(0.9, 0), (0.9, 0.1), (0.5, 0.25), (0.28, 0.5), (0.25, 1.1), (0.5, 1.3), (1.25, 1.75), (1.4, 2.1), (1.45, 2.15), (1.3, 2.1), (1.15, 1.85), (0.02, 1.5)], segs=24, uvscale=2.0)
    b.lathe(water, LAVER_X, 0.0, 2.02, [(0.01, 0), (1.27, 0.0)], segs=24)
    b.finish()

    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_image_format="WEBP",
        export_image_quality=82,
        export_apply=True,
        export_yup=True,
    )
    from quantize_glb import main as quantize

    quantize(OUT_GLB)
    layout = dict(
        units="cubit",
        court=dict(length=CL, width=CW, height=CH, gate=GATE),
        tent=dict(x0=TX0, x1=TX1, width=TW, height=TH, board=BT, veil=VEIL_X),
        covers=cover_info,
        ark=[ax, ay, 0.2], table=[tx, ty, 1.5], lampstand=[mx, my, MH], incense=[ix, iy, 2.0],
        altar=[ALTAR_X, 0.0, 3.0], laver=[LAVER_X, 0.0, 2.1],
        lamps=[[round(c, 3) for c in p] for p in lamps],
        note="Blender Z-up coordinates (x east, y north, z height). The glb is Y-up: (x, z, -y).",
    )
    with open(OUT_JSON, "w") as f:
        json.dump(layout, f, separators=(",", ":"))
    tris = sum(len(o.data.polygons) * 2 for o in bpy.data.objects if o.type == "MESH")
    print(f"exported {OUT_GLB} ({os.path.getsize(OUT_GLB) / 1e6:.2f} MB), ~{tris} tris")


if __name__ == "__main__":
    build()
