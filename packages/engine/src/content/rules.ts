import type { RiskKey, Yields } from '../types';

/** Rendement par tranche de 100 000 actifs de chaque catégorie de citoyens. */
export const WORKFORCE_YIELDS: Record<string, Partial<Yields>> = {
  ingenieurs: { science: 3, gold: 1 },
  ouvriers: { production: 2.4 },
  batisseurs: { production: 1.6 },
  marchands: { gold: 2 },
  financiers: { gold: 3.5 },
  logisticiens: { gold: 1.2, production: 0.8 },
  hotes: { gold: 1, culture: 0.6 },
  artistes: { culture: 3 },
  soignants: { food: 1.2 },
  enseignants: { science: 1.8 },
  administrateurs: { gold: 1.2 },
  energeticiens: { production: 1.5 },
  agriculteurs: { food: 3 },
};

export const ACTIVITY_RATE = 0.42;

/** Facteur de charge moyen par filière (part de la puissance réellement produite sur l'année). */
export const CAPACITY_FACTOR: Record<string, number> = {
  nucleaire: 0.7,
  hydraulique: 0.33,
  eolien: 0.24,
  solaire: 0.14,
  thermique: 0.4,
  bioenergie: 0.6,
  marine: 0.25,
};

export const RENEWABLE = new Set(['hydraulique', 'eolien', 'solaire', 'bioenergie', 'marine']);

/** Consommation électrique moyenne par habitant : 445 TWh / 68 M hab. / 8 760 h ≈ 0,75 kW. */
export const KW_PER_CAPITA = 0.75;

/** Ressources de luxe : chaque ressource distincte contrôlée donne de la stabilité à toutes les villes. */
export const LUXURIES: Record<string, string> = {
  vin: 'Vin AOC',
  fromage: 'Fromage AOP',
  olive: "Huile d'olive",
  fruits: 'Vergers',
};

export const RESOURCE_BONUS: Record<string, Partial<Yields>> = {
  ble: { food: 1 },
  betail: { food: 1 },
  bois: { production: 1 },
  pierre: { production: 1 },
  vin: { gold: 2, culture: 1 },
  fromage: { gold: 1, food: 1 },
  olive: { gold: 1, food: 1 },
  fruits: { food: 1, gold: 1 },
  vent: { production: 1 },
  hydro: { production: 2 },
  uranium: { production: 2 },
};

export const RESOURCE_LABELS: Record<string, string> = {
  ble: 'Blé', betail: 'Bétail', bois: 'Bois', pierre: 'Pierre', vin: 'Vin', fromage: 'Fromage AOP',
  olive: 'Olivier', fruits: 'Vergers', vent: 'Vent', hydro: 'Hydroélectricité', uranium: 'Nucléaire',
};

export interface DisasterRule {
  nom: string;
  /** Nombre moyen d'événements par tour sur toute la France, par trimestre (T1..T4). */
  rate: [number, number, number, number];
  damage: number;
  turns: number;
}

export const DISASTERS: Record<RiskKey, DisasterRule> = {
  inondation: { nom: 'Inondation', rate: [0.5, 0.35, 0.15, 0.5], damage: 0.25, turns: 2 },
  secheresse: { nom: 'Sécheresse', rate: [0, 0.15, 0.45, 0.1], damage: 0.2, turns: 3 },
  seisme: { nom: 'Séisme', rate: [0.02, 0.02, 0.02, 0.02], damage: 0.4, turns: 3 },
  tempete: { nom: 'Tempête', rate: [0.3, 0.05, 0.05, 0.35], damage: 0.2, turns: 1 },
  mouvement: { nom: 'Glissement de terrain', rate: [0.1, 0.08, 0.05, 0.1], damage: 0.2, turns: 2 },
  feu: { nom: 'Feu de forêt', rate: [0, 0.05, 0.4, 0.05], damage: 0.2, turns: 2 },
};

export const START_WARMING = 1.7;
export const MAX_TURNS = 200;
export const SCIENCE_VICTORY_PROJECT = 'iter';
export const CULTURE_VICTORY_SHARE = 0.18;
export const CULTURE_VICTORY_MIN_TURN = 100;
