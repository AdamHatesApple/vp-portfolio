"""
Builds Noah's Ark in Blender and exports it for the website (public/models/ark.glb).

Run:  blender --background --python blender/build_ark.py -- --bake
  or: python blender/build_ark.py --bake   (with the `bpy` package installed)
Without --bake only the model is rebuilt; the lightmaps in public/models/lightmaps stay.

Units: 1 Blender unit = 1 cubit (about 45 cm). X = length (bow at +X), Y = width, Z = height.

What follows the text, and what does not
----------------------------------------
From Scripture (Genesis 6:14–16, 7:16, 8:6, 8:13):
  * 300 × 50 × 30 cubits (Hebrew tēvāh: a "chest" or vessel; the text gives no hull shape).
  * "rooms" (qinnim, literally "nests") inside.
  * pitch (kopher) inside and outside.
  * lower, second and third levels.
  * an opening (petach) in the side; the LORD shut Noah in.
  * a window (challon) that Noah opened; a covering (mikseh) he removed.
  * the tsohar "finished to a cubit above": meaning uncertain.
Reconstruction, after the Ark Encounter (Answers in Genesis, Williamstown KY), not in the text:
  * a ship-like hull: tapered, raked bow with rising sheer, narrower stern.
  * the skeg under the stern. (The Ark Encounter's tall bow fin was left out at Adam's request.)
  * the tsohar as a skylight running along the roof, one cubit high.
  * the roof shape, plank sizes, frames, the aisle and stall layout, the door's deck and
    position, the hatch position, the stores and the ramps.
"""
import json
import math
import os
import random
import sys

import bpy  # noqa: I001  (bpy must be imported before bmesh/mathutils)
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT_GLB = os.path.join(ROOT, "public", "models", "ark.glb")
OUT_JSON = os.path.join(ROOT, "components", "three", "journey", "arkLayout.json")

L, B, H = 300.0, 50.0, 30.0
HY = B / 2
T = 0.5  # plank / board thickness
DECKS = [0.0, 10.0, 20.0]  # floor levels (top of floor boards)
WALL_TOP = H  # eaves
WATERLINE = 13.0
# hull shape (reconstruction after the Ark Encounter)
XB = 96.0  # the bow begins to narrow here
XS = -114.0  # the stern begins to narrow here
BOW_RAKE = 0.38  # the stem leans forward this much per cubit of height
STERN_W = 0.32  # stern half-width as a share of the beam
# roof and skylight (tsohar read as a skylight one cubit high)
ROOF_RISE = 4.0  # eaves to the skylight
SKY_C = 6.0  # skylight half-width
SKY_H = 1.0  # "finished to a cubit above"
CAP_RISE = 1.4
DOOR = dict(x0=-96.0, x1=-84.0, z0=DECKS[2], z1=DECKS[2] + 8.0)  # side opening, top level (reconstruction)
HATCH = dict(x0=-6.0, x1=6.0, y0=SKY_C, y1=SKY_C + 6.0)  # window in the roof (reconstruction)
AISLE = 8.0
LAMP_H = 4.2  # flame height above the floor
# small clay oil lamps on brackets on the aisle posts, alternating sides (illustrative: the text mentions none)
LAMPS = [(float(x), float((1 if i % 2 else -1) * (8.0 / 2 - 0.85)), (DECKS[d] + (0.5 if d == 0 else 0.0)) + LAMP_H)
         for d in range(3) for i, x in enumerate(range(-105, 90, 30))]
BULKHEADS = (112.0, -124.0)  # solid frames closing the narrow bow and stern
STALL = 15.0
STALL_X0, STALL_X1 = -105.0, 90.0  # stalls stand in the straight part of the hull

rnd = random.Random(31)


# ---------------------------------------------------------------- hull shape
def _bow_t(x, z):
    return (x - BOW_RAKE * (z - H) - XB) / (L / 2 - XB)


def half_w(x, z):
    """Half the hull's width at (x, z), outside of the planking."""
    if x > XB - 30:
        t = _bow_t(x, z)
        if t > 0:
            if t >= 1:
                return 0.0
            return HY * math.cos(t * math.pi / 2) ** 0.7
    if x < XS:
        t = min((XS - x) / (XS + L / 2), 1.0)
        return HY * (1 - (1 - STERN_W) * t ** 1.5)
    return HY


def keel(x):
    if x > XB:
        t = (x - XB) / (L / 2 - XB)
        return 15.0 * t ** 2.3
    if x < XS:
        t = (XS - x) / (XS + L / 2)
        return 4.0 * t ** 2
    return 0.0


def top(x):
    """Height of the eaves (the sheer line rises toward the bow)."""
    if x > XB:
        t = (x - XB) / (L / 2 - XB)
        return H + 7.0 * t ** 2
    if x < XS:
        t = (XS - x) / (XS + L / 2)
        return H + 1.2 * t ** 2
    return H


def roof_profile(x, y):
    """Height of the main roof at (x, |y|) between the eaves and the skylight."""
    w = max(half_w(x, top(x)), 0.01)
    c = min(SKY_C, w * 0.24)
    s = min(max((w - abs(y)) / max(w - c, 0.01), 0.0), 1.0)
    return top(x) + ROOF_RISE * (w / HY) ** 0.5 * s


def sky_gap(x):
    """The skylight is open in the straight part of the hull and closes toward the ends."""
    return SKY_H * min(max((x - XS - 4) / 10, 0), 1) * min(max((XB - 6 - x) / 10, 0), 1)


# ---------------------------------------------------------------- textures
def fbm_tile(h, w, beta, seed, ax=1.0, ay=1.0):
    """Tileable fractal noise (1/f^beta) by spectral synthesis; ax/ay stretch it."""
    rng = np.random.default_rng(seed)
    F = np.fft.fft2(rng.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None] * h
    fx = np.fft.fftfreq(w)[None, :] * w
    f = np.sqrt((fx * ax) ** 2 + (fy * ay) ** 2)
    f[0, 0] = 1
    F /= f ** beta
    F[0, 0] = 0
    out = np.real(np.fft.ifft2(F)).astype(np.float32)
    out -= out.min()
    return out / out.max()


def make_image(name, rgb, non_color=False):
    h, w, _ = rgb.shape
    img = bpy.data.images.new(name, w, h, alpha=False)
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :3] = rgb
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    img.pack()
    return img


