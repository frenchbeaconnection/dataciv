"""Traduction des données réelles en langage Civilization : terrains, ressources, rendements, villes, districts, merveilles.

Chaque règle est volontairement explicite et documentée : elle est reprise telle quelle dans l'interface
(« Pourquoi ? ») pour expliquer d'où vient chaque valeur.
"""
from __future__ import annotations

import re

import numpy as np
import pandas as pd

from .aggregate import World, top_aav
from .common import REGION_NAMES, log
from .taxonomy import DISTRICTS, WORKFORCE

NAT_INCOME = 25780.0


def _log2p(x, scale):
    return np.log2(1.0 + np.asarray(x, dtype=float) / scale)


def terrain(t: pd.DataFrame) -> pd.DataFrame:
    """Terrain de base, collines et ressource de chaque case."""
    out = pd.DataFrame(index=t.index)
    mountain = (t["elev"] > 1300) | (t["glacier"] > 0.1) | ((t["elev"] > 900) & (t["relief"] > 1200))
    hills = ~mountain & ((t["elev"] > 450) | (t["relief"] > 350))
    base = t[["cultures", "prairies", "foret", "garrigue", "zones_humides"]].copy()
    base["garrigue"] += t["roche"] * 0.5
    base["zones_humides"] *= 3
    names = {"cultures": "plaine", "prairies": "prairie", "foret": "foret", "garrigue": "garrigue", "zones_humides": "marais"}
    kind = base.idxmax(axis=1).map(names)
    kind = kind.where(t["urbain"] < 0.45, "urbain")
    out["terrain"] = kind.where(~mountain, "montagne")
    out["collines"] = hills

    res = pd.Series("", index=t.index)
    rules = [
        ("ble", t["cultures"] > 0.7),
        ("betail", t["prairies"] > 0.45),
        ("bois", t["foret"] > 0.6),
        ("pierre", (t["roche"] > 0.15) & ~mountain),
        ("fruits", t["vergers"] > 0.03),
        ("olive", (t["vergers"] > 0.02) & (t["lat"] < 44.3)),
        ("vent", t.get("eolien", 0) > 80),
        ("hydro", t.get("hydraulique", 0) > 150),
        ("fromage", t["aoc_fromage"] > 0),
        ("vin", (t["vignes"] > 0.08) | (t["aoc_vin"] > 2)),
        ("uranium", t.get("nucleaire", 0) > 0),
    ]
    for name, mask in rules:
        res = res.where(~mask.fillna(False), name)
    out["ressource"] = res
    return out


def tile_yields(t: pd.DataFrame, ter: pd.DataFrame) -> pd.DataFrame:
    """Rendements de base d'une case (avant amélioration par le joueur)."""
    mountain = (ter["terrain"] == "montagne").astype(float)
    hills = ter["collines"].astype(float)
    coast = t["coast"].astype(float)
    power = t[[c for c in ["nucleaire", "hydraulique", "eolien", "solaire", "thermique", "bioenergie", "marine"] if c in t]].sum(axis=1)
    food = 0.6 + 2.2 * t["cultures"] + 1.8 * t["prairies"] + 1.2 * (t["vergers"] + t["vignes"]) + 0.6 * coast \
        - 0.8 * mountain - 0.4 * hills - 1.0 * t["glacier"]
    prod = 0.4 + 1.6 * t["foret"] + 0.9 * hills + 1.2 * mountain + 0.6 * _log2p(t["emplois_industrie"], 800) + _log2p(power, 400)
    wealth = t["population"] * t["revenu_median"].where(t["revenu_median"] > 0, NAT_INCOME)
    gold = 0.2 + 0.55 * _log2p(wealth, 2.5e8) + 0.4 * coast + 0.4 * _log2p(t["port_mt"], 2) + 0.3 * _log2p(t["passagers_aeroport_m"], 0.5)
    science = 0.45 * _log2p(t["etudiants"], 600) + 0.35 * _log2p(t["emplois_recherche"], 400)
    culture = 0.45 * _log2p(t["monuments_classes"], 2) + 0.45 * _log2p(t["entrees_musees"], 40000)
    faith = 0.5 * _log2p(t["monuments_religieux"], 4)
    y = pd.DataFrame({"food": food, "production": prod, "gold": gold, "science": science, "culture": culture, "faith": faith})
    return y.clip(lower=0).round(1)


def _lq_table(world: World, codes_by_city: dict[int, list[str]]):
    jobs = world.jobs
    nat = jobs.groupby("na88")["emplois"].sum()
    nat_total = nat.sum()
    city_of = {c: cid for cid, codes in codes_by_city.items() for c in codes}
    j = jobs.assign(city=jobs["commune"].map(city_of)).dropna(subset=["city"])
    by_city = j.pivot_table(index="city", columns="na88", values="emplois", aggfunc="sum", fill_value=0)
    return by_city, nat, nat_total


