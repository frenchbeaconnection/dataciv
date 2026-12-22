"""IGN / geo.api.gouv.fr : communes (population, centre) et contours départements / régions."""
from __future__ import annotations

import pandas as pd
from shapely.geometry import shape
from shapely.ops import transform

from ..common import METRO_REGIONS, TO_L93, fetch_json, url


def communes() -> pd.DataFrame:
    rows = fetch_json(url("communes"), "communes.json")
    df = pd.DataFrame(
        {
            "code": [r["code"] for r in rows],
            "nom": [r["nom"] for r in rows],
            "population": [r.get("population") or 0 for r in rows],
            "surface_ha": [r.get("surface") or 0 for r in rows],
            "dep": [r.get("codeDepartement") for r in rows],
            "reg": [r.get("codeRegion") for r in rows],
            "lon": [r["centre"]["coordinates"][0] if r.get("centre") else None for r in rows],
            "lat": [r["centre"]["coordinates"][1] if r.get("centre") else None for r in rows],
        }
    )
    df = df[df["reg"].isin(METRO_REGIONS) & df["lon"].notna()].copy()
    df["x"], df["y"] = TO_L93.transform(df["lon"].to_numpy(), df["lat"].to_numpy())
    return df.set_index("code")


def _shapes(key: str, cache_name: str, code_filter=None) -> dict:
    gj = fetch_json(url(key), cache_name)
    out = {}
    for feat in gj["features"]:
        code = feat["properties"]["code"]
        if code_filter and not code_filter(code):
            continue
        geom = transform(TO_L93.transform, shape(feat["geometry"]))
        out[code] = {"nom": feat["properties"]["nom"], "geom": geom.buffer(0)}
    return out


def regions() -> dict:
    return _shapes("regions_geojson", "regions.geojson", lambda c: c in METRO_REGIONS)


def departements() -> dict:
    return _shapes("departements_geojson", "departements.geojson", lambda c: not c.startswith("97"))
