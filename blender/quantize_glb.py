"""
Shrinks a glb with KHR_mesh_quantization (supported by three.js GLTFLoader):
positions as int16 (the mesh's node is scaled to match), normals as int8,
the lightmap UVs (TEXCOORD_1, 0..1) as normalized uint16. Other data is copied.

Usage: python blender/quantize_glb.py public/models/ark.glb
"""
import json
import struct
import sys

import numpy as np

COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NCOMP = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def read_glb(path):
    b = open(path, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20:20 + n])
    off = 20 + n
    bn = struct.unpack("<I", b[off:off + 4])[0]
    return j, b[off + 8:off + 8 + bn]


def accessor_array(j, binary, ai):
    a = j["accessors"][ai]
    bv = j["bufferViews"][a["bufferView"]]
    dt = np.dtype(COMP[a["componentType"]])
    nc = NCOMP[a["type"]]
    start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    stride = bv.get("byteStride", dt.itemsize * nc)
    raw = np.frombuffer(binary, np.uint8, count=stride * (a["count"] - 1) + dt.itemsize * nc, offset=start)
    out = np.lib.stride_tricks.as_strided(raw, shape=(a["count"], dt.itemsize * nc), strides=(stride, 1)).copy()
    return out.view(dt).reshape(a["count"], nc)


def main(path):
    j, binary = read_glb(path)
    chunks = []
    views = []

    def add_view(data, stride=None, target=None):
        pad = (-sum(len(c) for c in chunks)) % 4
        if pad:
            chunks.append(b"\0" * pad)
        off = sum(len(c) for c in chunks)
        chunks.append(data)
        v = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
        if stride:
            v["byteStride"] = stride
        if target:
            v["target"] = target
        views.append(v)
        return len(views) - 1

    # which accessors are what
    role = {}
    mesh_scale = {}
    for mi, m in enumerate(j["meshes"]):
        mx = 0.0
        for p in m["primitives"]:
            pos = accessor_array(j, binary, p["attributes"]["POSITION"])
            mx = max(mx, float(np.abs(pos).max()))
        mesh_scale[mi] = (mx * 1.0001) / 32767.0
        for p in m["primitives"]:
            role[p["attributes"]["POSITION"]] = ("pos", mesh_scale[mi])
            if "NORMAL" in p["attributes"]:
                role[p["attributes"]["NORMAL"]] = ("nrm", None)
            if "TEXCOORD_1" in p["attributes"]:
                role[p["attributes"]["TEXCOORD_1"]] = ("uv01", None)
            if "indices" in p:
                role[p["indices"]] = ("idx", None)

    new_acc = []
    for ai, a in enumerate(j["accessors"]):
        arr = accessor_array(j, binary, ai)
        r, s = role.get(ai, (None, None))
        na = {k: v for k, v in a.items() if k not in ("bufferView", "byteOffset")}
        if r == "pos":
            q = np.clip(np.round(arr / s), -32767, 32767).astype(np.int16)
            q4 = np.zeros((len(q), 4), np.int16)
            q4[:, :3] = q
            na.update(componentType=5122, normalized=False, min=q.min(0).tolist(), max=q.max(0).tolist())
            na["bufferView"] = add_view(q4.tobytes(), 8, 34962)
        elif r == "nrm":
            q = np.clip(np.round(arr * 127), -127, 127).astype(np.int8)
            q4 = np.zeros((len(q), 4), np.int8)
            q4[:, :3] = q
            na.update(componentType=5120, normalized=True)
            na.pop("min", None)
            na.pop("max", None)
            na["bufferView"] = add_view(q4.tobytes(), 4, 34962)
        elif r == "uv01" and arr.min() >= -1e-4 and arr.max() <= 1 + 1e-4:
            q = np.clip(np.round(arr * 65535), 0, 65535).astype(np.uint16)
            na.update(componentType=5123, normalized=True)
            na.pop("min", None)
            na.pop("max", None)
            na["bufferView"] = add_view(q.tobytes(), 4, 34962)
        elif r == "idx":
            dt = np.uint16 if arr.max() < 65535 else np.uint32
            na.update(componentType=5123 if dt == np.uint16 else 5125)
            na["bufferView"] = add_view(arr.astype(dt).tobytes(), None, 34963)
        else:
            stride = arr.dtype.itemsize * arr.shape[1]
            na["bufferView"] = add_view(arr.tobytes(), stride if stride % 4 == 0 else None, 34962 if r else None)
        new_acc.append(na)

    for im in j.get("images", []):
        if "bufferView" in im:
            bv = j["bufferViews"][im["bufferView"]]
            o = bv.get("byteOffset", 0)
            im["bufferView"] = add_view(binary[o:o + bv["byteLength"]])

    j["accessors"] = new_acc
    j["bufferViews"] = views
    for node in j["nodes"]:
        if "mesh" in node:
            s = mesh_scale[node["mesh"]]
            sc = node.get("scale", [1, 1, 1])
            node["scale"] = [sc[0] * s, sc[1] * s, sc[2] * s]
    for ext in ("extensionsUsed", "extensionsRequired"):
        j[ext] = sorted(set(j.get(ext, []) + ["KHR_mesh_quantization"]))
    data = b"".join(chunks)
    data += b"\0" * ((-len(data)) % 4)
    j["buffers"] = [{"byteLength": len(data)}]
    js = json.dumps(j, separators=(",", ":")).encode()
    js += b" " * ((-len(js)) % 4)
    total = 12 + 8 + len(js) + 8 + len(data)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(js), 0x4E4F534A) + js)
        f.write(struct.pack("<II", len(data), 0x004E4942) + data)
    print(f"quantized {path}: {total / 1e6:.2f} MB")


if __name__ == "__main__":
    main(sys.argv[1])