def _share(row: pd.Series, codes: list[str]) -> float:
    return float(row.reindex(codes).fillna(0).sum())


SPLIT_AAV_POP = 3_000_000
SPLIT_MIN_POP = 150_000


def city_keys(com: pd.DataFrame) -> pd.Series:
    """Clé de ville par commune : l'aire d'attraction, découpée par département au-delà de 3 M d'habitants."""
    keys = com["aav"].copy()
    aav_pop = com.groupby("aav")["population"].sum()
    for code in aav_pop[(aav_pop > SPLIT_AAV_POP) & (aav_pop.index != "000")].index:
        members = com[com["aav"] == code]
        by_dep = members.groupby("dep")["population"].sum()
        main = by_dep.idxmax()
        for dep, pop in by_dep.items():
            target = dep if pop >= SPLIT_MIN_POP else main
            keys[members.index[members["dep"] == dep]] = f"{code}-{target}"
    return keys


def cities(world: World, tiles: pd.DataFrame) -> tuple[list[dict], np.ndarray, dict]:
    com = world.communes.copy()
    com["cle"] = city_keys(com)
    pop = com[com["aav"] != "000"].groupby("cle")["population"].sum().sort_values(ascending=False)
    chosen = list(pop.index[: len(top_aav(world))])
    owner = np.full(len(tiles), -1)
    used_tiles: dict[int, int] = {}
    city_rows = []
    for key in chosen:
        members = com[(com["cle"] == key) & (com["tile"] >= 0)]
        if members.empty:
            continue
        free = [int(t) for t in members.sort_values("population", ascending=False)["tile"] if int(t) not in used_tiles]
        if not free:
            continue
        center = free[0]
        cid = len(city_rows)
        used_tiles[center] = cid
        city_rows.append({"id": cid, "aav": key.split("-")[0], "cle": key, "tile": center, "communes": list(members.index)})

    # Territoire : chaque case revient à la ville la plus peuplée parmi ses communes.
    key_to_city = {c["cle"]: c["id"] for c in city_rows}
    top = com[com["tile"] >= 0].groupby(["tile", "cle"])["population"].sum().reset_index()
    top = top.sort_values("population").groupby("tile").tail(1)
    for tile, key in zip(top["tile"], top["cle"]):
        if key in key_to_city:
            owner[int(tile)] = key_to_city[key]
    for c in city_rows:
        owner[c["tile"]] = c["id"]

    by_city, nat, nat_total = _lq_table(world, {c["id"]: c["communes"] for c in city_rows})
    nat_workforce = {k: _share(nat, v["na88"]) / nat_total for k, v in WORKFORCE.items()}
    nat_students = com["etudiants"].sum() / com["population"].sum()

    out = []
    for c in city_rows:
        members = com.loc[c["communes"]]
        pop = float(members["population"].sum())
        row = by_city.loc[c["id"]] if c["id"] in by_city.index else pd.Series(dtype=float)
        total_jobs = float(row.sum()) if len(row) else 0.0
        stats = world.aav_stats.loc[c["aav"]] if c["aav"] in world.aav_stats.index else pd.Series(dtype=float)
        workforce = {k: round(_share(row, v["na88"]) / total_jobs, 4) if total_jobs else 0 for k, v in WORKFORCE.items()}

        districts = []
        for key, d in DISTRICTS.items():
            jobs_d = _share(row, d["na88"])
            nat_share = _share(nat, d["na88"]) / nat_total
            if total_jobs == 0 or nat_share == 0:
                continue
            lq = (jobs_d / total_jobs) / nat_share
            if key == "campus":
                lq = max(lq, (members["etudiants"].sum() / max(pop, 1)) / nat_students)
            if lq >= 1.4 and jobs_d >= max(400, 0.01 * total_jobs):
                districts.append({"id": key, "lq": round(lq, 2), "emplois": int(jobs_d), "score": lq * np.log10(jobs_d)})
        districts = sorted(districts, key=lambda d: -d["score"])[: 2 + min(3, int(np.log10(max(pop, 10)) - 4))]
        for d in districts:
            d.pop("score")

        if c["cle"] != c["aav"]:
            name = members.sort_values("population").iloc[-1]["nom"]
            weights = members["population"].where(members["revenu_median"].notna(), 0)
            income = float((members["revenu_median"].fillna(0) * weights).sum() / max(weights.sum(), 1))
        else:
            name = str(world.aav.loc[c["aav"], "LIBAAV2020"]) if c["aav"] in world.aav.index else members.iloc[0]["nom"]
            if "(partie française)" in name:
                name = re.sub(r"\s*\(partie française\)$", "", name)
                if name not in set(members["nom"]):
                    name = members.sort_values("population").iloc[-1]["nom"]
            income = float(stats.get("revenu_median", np.nan)) if len(stats) else None
        center = tiles.loc[c["tile"]]
        out.append({
            "id": c["id"], "nom": name, "aav": c["cle"], "tile": c["tile"],
            "reg": center["reg"], "dep": center["dep"],
            "population": int(pop),
            "revenu_median": income,
            "taux_pauvrete": float(stats.get("taux_pauvrete", np.nan)) if len(stats) else None,
            "part_diplomes_sup": round(float(members["diplomes_sup"].sum() / max(members["pop15"].sum(), 1)), 4),
            "part_bac5": round(float(members["bac5"].sum() / max(members["pop15"].sum(), 1)), 4),
            "etudiants": int(members["etudiants"].sum()),
            "emplois": int(total_jobs),
            "entrees_musees": int(members["entrees_musees"].sum()),
            "citoyens": workforce,
            "districts": districts,
            "titre": DISTRICTS[districts[0]["id"]]["title"] if districts else None,
            "nb_communes": len(members),
        })
    log(f"villes : {len(out)}")
    return out, owner, nat_workforce


