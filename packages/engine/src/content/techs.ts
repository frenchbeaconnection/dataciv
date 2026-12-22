import type { Effects } from './effects';

export interface TechDef {
  id: string;
  nom: string;
  branche: 'energie' | 'numerique' | 'environnement' | 'societe';
  tier: number;
  requires: string[];
  description: string;
  effects: Effects;
}

export const BRANCHES = {
  energie: 'Énergie',
  numerique: 'Numérique',
  environnement: 'Agriculture et environnement',
  societe: 'Société et industrie',
} as const;

export const TECHS: TechDef[] = [
  { id: 'renouvelables', nom: 'Renouvelables 2.0', branche: 'energie', tier: 1, requires: [], description: 'Panneaux et turbines plus efficaces.', effects: { renewablePct: 0.25 } },
  { id: 'stockage', nom: 'Stockage par batteries', branche: 'energie', tier: 2, requires: ['renouvelables'], description: 'Lisse l\'intermittence.', effects: { renewablePct: 0.2, energyDemandPct: -0.03 } },
  { id: 'eolien_offshore', nom: 'Éolien en mer', branche: 'energie', tier: 2, requires: ['renouvelables'], description: 'Débloque les parcs en mer.', effects: {} },
  { id: 'epr2', nom: 'Nucléaire EPR2', branche: 'energie', tier: 3, requires: ['stockage'], description: 'Débloque les réacteurs EPR2.', effects: { nuclearPct: 0.05 } },
  { id: 'hydrogene', nom: 'Hydrogène vert', branche: 'energie', tier: 3, requires: ['stockage', 'electrification'], description: 'Décarbone l\'industrie lourde.', effects: { emissionsPct: -0.15, pct: { production: 0.05 } } },
  { id: 'smr', nom: 'Petits réacteurs modulaires', branche: 'energie', tier: 4, requires: ['epr2'], description: 'Débloque les SMR.', effects: { nuclearPct: 0.05 } },
  { id: 'fusion', nom: 'Fusion nucléaire', branche: 'energie', tier: 5, requires: ['smr', 'supercalcul'], description: 'Débloque ITER, victoire scientifique.', effects: {} },

  { id: 'fibre', nom: 'Fibre partout', branche: 'numerique', tier: 1, requires: [], description: 'Très haut débit dans tous les territoires.', effects: { pct: { gold: 0.04, science: 0.04 }, attractiveness: 1 } },
  { id: 'cloud', nom: 'Cloud souverain', branche: 'numerique', tier: 2, requires: ['fibre'], description: 'Débloque les centres de données.', effects: { pct: { science: 0.04 } } },
  { id: 'ia', nom: 'Intelligence artificielle', branche: 'numerique', tier: 3, requires: ['cloud'], description: 'Automatise et accélère la recherche.', effects: { pct: { science: 0.12, production: 0.05 }, stability: -2, workforceDrift: { ingenieurs: 0.01, ouvriers: -0.01 } } },
  { id: 'supercalcul', nom: 'Supercalculateurs exaflopiques', branche: 'numerique', tier: 4, requires: ['ia'], description: 'Débloque les instituts de recherche.', effects: { pct: { science: 0.08 } } },
  { id: 'quantique', nom: 'Ordinateur quantique', branche: 'numerique', tier: 5, requires: ['supercalcul'], description: 'Prestige scientifique (+score).', effects: { pct: { science: 0.15 } } },

  { id: 'agroecologie', nom: 'Agroécologie', branche: 'environnement', tier: 1, requires: [], description: 'Sols vivants et rotations.', effects: { pct: { food: 0.08 }, emissionsPct: -0.04 } },
  { id: 'gestion_eau', nom: 'Gestion de l\'eau', branche: 'environnement', tier: 2, requires: ['agroecologie'], description: 'Débloque les retenues d\'eau.', effects: { mitigation: { secheresse: 0.2 } } },
  { id: 'climatologie', nom: 'Climatologie prédictive', branche: 'environnement', tier: 2, requires: ['agroecologie'], description: 'Alertes précoces : moins de dégâts.', effects: { mitigation: { inondation: 0.15, tempete: 0.2, feu: 0.15 } } },
  { id: 'agriculture_urbaine', nom: 'Agriculture urbaine', branche: 'environnement', tier: 3, requires: ['gestion_eau'], description: 'Débloque les fermes verticales.', effects: {} },
  { id: 'reforestation', nom: 'Reforestation', branche: 'environnement', tier: 3, requires: ['climatologie'], description: 'Puits de carbone et forêts résilientes.', effects: { emissionsPct: -0.1, mitigation: { feu: 0.2, mouvement: 0.2 } } },
  { id: 'biotech', nom: 'Biotechnologies', branche: 'environnement', tier: 4, requires: ['agriculture_urbaine', 'ia'], description: 'Semences et médicaments.', effects: { pct: { food: 0.1, science: 0.05 } } },

  { id: 'lgv', nom: 'Lignes à grande vitesse', branche: 'societe', tier: 1, requires: [], description: 'Débloque les gares TGV.', effects: { tradeRoutes: 1 } },
  { id: 'normes_parasismiques', nom: 'Normes parasismiques', branche: 'societe', tier: 1, requires: [], description: 'Débloque le renforcement parasismique.', effects: {} },
  { id: 'democratie_participative', nom: 'Démocratie participative', branche: 'societe', tier: 2, requires: ['lgv'], description: 'Un emplacement de politique en plus.', effects: { policySlots: 1, stability: 2 } },
  { id: 'electrification', nom: 'Électrification des usages', branche: 'societe', tier: 2, requires: ['lgv'], description: 'Débloque les gigafactories.', effects: { emissionsPct: -0.1, energyDemandPct: 0.08 } },
  { id: 'logistique_verte', nom: 'Logistique verte', branche: 'societe', tier: 3, requires: ['electrification'], description: 'Débloque le canal Seine-Nord.', effects: { tradeRoutes: 1, emissionsPct: -0.05 } },
  { id: 'industrie_40', nom: 'Industrie 4.0', branche: 'societe', tier: 3, requires: ['electrification', 'cloud'], description: 'Usines connectées.', effects: { pct: { production: 0.12 } } },
  { id: 'decentralisation', nom: 'Décentralisation', branche: 'societe', tier: 3, requires: ['democratie_participative'], description: 'Un emplacement de politique en plus.', effects: { policySlots: 1, politicalCapital: 1 } },
  { id: 'economie_circulaire', nom: 'Économie circulaire', branche: 'societe', tier: 4, requires: ['industrie_40', 'reforestation'], description: 'Moins d\'entretien, moins d\'émissions.', effects: { upkeepPct: -0.2, emissionsPct: -0.08 } },
];

export const TECH_BY_ID = Object.fromEntries(TECHS.map((t) => [t.id, t]));

export function techCost(tier: number, known: number): number {
  return Math.round(420 * tier ** 1.8 + known ** 1.5 * 45);
}
