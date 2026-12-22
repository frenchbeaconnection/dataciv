"""Ministère de la Culture : monuments historiques (base Mérimée) et fréquentation des musées de France."""
from __future__ import annotations

import pandas as pd

from ..common import TO_L93, fetch, parent_commune, to_num, url


def monuments() -> pd.DataFrame:
    cols = ["Reference", "Titre_editorial_de_la_notice", "Domaine", "Typologie_de_la_protection",
            "COG_Insee_lors_de_la_protection", "coordonnees_au_format_WGS84"]
    df = pd.read_csv(fetch(url("merimee"), "merimee.csv"), sep="|", dtype=str, usecols=cols, on_bad_lines="skip")
    coords = df["coordonnees_au_format_WGS84"].str.split(",", expand=True)
    df["lat"], df["lon"] = to_num(coords[0]), to_num(coords[1])
    df = df.dropna(subset=["lat", "lon"])
    df = df[(df["lon"].between(-5.5, 10)) & (df["lat"].between(41, 51.5))]
    df["x"], df["y"] = TO_L93.transform(df["lon"].to_numpy(), df["lat"].to_numpy())
    df["classe"] = df["Typologie_de_la_protection"].str.contains("classé", case=False, na=False)
    df["religieux"] = df["Domaine"].str.contains("religieuse", case=False, na=False)
    return df.rename(columns={"Titre_editorial_de_la_notice": "nom"})[["nom", "x", "y", "classe", "religieux"]]


def musees() -> pd.DataFrame:
    """Entrées de la dernière année disponible pour chaque musée de France ouvert."""
    df = pd.read_csv(fetch(url("musees"), "musees.csv"), sep=";", dtype=str)
    df["total"] = to_num(df["total"])
    df["annee"] = to_num(df["annee"])
    df = df[(df["ferme"] != "OUI") & df["total"].notna() & (df["total"] > 0)]
    last = df.sort_values("annee").groupby("IDMuseofile").tail(1)
    last["commune"] = last["codeInseeCommune"].map(parent_commune)
    return last[["nom_du_musee", "ville", "commune", "annee", "total"]].rename(columns={"nom_du_musee": "nom"})