def _plant_name(raw: str) -> str:
    m = re.search(r"CENTRALE (?:NUCLEAIRE|HYDRAULIQUE)? ?(?:DE |D'|DU )?([A-Z' -]+?)(?:[ -]\d+)?$", raw.upper())
    return m.group(1).strip().title() if m else raw.title()


def wonders(world: World, tiles: pd.DataFrame, owner: np.ndarray) -> list[dict]:
    """Merveilles choisies par règles publiées."""
    out: list[dict] = []

    def add(name, kind, tile, rule, value, unit, effect):
        tile = int(tile)
        if tile < 0 or any(w["nom"] == name for w in out):
            return
        out.append({"id": len(out), "nom": name, "kind": kind, "tile": tile, "city": int(owner[tile]),
                    "regle": rule, "valeur": round(float(value), 2), "unite": unit, "effet": effect})

    museums = world.museums.assign(reg=world.museums["tile"].map(tiles["reg"]))
    best = museums.sort_values("total", ascending=False).groupby("reg").head(1)
    for _, m in best.iterrows():
        name = m["nom"][0].upper() + m["nom"][1:]
        if not re.search(r"[A-ZÉ]", name[1:]):
            name = f"{name} de {str(m['ville']).title()}"
        add(name, "musee", m["tile"], "Musée de France le plus visité de chaque région", m["total"], "entrées/an", {"culture": 4, "gold": 2})

    plants = world.plants.copy()
    plants["site"] = plants["nominstallation"].map(_plant_name)
    for filiere, n, eff in [("Nucléaire", 4, {"production": 5}), ("Hydraulique", 2, {"production": 3, "food": 1})]:
        sites = plants[plants["filiere"] == filiere].groupby(["site", "tile"])["mw"].sum().sort_values(ascending=False).head(n)
        for (site, tile), mw in sites.items():
            label = "Centrale nucléaire" if filiere == "Nucléaire" else "Barrage"
            add(f"{label} de {site}", "energie", tile, f"{n} plus puissants sites {filiere.lower()}s", mw, "MW", eff)

    for _, s in world.stations.sort_values("voyageurs", ascending=False).head(3).iterrows():
        add(s["nom"], "gare", s["tile"], "3 gares les plus fréquentées", s["voyageurs"], "voyageurs/an", {"gold": 3})
    for _, a in world.airports.head(2).iterrows():
        add(f"Aéroport {a['nom']}", "aeroport", a["tile"], "2 premiers aéroports (UAF)", a["passagers_m"], "M passagers", {"gold": 4})
    for _, p in world.ports.head(2).iterrows():
        add(f"Grand port de {p['nom']}", "port", p["tile"], "2 premiers grands ports maritimes", p["tonnes_m"], "Mt", {"gold": 3, "production": 2})

    students = world.communes.sort_values("etudiants", ascending=False).head(5)
    for code, c in students.iterrows():
        add(f"Université de {c['nom']}", "universite", c["tile"], "5 communes aux plus gros effectifs étudiants", c["etudiants"], "étudiants", {"science": 5})

    top = tiles["elev_max"].idxmax()
    add("Mont Blanc", "nature", top, "Point culminant de la grille (altimétrie IGN)", tiles.loc[top, "elev_max"], "m", {"culture": 3, "faith": 2})
    forest = tiles["foret"].idxmax()
    add("Grande forêt", "nature", forest, "Case la plus boisée (Corine)", tiles.loc[forest, "foret"] * 100, "% de forêt", {"production": 2, "culture": 1})
    vine = tiles["vignes"].idxmax()
    add("Grand cru", "nature", vine, "Case la plus viticole (Corine)", tiles.loc[vine, "vignes"] * 100, "% de vignes", {"gold": 3, "culture": 2})
    log(f"merveilles : {len(out)}")
    return out


