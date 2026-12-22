"""Construction de la grille de cases couvrant la France métropolitaine."""
from __future__ import annotations

import numpy as np
import pandas as pd
import shapely
from shapely.geometry import Polygon
from shapely.ops import unary_union

from .common import TO_WGS, config, log
from .hexgrid import NEIGHBORS, HexLayout


def build_grid(dep_shapes: dict, dep_to_reg: dict[str, str]) -> tuple[pd.DataFrame, HexLayout]:
    cfg = config()
    layout = HexLayout(cfg["hex_km"] * 1000.0)
    land = unary_union([d["geom"] for d in dep_shapes.values()])
    minx, miny, maxx, maxy = land.bounds

    r_min = int(np.floor((miny - layout.size) / (layout.size * 1.5)))
    r_max = int(np.ceil((maxy + layout.size) / (layout.size * 1.5)))
    candidates = []
    for r in range(r_min, r_max + 1):
        q_min = int(np.floor((minx - layout.spacing) / layout.spacing - r / 2.0))
        q_max = int(np.ceil((maxx + layout.spacing) / layout.spacing - r / 2.0))
        candidates.extend((q, r) for q in range(q_min, q_max + 1))

    polys = [Polygon(layout.corners(q, r)) for q, r in candidates]
    shapely.prepare(land)
    hits = shapely.intersects(polys, land)
    hex_area = layout.area()

    dep_codes = list(dep_shapes)
    dep_geoms = [dep_shapes[c]["geom"] for c in dep_codes]
    tree = shapely.STRtree(dep_geoms)

    rows = []
    for (q, r), poly, hit in zip(candidates, polys, hits):
        if not hit:
            continue
        land_frac = poly.intersection(land).area / hex_area
        if land_frac < cfg["min_land_frac"]:
            continue
        best, best_area = None, 0.0
        for idx in tree.query(poly):
            a = poly.intersection(dep_geoms[idx]).area
            if a > best_area:
                best, best_area = dep_codes[idx], a
        cx, cy = layout.center(q, r)
        rows.append({"q": q, "r": r, "x": float(cx), "y": float(cy), "land_frac": round(land_frac, 3), "dep": best})

    tiles = pd.DataFrame(rows)
    tiles["reg"] = tiles["dep"].map(dep_to_reg)
    tiles["lon"], tiles["lat"] = TO_WGS.transform(tiles["x"].to_numpy(), tiles["y"].to_numpy())
    keys = set(zip(tiles["q"], tiles["r"]))
    tiles["coast"] = [
        any((q + dq, r + dr) not in keys for dq, dr in NEIGHBORS) or lf < 0.95
        for q, r, lf in zip(tiles["q"], tiles["r"], tiles["land_frac"])
    ]
    tiles.index.name = "tile"
    log(f"grille : {len(tiles)} cases de {cfg['hex_km']} km")
    return tiles, layout


def assign_points(tiles: pd.DataFrame, layout: HexLayout, x, y) -> np.ndarray:
    """Indice de case pour chaque point ; -1 si le point tombe hors grille (on prend alors la case la plus proche)."""
    q, r = layout.locate(x, y)
    lookup = {(int(a), int(b)): i for i, (a, b) in enumerate(zip(tiles["q"], tiles["r"]))}
    idx = np.array([lookup.get((int(a), int(b)), -1) for a, b in zip(q, r)])
    missing = np.where(idx < 0)[0]
    if len(missing):
        tx, ty = tiles["x"].to_numpy(), tiles["y"].to_numpy()
        px, py = np.asarray(x, dtype=float), np.asarray(y, dtype=float)
        for m in missing:
            d = (tx - px[m]) ** 2 + (ty - py[m]) ** 2
            nearest = int(np.argmin(d))
            if d[nearest] < (layout.spacing * 2) ** 2:
                idx[m] = nearest
    return idx
