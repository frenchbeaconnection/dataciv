"""Copernicus Corine Land Cover 2018 (EEA) : part de chaque grande classe d'occupation du sol par case.

Le raster est récupéré via l'export image du service ArcGIS de l'EEA, puis chaque couleur est
ramenée à son code CLC grâce à la palette officielle.
"""
from __future__ import annotations

import numpy as np
import pandas as pd
from PIL import Image

from ..common import config, fetch, url
from ..hexgrid import HexLayout

PALETTE = {
    111: (230, 0, 77), 112: (255, 0, 0), 121: (204, 77, 242), 122: (204, 0, 0), 123: (230, 204, 204),
    124: (230, 204, 230), 131: (166, 0, 204), 132: (166, 77, 0), 133: (255, 77, 255), 141: (255, 166, 255),
    142: (255, 230, 255), 211: (255, 255, 168), 212: (255, 255, 0), 213: (230, 230, 0), 221: (230, 128, 0),
    222: (242, 166, 77), 223: (230, 166, 0), 231: (230, 230, 77), 241: (255, 230, 166), 242: (255, 230, 77),
    243: (230, 204, 77), 244: (242, 204, 166), 311: (128, 255, 0), 312: (0, 166, 0), 313: (77, 255, 0),
    321: (204, 242, 77), 322: (166, 255, 128), 323: (166, 230, 77), 324: (166, 242, 0), 331: (230, 230, 230),
    332: (204, 204, 204), 333: (204, 255, 204), 334: (0, 0, 0), 335: (166, 230, 204), 411: (166, 166, 255),
    412: (77, 77, 255), 421: (204, 204, 255), 422: (230, 230, 255), 423: (166, 166, 230), 511: (0, 204, 242),
    512: (128, 242, 230), 521: (0, 255, 166), 522: (166, 255, 230), 523: (230, 242, 255),
}

GROUPS = {
    "urbain": (111, 112, 121, 122, 123, 124, 131, 132, 133, 141, 142),
    "cultures": (211, 212, 213, 241, 242, 243, 244),
    "vignes": (221,),
    "vergers": (222, 223),
    "prairies": (231, 321),
    "foret": (311, 312, 313, 324),
    "garrigue": (322, 323),
    "roche": (331, 332, 333, 334),
    "glacier": (335,),
    "zones_humides": (411, 412, 421, 422, 423),
    "eau": (511, 512, 521, 522),
}


def _decode(img: Image.Image) -> np.ndarray:
    rgb = np.asarray(img.convert("RGB")).astype(np.int32)
    flat = rgb.reshape(-1, 3)
    keys = flat[:, 0] * 65536 + flat[:, 1] * 256 + flat[:, 2]
    uniq, inverse = np.unique(keys, return_inverse=True)
    codes = np.array(list(PALETTE.keys()))
    colors = np.array(list(PALETTE.values()))
    mapped = np.zeros(len(uniq), dtype=np.int32)
    for i, key in enumerate(uniq):
        c = np.array([key // 65536, (key // 256) % 256, key % 256])
        dist = np.abs(colors - c).sum(axis=1)
        j = int(np.argmin(dist))
        mapped[i] = codes[j] if dist[j] <= 24 and codes[j] != 523 else 0
    return mapped[inverse].reshape(rgb.shape[:2])


def load(tiles: pd.DataFrame, layout: HexLayout) -> pd.DataFrame:
    px = config()["corine_px_m"]
    minx, maxx = tiles["x"].min() - layout.size, tiles["x"].max() + layout.size
    miny, maxy = tiles["y"].min() - layout.size, tiles["y"].max() + layout.size
    width, height = int((maxx - minx) / px), int((maxy - miny) / px)
    path = fetch(
        url("corine_export"),
        f"corine_{px}m.png",
        {
            "bbox": f"{minx:.0f},{miny:.0f},{maxx:.0f},{maxy:.0f}",
            "bboxSR": 2154, "imageSR": 2154, "size": f"{width},{height}",
            "layers": "show:1", "format": "png8", "transparent": "false", "f": "image",
        },
    )
    codes = _decode(Image.open(path))
    h, w = codes.shape
    cols, rows = np.meshgrid(np.arange(w), np.arange(h))
    xs = minx + (cols + 0.5) * (maxx - minx) / w
    ys = maxy - (rows + 0.5) * (maxy - miny) / h
    q, r = layout.locate(xs.ravel(), ys.ravel())
    lookup = {(int(a), int(b)): i for i, (a, b) in enumerate(zip(tiles["q"], tiles["r"]))}
    keys = q.astype(np.int64) * 100000 + r
    uniq, inv = np.unique(keys, return_inverse=True)
    tile_of_key = np.array([lookup.get((int(qq), int(rr)), -1) for qq, rr in zip(*_split(uniq))])
    tile_idx = tile_of_key[inv]
    flat_codes = codes.ravel()
    valid = (tile_idx >= 0) & (flat_codes > 0)

    out = pd.DataFrame(0.0, index=tiles.index, columns=list(GROUPS))
    totals = np.bincount(tile_idx[valid], minlength=len(tiles)).astype(float)
    for name, members in GROUPS.items():
        mask = valid & np.isin(flat_codes, members)
        out[name] = np.bincount(tile_idx[mask], minlength=len(tiles)) / np.maximum(totals, 1)
    return out.round(3)


def _split(keys: np.ndarray):
    q = np.floor_divide(keys + 50000, 100000)
    r = keys - q * 100000
    return q, r
