"""URSSAF : effectifs salariés privés 2024 par commune et par secteur NA88."""
from __future__ import annotations

import pandas as pd

from ..common import ods_export, parent_commune, to_num, url

YEAR = 2024


def load() -> pd.DataFrame:
    df = ods_export(
        url("urssaf"),
        f"urssaf_na88_{YEAR}.csv",
        select=f"code_commune, secteur_na88, sum(effectifs_salaries_{YEAR}) as emplois",
        group_by="code_commune, secteur_na88",
    )
    df["emplois"] = to_num(df["emplois"]).fillna(0)
    df = df[df["emplois"] > 0]
    df["na88"] = df["secteur_na88"].str.slice(0, 2)
    df["commune"] = df["code_commune"].map(parent_commune)
    return df.groupby(["commune", "na88"], as_index=False)["emplois"].sum()
