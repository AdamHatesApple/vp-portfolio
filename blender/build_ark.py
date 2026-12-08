"""
Builds Noah's Ark in Blender and exports it for the website (public/models/ark.glb).

Run:  blender --background --python blender/build_ark.py
  or: python blender/build_ark.py   (with the `bpy` package installed)

Units: 1 Blender unit = 1 cubit (about 45 cm). X = length, Y = width, Z = height.

What follows the text, and what does not
----------------------------------------
From Scripture (Genesis 6:14–16, 7:16, 8:6, 8:13):
  * 300 × 50 × 30 cubits; a box-shaped vessel (Hebrew tēvāh, "chest").
  * "rooms" (qinnim, literally "nests") inside.
  * pitch (kopher) inside and outside.
  * lower, second and third levels.
  * an opening (petach) in the side; the LORD shut Noah in.
  * a window (challon) that Noah opened; a covering (mikseh) he removed.
  * the tsohar "finished to a cubit above": meaning uncertain. Modelled here as a
    one-cubit open band under the roof, one of several readings.
Reconstruction (not in the text):
  * the roof shape, plank sizes, frames, the aisle and stall layout, the door's
    deck and position, the hatch position, the stores and the ramps.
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
T = 0.5  # plank / board thickness
DECKS = [0.0, 10.0, 20.0]  # floor levels (top of floor boards)
WALL_TOP = H - 1.0  # the one-cubit opening below the roof (one reading of Gen 6:16)
ROOF_RISE = 5.0
OVERHANG = 1.5
WATERLINE = 13.0
DOOR = dict(x0=-96.0, x1=-84.0, z0=DECKS[2], z1=DECKS[2] + 8.0)  # side opening, top level, above the waterline (reconstruction)
HATCH = dict(x0=-6.0, x1=6.0, w=6.0)  # window in the roof (reconstruction)
AISLE = 8.0  # central walkway width (reconstruction)
STALL = 15.0  # stall length along the ark (reconstruction)

rnd = random.Random(31)


# ---------------------------------------------------------------- textures
def tileable_noise(w, h, octaves, seed):
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp = 1.0
    for o in range(octaves):
        fx, fy = 2 ** o, 2 ** (o + 2)
        for _ in range(3):
            px, py = rng.uniform(0, 2 * np.pi, 2)
            x = np.linspace(0, 2 * np.pi * fx, w, endpoint=False)
            y = np.linspace(0, 2 * np.pi * fy, h, endpoint=False)
            out += amp * np.sin(x[None, :] + px) * np.cos(y[:, None] * 0.37 + py) / 3
        amp *= 0.55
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


def wood_images(prefix, base, dark, seed):
    w = h = 1024
    rng = np.random.default_rng(seed)
    v = np.linspace(0, 1, h, endpoint=False)[:, None]
    u = np.linspace(0, 1, w, endpoint=False)[None, :]
    warp = tileable_noise(w, h, 4, seed) * 0.08
    # long grain along u, 8 boards stacked in v
    grain = 0.5 + 0.5 * np.sin((v * 8 * 14 + warp * 10 + np.sin(u * 2 * np.pi * 2) * 0.3) * 2 * np.pi * 0.5)
    grain = grain ** 3
    fine = tileable_noise(w, h, 6, seed + 1)
    board = np.floor(v * 8).astype(int) % 8
    tone = rng.uniform(0.75, 1.15, 8)[board]
    t = np.clip(0.35 * grain + 0.65 * fine, 0, 1)
    col = (np.array(dark)[None, None, :] * (1 - t[..., None]) + np.array(base)[None, None, :] * t[..., None]) * tone[..., None]
    # board seams
    seam = (np.abs((v * 8) % 1 - 0.5) > 0.485).astype(np.float32)
    col *= 1 - seam[..., None] * 0.55
    col = np.clip(col, 0, 1)
    # normal from height
    hgt = t * 0.25 - seam * 1.2
    dx = np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)
    dy = np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)
    n = np.dstack([-dx * 0.8, -dy * 0.8, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    rough = np.clip(0.55 + 0.35 * fine - seam * 0.1, 0, 1)
    return (
        make_image(prefix + "_albedo", col[::-1]),
        make_image(prefix + "_normal", (n * 0.5 + 0.5)[::-1], True),
        make_image(prefix + "_rough", np.dstack([rough] * 3)[::-1], True),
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
    """Collects boxes per material into one mesh, with UVs from world position."""

    def __init__(self, name, mats):
        self.name = name
        self.mats = mats
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new("UVMap")

    def box(self, mat, cx, cy, cz, sx, sy, sz, rx=0.0, ry=0.0, rz=0.0, uvscale=8.0):
        bm = self.bm
        hx, hy, hz = sx / 2, sy / 2, sz / 2
        corners = [(x, y, z) for x in (-hx, hx) for y in (-hy, hy) for z in (-hz, hz)]
        rot = Euler((rx, ry, rz)).to_matrix()
        verts = [bm.verts.new(rot @ Vector(c) + Vector((cx, cy, cz))) for c in corners]
        idx = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        mi = self.mats.index(mat)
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
                loop[self.uv].uv = uv

    def finish(self, origin=(0, 0, 0)):
        me = bpy.data.meshes.new(self.name)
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
        for p in me.polygons:
            p.use_smooth = False
        return ob


def planks_along(b, mat_above, mat_below, side_y, z0, z1, x0, x1, skip=None, thickness=T, seed=0):
    """Rows of one-cubit planks along X between x0..x1, staggered butt joints."""
    r = random.Random(seed)
    z = z0
    row = 0
    while z < z1 - 1e-6:
        h = min(1.0, z1 - z)
        x = x0 - r.uniform(0, 24)
        while x < x1:
            length = r.uniform(18, 30)
            a, c = max(x, x0), min(x + length, x1)
            if c - a > 0.3:
                segs = [(a, c)]
                if skip and z + h > skip["z0"] and z < skip["z1"]:
                    segs = [(s0, s1) for s0, s1 in [(a, min(c, skip["x0"])), (max(a, skip["x1"]), c)] if s1 - s0 > 0.3]
                for s0, s1 in segs:
                    mat = mat_below if z < WATERLINE else mat_above
                    off = side_y + (0.06 if row % 2 else 0.0) * (1 if side_y > 0 else -1)
                    b.box(mat, (s0 + s1) / 2, off, z + h / 2, s1 - s0 - 0.06, thickness, h - 0.05)
            x += length
        z += h
        row += 1


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    wood = material("Wood", wood_images("wood", (0.42, 0.29, 0.17), (0.16, 0.1, 0.06), 3), rough=0.7)
    timber = material("Timber", wood_images("timber", (0.33, 0.22, 0.13), (0.11, 0.07, 0.04), 5), rough=0.75)
    pitch = material("Pitch", color=(0.025, 0.02, 0.016), rough=0.22)
    # Gen 6:14: pitch inside as well; a warm amber sheen where lamplight catches it
    pitch_in = material("PitchInside", color=(0.09, 0.055, 0.025), rough=0.6)
    straw = material("Straw", color=(0.55, 0.43, 0.22), rough=0.9)
    clay = material("Clay", color=(0.45, 0.27, 0.16), rough=0.8)
    lamp = material("Lamp", color=(1.0, 0.7, 0.4), emission=(1.0, 0.62, 0.28), strength=8.0)

    hy = B / 2

    # --- Hull sides (split so the site can cut the near side away) ---------
    for name, side in (("Hull_Starboard", 1), ("Hull_Port", -1)):
        b = Builder(name, [wood, pitch])
        planks_along(b, wood, pitch, side * (hy - T / 2), 0.0, WALL_TOP, -L / 2, L / 2,
                     skip=DOOR if side == 1 else None, seed=11 + side)
        # wales (heavy strakes) at each level, outside
        for z in (DECKS[1], DECKS[2], WALL_TOP - 0.6):
            for s0 in range(int(-L / 2), int(L / 2), 50):
                segs = [(s0, s0 + 50)]
                if side == 1 and z > DOOR["z0"] - 1 and z < DOOR["z1"] + 1:
                    segs = [(s0, min(s0 + 50, DOOR["x0"])), (max(s0, DOOR["x1"]), s0 + 50)]
                for a, c in segs:
                    if c - a > 0.5:
                        b.box(wood if z >= WATERLINE else pitch, (a + c) / 2, side * (hy + 0.35), z, c - a - 0.1, 0.7, 1.0)
        b.finish()

    # --- Ends and bottom -----------------------------------------------------
    b = Builder("Hull_Ends", [wood, pitch])
    for ex in (-1, 1):
        x = ex * (L / 2 - T / 2)
        z = 0.0
        while z < WALL_TOP:
            h = min(1.0, WALL_TOP - z)
            b.box(pitch if z < WATERLINE else wood, x, 0, z + h / 2, T, B, h - 0.05)
            z += h
        # gable boards
        for i in range(int(ROOF_RISE)):
            zz = H + i + 0.5
            wdt = B * (1 - (i + 0.5) / ROOF_RISE) + 1
            b.box(wood, x, 0, zz, T, wdt, 0.95)
    # keel planking
    for yy in np.arange(-hy + 0.5, hy, 1.0):
        b.box(pitch, 0, yy, -T / 2, L, 0.96, T)
    b.finish()

    # --- Roof (the covering, Gen 8:13), with a hatch opening for the window ---
    b = Builder("Roof", [wood, timber])
    half = hy + OVERHANG
    slope = math.atan2(ROOF_RISE, hy)
    along = math.hypot(hy + OVERHANG, ROOF_RISE * (hy + OVERHANG) / hy)
    n_rows = int(along)
    for side in (-1, 1):
        for i in range(n_rows):
            s = i + 0.5
            y = side * (half - s * math.cos(slope))
            z = H - OVERHANG * math.tan(slope) + s * math.sin(slope) + 0.3
            x = -L / 2 - OVERHANG
            while x < L / 2 + OVERHANG:
                length = rnd.uniform(20, 32)
                a, c = x, min(x + length, L / 2 + OVERHANG)
                segs = [(a, c)]
                if side == 1 and abs(y) < HATCH["w"]:
                    segs = [(s0, s1) for s0, s1 in [(a, min(c, HATCH["x0"])), (max(a, HATCH["x1"]), c)] if s1 - s0 > 0.3]
                for s0, s1 in segs:
                    b.box(wood, (s0 + s1) / 2, y, z, s1 - s0 - 0.05, 0.98, 0.35, rx=-side * slope)
                x += length
    # ridge beam and rafters
    b.box(timber, 0, 0, H + ROOF_RISE + 0.2, L + 2 * OVERHANG, 1.2, 1.0)
    for x in np.arange(-L / 2, L / 2 + 0.1, 10):
        for side in (-1, 1):
            b.box(timber, x, side * hy / 2, H + ROOF_RISE / 2 - 0.2, 0.8, hy + 1, 0.8, rx=-side * slope)
    b.finish()

    # --- The one-cubit band under the roof: posts and a warm glow --------
    b = Builder("Light_Band", [timber, lamp])
    for x in np.arange(-L / 2, L / 2 + 0.1, 5):
        for side in (-1, 1):
            b.box(timber, x, side * (hy - 0.3), WALL_TOP + 0.5, 0.5, 0.6, 1.0)
    b.finish()

    # --- Interior: floors, frames, stalls, stores -------------------------
    b = Builder("Interior", [timber, wood, pitch_in, straw, clay])
    rooms = []
    for d, z in enumerate(DECKS):
        # floor boards (across the width)
        if d > 0:
            for x in np.arange(-L / 2 + 0.5, L / 2, 1.0):
                b.box(wood, x, 0, z - T / 2, 0.96, B - 2 * T, T)
            # deck beams
            for x in np.arange(-L / 2 + 5, L / 2, 5):
                b.box(timber, x, 0, z - T - 0.5, 0.8, B - 2 * T, 1.0)
        else:
            for x in np.arange(-L / 2 + 0.5, L / 2, 1.0):
                b.box(pitch_in, x, 0, z + 0.25, 0.96, B - 2 * T, 0.5)
        top = (DECKS[d + 1] - T - 1.0) if d < 2 else WALL_TOP
        floor = z + (0.5 if d == 0 else 0.0)
        # inner frames (ribs) against the walls, every 5 cubits
        for x in np.arange(-L / 2 + 2.5, L / 2, 5):
            for side in (-1, 1):
                b.box(timber, x, side * (hy - T - 0.4), (floor + top) / 2, 0.7, 0.8, top - floor)
        # aisle posts
        for x in np.arange(-L / 2 + STALL, L / 2, STALL):
            for side in (-1, 1):
                b.box(timber, x, side * AISLE / 2, (floor + top) / 2, 0.8, 0.8, top - floor)
        # stalls ("nests"): partitions across, low walls along the aisle
        wall_h = 4.5 if d < 2 else 3.5
        for x in np.arange(-L / 2 + STALL, L / 2, STALL):
            for side in (-1, 1):
                y0, y1 = side * AISLE / 2, side * (hy - T - 0.8)
                b.box(pitch_in, x, (y0 + y1) / 2, floor + wall_h / 2, 0.35, abs(y1 - y0), wall_h)
        for xi, x in enumerate(np.arange(-L / 2 + T, L / 2 - STALL / 2, STALL)):
            for side in (-1, 1):
                x0, x1 = x + 0.2, min(x + STALL, L / 2 - T) - 0.2
                # gate gap in the aisle wall
                gate = (x0 + x1) / 2
                for a, c in ((x0, gate - 1.5), (gate + 1.5, x1)):
                    b.box(timber, (a + c) / 2, side * AISLE / 2, floor + 1.8, c - a, 0.3, 0.35)
                    b.box(timber, (a + c) / 2, side * AISLE / 2, floor + 3.6, c - a, 0.3, 0.35)
                    b.box(timber, (a + c) / 2, side * AISLE / 2, floor + 0.9, c - a, 0.3, 0.35)
                cy = side * (AISLE / 2 + (hy - T - 0.8 - AISLE / 2) / 2)
                rooms.append(dict(deck=d, x=float((x0 + x1) / 2), y=float(cy), z=float(floor),
                                  sx=float(x1 - x0), sy=float(hy - T - 0.8 - AISLE / 2), h=float(wall_h)))
                kind = rnd.random()
                # stores (Gen 6:21): jars, sacks and fodder in some stalls (illustrative)
                if kind < 0.18:
                    for k in range(rnd.randint(5, 10)):
                        jx = x0 + 1.2 + rnd.random() * (x1 - x0 - 2.4)
                        jy = cy + (rnd.random() - 0.5) * 6
                        b.box(clay, jx, jy, floor + 1.0, 1.1, 1.1, 2.0, rz=rnd.random())
                elif kind < 0.42:
                    b.box(straw, (x0 + x1) / 2, cy, floor + 0.15, x1 - x0 - 1, abs(rooms[-1]["sy"]) - 1, 0.3)
                    for k in range(rnd.randint(2, 4)):
                        b.box(straw, x0 + 2 + rnd.random() * (x1 - x0 - 4), cy + (rnd.random() - 0.5) * 6,
                              floor + 1.2, 3, 2, 2.4, rz=rnd.random() * 0.5)
        # ramps between levels (reconstruction)
        if d < 2:
            rx = 120 if d == 0 else -120
            run = 18.0
            rise = DECKS[d + 1] - floor
            ang = math.atan2(rise, run)
            b.box(wood, rx, 0, floor + rise / 2, math.hypot(run, rise), AISLE - 2, 0.5, ry=-ang)
    b.finish()

    # --- Door (hinged at its bottom edge so the site can swing it) -------
    b = Builder("Door", [wood, pitch, timber])
    dw = DOOR["x1"] - DOOR["x0"]
    dh = DOOR["z1"] - DOOR["z0"]
    for i in range(int(dh)):
        b.box(wood, (DOOR["x0"] + DOOR["x1"]) / 2, hy + 0.25, DOOR["z0"] + i + 0.5, dw - 0.1, 0.6, 0.95)
    for zz in (DOOR["z0"] + 1.5, DOOR["z0"] + dh / 2, DOOR["z1"] - 1.5):
        b.box(timber, (DOOR["x0"] + DOOR["x1"]) / 2, hy + 0.7, zz, dw - 0.6, 0.4, 0.8)
    b.finish(origin=((DOOR["x0"] + DOOR["x1"]) / 2, hy + 0.25, DOOR["z0"]))

    # --- Window hatch in the roof (Gen 8:6), hinged on its ridge side ------
    b = Builder("Hatch", [wood, timber])
    hx0, hx1 = HATCH["x0"], HATCH["x1"]
    ridge_y = 0.0
    for i in range(int(HATCH["w"])):
        s = i + 0.5
        y = ridge_y + s * math.cos(slope)
        z = H + ROOF_RISE - s * math.sin(slope) + 0.55
        b.box(wood, (hx0 + hx1) / 2, y, z, hx1 - hx0, 0.98, 0.35, rx=-slope)
    b.box(timber, (hx0 + hx1) / 2, HATCH["w"] / 2 * math.cos(slope), H + ROOF_RISE - HATCH["w"] / 2 * math.sin(slope) + 0.85,
          hx1 - hx0 - 1, 0.5, 0.4, rx=-slope)
    b.finish(origin=((hx0 + hx1) / 2, 0.0, H + ROOF_RISE + 0.5))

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
    layout = dict(
        units="cubit",
        L=L, B=B, H=H, decks=DECKS, wallTop=WALL_TOP, roofRise=ROOF_RISE, waterline=WATERLINE,
        door=DOOR, hatch=HATCH, aisle=AISLE, stall=STALL,
        rooms=rooms,
        note="Blender Z-up coordinates (x length, y width, z height). The glb is Y-up: (x, z, -y).",
    )
    with open(OUT_JSON, "w") as f:
        json.dump(layout, f, separators=(",", ":"))
    tris = sum(len(o.data.polygons) * 2 for o in bpy.data.objects if o.type == "MESH")
    print(f"exported {OUT_GLB} ({os.path.getsize(OUT_GLB) / 1e6:.2f} MB), ~{tris} tris, {len(rooms)} rooms")


if __name__ == "__main__":
    build()
