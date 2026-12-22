"""ODRÉ / RTE : registre national des installations de production d'électricité (puissance par commune et filière)."""
from __future__ import annotations

import pandas as pd

from ..common import ods_export, parent_commune, to_num, url

FILIERES = {
    "Nucléaire": "nucleaire",
    "Hydraulique": "hydraulique",
    "Eolien": "eolien",
    "Solaire": "solaire",
    "Thermique non renouvelable": "thermique",
    "Bioénergies": "bioenergie",
    "Energies Marines": "marine",
}


def installations() -> pd.DataFrame:
    """Grandes installations nommées (plus de 50 MW), pour les merveilles."""
    df = ods_export(
        url("odre"),
        "odre_grandes.csv",
        select="nominstallation, codeinseecommune, commune, filiere, puismaxinstallee",
        where="puismaxinstallee >= 50000 and regime = 'En service'",
    )
    df["mw"] = to_num(df["puismaxinstallee"]) / 1000
    df["commune"] = df["codeinseecommune"].fillna("").map(parent_commune)
    return df


def par_commune() -> pd.DataFrame:
    df = ods_export(
        url("odre"),
        "odre_commune.csv",
        select="codeinseecommune, filiere, sum(puismaxinstallee) as kw",
        group_by="codeinseecommune, filiere",
        where="regime = 'En service'",
    )
    df["mw"] = to_num(df["kw"]).fillna(0) / 1000
    df["filiere"] = df["filiere"].map(FILIERES)
    df = df.dropna(subset=["filiere", "codeinseecommune"])
    df["commune"] = df["codeinseecommune"].map(parent_commune)
    return df.pivot_table(index="commune", columns="filiere", values="mw", aggfunc="sum", fill_value=0)
