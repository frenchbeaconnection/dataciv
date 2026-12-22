"""Réconciliation de toutes les sources sur trois mailles : commune, case hexagonale, aire d'attraction."""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

from .common import config, log
from .grid import assign_points, build_grid
from .hexgrid import HexLayout
from .sources import admin, aoc, culture, emploi, energie, esr, insee, landcover, relief, risques, transport
from .taxonomy import INDUSTRY_NA88, RESEARCH_NA88


@dataclass
class World:
    layout: HexLayout
    communes: pd.DataFrame
    tiles: pd.DataFrame
    jobs: pd.DataFrame  # commune x NA88 (long)
    aav: pd.DataFrame  # liste INSEE des aires d'attraction
    aav_stats: pd.DataFrame  # revenus et diplômes au niveau AAV
    museums: pd.DataFrame
    plants: pd.DataFrame
    stations: pd.DataFrame
    airports: pd.DataFrame
    ports: pd.DataFrame
    dep_names: dict


def _sum_by_tile(tiles: pd.DataFrame, idx: np.ndarray, values: pd.Series | np.ndarray) -> np.ndarray:
    values = np.asarray(values, dtype=float)
    ok = idx >= 0
    return np.bincount(idx[ok], weights=np.nan_to_num(values[ok]), minlength=len(tiles))


def build() -> World:
    com = admin.communes()
    deps = admin.departements()
    dep_to_reg = com.groupby("dep")["reg"].agg(lambda s: s.mode()[0]).to_dict()
    tiles, layout = build_grid(deps, dep_to_reg)

    log("relief et occupation du sol")
    tiles = tiles.join(relief.load(tiles, layout)).join(landcover.load(tiles, layout))

    log("données communales")
    compo, aav_list = insee.aav()
    com["aav"] = compo["AAV2020"].reindex(com.index).fillna("000")
    com = com.join(insee.revenus("COM")).join(insee.diplomes("COM"))
    jobs = emploi.load()
    pivot = jobs.pivot_table(index="commune", columns="na88", values="emplois", aggfunc="sum", fill_value=0)
    com["emplois"] = pivot.sum(axis=1).reindex(com.index).fillna(0)
    com["emplois_industrie"] = pivot[[c for c in INDUSTRY_NA88 if c in pivot]].sum(axis=1).reindex(com.index).fillna(0)
    com["emplois_recherche"] = pivot[[c for c in RESEARCH_NA88 if c in pivot]].sum(axis=1).reindex(com.index).fillna(0)
    power = energie.par_commune()
    com = com.join(power).join(esr.load()).join(risques.catnat()).join(risques.feux_de_foret())
    museums = culture.musees()
    com["entrees_musees"] = museums.groupby("commune")["total"].sum().reindex(com.index).fillna(0)
    aoc_df = aoc.load(com)
    com = com.join(aoc_df.drop(columns="aoc_noms").add_prefix("aoc_")).join(aoc_df["aoc_noms"])
    num_cols = [c for c in com.columns if c not in ("nom", "dep", "reg", "aav", "aoc_noms")]
    com[num_cols] = com[num_cols].apply(pd.to_numeric, errors="coerce")
    fill_zero = [c for c in num_cols if c not in ("revenu_median", "taux_pauvrete")]
    com[fill_zero] = com[fill_zero].fillna(0)

    com["tile"] = assign_points(tiles, layout, com["x"], com["y"])
    log(f"communes rattachées : {(com['tile'] >= 0).sum()} / {len(com)}")

    idx = com["tile"].to_numpy()
    for col in ["population", "pop15", "diplomes_sup", "bac5", "emplois", "emplois_industrie", "emplois_recherche",
                "etudiants", "etudiants_ing", "entrees_musees", "inondation", "secheresse", "seisme", "tempete",
                "mouvement", "feu_foret", "aoc_vin", "aoc_fromage", "aoc_terroir",
                *[c for c in power.columns]]:
        if col in com:
            tiles[col] = _sum_by_tile(tiles, idx, com[col])
    tiles["nb_communes"] = np.bincount(idx[idx >= 0], minlength=len(tiles))
    weights = com["population"].where(com["revenu_median"].notna(), 0)
    tiles["revenu_median"] = _sum_by_tile(tiles, idx, com["revenu_median"].fillna(0) * weights) / np.maximum(
        _sum_by_tile(tiles, idx, weights), 1
    )

    log("monuments, gares, aéroports, ports")
    mh = culture.monuments()
    mh_idx = assign_points(tiles, layout, mh["x"], mh["y"])
    tiles["monuments"] = _sum_by_tile(tiles, mh_idx, np.ones(len(mh)))
    tiles["monuments_classes"] = _sum_by_tile(tiles, mh_idx, mh["classe"].astype(float))
    tiles["monuments_religieux"] = _sum_by_tile(tiles, mh_idx, mh["religieux"].astype(float))

    stations = transport.gares()
    stations["tile"] = assign_points(tiles, layout, stations["x"], stations["y"])
    tiles["voyageurs_gares"] = _sum_by_tile(tiles, stations["tile"].to_numpy(), stations["voyageurs"])
    airports = transport.aeroports()
    airports["tile"] = assign_points(tiles, layout, airports["x"], airports["y"])
    tiles["passagers_aeroport_m"] = _sum_by_tile(tiles, airports["tile"].to_numpy(), airports["passagers_m"])
    ports = transport.ports()
    ports["tile"] = assign_points(tiles, layout, ports["x"], ports["y"])
    tiles["port_mt"] = _sum_by_tile(tiles, ports["tile"].to_numpy(), ports["tonnes_m"])

    plants = energie.installations()
    plants = plants.merge(com[["tile", "nom"]], left_on="commune", right_index=True, how="inner", suffixes=("", "_com"))
    museums = museums.merge(com[["tile"]], left_on="commune", right_index=True, how="inner")

    aav_stats = insee.revenus("AAV2020").join(insee.diplomes("AAV2020"))
    return World(
        layout=layout, communes=com, tiles=tiles, jobs=jobs, aav=aav_list, aav_stats=aav_stats,
        museums=museums, plants=plants, stations=stations, airports=airports, ports=ports,
        dep_names={k: v["nom"] for k, v in deps.items()},
    )


def top_aav(world: World) -> list[str]:
    com = world.communes
    pop = com[com["aav"] != "000"].groupby("aav")["population"].sum().sort_values(ascending=False)
    return list(pop.index[: config()["top_cities"]])