def departements(world: World, tiles: pd.DataFrame) -> pd.DataFrame:
    com = world.communes
    g = com.groupby("dep")
    power_cols = [c for c in ["nucleaire", "hydraulique", "eolien", "solaire", "thermique", "bioenergie", "marine"] if c in com]
    renew = [c for c in ["hydraulique", "eolien", "solaire", "bioenergie", "marine"] if c in com]
    jobs = world.jobs.assign(dep=world.jobs["commune"].map(com["dep"]))
    jdep = jobs.pivot_table(index="dep", columns="na88", values="emplois", aggfunc="sum", fill_value=0)
    wealth = (com["revenu_median"] * com["population"]).groupby(com["dep"]).sum() / com["population"].where(com["revenu_median"].notna(), 0).groupby(com["dep"]).sum()
    t = tiles.groupby("dep")
    df = pd.DataFrame({
        "nom": pd.Series(world.dep_names),
        "reg": g["reg"].first(),
        "population": g["population"].sum(),
        "densite": g["population"].sum() / (g["surface_ha"].sum() / 100),
        "revenu_median": wealth,
        "part_diplomes_sup": g["diplomes_sup"].sum() / g["pop15"].sum() * 100,
        "part_bac5": g["bac5"].sum() / g["pop15"].sum() * 100,
        "emplois_salaries": g["emplois"].sum(),
        "part_industrie": g["emplois_industrie"].sum() / g["emplois"].sum() * 100,
        "part_ingenieurs": jdep[[c for c in WORKFORCE["ingenieurs"]["na88"] if c in jdep]].sum(axis=1) / jdep.sum(axis=1) * 100,
        "part_tourisme": jdep[[c for c in WORKFORCE["hotes"]["na88"] if c in jdep]].sum(axis=1) / jdep.sum(axis=1) * 100,
        "etudiants_pour_1000": g["etudiants"].sum() / g["population"].sum() * 1000,
        "monuments_classes": t["monuments_classes"].sum(),
        "entrees_musees": g["entrees_musees"].sum(),
        "puissance_mw": g[power_cols].sum().sum(axis=1),
        "part_renouvelable": g[renew].sum().sum(axis=1) / g[power_cols].sum().sum(axis=1).replace(0, np.nan) * 100,
        "catnat_inondation": g["inondation"].sum() / g.size(),
        "catnat_secheresse": g["secheresse"].sum() / g.size(),
        "part_foret": t["foret"].mean() * 100,
        "part_vignes": t["vignes"].mean() * 100,
        "altitude_moyenne": t["elev"].mean(),
        "voyageurs_gares": t["voyageurs_gares"].sum(),
    })
    df = df.dropna(subset=["reg"])
    df.index.name = "code"
    return df


DEP_COLUMNS = {
    "population": ("Population", "hab.", "INSEE"),
    "densite": ("Densité", "hab./km²", "INSEE, IGN"),
    "revenu_median": ("Niveau de vie médian", "€/an", "INSEE Filosofi"),
    "part_diplomes_sup": ("Diplômés du supérieur", "%", "INSEE RP"),
    "part_bac5": ("Bac+5 et plus", "%", "INSEE RP"),
    "emplois_salaries": ("Emplois salariés privés", "emplois", "URSSAF"),
    "part_industrie": ("Part de l'industrie", "%", "URSSAF"),
    "part_ingenieurs": ("Ingénieurs, codeurs, scientifiques", "%", "URSSAF"),
    "part_tourisme": ("Hôtellerie-restauration-tourisme", "%", "URSSAF"),
    "etudiants_pour_1000": ("Étudiants pour 1 000 hab.", "‰", "MESR"),
    "monuments_classes": ("Monuments classés", "monuments", "Mérimée"),
    "entrees_musees": ("Entrées dans les musées", "entrées/an", "Ministère de la Culture"),
    "puissance_mw": ("Puissance électrique installée", "MW", "ODRÉ"),
    "part_renouvelable": ("Part renouvelable", "%", "ODRÉ"),
    "catnat_inondation": ("Arrêtés inondation par commune", "arrêtés", "Géorisques"),
    "catnat_secheresse": ("Arrêtés sécheresse par commune", "arrêtés", "Géorisques"),
    "part_foret": ("Part de forêt", "%", "Corine Land Cover"),
    "part_vignes": ("Part de vignes", "%", "Corine Land Cover"),
    "altitude_moyenne": ("Altitude moyenne", "m", "IGN"),
    "voyageurs_gares": ("Voyageurs en gare", "voyageurs/an", "SNCF"),
}

REGIONS = REGION_NAMES
