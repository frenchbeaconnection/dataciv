"""Transport : fréquentation des gares SNCF (open data SNCF), aéroports et grands ports maritimes.

Aéroports : trafic passagers 2023 publié par l'Union des aéroports français (millions, arrondi).
Ports : trafic total 2023 des grands ports maritimes publié par le ministère de la Mer (millions de tonnes, arrondi).
"""
from __future__ import annotations

import pandas as pd

from ..common import TO_L93, ods_export, to_num, url

AEROPORTS = [
    ("Paris-Charles-de-Gaulle", 2.55, 49.01, 67.4), ("Paris-Orly", 2.36, 48.73, 32.3),
    ("Nice-Côte d'Azur", 7.21, 43.66, 14.8), ("Lyon-Saint-Exupéry", 5.08, 45.73, 9.9),
    ("Marseille-Provence", 5.22, 43.44, 10.1), ("Toulouse-Blagnac", 1.37, 43.63, 7.0),
    ("Bâle-Mulhouse", 7.53, 47.60, 8.0), ("Bordeaux-Mérignac", -0.71, 44.83, 6.1),
    ("Nantes-Atlantique", -1.61, 47.15, 6.6), ("Paris-Beauvais", 2.11, 49.45, 6.2),
    ("Lille-Lesquin", 3.09, 50.56, 2.3), ("Montpellier-Méditerranée", 3.96, 43.58, 1.8),
    ("Ajaccio", 8.80, 41.92, 1.6), ("Bastia", 9.48, 42.55, 1.5), ("Biarritz", -1.52, 43.47, 1.2),
    ("Strasbourg", 7.63, 48.54, 1.0), ("Brest", -4.42, 48.45, 0.9), ("Rennes", -1.73, 48.07, 0.7),
    ("Figari", 9.10, 41.50, 0.8), ("Toulon-Hyères", 6.15, 43.10, 0.5),
]

PORTS = [
    ("Marseille-Fos", 4.90, 43.40, 70), ("Le Havre", 0.15, 49.47, 60), ("Dunkerque", 2.30, 51.05, 46),
    ("Nantes-Saint-Nazaire", -2.20, 47.27, 28), ("Rouen", 1.03, 49.44, 22), ("Calais", 1.87, 50.97, 40),
    ("La Rochelle", -1.22, 46.15, 10), ("Bordeaux", -0.55, 44.86, 6), ("Sète", 3.70, 43.40, 4),
    ("Brest", -4.48, 48.38, 2), ("Bayonne", -1.49, 43.52, 2), ("Toulon", 5.92, 43.12, 2),
]


def _points(rows, value_name: str) -> pd.DataFrame:
    df = pd.DataFrame(rows, columns=["nom", "lon", "lat", value_name])
    df["x"], df["y"] = TO_L93.transform(df["lon"].to_numpy(), df["lat"].to_numpy())
    return df


def aeroports() -> pd.DataFrame:
    return _points(AEROPORTS, "passagers_m")


def ports() -> pd.DataFrame:
    return _points(PORTS, "tonnes_m")


def gares() -> pd.DataFrame:
    geo = ods_export(url("sncf_gares"), "sncf_gares.csv", select="nom, codes_uic, position_geographique")
    freq = ods_export(url("sncf_frequentation"), "sncf_frequentation.csv")
    year_col = sorted(c for c in freq.columns if c.startswith("total_voyageurs_20") and "non" not in c)[-1]
    freq["voyageurs"] = to_num(freq[year_col])
    freq["uic"] = freq["code_uic_complet"].str.slice(-8)
    geo["uic"] = geo["codes_uic"].str.split(";").str[0].str.slice(-8)
    coords = geo["position_geographique"].str.split(",", expand=True)
    geo["lat"], geo["lon"] = to_num(coords[0]), to_num(coords[1])
    df = freq.merge(geo[["uic", "lat", "lon"]], on="uic", how="inner").dropna(subset=["lat", "lon", "voyageurs"])
    df["x"], df["y"] = TO_L93.transform(df["lon"].to_numpy(), df["lat"].to_numpy())
    return df.rename(columns={"nom_gare": "nom"})[["nom", "x", "y", "voyageurs"]]
