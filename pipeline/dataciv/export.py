"""Écriture des fichiers JSON consommés par le moteur et l'interface."""
from __future__ import annotations

import json
import math
from datetime import date

import numpy as np
import pandas as pd

from .common import config, log, out_dir
from .taxonomy import DISTRICTS, WORKFORCE
from .translate import DEP_COLUMNS, REGIONS

SOURCES = [
    ("admin", "Communes et contours administratifs", "IGN / geo.api.gouv.fr", "https://geo.api.gouv.fr"),
    ("relief", "Altimétrie RGE ALTI", "IGN Géoplateforme", "https://geoservices.ign.fr/services-geoplateforme-altimetrie"),
    ("corine", "Corine Land Cover 2018", "Copernicus / EEA", "https://land.copernicus.eu/en/products/corine-land-cover"),
    ("aav", "Aires d'attraction des villes 2020", "INSEE", "https://www.insee.fr/fr/information/4803954"),
    ("filosofi", "Filosofi 2023 : niveau de vie", "INSEE (Melodi)", "https://api.insee.fr/melodi"),
    ("rp", "Recensement : diplômes et formation", "INSEE (Melodi)", "https://api.insee.fr/melodi"),
    ("urssaf", "Effectifs salariés par commune et APE", "URSSAF", "https://open.urssaf.fr"),
    ("odre", "Registre national des installations électriques", "ODRÉ / RTE", "https://odre.opendatasoft.com"),
    ("gaspar", "Arrêtés CatNat et risques majeurs (GASPAR)", "Géorisques", "https://www.georisques.gouv.fr"),
    ("merimee", "Monuments historiques (Mérimée)", "Ministère de la Culture", "https://www.data.gouv.fr/fr/datasets/immeubles-proteges-au-titre-des-monuments-historiques-2/"),
    ("musees", "Fréquentation des musées de France", "Ministère de la Culture", "https://www.data.gouv.fr/fr/datasets/frequentation-des-musees-de-france-1/"),
    ("esr", "Effectifs d'étudiants inscrits", "MESR", "https://data.enseignementsup-recherche.gouv.fr"),
    ("inao", "Aires et produits AOC/AOP", "INAO", "https://www.data.gouv.fr/fr/datasets/aires-et-produits-aoc-aop-et-igp/"),
    ("sncf", "Fréquentation des gares", "SNCF Voyageurs", "https://ressources.data.sncf.com"),
    ("uaf", "Trafic des aéroports 2023 (arrondi)", "Union des aéroports français", "https://www.aeroport.fr"),
    ("ports", "Trafic des grands ports maritimes 2023 (arrondi)", "Ministère de la Mer", "https://www.mer.gouv.fr"),
]

POWER = ["nucleaire", "hydraulique", "eolien", "solaire", "thermique", "bioenergie", "marine"]


def _clean(v):
    if isinstance(v, (np.integer,)):
        return int(v)
    if isinstance(v, (np.floating, float)):
        if math.isnan(v):
            return None
        return round(float(v), 3 if abs(v) < 100 else 1)
    if isinstance(v, (np.bool_,)):
        return bool(v)
    if isinstance(v, dict):
        return {k: _clean(x) for k, x in v.items()}
    if isinstance(v, list):
        return [_clean(x) for x in v]
    return v


def _col(series: pd.Series, digits: int = 0):
    s = series.fillna(0)
    if digits == 0:
        return [int(round(v)) for v in s]
    return [round(float(v), digits) for v in s]


def write(world, tiles: pd.DataFrame, ter: pd.DataFrame, yields: pd.DataFrame, owner: np.ndarray,
          cities: list[dict], wonders: list[dict], deps: pd.DataFrame, nat_workforce: dict) -> None:
    nc = tiles["nb_communes"].clip(lower=1)
    power = tiles[[c for c in POWER if c in tiles]]
    wonder_at = np.full(len(tiles), -1)
    for w in wonders:
        if wonder_at[w["tile"]] < 0:
            wonder_at[w["tile"]] = w["id"]

    cols = {
        "q": _col(tiles["q"]), "r": _col(tiles["r"]), "dep": list(tiles["dep"]), "reg": list(tiles["reg"]),
        "terrain": list(ter["terrain"]), "collines": _col(ter["collines"].astype(int)), "cote": _col(tiles["coast"].astype(int)),
        "ressource": list(ter["ressource"]), "altitude": _col(tiles["elev"]),
        "population": _col(tiles["population"]), "revenu": _col(tiles["revenu_median"]),
        "diplomes": _col(tiles["diplomes_sup"] / tiles["pop15"].replace(0, np.nan) * 100, 1),
        "etudiants": _col(tiles["etudiants"]), "emplois": _col(tiles["emplois"]),
        "energie_mw": _col(power.sum(axis=1)), "energie_type": list(power.idxmax(axis=1).where(power.sum(axis=1) > 1, "")),
        "risque_inondation": _col(tiles["inondation"] / nc, 2), "risque_secheresse": _col(tiles["secheresse"] / nc, 2),
        "risque_seisme": _col(tiles["seisme"] / nc, 2), "risque_tempete": _col(tiles["tempete"] / nc, 2),
        "risque_mouvement": _col(tiles["mouvement"] / nc, 2), "risque_feu": _col(tiles["feu_foret"] / nc, 2),
        "monuments": _col(tiles["monuments_classes"]), "musees": _col(tiles["entrees_musees"]),
        "foret": _col(tiles["foret"] * 100), "cultures": _col(tiles["cultures"] * 100),
        "vignes": _col(tiles["vignes"] * 100), "urbain": _col(tiles["urbain"] * 100),
        "food": _col(yields["food"], 1), "production": _col(yields["production"], 1), "gold": _col(yields["gold"], 1),
        "science": _col(yields["science"], 1), "culture": _col(yields["culture"], 1), "faith": _col(yields["faith"], 1),
        "ville": [int(v) for v in owner], "merveille": [int(v) for v in wonder_at],
    }

    world_json = {
        "meta": {
            "genere": date.today().isoformat(), "hexKm": config()["hex_km"], "hexSize": world.layout.size,
            "projection": "EPSG:2154", "nbCases": len(tiles),
            "sources": [{"id": i, "nom": n, "producteur": p, "url": u} for i, n, p, u in SOURCES],
        },
        "regions": [{"code": c, "nom": n} for c, n in REGIONS.items()],
        "departements": [{"code": c, "nom": r["nom"], "reg": r["reg"]} for c, r in deps.iterrows()],
        "citoyens": {k: {"label": v["label"], "national": round(nat_workforce[k], 4)} for k, v in WORKFORCE.items()},
        "districts": {k: {"label": v["label"], "titre": v["title"], "rendement": v["yield"]} for k, v in DISTRICTS.items()},
        "tiles": cols,
        "villes": _clean(cities),
        "merveilles": _clean(wonders),
    }
    explorer = {
        "colonnes": [{"cle": k, "label": l, "unite": u, "source": s} for k, (l, u, s) in DEP_COLUMNS.items()],
        "lignes": [_clean({"code": c, "nom": r["nom"], "reg": r["reg"], **{k: r[k] for k in DEP_COLUMNS}}) for c, r in deps.iterrows()],
    }
    out = out_dir()
    (out / "world.json").write_text(json.dumps(world_json, ensure_ascii=False, separators=(",", ":")))
    (out / "explorer.json").write_text(json.dumps(explorer, ensure_ascii=False, separators=(",", ":")))
    log(f"écrit {out / 'world.json'} ({(out / 'world.json').stat().st_size // 1024} Ko) et explorer.json")
