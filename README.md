# DataCiv

Un jeu de type *Civilization* alimenté par des **données ouvertes**. Chaque monde est un pays dont le terrain, les villes, les districts et les merveilles viennent des statistiques publiques. Inspiré de [usaciv](https://karpathy.ai/usaciv/) d'Andrej Karpathy, avec des mécaniques tirées du catalogue [simgrammar](https://simgrammar.com/).

**Premier monde : la France** (métropole et Corse). Vous dirigez l'une des 13 régions, à partir de 2025, un tour par trimestre, pendant 200 tours au maximum. Les 12 autres régions sont jouées par l'IA. D'autres pays suivront le même modèle.

## Des données réelles traduites en concepts de jeu (monde France)

| Donnée ouverte | Concept de jeu |
| --- | --- |
| Altimétrie IGN, Corine Land Cover | Terrain, collines, ressources et rendements des 2 924 cases de 15 km |
| Aires d'attraction des villes (INSEE) | 298 villes ; les aires de plus de 3 M d'habitants sont découpées par département |
| Effectifs salariés URSSAF (NA88) | 13 catégories de citoyens et 19 districts, attribués par quotient de localisation |
| Filosofi, Recensement (INSEE) | Revenus, pauvreté et stabilité ; diplômes et science |
| Registre ODRÉ | Parc électrique réel et marché national de l'électricité |
| GASPAR (Géorisques) | Probabilité des catastrophes par case, amplifiée par le réchauffement |
| Mérimée, fréquentation des musées | Culture et merveilles |
| MESR, INAO, SNCF, aéroports, ports | Universités, ressources de luxe AOP, merveilles de transport |

Les merveilles suivent des règles publiées dans le jeu : le musée le plus visité de chaque région, les plus grandes centrales nucléaires et hydrauliques, les gares les plus fréquentées, etc.

## Mécaniques

- Production de bâtiments, de districts et de grands projets (Grand Paris Express, Canal Seine-Nord, ITER).
- Routes commerciales, accords (énergie, commerce, recherche) et embargos.
- 26 technologies en 4 branches et 13 politiques à emplacements limités.
- Stabilité, croissance, migration entre villes, expansion culturelle et sécession.
- Climat : les émissions font monter le réchauffement, qui multiplie les catastrophes.
- Victoires :
  - scientifique : ITER plus l'arbre technologique complet ;
  - culturelle : 18 % de la culture française à partir de 2050 ;
  - au score en 2075.
- Lisibilité :
  - 8 lentilles de données ;
  - vue ville ;
  - 5 conseillers ;
  - Explorer (tableau et nuage de points des 96 départements) ;
  - infobulles « Pourquoi ? » qui décomposent chaque valeur ;
  - journal causal ;
  - brouillard de guerre.

## Architecture

```
pipeline/         Python : téléchargement, agrégation, traduction → data/world.json, data/explorer.json
packages/engine/  TypeScript pur : simulation déterministe (graine), IA, testée avec Vitest
apps/web/         Vite + React + PixiJS + Zustand ; le moteur tourne dans un Web Worker
data/             Données générées, servies telles quelles par l'application
```

L'interface est responsive. Sur ordinateur, la navigation est un rail à gauche et les panneaux s'ouvrent sur le côté. Sur mobile, la navigation passe en bas et les panneaux deviennent des tiroirs ; la carte se manipule au doigt (glisser, pincer).

## Commandes

```bash
npm install          # dépendances JavaScript
npm run dev          # application sur http://localhost:5173
npm test             # tests du moteur (dont une partie complète de 200 tours)
npm run typecheck && npm run lint
npm run build        # build statique dans apps/web/dist
```

Pour regénérer les données (environ 1 Go de téléchargements la première fois, mis en cache dans `pipeline/cache`) :

```bash
cd pipeline
python3.11 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m pytest
cd .. && npm run data
```

Les paramètres (taille des cases, nombre de villes, URL des sources) sont dans `pipeline/config.yaml`.

## Déploiement

Le build est entièrement statique : environ 600 Ko de JavaScript et 680 Ko de données JSON, soit environ 320 Ko une fois compressés en gzip.

- **GitHub Pages** : le workflow `.github/workflows/deploy.yml` vérifie le code, teste, construit et publie à chaque push sur `main`. Il faut activer *Settings → Pages → Source : GitHub Actions*.
- **Netlify** : `netlify.toml` est prêt ; il suffit de connecter le dépôt.

La partie est sauvegardée dans le navigateur (`localStorage`) : automatiquement chaque année de jeu, et à la demande avec le bouton « Sauver ».

## Art de la carte

Les forêts, champs, reliefs et tuiles de villes sont dessinés par les modules d'art d'[usaciv](https://karpathy.ai/usaciv/) (© 2026 Andrej Karpathy, licence MIT), repris dans `apps/web/src/map/usaciv/` avec leur licence. `apps/web/src/map/artWorld.ts` traduit la grille et les terrains DataCiv vers leur format.

## Licences des données

Les jeux de données de l'INSEE, de l'IGN, de l'URSSAF, d'ODRÉ, de Géorisques, du ministère de la Culture, du MESR, de l'INAO et de SNCF Voyageurs sont publiés sous [Licence Ouverte / Etalab 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/) ou ODbL. Corine Land Cover © Union européenne, Copernicus Land Monitoring Service. Les trafics aéroportuaires (UAF) et portuaires sont des valeurs publiques arrondies, saisies à la main. La liste complète des sources est consultable dans le jeu.
