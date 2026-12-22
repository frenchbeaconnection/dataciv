"""Géorisques GASPAR : arrêtés de catastrophe naturelle (CatNat) et risques majeurs (DDRM) par commune."""
from __future__ import annotations

import zipfile

import pandas as pd

from ..common import fetch, parent_commune, url

CATNAT_GROUPS = {
    "inondation": ("ICB", "CMV", "IRN", "RAZ", "COB"),
    "secheresse": ("SEC",),
    "seisme": ("SEI",),
    "tempete": ("TMP", "PDN", "GRL", "VCY"),
    "mouvement": ("MVT", "GLT", "AVA", "EFA", "ECB", "LVT", "GET", "GER"),
}


def _member(zf: zipfile.ZipFile, key: str) -> str:
    return next(n for n in zf.namelist() if key in n)


def catnat() -> pd.DataFrame:
    """Nombre d'arrêtés CatNat depuis 1982 par commune et par famille de risque."""
    zf = zipfile.ZipFile(fetch(url("gaspar"), "gaspar.zip"))
    df = pd.read_csv(zf.open(_member(zf, "catnat")), sep=";", dtype=str, usecols=["code_commune", "num_risque_jo"])
    df["commune"] = df["code_commune"].map(parent_commune)
    out = pd.DataFrame(index=df["commune"].unique())
    for name, codes in CATNAT_GROUPS.items():
        out[name] = df[df["num_risque_jo"].isin(codes)].groupby("commune").size()
    return out.fillna(0)


def feux_de_foret() -> pd.Series:
    """Communes exposées au risque feu de forêt selon les DDRM (1 si exposée)."""
    zf = zipfile.ZipFile(fetch(url("gaspar"), "gaspar.zip"))
    name = _member(zf, "ddrm_risq")
    df = pd.read_csv(zf.open(name), sep=";", dtype=str)
    lib = next(c for c in df.columns if "lib_risque" in c)
    code = next(c for c in df.columns if "code_commune" in c or c == "cod_commune")
    exposed = df[df[lib].str.contains("Feu de forêt|Feux de forêt", case=False, na=False)][code].map(parent_commune)
    return pd.Series(1, index=exposed.unique(), name="feu_foret")
