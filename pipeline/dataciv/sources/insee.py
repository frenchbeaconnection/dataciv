"""INSEE : aires d'attraction des villes 2020, Filosofi 2023 (revenus) et recensement (diplômes)."""
from __future__ import annotations

import io
import zipfile

import pandas as pd

from ..common import fetch, melodi_csv, to_num, url


def aav() -> tuple[pd.DataFrame, pd.DataFrame]:
    """Composition communale et liste des aires d'attraction des villes."""
    raw = zipfile.ZipFile(fetch(url("aav"), "aav.zip")).read("AAV2020_au_01-01-2024.xlsx")
    book = pd.ExcelFile(io.BytesIO(raw), engine="calamine")
    compo = pd.read_excel(book, "Composition_communale", header=5, dtype=str)
    compo = compo.rename(columns=str.upper).set_index("CODGEO")
    areas = pd.read_excel(book, "AAV2020", header=5, dtype=str).rename(columns=str.upper).set_index("AAV2020")
    return compo, areas


def _filosofi() -> pd.DataFrame:
    df = melodi_csv("DS_FILOSOFI_CC")
    df = df[df["FILOSOFI_MEASURE"].isin(["MED_SL", "PR_MD60"])]
    df = df.assign(value=to_num(df["OBS_VALUE"]))
    return df.pivot_table(index=["GEO_OBJECT", "GEO"], columns="FILOSOFI_MEASURE", values="value", aggfunc="first")


def revenus(level: str = "COM") -> pd.DataFrame:
    """Niveau de vie médian (euros/an) et taux de pauvreté (%), par commune ou par AAV2020."""
    piv = _filosofi().loc[level]
    return piv.rename(columns={"MED_SL": "revenu_median", "PR_MD60": "taux_pauvrete"})


def diplomes(level: str = "COM") -> pd.DataFrame:
    """Population de 15 ans et plus et part de diplômés du supérieur (recensement 2023)."""
    df = melodi_csv("DS_RP_DIPLOMES_PRINC")
    df = df[(df["GEO_OBJECT"] == level) & (df["SEX"] == "_T") & (df["TIME_PERIOD"] == df["TIME_PERIOD"].max())]
    df = df.assign(value=to_num(df["OBS_VALUE"]))
    piv = df.pivot_table(index="GEO", columns="EDUC", values="value", aggfunc="sum")
    total = piv.get("_T")
    return pd.DataFrame(
        {
            "pop15": total,
            "diplomes_sup": piv.get("500T702_RP"),
            "bac5": piv.get("700_RP"),
            "sans_diplome": piv.get("001T100_RP"),
        }
    )
