"""Fills the empty (black) texels between lightmap UV islands with the colour of the nearest
island (push-pull), so mipmaps seen from far away don't mix black into thin islands.
Usage: python blender/fill_lightmaps.py public/models/lightmaps/*.webp"""
import sys
import numpy as np
from PIL import Image


def fill(rgb, mask):
    levels = [(rgb * mask[..., None], mask.astype(np.float32))]
    while min(levels[-1][1].shape) > 1:
        c, w = levels[-1]
        h, wd = (c.shape[0] + 1) // 2 * 2, (c.shape[1] + 1) // 2 * 2
        c = np.pad(c, ((0, h - c.shape[0]), (0, wd - c.shape[1]), (0, 0)))
        w = np.pad(w, ((0, h - w.shape[0]), (0, wd - w.shape[1])))
        c2 = c.reshape(h // 2, 2, wd // 2, 2, 3).sum((1, 3))
        w2 = w.reshape(h // 2, 2, wd // 2, 2).sum((1, 3))
        levels.append((c2, w2))
    col = levels[-1][0] / np.maximum(levels[-1][1], 1e-6)[..., None]
    for c, w in reversed(levels[:-1]):
        up = np.repeat(np.repeat(col, 2, 0), 2, 1)[: c.shape[0], : c.shape[1]]
        own = c / np.maximum(w, 1e-6)[..., None]
        col = np.where((w > 0)[..., None], own, up)
    return col


for path in sys.argv[1:]:
    im = np.asarray(Image.open(path).convert("RGB")).astype(np.float32)
    mask = im.max(2) > 1.5
    out = np.where(mask[..., None], im, fill(im, mask))
    Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8)).save(path, quality=82)
    print(path, f"filled {100 * (1 - mask.mean()):.0f}% empty texels")
