import type { Effects } from './effects';

export interface BuildingDef {
  id: string;
  nom: string;
  description: string;
  cost: number;
  upkeep: number;
  tech?: string;
  coastal?: boolean;
  minSize?: number;
  kind: 'batiment' | 'energie' | 'grand-projet' | 'projet';
  effects: Effects;
}

export const BUILDINGS: BuildingDef[] = [
  { id: 'universite', nom: 'Université', kind: 'batiment', cost: 120, upkeep: 3, description: "Forme ingénieurs et chercheurs.", effects: { flat: { science: 4 }, workforceDrift: { ingenieurs: 0.02, enseignants: 0.005 } } },
  { id: 'chu', nom: 'CHU', kind: 'batiment', cost: 110, upkeep: 3, description: 'Centre hospitalier universitaire.', effects: { stability: 6, flat: { food: 2 }, growth: 0.0002, workforceDrift: { soignants: 0.01 } } },
  { id: 'musee', nom: 'Musée', kind: 'batiment', cost: 90, upkeep: 2, description: 'Collections et expositions.', effects: { flat: { culture: 4 }, attractiveness: 2 } },
  { id: 'lycee_pro', nom: 'Lycée professionnel', kind: 'batiment', cost: 60, upkeep: 1, description: 'Forme ouvriers qualifiés et bâtisseurs.', effects: { flat: { production: 2 }, workforceDrift: { ouvriers: 0.01, batisseurs: 0.005 } } },
  { id: 'halles', nom: 'Halles et marché', kind: 'batiment', cost: 70, upkeep: 1, description: 'Commerce de proximité.', effects: { flat: { gold: 4 }, stability: 1 } },
  { id: 'cathedrale', nom: 'Restauration du patrimoine', kind: 'batiment', cost: 80, upkeep: 1, description: 'Restaure églises et monuments.', effects: { flat: { faith: 3, culture: 1 }, stability: 2 } },
  { id: 'digues', nom: 'Digues et bassins', kind: 'batiment', cost: 80, upkeep: 1, description: 'Protège des crues et submersions.', effects: { mitigation: { inondation: 0.6 } } },
  { id: 'sdis', nom: "Centre d'incendie et de secours", kind: 'batiment', cost: 60, upkeep: 1, description: 'Pompiers, Canadair, secours.', effects: { mitigation: { feu: 0.5, tempete: 0.3, mouvement: 0.2 }, stability: 1 } },
  { id: 'parasismique', nom: 'Renforcement parasismique', kind: 'batiment', cost: 90, upkeep: 1, tech: 'normes_parasismiques', description: 'Bâtiments aux normes.', effects: { mitigation: { seisme: 0.7, mouvement: 0.3 } } },
  { id: 'retenues', nom: "Retenues d'eau", kind: 'batiment', cost: 90, upkeep: 1, tech: 'gestion_eau', description: "Stocke l'eau pour l'été.", effects: { mitigation: { secheresse: 0.6 }, flat: { food: 1 } } },
  { id: 'metro', nom: 'Métro et tramway', kind: 'batiment', cost: 140, upkeep: 3, minSize: 12, description: 'Transports en commun lourds.', effects: { stability: 4, attractiveness: 4, emissionsPct: -0.03, flat: { gold: 2 } } },
  { id: 'gare_tgv', nom: 'Gare TGV', kind: 'batiment', cost: 150, upkeep: 2, tech: 'lgv', description: 'Relie la ville au réseau grande vitesse.', effects: { tradeRoutes: 1, flat: { gold: 3 }, attractiveness: 4 } },
  { id: 'port_moderne', nom: 'Port en eau profonde', kind: 'batiment', cost: 140, upkeep: 2, coastal: true, description: 'Terminal conteneurs et vrac.', effects: { tradeRoutes: 1, flat: { gold: 4, production: 2 } } },
  { id: 'centre_donnees', nom: 'Centre de données', kind: 'batiment', cost: 130, upkeep: 2, tech: 'cloud', description: 'Serveurs et calcul.', effects: { flat: { science: 3, gold: 3 }, energyDemandMw: 120 } },
  { id: 'gigafactory', nom: 'Gigafactory de batteries', kind: 'batiment', cost: 220, upkeep: 3, tech: 'electrification', description: 'Batteries pour véhicules électriques.', effects: { flat: { production: 7, gold: 3 }, energyDemandMw: 200, workforceDrift: { ouvriers: 0.01 } } },
  { id: 'ferme_verticale', nom: 'Ferme verticale', kind: 'batiment', cost: 120, upkeep: 2, tech: 'agriculture_urbaine', description: 'Production alimentaire en ville.', effects: { flat: { food: 5 }, energyDemandMw: 30 } },
  { id: 'institut_recherche', nom: 'Institut de recherche', kind: 'batiment', cost: 180, upkeep: 4, tech: 'supercalcul', description: 'Laboratoires publics de recherche.', effects: { flat: { science: 7 }, workforceDrift: { ingenieurs: 0.02 } } },
  { id: 'parc_solaire', nom: 'Parc solaire', kind: 'energie', cost: 70, upkeep: 1, description: '150 MW photovoltaïques.', effects: { powerMw: 150, powerCf: 0.14 } },
  { id: 'parc_eolien', nom: 'Parc éolien', kind: 'energie', cost: 90, upkeep: 1, description: '200 MW éoliens terrestres.', effects: { powerMw: 200, powerCf: 0.24, stability: -1 } },
  { id: 'eolien_mer', nom: 'Éolien en mer', kind: 'energie', cost: 200, upkeep: 2, coastal: true, tech: 'eolien_offshore', description: '500 MW en mer.', effects: { powerMw: 500, powerCf: 0.4 } },
  { id: 'smr', nom: 'Petit réacteur modulaire', kind: 'energie', cost: 230, upkeep: 4, tech: 'smr', description: '300 MW nucléaires pilotables.', effects: { powerMw: 300, powerCf: 0.85 } },
  { id: 'epr2', nom: 'Réacteur EPR2', kind: 'energie', cost: 420, upkeep: 6, tech: 'epr2', description: '1 670 MW nucléaires.', effects: { powerMw: 1670, powerCf: 0.78, stability: -2 } },
  { id: 'cycle_combine', nom: 'Centrale à gaz', kind: 'energie', cost: 80, upkeep: 2, description: '400 MW pilotables mais émetteurs.', effects: { powerMw: 400, powerCf: 0.45, emissionsPct: 0.04 } },
  { id: 'festival', nom: 'Festival', kind: 'projet', cost: 40, upkeep: 0, description: 'Convertit la production en culture.', effects: {} },
  { id: 'recherche', nom: 'Programme de recherche', kind: 'projet', cost: 40, upkeep: 0, description: 'Convertit la production en science.', effects: {} },
  { id: 'exportations', nom: 'Exportations', kind: 'projet', cost: 40, upkeep: 0, description: 'Convertit la production en or.', effects: {} },
  { id: 'grand_paris_express', nom: 'Grand Paris Express', kind: 'grand-projet', cost: 900, upkeep: 0, minSize: 20, description: 'Métro automatique de 200 km. Unique en France.', effects: { stability: 8, flat: { gold: 12 }, attractiveness: 8, emissionsPct: -0.05 } },
  { id: 'canal_seine_nord', nom: 'Canal Seine-Nord Europe', kind: 'grand-projet', cost: 800, upkeep: 0, tech: 'logistique_verte', description: 'Fret fluvial à grand gabarit. Unique en France.', effects: { tradeRoutes: 3, flat: { production: 6, gold: 6 }, emissionsPct: -0.04 } },
  { id: 'iter', nom: 'ITER', kind: 'grand-projet', cost: 4000, upkeep: 0, tech: 'fusion', description: 'Premier réacteur de fusion. Victoire scientifique une fois tout l’arbre technologique maîtrisé.', effects: { flat: { science: 30 }, powerMw: 500, powerCf: 0.9 } },
];

export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

export const PROJECT_RATE = 0.5;
export const DISTRICT_BASE_COST = 180;