def wood_images(prefix, base, dark, seed, boards=8, weather=0.0, size=1024, joints=True, blotch=0.25):
    """Planks: grain along u, `boards` boards stacked in v, butt joints, knots, wear and stains."""
    w = h = size
    rng = np.random.default_rng(seed)
    v = np.linspace(0, 1, h, endpoint=False)[:, None] * np.ones((1, w), np.float32)
    u = np.linspace(0, 1, w, endpoint=False)[None, :] * np.ones((h, 1), np.float32)
    board = np.floor(v * boards).astype(int) % boards
    vb = (v * boards) % 1.0  # position across the board
    # butt joints: each board is cut once or twice along u, at random places
    seg_id = np.zeros((h, w), np.int32)
    joint = np.zeros((h, w), np.float32)
    for b in range(boards):
        cuts = np.sort(rng.uniform(0, 1, rng.integers(1, 3)))
        rows = board == b
        uu = u[rows]
        seg = np.searchsorted(cuts, uu)
        seg_id[rows] = b * 4 + (seg % len(cuts))
        d = np.min(np.abs(((uu[:, None] - cuts[None, :]) + 0.5) % 1.0 - 0.5), axis=1)
        joint[rows] = (d < 1.6 / w).astype(np.float32) if joints else 0.0
    tone = rng.uniform(0.72, 1.18, boards * 4)[seg_id]
    hue = rng.uniform(-0.05, 0.05, boards * 4)[seg_id]
    # growth rings: long, gently wavy lines along u; fibres: fine streaks
    warp = fbm_tile(h, w, 1.8, seed, ax=10.0, ay=1.0)
    fine = fbm_tile(h, w, 0.8, seed + 1, ax=24.0, ay=0.6)
    ring_f = rng.uniform(4, 9, boards * 4)[seg_id]
    ph = rng.uniform(0, 1, boards * 4)[seg_id]
    ring = ((vb + warp * 0.9 + ph) * ring_f) % 1.0
    rings = np.exp(-((ring - 0.5) / 0.12) ** 2)  # dark latewood lines
    # knots
    knots = np.zeros((h, w), np.float32)
    for _ in range(boards * 2):
        kx, ky = rng.uniform(0, 1), (rng.integers(0, boards) + rng.uniform(0.25, 0.75)) / boards
        dx = (((u - kx) + 0.5) % 1.0 - 0.5) * 3.0
        dy = (((v - ky) + 0.5) % 1.0 - 0.5) * boards * 0.9
        r = np.sqrt(dx * dx + dy * dy) * rng.uniform(18, 34)
        knots = np.maximum(knots, np.exp(-r * r) * (0.6 + 0.4 * np.cos(r * 9)))
    t = np.clip(0.75 - 0.42 * rings + 0.22 * (fine - 0.5), 0, 1) * (1 - 0.6 * knots)
    base, dark = np.array(base, np.float32), np.array(dark, np.float32)
    col = dark[None, None, :] * (1 - t[..., None]) + base[None, None, :] * t[..., None]
    col *= tone[..., None]
    col[..., 0] *= 1 + hue
    col[..., 2] *= 1 - hue
    # wear: big soft blotches; weathering: vertical stains and grey bleaching
    blot = fbm_tile(h, w, 1.5, seed + 2)
    col *= (1.0 - blotch * 0.5 + blotch * blot)[..., None]
    if weather > 0:
        streak = fbm_tile(h, w, 0.9, seed + 3, ax=0.08, ay=14.0)
        col *= (1 - weather * 0.45 * np.clip(streak - 0.5, 0, 1) * 2.5)[..., None]
        grey = col.mean(axis=2, keepdims=True)
        col = col * (1 - weather * 0.2) + grey * weather * 0.2 * np.array([0.95, 1.0, 1.05])
    # board seams and edges darken
    edge = np.exp(-((np.minimum(vb, 1 - vb) * boards * h / boards) / 2.2) ** 2)
    col *= (1 - 0.6 * edge - 0.6 * joint)[..., None]
    col = np.clip(col, 0, 1)
    hgt = 0.25 * t + 0.08 * fine - 1.0 * edge - 1.0 * joint + 0.1 * blot
    dx = np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)
    dy = np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)
    n = np.dstack([-dx * 1.2, -dy * 1.2, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    rough = np.clip(0.62 + 0.3 * fine - 0.25 * knots + 0.1 * edge, 0, 1)
    return (
        make_image(prefix + "_albedo", col[::-1]),
        make_image(prefix + "_normal", (n * 0.5 + 0.5)[::-1], True),
        make_image(prefix + "_rough", np.dstack([rough] * 3)[::-1], True),
    )


def straw_images(seed):
    w = h = 512
    a = fbm_tile(h, w, 0.6, seed, ax=0.15, ay=4.0)
    b = fbm_tile(h, w, 0.6, seed + 1, ax=4.0, ay=0.15)
    c = fbm_tile(h, w, 1.8, seed + 2)
    t = np.maximum(a, b) ** 3
    col = np.array([0.18, 0.13, 0.06])[None, None, :] * (1 - t[..., None]) + np.array([0.62, 0.5, 0.26])[None, None, :] * t[..., None]
    col *= (0.7 + 0.5 * c)[..., None]
    hgt = t
    dx = np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)
    dy = np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)
    n = np.dstack([-dx * 2, -dy * 2, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return (
        make_image("straw_albedo", np.clip(col, 0, 1)[::-1]),
        make_image("straw_normal", (n * 0.5 + 0.5)[::-1], True),
        make_image("straw_rough", np.dstack([np.full((h, w), 0.92, np.float32)] * 3), True),
    )


def pitch_images(seed):
    """Pitch daubed over planks: dark, glossy where thick, dull where rubbed."""
    w = h = 512
    blot = fbm_tile(h, w, 2.0, seed)
    drip = fbm_tile(h, w, 1.3, seed + 1, ax=0.3, ay=6.0)
    v = np.linspace(0, 1, h, endpoint=False)[:, None] * np.ones((1, w))
    vb = (v * 4) % 1.0
    edge = np.exp(-((np.minimum(vb, 1 - vb) * h / 4) / 2.0) ** 2)
    t = 0.5 * blot + 0.5 * drip
    col = np.array([0.018, 0.014, 0.011])[None, None, :] * (0.7 + 0.9 * t[..., None])
    col += np.array([0.03, 0.017, 0.006])[None, None, :] * np.clip(t - 0.6, 0, 1)[..., None] * 3
    hgt = 0.4 * t - 0.6 * edge
    dx = np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)
    dy = np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)
    n = np.dstack([-dx * 1.5, -dy * 1.5, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    rough = np.clip(0.18 + 0.5 * (1 - blot) * 0.6 + 0.2 * edge, 0, 1)
    return (
        make_image("pitch_albedo", np.clip(col, 0, 1)[::-1]),
        make_image("pitch_normal", (n * 0.5 + 0.5)[::-1], True),
        make_image("pitch_rough", np.dstack([rough] * 3)[::-1], True),
    )


def material(name, imgs=None, color=(0.5, 0.4, 0.3), rough=0.6, metal=0.0, emission=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if imgs:
        alb, nrm, rgh = imgs
        ta = nt.nodes.new("ShaderNodeTexImage")
        ta.image = alb
        nt.links.new(ta.outputs["Color"], bsdf.inputs["Base Color"])
        tr = nt.nodes.new("ShaderNodeTexImage")
        tr.image = rgh
        nt.links.new(tr.outputs["Color"], bsdf.inputs["Roughness"])
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = nrm
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1)
        bsdf.inputs["Emission Strength"].default_value = strength
    return m


# ---------------------------------------------------------------- geometry builder
class Builder:
    """Collects geometry per material into one mesh, with UVs from world position."""

    def __init__(self, name, mats):
        self.name = name
        self.mats = mats
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new("UVMap")

    def box(self, mat, cx, cy, cz, sx, sy, sz, rx=0.0, ry=0.0, rz=0.0, uvscale=8.0, jitter=0.0):
        bm = self.bm
        hx, hy, hz = sx / 2, sy / 2, sz / 2
        corners = [(x, y, z) for x in (-hx, hx) for y in (-hy, hy) for z in (-hz, hz)]
        if jitter:  # hand-hewn: no two timbers quite square
            rx += rnd.uniform(-jitter, jitter)
            ry += rnd.uniform(-jitter, jitter)
            rz += rnd.uniform(-jitter, jitter)
        rot = Euler((rx, ry, rz)).to_matrix()
        verts = [bm.verts.new(rot @ Vector(c) + Vector((cx, cy, cz))) for c in corners]
        idx = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        mi = self.mats.index(mat)
        off = (rnd.random() * 3.0, rnd.random() * 3.0)
        for f in idx:
            face = bm.faces.new([verts[i] for i in f])
            face.material_index = mi
            face.normal_update()
            n = face.normal
            ax = max(range(3), key=lambda k: abs(n[k]))
            for loop in face.loops:
                p = loop.vert.co
                if ax == 0:
                    uv = (p.y / uvscale, p.z / uvscale)
                elif ax == 1:
                    uv = (p.x / uvscale, p.z / uvscale)
                else:
                    uv = (p.x / uvscale, p.y / uvscale)
                loop[self.uv].uv = (uv[0] + off[0], uv[1] + off[1])

    def slab(self, mat, outer, inner, uvfun):
        """Closed slab between two (n, m, 3) grids: outer skin, inner skin and the edges."""
        bm = self.bm
        n, m = len(outer), len(outer[0])
        vo = [[bm.verts.new(outer[i][j]) for j in range(m)] for i in range(n)]
        vi = [[bm.verts.new(inner[i][j]) for j in range(m)] for i in range(n)]
        mi = self.mats.index(mat)

        def face(vs):
            try:
                f = bm.faces.new(vs)
            except ValueError:
                return
            f.material_index = mi
            uvs = [uvfun(loop.vert.co) for loop in f.loops]
            # A face seen edge-on by uvfun (e.g. a hull end under a side mapping) gets a squashed UV,
            # and the normal map's tangent frame breaks into pixel blocks. Box-map those faces instead.
            cs = [loop.vert.co for loop in f.loops]
            a3 = f.calc_area() / 64.0
            a2 = 0.5 * abs(sum(uvs[k][0] * uvs[k - 1][1] - uvs[k - 1][0] * uvs[k][1] for k in range(len(uvs))))
            if a3 > 1e-9 and a2 < 0.3 * a3:
                f.normal_update()
                n = f.normal
                ax = max(range(3), key=lambda k: abs(n[k]))
                i, j = [(1, 2), (0, 2), (0, 1)][ax]
                uvs = [(c[i] / 8.0, c[j] / 8.0) for c in cs]
            for loop, uv in zip(f.loops, uvs):
                loop[self.uv].uv = uv

        for i in range(n - 1):
            for j in range(m - 1):
                face([vo[i][j], vo[i + 1][j], vo[i + 1][j + 1], vo[i][j + 1]])
                face([vi[i][j], vi[i][j + 1], vi[i + 1][j + 1], vi[i + 1][j]])
        for i in range(n - 1):
            face([vo[i][0], vi[i][0], vi[i + 1][0], vo[i + 1][0]])
            face([vo[i][m - 1], vo[i + 1][m - 1], vi[i + 1][m - 1], vi[i][m - 1]])
        for j in range(m - 1):
            face([vo[0][j], vo[0][j + 1], vi[0][j + 1], vi[0][j]])
            face([vo[n - 1][j], vi[n - 1][j], vi[n - 1][j + 1], vo[n - 1][j + 1]])

    def prism(self, mat, poly, y0, y1, uvscale=8.0):
        """Polygon in the XZ plane, extruded from y0 to y1 (the bow fin, the skeg)."""
        bm = self.bm
        a = [bm.verts.new((x, y0, z)) for x, z in poly]
        b = [bm.verts.new((x, y1, z)) for x, z in poly]
        mi = self.mats.index(mat)
        faces = [bm.faces.new(a[::-1]), bm.faces.new(b)]
        k = len(poly)
        for i in range(k):
            faces.append(bm.faces.new([a[i], a[(i + 1) % k], b[(i + 1) % k], b[i]]))
        for f in faces:
            f.material_index = mi
            for loop in f.loops:
                p = loop.vert.co
                loop[self.uv].uv = (p.x / uvscale, p.z / uvscale)
        bmesh.ops.triangulate(bm, faces=faces[:2])

    def lathe(self, mat, cx, cy, cz, profile, segs=12, squash=1.0, uvscale=4.0, wobble=0.0):
        """Surface of revolution around Z from [(radius, height), ...], e.g. a jar or sack."""
        bm = self.bm
        rings = []
        ph = rnd.random() * 6.28
        for r, z in profile:
            ring = []
            for k in range(segs):
                a = 2 * math.pi * k / segs
                rr = r * (1 + wobble * math.sin(a * 3 + ph + z * 2.1))
                ring.append(bm.verts.new((cx + math.cos(a) * rr, cy + math.sin(a) * rr * squash, cz + z)))
            rings.append(ring)
        mi = self.mats.index(mat)
        for i in range(len(rings) - 1):
            for k in range(segs):
                q = [rings[i][k], rings[i][(k + 1) % segs], rings[i + 1][(k + 1) % segs], rings[i + 1][k]]
                f = bm.faces.new(q)
                f.material_index = mi
                f.smooth = True
                for j, loop in enumerate(f.loops):
                    kk = k + (1 if j in (1, 2) else 0)
                    zz = profile[i + (1 if j in (2, 3) else 0)][1]
                    loop[self.uv].uv = (kk / segs * 2.0, zz / uvscale)
        for ring in (rings[0], rings[-1]):
            if len(set(v.co.to_tuple(4) for v in ring)) > 2:
                f = bm.faces.new(ring)
                f.material_index = mi
                for loop in f.loops:
                    loop[self.uv].uv = (loop.vert.co.x / uvscale, loop.vert.co.y / uvscale)

    def finish(self, origin=(0, 0, 0)):
        me = bpy.data.meshes.new(self.name)
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=1e-5)
        bmesh.ops.dissolve_degenerate(self.bm, edges=self.bm.edges, dist=1e-5)
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.collection.objects.link(ob)
        if origin != (0, 0, 0):
            me.transform(Matrix.Translation([-c for c in origin]))
            ob.location = origin
        return ob


def xs_between(a, c, step):
    """Sample points from a to c, densely where the hull curves."""
    pts = [a]
    x = a
    while x < c - 1e-6:
        s = step if (XS + 2 < x < XB - 32) else (0.6 if x > L / 2 - 14 else 2.5)
        x = min(x + s, c)
        pts.append(x)
    return pts


def hull_side(b, side, mats, seed):
    """Strakes of one-cubit planks following the hull's curve, with staggered butt joints."""
    wood, pitch = mats
    r = random.Random(seed)
    zrow = 0.0
    row = 0
    while zrow < H + 7.0:
        z0, z1 = zrow, zrow + 1.0
        wale = row in (9, 19, 29)
        out = 0.06 * (row % 2) + (0.32 if wale else 0.0)
        thick = T + (0.3 if wale else 0.0)
        x = -L / 2 - r.uniform(0, 24)
        while x < L / 2 + 12:
            length = r.uniform(18, 30)
            a, c = max(x, -L / 2), min(x + length, L / 2 + 12)
            x += length
            if c - a < 0.4:
                continue
            spans = [(a, c)]
            if side == 1 and z1 > DOOR["z0"] and z0 < DOOR["z1"]:
                spans = [(s0, s1) for s0, s1 in [(a, min(c, DOOR["x0"])), (max(a, DOOR["x1"]), c)] if s1 - s0 > 0.3]
            for s0, s1 in spans:
                outer, inner, run = [], [], []
                for xx in xs_between(s0, s1, 6.0):
                    zb, zt = max(z0, keel(xx)), min(z1, top(xx))
                    if zt - zb < 0.05:
                        if run:
                            break
                        continue
                    wb, wt = half_w(xx, zb), half_w(xx, zt)
                    if min(wb, wt) < 0.35:
                        if run:
                            break
                        continue
                    ob = side * (wb + out)
                    ot = side * (wt + out)
                    ib = side * max(wb + out - thick, 0.05)
                    it = side * max(wt + out - thick, 0.05)
                    outer.append([(xx, ob, zb), (xx, ot, zt)])
                    inner.append([(xx, ib, zb), (xx, it, zt)])
                    run.append(xx)
                if len(outer) >= 2:
                    mat = pitch if z0 < WATERLINE else wood
                    b.slab(mat, outer, inner, lambda p: (p.x / 20.0, p.z / 8.0))
        zrow += 1.0
        row += 1


def roof_xs():
    xs = sorted(set([round(v, 3) for v in xs_between(-L / 2, L / 2 + 6, 4.0)] + [HATCH["x0"], HATCH["x1"]]))
    return [x for x in xs if half_w(x, top(x)) > 0.6]


def build_roof(b, wood):
    """Main roof: planked, from the eaves up to the skylight on both sides, with the hatch hole."""
    xs = roof_xs()
    fs = sorted(set(list(np.linspace(0, 1, 9)) + [(HY - HATCH["y1"]) / (HY - SKY_C)]))
    for side in (-1, 1):
        def pts(x, f, down):
            w = half_w(x, top(x)) + 1.0  # eaves overhang
            c = min(SKY_C, (w - 1.0) * 0.24)
            y = w - f * (w - c)
            z = roof_profile(x, min(y, w - 1.0)) - (0.3 if f == 0 else 0)
            if f == 0:
                z = top(x) - 0.4
            return (x, side * y, z + 0.35 - down)

        # continuous planked skins, split around the hatch so it can be left open
        ih0, ih1 = xs.index(HATCH["x0"]), xs.index(HATCH["x1"])
        jh = fs.index((HY - HATCH["y1"]) / (HY - SKY_C))
        pieces = [(0, ih0, 0, len(fs) - 1), (ih1, len(xs) - 1, 0, len(fs) - 1)]
        if side == 1:
            pieces.append((ih0, ih1, 0, jh))
        else:
            pieces.append((ih0, ih1, 0, len(fs) - 1))
        for i0, i1, j0, j1 in pieces:
            outer = [[pts(xs[i], fs[j], 0) for j in range(j0, j1 + 1)] for i in range(i0, i1 + 1)]
            inner = [[pts(xs[i], fs[j], 0.4) for j in range(j0, j1 + 1)] for i in range(i0, i1 + 1)]
            b.slab(wood, outer, inner, lambda p: (p.x / 8.0, (abs(p.y) + p.z * 0.2) / 8.0))
    # the cap over the skylight, one cubit above the main roof
    def cap(x, y, down):
        w = half_w(x, top(x))
        c = min(SKY_C, w * 0.24) + 1.0
        base = roof_profile(x, min(SKY_C, w * 0.24)) + sky_gap(x) + 0.35
        return (x, y * c, base + CAP_RISE * (w / HY) ** 0.5 * (1 - abs(y)) - down)

    ys = [-1, -0.5, 0, 0.5, 1]
    outer = [[cap(x, y, 0) for y in ys] for x in xs]
    inner = [[cap(x, y, 0.4) for y in ys] for x in xs]
    b.slab(wood, outer, inner, lambda p: (p.x / 8.0, abs(p.y) / 8.0))


def build(bake=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)

    wood = material("Wood", wood_images("wood", (0.5, 0.36, 0.22), (0.2, 0.12, 0.07), 3, weather=0.5, joints=False), rough=0.7)
    floor = material("Floor", wood_images("floor", (0.4, 0.28, 0.17), (0.13, 0.085, 0.05), 7, boards=8, blotch=0.1), rough=0.75)
    timber = material("Timber", wood_images("timber", (0.36, 0.25, 0.15), (0.1, 0.065, 0.04), 5, boards=2, size=512, blotch=0.08), rough=0.75)
    pitch = material("Pitch", pitch_images(9), color=(0.025, 0.02, 0.016), rough=0.22)
    pitch_in = material("PitchInside", wood_images("pitchin", (0.13, 0.08, 0.04), (0.035, 0.022, 0.012), 13, boards=8, size=512), rough=0.5)
    straw = material("Straw", straw_images(17), rough=0.9)
    clay = material("Clay", color=(0.3, 0.17, 0.1), rough=0.85)
    lamp = material("Lamp", color=(1.0, 0.7, 0.4), emission=(1.0, 0.62, 0.28), strength=8.0)
    sack = material("Sack", color=(0.42, 0.33, 0.21), rough=0.95)

    # --- Hull sides (split so the site can cut the near side away) ---------
    for name, side in (("Hull_Starboard", 1), ("Hull_Port", -1)):
        b = Builder(name, [wood, pitch, pitch_in])
        hull_side(b, side, (wood, pitch), 11 + side)
        # pitched lining inside (Gen 6:14 "within and without"): one continuous skin, no cracks
        xs_l = sorted(set(xs_between(-L / 2 + 0.6, L / 2 + 12, 6.0) + [DOOR["x0"], DOOR["x1"]]))
        xs_l = [x for x in xs_l if half_w(x, (keel(x) + top(x)) / 2) > 1.2]
        zs = np.linspace(0, 1, 9)
        outer, inner = [], []
        for x in xs_l:
            zk, zt_ = keel(x) + 0.05, top(x) - 0.05
            ro, ri = [], []
            for f in zs:
                z = zk + (zt_ - zk) * f
                w = max(half_w(x, z) - T - 0.02, 0.3)
                ro.append((x, side * w, z))
                ri.append((x, side * max(w - 0.08, 0.2), z))
            outer.append(ro)
            inner.append(ri)
        if side == 1:  # leave the doorway open
            cut = [i for i, x in enumerate(xs_l) if DOOR["x0"] - 0.01 <= x <= DOOR["x1"] + 0.01]
            segs = [(0, cut[0]), (cut[-1], len(xs_l) - 1)] if cut else [(0, len(xs_l) - 1)]
        else:
            segs = [(0, len(xs_l) - 1)]
        for i0, i1 in segs:
            b.slab(pitch_in, outer[i0:i1 + 1], inner[i0:i1 + 1], lambda p: (p.x / 16.0, p.z / 8.0))
        b.finish()

    # --- Bottom, stern transom, stem and skeg -------------------------------
    b = Builder("Hull_Ends", [wood, pitch, timber])
    xs = [x for x in xs_between(-L / 2, L / 2 + 10, 6.0) if half_w(x, keel(x)) > 0.4]
    outer, inner = [], []
    for x in xs:
        w = half_w(x, keel(x))
        outer.append([(x, -w, keel(x) - T), (x, 0, keel(x) - T), (x, w, keel(x) - T)])
        inner.append([(x, -w, keel(x)), (x, 0, keel(x)), (x, w, keel(x))])
    b.slab(pitch, outer, inner, lambda p: (p.x / 8.0, p.y / 8.0))
    # stern transom, planked, closing the hull and the roof's end
    xt = -L / 2
    zk, zt = keel(xt), top(xt)
    rows = []
    z = zk
    while z < zt - 1e-6:
        h = min(1.0, zt - z)
        w0, w1 = half_w(xt, z), half_w(xt, z + h)
        outer = [[(xt - 0.3, -w0, z), (xt - 0.3, -w1, z + h - 0.04)], [(xt - 0.3, w0, z), (xt - 0.3, w1, z + h - 0.04)]]
        inner = [[(xt + 0.3, -w0, z), (xt + 0.3, -w1, z + h - 0.04)], [(xt + 0.3, w0, z), (xt + 0.3, w1, z + h - 0.04)]]
        b.slab(pitch if z < WATERLINE else wood, outer, inner, lambda p: (p.y / 8.0, p.z / 8.0))
        z += h
    gable = [(xt - 0.2, y * (half_w(xt, zt) + 1), roof_profile(xt, abs(y) * half_w(xt, zt)) + 0.2) for y in np.linspace(-1, 1, 9)]
    poly = [(p[1], p[2]) for p in gable]
    verts = [b.bm.verts.new((xt - 0.25, yy, zz)) for yy, zz in poly] + [b.bm.verts.new((xt - 0.25, poly[-1][0], zt)), b.bm.verts.new((xt - 0.25, poly[0][0], zt))]
    f = b.bm.faces.new(verts)
    f.material_index = 0
    for loop in f.loops:
        loop[b.uv].uv = (loop.vert.co.y / 8.0, loop.vert.co.z / 8.0)
    bmesh.ops.triangulate(b.bm, faces=[f])
    # stem: a heavy timber along the raked bow
    stem = []
    for zz in np.linspace(keel(L / 2 - 12), top(L / 2) + 0.5, 16):
        x = L / 2 + BOW_RAKE * (zz - H)
        stem.append((x, zz))
    sp = [(x - 4.0, z) for x, z in stem] + [(x + 0.9, z) for x, z in reversed(stem)]
    b.prism(timber, sp, -1.5, 1.5)
    # skeg under the stern
    sk = [(XS + 6, 0.0), (-L / 2 + 6, -3.5), (-L / 2 - 7, -3.5), (-L / 2 - 7, -1.0), (-L / 2, keel(-L / 2) + 0.5)]
    sk += [(x, keel(x) + 0.2) for x in np.linspace(-L / 2 + 4, XS + 4, 6)]
    b.prism(pitch, sk, -0.9, 0.9)
    b.finish()

    # --- Roof (the covering, Gen 8:13) with the skylight and the hatch hole ---
    b = Builder("Roof", [wood, timber])
    build_roof(b, wood)
    # rafters under the roof, every 6 cubits in the straight part
    slope = math.atan2(ROOF_RISE, HY - SKY_C)
    for x in np.arange(XS + 6, XB - 6, 6.0):
        for side in (-1, 1):
            mid = (HY + SKY_C) / 2
            b.box(timber, x, side * mid, roof_profile(x, mid) - 0.55, 0.7, HY - SKY_C + 0.5, 0.7, rx=-side * slope, jitter=0.01)
        b.box(timber, x, 0, roof_profile(x, SKY_C) + SKY_H + CAP_RISE * 0.6, 0.6, 2 * SKY_C + 1.5, 0.5)
    b.finish()

    # --- Skylight posts (the tsohar, read as a one-cubit opening along the roof) ---
    b = Builder("Light_Band", [timber, lamp])
    for x in np.arange(XS + 6, XB - 6, 4.0):
        g = sky_gap(x)
        if g < 0.3:
            continue
        for side in (-1, 1):
            zb = roof_profile(x, SKY_C) + 0.35
            b.box(timber, x, side * (SKY_C + 0.2), zb + g / 2, 0.45, 0.5, g + 0.1)
    b.finish()

    # --- Interior: floors, frames, stalls, stores -------------------------
    b = Builder("Interior", [timber, floor, pitch_in, straw, clay, sack, lamp])
    rooms = []
    for d, z in enumerate(DECKS):
        top_z = (DECKS[d + 1] - T - 1.0) if d < 2 else WALL_TOP
        flo = z + (0.5 if d == 0 else 0.0)
        # floor: planked slab as wide as the hull is at that height (boards come from the texture)
        fxs = [x for x in xs_between(-L / 2, L / 2 + 8, 10.0) if not (d == 0 and keel(x) > 0.05) and half_w(x, z) - T > 1.1]
        fz = z if d > 0 else z + 0.5
        outer = [[(x, -(half_w(x, z) - T - 0.1), fz), (x, half_w(x, z) - T - 0.1, fz)] for x in fxs]
        inner = [[(x, -(half_w(x, z) - T - 0.1), fz - T), (x, half_w(x, z) - T - 0.1, fz - T)] for x in fxs]
        b.slab(floor, outer, inner, lambda p: (p.x / 16.0, p.y / 8.0 + 0.37))
        if d > 0:
            for x in np.arange(-L / 2 + 5, L / 2 + 8, 5):
                w = half_w(x, z - 1) - T - 0.1
                if w > 1 and keel(x) < z - 2:
                    b.box(timber, x, 0, z - T - 0.5, 0.8, 2 * w, 1.0, jitter=0.004)
        # inner frames (ribs) against the walls, every 5 cubits, following the curve
        for x in np.arange(-L / 2 + 2.5, L / 2 + 8, 5):
            lo = max(flo, keel(x) + 0.2)
            hi = min(top_z, top(x) - 0.2)
            if hi - lo < 1.5:
                continue
            for side in (-1, 1):
                wl, wh = half_w(x, lo) - T - 0.4, half_w(x, hi) - T - 0.4
                if min(wl, wh) < 1.5:
                    continue
                ang = math.atan2(wh - wl, hi - lo)
                b.box(timber, x, side * (wl + wh) / 2, (lo + hi) / 2, 0.7, 0.8, math.hypot(hi - lo, wh - wl), rx=-side * ang, jitter=0.006)
        # aisle posts; on the top level they carry a tie beam that rests on the roof's inner
        # edge beside the skylight, so the posts reach the roof instead of stopping at the eaves
        for x in np.arange(STALL_X0, STALL_X1 + 0.1, STALL):
            pt = top_z
            if d == 2:
                tie = roof_profile(x, SKY_C) - T - 0.4  # centre of a 0.8-cubit tie beam under the roof boards
                pt = tie - 0.4
                b.box(timber, x, 0, tie, 0.9, 2 * (SKY_C + 0.6), 0.8, jitter=0.004)
            for side in (-1, 1):
                b.box(timber, x, side * AISLE / 2, (flo + pt) / 2, 0.8, 0.8, pt - flo, jitter=0.006)
        wall_h = 4.5 if d < 2 else 3.5
        for x in np.arange(STALL_X0, STALL_X1 + 0.1, STALL):
            for side in (-1, 1):
                y0, y1 = side * AISLE / 2, side * (HY - T - 0.8)
                b.box(pitch_in, x, (y0 + y1) / 2, flo + wall_h / 2, 0.35, abs(y1 - y0), wall_h, jitter=0.004)
        for x in np.arange(STALL_X0, STALL_X1 - 0.1, STALL):
            for side in (-1, 1):
                x0, x1 = x + 0.2, x + STALL - 0.2
                gate = (x0 + x1) / 2
                for a, c in ((x0, gate - 1.5), (gate + 1.5, x1)):
                    for hz in (0.9, 1.8, 2.7, 3.6) if d < 2 else (0.9, 1.8, 2.7):
                        b.box(timber, (a + c) / 2, side * AISLE / 2, flo + hz, c - a, 0.3, 0.32, jitter=0.01)
                cy = side * (AISLE / 2 + (HY - T - 0.8 - AISLE / 2) / 2)
                rooms.append(dict(deck=d, x=float((x0 + x1) / 2), y=float(cy), z=float(flo),
                                  sx=float(x1 - x0), sy=float(HY - T - 0.8 - AISLE / 2), h=float(wall_h)))
                kind = rnd.random()
                sy = HY - T - 0.8 - AISLE / 2
                # every stall has bedding; some hold stores (Gen 6:21, illustrative)
                b.box(straw, (x0 + x1) / 2, cy, flo + 0.12, x1 - x0 - 0.6, sy - 0.6, 0.24)
                for k in range(rnd.randint(2, 5)):  # heaped fodder
                    hx_ = x0 + 1.5 + rnd.random() * (x1 - x0 - 3)
                    hy_ = cy + (rnd.random() - 0.5) * (sy - 4)
                    s_ = 0.8 + rnd.random() * 1.2
                    b.lathe(straw, hx_, hy_, flo + 0.1, [(0.0, 0), (1.6 * s_, 0.05), (1.4 * s_, 0.5 * s_), (0.8 * s_, 1.0 * s_), (0.0, 1.2 * s_)],
                            segs=9, squash=0.8, wobble=0.18)
                if kind < 0.2:
                    for k in range(rnd.randint(5, 10)):
                        jx = x0 + 1.2 + rnd.random() * (x1 - x0 - 2.4)
                        jy = cy + (rnd.random() - 0.5) * 6
                        sc_ = 0.8 + rnd.random() * 0.5
                        b.lathe(clay, jx, jy, flo, [(0.0, 0), (0.35 * sc_, 0.02), (0.7 * sc_, 0.6 * sc_), (0.75 * sc_, 1.1 * sc_),
                                                    (0.45 * sc_, 1.75 * sc_), (0.28 * sc_, 1.95 * sc_), (0.34 * sc_, 2.1 * sc_), (0.0, 2.1 * sc_)],
                                segs=12, wobble=0.03)
                elif kind < 0.45:
                    for k in range(rnd.randint(3, 6)):
                        sx_ = x0 + 2 + rnd.random() * (x1 - x0 - 4)
                        sy_ = cy + (rnd.random() - 0.5) * 6
                        b.lathe(sack, sx_, sy_, flo + 0.3, [(0.0, 0), (0.9, 0.05), (1.05, 0.6), (0.95, 1.4), (0.55, 1.9), (0.2, 2.15), (0.0, 2.2)],
                                segs=9, squash=0.75, wobble=0.08)
        # open holds toward bow and stern: heaped stores (illustrative)
        for x in list(np.arange(STALL_X1 + 6, 128, 9)) + list(np.arange(-135, STALL_X0 - 4, 9)):
            if d == 0 and keel(x) > 0.05:
                continue
            w = half_w(x, flo + 1) - T - 2
            if w < 4:
                continue
            for side in (-1, 1):
                b.lathe(straw, x + rnd.uniform(-2, 2), side * rnd.uniform(AISLE / 2 + 1, w - 1), flo + 0.1,
                        [(0.0, 0), (2.6, 0.05), (2.2, 0.9), (1.2, 1.8), (0.0, 2.1)], segs=10, squash=0.8, wobble=0.2)
        # clay oil lamps (saucer lamps with a pinched spout) on wooden brackets on the posts
        for (lx, ly, lz) in LAMPS:
            if abs(lz - (flo + LAMP_H)) < 0.01:
                sd = 1 if ly > 0 else -1
                shelf = lz - 0.32
                b.box(timber, lx, ly, shelf - 0.06, 1.1, 0.9, 0.12, jitter=0.01)
                b.box(timber, lx, ly + sd * 0.3, shelf - 0.5, 0.12, 0.12, 0.9, rx=sd * 0.6)
                b.lathe(clay, lx, ly, shelf, [(0.0, 0), (0.22, 0.01), (0.36, 0.08), (0.4, 0.16), (0.3, 0.18), (0.0, 0.12)], segs=14, squash=0.82, wobble=0.04)
                b.lathe(clay, lx + 0.36, ly, shelf + 0.08, [(0.0, 0), (0.09, 0.0), (0.07, 0.1), (0.0, 0.1)], segs=6, squash=0.7)
                b.lathe(lamp, lx + 0.4, ly, shelf + 0.17, [(0.0, 0), (0.035, 0.03), (0.045, 0.09), (0.02, 0.2), (0.0, 0.26)], segs=6)
        # ramps between levels (reconstruction)
        if d < 2:
            rx = 100 if d == 0 else -100
            run = 18.0
            rise = DECKS[d + 1] - flo
            ang = math.atan2(rise, run)
            b.box(floor, rx, 0, flo + rise / 2, math.hypot(run, rise), AISLE - 2, 0.5, ry=-ang)
            for side in (-1, 1):
                b.box(timber, rx, side * (AISLE / 2 - 0.8), flo + rise / 2 + 1.6, math.hypot(run, rise), 0.25, 0.25, ry=-ang)
    # bulkheads: planked frames closing off the narrow bow and stern
    for xb in BULKHEADS:
        z = keel(xb)
        while z < top(xb) - 1e-6:
            h = min(1.0, top(xb) - z)
            w = min(half_w(xb, z), half_w(xb, z + h)) - 0.05
            b.box(pitch_in, xb, 0, z + h / 2, 0.5, 2 * w, h, jitter=0.002)
            z += h
        wt = half_w(xb, top(xb))
        zr = top(xb)
        while True:  # up into the roof's gable
            yy = max(wt - (zr + 0.5 - top(xb)) / ROOF_RISE * (wt - SKY_C), 0)
            if yy <= 0.6 or zr > roof_profile(xb, 0) + SKY_H + CAP_RISE:
                break
            b.box(pitch_in, xb, 0, zr + 0.5, 0.5, 2 * yy, 1.0)
            zr += 1.0
        for zz in (DECKS[1] - 1.0, DECKS[2] - 1.0):
            b.box(timber, xb - math.copysign(0.5, xb), 0, zz, 0.6, 2 * half_w(xb, zz) - 1.2, 0.9)
    b.finish()

    # --- Door (hinged at its bottom edge so the site can swing it) -------
    b = Builder("Door", [wood, pitch, timber])
    dw = DOOR["x1"] - DOOR["x0"]
    dh = DOOR["z1"] - DOOR["z0"]
    for i in range(int(dh)):
        b.box(wood, (DOOR["x0"] + DOOR["x1"]) / 2, HY + 0.25, DOOR["z0"] + i + 0.5, dw - 0.1, 0.6, 0.95)
    for zz in (DOOR["z0"] + 1.5, DOOR["z0"] + dh / 2, DOOR["z1"] - 1.5):
        b.box(timber, (DOOR["x0"] + DOOR["x1"]) / 2, HY + 0.7, zz, dw - 0.6, 0.4, 0.8)
    b.finish(origin=((DOOR["x0"] + DOOR["x1"]) / 2, HY + 0.25, DOOR["z0"]))

    # --- Window hatch in the roof (Gen 8:6), hinged on its upper edge -------
    b = Builder("Hatch", [wood, timber])
    hx0, hx1 = HATCH["x0"], HATCH["x1"]
    y0, y1 = HATCH["y0"], HATCH["y1"]
    z0, z1 = roof_profile(0, y0) + 0.75, roof_profile(0, y1) + 0.75
    ang = math.atan2(z0 - z1, y1 - y0)
    n = int(round(y1 - y0))
    for i in range(n):
        f = (i + 0.5) / n
        b.box(wood, (hx0 + hx1) / 2, y0 + f * (y1 - y0), z0 + f * (z1 - z0), hx1 - hx0 + 0.6, (y1 - y0) / n * 1.04, 0.35, rx=-ang)
    for xx in (hx0 + 1, hx1 - 1):
        b.box(timber, xx, (y0 + y1) / 2, (z0 + z1) / 2 + 0.3, 0.5, y1 - y0, 0.4, rx=-ang)
    b.finish(origin=(0.0, y0, z0))

    add_lightmap_uvs()
    if bake:
        bake_lightmaps()

    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_image_format="WEBP",
        export_image_quality=80,
        export_apply=True,
        export_yup=True,
    )
    sys.path.insert(0, HERE)
    from quantize_glb import main as quantize

    quantize(OUT_GLB)
    # hull outline at the waterline, for masking the sea out of the hull on the site
    outline = [[float(x), float(half_w(x, WATERLINE))] for x in np.linspace(-L / 2, L / 2 + 8, 80)]
    layout = dict(
        units="cubit",
        L=L, B=B, H=H, decks=DECKS, wallTop=WALL_TOP, waterline=WATERLINE,
        skylight=dict(c=SKY_C, z=roof_profile(0, SKY_C) + 0.35, h=SKY_H, x0=XS + 6, x1=XB - 6),
        hull=dict(xb=XB, xs=XS, rake=BOW_RAKE, sternW=STERN_W, outline=outline, bowTip=L / 2 + BOW_RAKE * (top(L / 2) - H) + 8),
        door=DOOR, hatch=HATCH, aisle=AISLE, stall=STALL, lamps=LAMPS,
        lightmaps=sorted(LIGHTMAPS), lightmapScale=LM_SCALE,
        rooms=rooms,
        note="Blender Z-up coordinates (x length, y width, z height). The glb is Y-up: (x, z, -y).",
    )
    with open(OUT_JSON, "w") as f:
        json.dump(layout, f, separators=(",", ":"))
    tris = sum(len(o.data.polygons) * 2 for o in bpy.data.objects if o.type == "MESH")
    print(f"exported {OUT_GLB} ({os.path.getsize(OUT_GLB) / 1e6:.2f} MB), ~{tris} tris, {len(rooms)} rooms")


