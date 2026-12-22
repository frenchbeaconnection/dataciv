import type { Effects } from './effects';

export interface PolicyDef {
  id: string;
  nom: string;
  famille: 'economie' | 'societe' | 'environnement';
  description: string;
  effects: Effects;
  tech?: string;
}

export const POLICIES: PolicyDef[] = [
  { id: 'cir', nom: 'Crédit d\'impôt recherche', famille: 'economie', description: 'Les entreprises investissent dans la R&D.', effects: { pct: { science: 0.15, gold: -0.05 } } },
  { id: 'french_tech', nom: 'French Tech', famille: 'economie', description: 'Les districts gagnent en rendement.', effects: { districtPct: 0.35, goldPerTurn: -4 } },
  { id: 'reindustrialisation', nom: 'Réindustrialisation', famille: 'economie', description: 'Aides aux usines.', effects: { pct: { production: 0.12, gold: -0.04 }, workforceDrift: { ouvriers: 0.005 } } },
  { id: 'austerite', nom: 'Rigueur budgétaire', famille: 'economie', description: 'Coupe l\'entretien des bâtiments.', effects: { upkeepPct: -0.3, stability: -6 } },
  { id: 'attractivite', nom: 'Choose France', famille: 'economie', description: 'Attire talents et investisseurs.', effects: { attractiveness: 6, pct: { gold: 0.05 } } },
  { id: 'services_publics', nom: 'Services publics renforcés', famille: 'societe', description: 'Écoles, hôpitaux et guichets partout.', effects: { stability: 7, pct: { gold: -0.08 }, growth: 0.0001 } },
  { id: 'patrimoine', nom: 'Loto du patrimoine', famille: 'societe', description: 'Restaure et valorise le patrimoine.', effects: { pct: { culture: 0.15, faith: 0.1 } } },
  { id: 'tourisme', nom: 'Destination France', famille: 'societe', description: 'Promotion touristique internationale.', effects: { pct: { culture: 0.08, gold: 0.05 } } },
  { id: 'formation', nom: 'Plan compétences', famille: 'societe', description: 'Requalifie la main-d\'oeuvre.', effects: { workforceDrift: { ingenieurs: 0.006, soignants: 0.004, ouvriers: -0.004 }, goldPerTurn: -3 } },
  { id: 'sobriete', nom: 'Sobriété énergétique', famille: 'environnement', description: 'Réduit la consommation.', effects: { energyDemandPct: -0.1, stability: -2 } },
  { id: 'transition', nom: 'Planification écologique', famille: 'environnement', description: 'Réduit fortement les émissions.', effects: { emissionsPct: -0.2, pct: { production: -0.04 } } },
  { id: 'nucleaire_civil', nom: 'Relance du nucléaire', famille: 'environnement', description: 'Prolonge et modernise le parc.', effects: { nuclearPct: 0.12, stability: -1 } },
  { id: 'agriculture_bio', nom: 'Agriculture biologique', famille: 'environnement', description: 'Qualité et biodiversité.', effects: { pct: { food: -0.04, culture: 0.04 }, emissionsPct: -0.05, stability: 1 } },
];

export const POLICY_BY_ID = Object.fromEntries(POLICIES.map((p) => [p.id, p]));
export const BASE_POLICY_SLOTS = 2;
export const POLICY_CHANGE_COST = 6;
