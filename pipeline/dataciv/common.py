"""Outils partagés : configuration, cache HTTP, projection, codes communes."""
from __future__ import annotations

import io
import json
import time
import zipfile
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlencode

import pandas as pd
import requests
import yaml
from pyproj import Transformer

ROOT = Path(__file__).resolve().parent.parent

METRO_REGIONS = ["11", "24", "27", "28", "32", "44", "52", "53", "75", "76", "84", "93", "94"]

REGION_NAMES = {
    "11": "Île-de-France", "24": "Centre-Val de Loire", "27": "Bourgogne-Franche-Comté",
    "28": "Normandie", "32": "Hauts-de-France", "44": "Grand Est", "52": "Pays de la Loire",
    "53": "Bretagne", "75": "Nouvelle-Aquitaine", "76": "Occitanie",
    "84": "Auvergne-Rhône-Alpes", "93": "Provence-Alpes-Côte d'Azur", "94": "Corse",
}

TO_L93 = Transformer.from_crs("EPSG:4326", "EPSG:2154", always_xy=True)
TO_WGS = Transformer.from_crs("EPSG:2154", "EPSG:4326", always_xy=True)

_session = requests.Session()
_session.headers["User-Agent"] = "DataCiv-pipeline/0.1 (open data game)"


@lru_cache(maxsize=1)
def config() -> dict:
    return yaml.safe_load((ROOT / "config.yaml").read_text())


def url(key: str) -> str:
    return config()["urls"][key]


def cache_dir() -> Path:
    path = ROOT / config()["cache_dir"]
    path.mkdir(parents=True, exist_ok=True)
    return path


def out_dir() -> Path:
    path = (ROOT / config()["out_dir"]).resolve()
    path.mkdir(parents=True, exist_ok=True)
    return path


def log(msg: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def fetch(source_url: str, name: str, params: dict | None = None, retries: int = 4) -> Path:
    """Télécharge une ressource une seule fois dans le cache local."""
    target = cache_dir() / name
    if target.exists() and target.stat().st_size > 0:
        return target
    full = source_url + ("?" + urlencode(params) if params else "")
    log(f"téléchargement {name} ← {full[:120]}")
    for attempt in range(retries):
        try:
            with _session.get(full, stream=True, timeout=600) as resp:
                resp.raise_for_status()
                tmp = target.with_suffix(target.suffix + ".part")
                with open(tmp, "wb") as fh:
                    for chunk in resp.iter_content(1 << 20):
                        fh.write(chunk)
                tmp.rename(target)
                return target
        except requests.RequestException as exc:
            if attempt == retries - 1:
                raise
            log(f"  nouvel essai ({exc})")
            time.sleep(2 ** attempt)
    return target


def fetch_json(source_url: str, name: str, params: dict | None = None):
    return json.loads(fetch(source_url, name, params).read_text())


def ods_export(dataset_url: str, name: str, **params) -> pd.DataFrame:
    """Export CSV complet d'un jeu Opendatasoft (API Explore v2.1)."""
    path = fetch(f"{dataset_url}/exports/csv", name, {"delimiter": ";", **params})
    return pd.read_csv(path, sep=";", dtype=str, low_memory=False)


def read_zip_member(path: Path, suffix: str, **kwargs) -> pd.DataFrame:
    with zipfile.ZipFile(path) as zf:
        member = next(n for n in zf.namelist() if n.lower().endswith(suffix.lower()))
        data = zf.read(member)
    if suffix.lower().endswith(".xlsx"):
        return pd.read_excel(io.BytesIO(data), **kwargs)
    return pd.read_csv(io.BytesIO(data), **kwargs)


def melodi_csv(dataset_id: str) -> pd.DataFrame:
    """Télécharge la dernière version CSV d'un jeu INSEE Melodi en résolvant son URL dans le catalogue."""
    catalog = fetch_json(url("melodi_catalog"), "melodi_catalog.json")
    entry = next(d for d in catalog if d["identifier"] == dataset_id)
    product = next(p for p in entry["product"] if p["format"] == "CSV")
    path = fetch(product["accessURL"], f"{dataset_id}.zip")
    return read_zip_member(path, ".csv", sep=";", dtype=str, low_memory=False)


ARRONDISSEMENTS = {"751": "75056", "132": "13055", "693": "69123"}


def parent_commune(code: str) -> str:
    """Ramène les arrondissements de Paris, Lyon et Marseille à leur commune."""
    code = str(code).zfill(5)
    if code[:3] in ARRONDISSEMENTS and code not in ARRONDISSEMENTS.values():
        if code.startswith("751") and 75101 <= int(code) <= 75120:
            return "75056"
        if code.startswith("132") and 13201 <= int(code) <= 13216:
            return "13055"
        if code.startswith("6938") and 69381 <= int(code) <= 69389:
            return "69123"
    return code


def to_num(series: pd.Series) -> pd.Series:
    return pd.to_numeric(series.astype(str).str.replace(",", ".").str.replace(" ", ""), errors="coerce")
