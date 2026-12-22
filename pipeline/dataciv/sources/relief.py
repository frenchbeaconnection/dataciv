"""IGN Géoplateforme, service d'altimétrie (RGE ALTI) : 7 points d'altitude par case."""
from __future__ import annotations

import json
import math
import time
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import pandas as pd
import requests

from ..common import TO_WGS, cache_dir, config, log, url
from ..hexgrid import HexLayout

BATCH = 100


def _query(lons: list[float], lats: list[float]) -> list[float]:
    params = {
        "lon": "|".join(f"{v:.5f}" for v in lons),
        "lat": "|".join(f"{v:.5f}" for v in lats),
        "resource": "ign_rge_alti_wld",
        "zonly": "true",
    }
    for attempt in range(8):
        try:
            resp = requests.get(url("altimetrie"), params=params, timeout=120)
            resp.raise_for_status()
            return resp.json()["elevations"]
        except (requests.RequestException, KeyError, ValueError):
            if attempt == 7:
                raise
            time.sleep(1.5 * 2 ** attempt)
    return []


def load(tiles: pd.DataFrame, layout: HexLayout) -> pd.DataFrame:
    target = cache_dir() / f"relief_{config()['hex_km']}km.json"
    if target.exists():
        samples = json.loads(target.read_text())
    else:
        offsets = [(0.0, 0.0)] + [
            (0.6 * layout.size * math.cos(math.radians(60 * i)), 0.6 * layout.size * math.sin(math.radians(60 * i)))
            for i in range(6)
        ]
        xs = np.array([x + dx for x in tiles["x"] for dx, _ in offsets])
        ys = np.array([y + dy for y in tiles["y"] for _, dy in offsets])
        lons, lats = TO_WGS.transform(xs, ys)
        chunks = [(list(lons[i : i + BATCH]), list(lats[i : i + BATCH])) for i in range(0, len(lons), BATCH)]
        log(f"altimétrie IGN : {len(lons)} points en {len(chunks)} requêtes")
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda c: _query(*c), chunks))
        samples = [v for chunk in results for v in chunk]
        target.write_text(json.dumps(samples))

    arr = np.array(samples, dtype=float).reshape(len(tiles), 7)
    arr[arr < -100] = np.nan
    arr = np.where(np.isnan(arr), 0.0, arr)
    return pd.DataFrame(
        {
            "elev": arr.mean(axis=1).round(0),
            "elev_max": arr.max(axis=1).round(0),
            "relief": (arr.max(axis=1) - arr.min(axis=1)).round(0),
        },
        index=tiles.index,
    )
