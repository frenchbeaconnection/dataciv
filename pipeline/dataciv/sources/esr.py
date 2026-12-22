"""Ministère de l'Enseignement supérieur : effectifs d'étudiants inscrits par commune (atlas régional)."""
from __future__ import annotations

import pandas as pd

from ..common import ods_export, parent_commune, to_num, url

YEAR = "2024-25"
INGENIEURS = ("GE", "ING_autres", "INP", "UT")


def load() -> pd.DataFrame:
    df = ods_export(
        url("esr"),
        f"esr_{YEAR}.csv",
        select="geo_id, regroupement, sum(effectif) as effectif",
        group_by="geo_id, regroupement",
        where=f"niveau_geographique='Commune' and annee_universitaire='{YEAR}'",
    )
    df["effectif"] = to_num(df["effectif"]).fillna(0)
    df["commune"] = df["geo_id"].map(parent_commune)
    total = df[df["regroupement"] == "TOTAL"].groupby("commune")["effectif"].sum()
    univ = df[df["regroupement"] == "UNIV"].groupby("commune")["effectif"].sum()
    ing = df[df["regroupement"].isin(INGENIEURS)].groupby("commune")["effectif"].sum()
    return pd.DataFrame({"etudiants": total, "etudiants_univ": univ, "etudiants_ing": ing}).fillna(0)
