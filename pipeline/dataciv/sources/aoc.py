"""INAO : aires et produits AOC/AOP.

Le fichier ne donne pas de code commune : chaque aire est rattachée à la commune qui porte son nom
(Chablis, Roquefort-sur-Soulzon, Pauillac…). Les aires sans commune homonyme sont ignorées.
"""
from __future__ import annotations

import re
import unicodedata

import pandas as pd

from ..common import fetch, url

CATEGORIES = [
    ("huile", r"huile|olive"),
    ("fromage", r"fromage|lait|beurre|crème|creme|tomme|bleu|brie|camembert|comté|comte|roquefort|reblochon|munster|abondance|beaufort|cantal|salers|époisses|epoisses|maroilles|ossau|laguiole|chaource|langres|mont d'or|neufchâtel|pont-l'évêque|livarot|morbier|saint-nectaire|fourme"),
    ("vin", r"rouge|blanc|rosé|rose|vin|cru|champagne|crémant|cremant|cognac|armagnac|calvados|pommeau|cidre|mousseux|liquoreux|vendanges|villages|primeur|clairet"),
]


def _norm(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z]+", " ", text).strip()


def _base_name(aire: str) -> str:
    aire = re.split(r" premier cru| grand cru| villages| superieur| supérieur|-villages", aire, flags=re.I)[0]
    return _norm(aire)


def _category(produit: str) -> str:
    low = produit.lower()
    for name, pattern in CATEGORIES:
        if re.search(pattern, low):
            return name
    return "terroir"


def load(communes: pd.DataFrame) -> pd.DataFrame:
    df = pd.read_csv(fetch(url("aoc"), "aoc.csv"), sep=";", dtype=str, encoding="latin-1")
    df = df[df["Signe FR"].fillna("").str.contains("AOC") | df["Signe UE"].fillna("").str.contains("AOP")]
    df["base"] = df["Aire geographique"].map(_base_name)
    df["categorie"] = df["Produit"].map(_category)

    by_name: dict[str, str] = {}
    for code, nom, pop in communes[["nom", "population"]].sort_values("population").itertuples():
        by_name[_norm(nom)] = code
        stripped = re.sub(r" (sur|en|les|le|la|de|du|d) .*$", "", _norm(nom))
        by_name.setdefault(stripped, code)
    df["commune"] = df["base"].map(by_name)
    df = df.dropna(subset=["commune"])
    out = df.groupby(["commune", "categorie"]).size().unstack(fill_value=0)
    out["aoc_noms"] = df.groupby("commune")["Aire geographique"].agg(lambda s: sorted(set(s))[0])
    return out