# ---------------------------------------------------------------- baked light
LIGHTMAP_DIR = os.path.join(ROOT, "public", "models", "lightmaps")
LM_SCALE = 4.0  # lightmaps are stored divided by this, so bright lamps do not clip
LIGHTMAPS = {"Interior": 3072, "Hull_Port": 1024, "Hull_Starboard": 1024, "Hull_Ends": 4096, "Roof": 1024, "Door": 512, "Hatch": 512, "Light_Band": 256}


def add_lightmap_uvs():
    for name in LIGHTMAPS:
        ob = bpy.data.objects[name]
        uv = ob.data.uv_layers.new(name="Lightmap")
        ob.data.uv_layers.active = uv
        for o in bpy.data.objects:
            o.select_set(o == ob)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0)
        # tight packing: thousands of small islands, so the margin must be a couple of texels
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.pack_islands(margin=2.5 / LIGHTMAPS[name], rotate=True, margin_method="FRACTION", shape_method="AABB")
        bpy.ops.object.mode_set(mode="OBJECT")
        ob.data.uv_layers.active = ob.data.uv_layers["UVMap"]
        ob.data.uv_layers["UVMap"].active_render = True


def bake_lightmaps(samples=64):
    """Bakes lamp light, daylight through the skylight, and soft shadows into lightmaps."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.bake.use_selected_to_active = False
    w = bpy.data.worlds.new("storm")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.035, 0.04, 0.05, 1)
    # hanging oil lamps (illustrative); varied, so the light falls in pools
    lr = random.Random(5)
    for i, (x, y, z) in enumerate(LAMPS):
        ld = bpy.data.lights.new(f"lamp{i}", "POINT")
        ld.energy = 3600 * lr.uniform(0.8, 1.2)
        ld.color = (1.0, 0.52, 0.22)
        ld.shadow_soft_size = 0.12
        lo = bpy.data.objects.new(ld.name, ld)
        lo.location = (x + 0.4, y, z - 0.02)
        sc.collection.objects.link(lo)
    # grey daylight through the skylight (one reading of Gen 6:16)
    zsky = roof_profile(0, SKY_C) + 0.35 + SKY_H / 2
    x0, x1 = XS + 6, XB - 6
    for side in (-1, 1):
        ld = bpy.data.lights.new(f"sky{side}", "AREA")
        ld.shape = "RECTANGLE"
        ld.size = x1 - x0
        ld.size_y = SKY_H * 0.8
        ld.energy = 34000
        ld.color = (0.72, 0.8, 1.0)
        lo = bpy.data.objects.new(ld.name, ld)
        lo.location = ((x0 + x1) / 2, side * (SKY_C + 0.6), zsky)
        lo.rotation_euler = (side * -1.5708 - side * 0.5, 0, 0)  # inward and a little down
        sc.collection.objects.link(lo)
    bk = sc.render.bake
    bk.use_pass_direct = True
    bk.use_pass_indirect = True
    bk.use_pass_color = False
    bk.margin = 6
    bk.target = "IMAGE_TEXTURES"
    os.makedirs(LIGHTMAP_DIR, exist_ok=True)
    only = [a.split("=", 1)[1].split(",") for a in sys.argv if a.startswith("--only=")]
    for name, size in LIGHTMAPS.items():
        if only and name not in only[0]:
            continue  # keep the existing lightmap (its UVs are rebuilt identically)
        ob = bpy.data.objects[name]
        img = bpy.data.images.new("lm_" + name, size, size, float_buffer=True)
        nodes = []
        for i, m in enumerate(ob.data.materials):
            m = m.copy()
            ob.data.materials[i] = m
            n = m.node_tree.nodes.new("ShaderNodeTexImage")
            n.image = img
            m.node_tree.nodes.active = n
            nodes.append((m, n))
        for o in bpy.data.objects:
            o.select_set(o == ob)
        bpy.context.view_layer.objects.active = ob
        t = __import__("time").time()
        sc.cycles.samples = 160 if name in ("Interior", "Hull_Ends") else samples  # seen up close / many small islands
        bpy.ops.object.bake(type="DIFFUSE", uv_layer="Lightmap")
        a = np.empty(len(img.pixels), np.float32)
        img.pixels.foreach_get(a)
        a = a.reshape(size, size, 4)
        rgb = a[..., :3]
        # light denoise: a small blur, weighted so empty texels don't darken the islands
        lum = (rgb.sum(2) > 1e-6).astype(np.float32)
        k = np.array([0.25, 0.5, 0.25], np.float32)

        def blur(x):
            x = k[0] * np.roll(x, 1, 0) + k[1] * x + k[2] * np.roll(x, -1, 0)
            return k[0] * np.roll(x, 1, 1) + k[1] * x + k[2] * np.roll(x, -1, 1)

        wsum = blur(lum)
        sm = np.dstack([blur(rgb[..., c] * lum) for c in range(3)]) / np.maximum(wsum, 1e-6)[..., None]
        rgb = np.where(lum[..., None] > 0, sm, rgb)
        rgb = np.clip(rgb / LM_SCALE, 0, 1) ** (1 / 2.2)
        from PIL import Image as PILImage

        PILImage.fromarray((rgb[::-1] * 255 + 0.5).astype(np.uint8)).save(os.path.join(LIGHTMAP_DIR, name + ".webp"), quality=82)
        for m, n in nodes:
            m.node_tree.nodes.remove(n)
        bpy.data.images.remove(img)
        print(f"baked {name} {size}px in {__import__('time').time() - t:.0f}s", flush=True)


if __name__ == "__main__":
    build(bake="--bake" in sys.argv)
