"""Correspondances entre nomenclatures officielles (NA88) et vocabulaire du jeu."""
from __future__ import annotations


def _r(a: int, b: int) -> list[str]:
    return [f"{i:02d}" for i in range(a, b + 1)]


# Catégories de citoyens (spécialistes) d'après le secteur NA88 de l'emploi salarié.
WORKFORCE = {
    "ingenieurs": {"label": "Ingénieurs, codeurs et scientifiques", "na88": ["26", "62", "63", "71", "72"]},
    "ouvriers": {"label": "Ouvriers de l'industrie", "na88": [c for c in _r(5, 33) if c != "26"]},
    "batisseurs": {"label": "Bâtisseurs", "na88": _r(41, 43)},
    "marchands": {"label": "Marchands", "na88": _r(45, 47)},
    "financiers": {"label": "Financiers", "na88": _r(64, 66) + ["68"]},
    "logisticiens": {"label": "Logisticiens", "na88": _r(49, 53)},
    "hotes": {"label": "Hôtes et restaurateurs", "na88": ["55", "56", "79"]},
    "artistes": {"label": "Créatifs et artistes", "na88": _r(58, 60) + _r(73, 74) + _r(90, 93)},
    "soignants": {"label": "Soignants", "na88": _r(86, 88) + ["75"]},
    "enseignants": {"label": "Enseignants", "na88": ["85"]},
    "administrateurs": {"label": "Administrateurs et services", "na88": ["69", "70", "77", "78", "80", "81", "82", "84"] + _r(94, 99)},
    "energeticiens": {"label": "Énergie et environnement", "na88": _r(35, 39)},
    "agriculteurs": {"label": "Agriculteurs", "na88": _r(1, 3)},
}

# Districts : spécialisations industrielles réelles, attribuées par quotient de localisation.
DISTRICTS = {
    "campus": {"label": "Campus", "title": "Ville universitaire", "na88": ["72", "71"], "yield": "science"},
    "numerique": {"label": "Cité numérique", "title": "Cité numérique", "na88": ["62", "63", "58", "61"], "yield": "science"},
    "finance": {"label": "Quartier financier", "title": "Place financière", "na88": _r(64, 66), "yield": "gold"},
    "aerospatial": {"label": "Arsenal aérospatial", "title": "Capitale aérospatiale", "na88": ["30"], "yield": "production"},
    "automobile": {"label": "Usines automobiles", "title": "Cité automobile", "na88": ["29"], "yield": "production"},
    "chimie": {"label": "Pôle chimique", "title": "Ville de la chimie", "na88": ["19", "20", "22"], "yield": "production"},
    "pharma": {"label": "Pôle pharmaceutique", "title": "Laboratoire de France", "na88": ["21"], "yield": "science"},
    "metallurgie": {"label": "Forges", "title": "Cité des forges", "na88": ["24", "25"], "yield": "production"},
    "electronique": {"label": "Vallée électronique", "title": "Vallée électronique", "na88": ["26", "27"], "yield": "science"},
    "mecanique": {"label": "Ateliers mécaniques", "title": "Ville mécanicienne", "na88": ["28", "33"], "yield": "production"},
    "agroalimentaire": {"label": "Pôle agroalimentaire", "title": "Grenier gourmand", "na88": _r(10, 12), "yield": "food"},
    "textile": {"label": "Textile et luxe", "title": "Ville du textile", "na88": _r(13, 15), "yield": "gold"},
    "bois": {"label": "Bois et papier", "title": "Ville forestière", "na88": ["16", "17", "18", "31"], "yield": "production"},
    "energie": {"label": "Centrale énergétique", "title": "Cité de l'énergie", "na88": ["35"], "yield": "production"},
    "logistique": {"label": "Plateforme logistique", "title": "Carrefour logistique", "na88": _r(49, 53), "yield": "gold"},
    "commerce": {"label": "Place marchande", "title": "Ville marchande", "na88": ["46"], "yield": "gold"},
    "tourisme": {"label": "Quartier touristique", "title": "Station touristique", "na88": ["55", "56", "79"], "yield": "gold"},
    "culture": {"label": "Quartier des théâtres", "title": "Ville d'art", "na88": ["59", "60", "90", "91", "93"], "yield": "culture"},
    "sante": {"label": "Pôle santé", "title": "Ville hospitalière", "na88": _r(86, 88), "yield": "food"},
}

INDUSTRY_NA88 = _r(5, 33)
RESEARCH_NA88 = ["62", "63", "71", "72"]
