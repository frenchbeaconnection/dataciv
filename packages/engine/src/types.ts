export const YIELD_KEYS = ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const;
export type YieldKey = (typeof YIELD_KEYS)[number];
export type Yields = Record<YieldKey, number>;

export const YIELD_LABELS: Record<YieldKey, string> = {
  food: 'Nourriture',
  production: 'Production',
  gold: 'Or',
  science: 'Science',
  culture: 'Culture',
  faith: 'Foi',
};

export const RISK_KEYS = ['inondation', 'secheresse', 'seisme', 'tempete', 'mouvement', 'feu'] as const;
export type RiskKey = (typeof RISK_KEYS)[number];

/** Colonnes par case produites par le pipeline (`data/world.json`). */
export interface TileColumns {
  q: number[];
  r: number[];
  dep: string[];
  reg: string[];
  terrain: string[];
  collines: number[];
  cote: number[];
  ressource: string[];
  altitude: number[];
  population: number[];
  revenu: number[];
  diplomes: number[];
  etudiants: number[];
  emplois: number[];
  energie_mw: number[];
  energie_type: string[];
  risque_inondation: number[];
  risque_secheresse: number[];
  risque_seisme: number[];
  risque_tempete: number[];
  risque_mouvement: number[];
  risque_feu: number[];
  monuments: number[];
  musees: number[];
  foret: number[];
  cultures: number[];
  vignes: number[];
  urbain: number[];
  food: number[];
  production: number[];
  gold: number[];
  science: number[];
  culture: number[];
  faith: number[];
  ville: number[];
  merveille: number[];
}

export interface CityData {
  id: number;
  nom: string;
  aav: string;
  tile: number;
  reg: string;
  dep: string;
  population: number;
  revenu_median: number | null;
  taux_pauvrete: number | null;
  part_diplomes_sup: number;
  part_bac5: number;
  etudiants: number;
  emplois: number;
  entrees_musees: number;
  citoyens: Record<string, number>;
  districts: { id: string; lq: number; emplois: number }[];
  titre: string | null;
  nb_communes: number;
}

export interface WonderData {
  id: number;
  nom: string;
  kind: string;
  tile: number;
  city: number;
  regle: string;
  valeur: number;
  unite: string;
  effet: Partial<Yields>;
}

export interface SourceInfo {
  id: string;
  nom: string;
  producteur: string;
  url: string;
}

export interface WorldData {
  meta: { genere: string; hexKm: number; hexSize: number; projection: string; nbCases: number; sources: SourceInfo[] };
  regions: { code: string; nom: string }[];
  departements: { code: string; nom: string; reg: string }[];
  citoyens: Record<string, { label: string; national: number }>;
  districts: Record<string, { label: string; titre: string; rendement: YieldKey }>;
  tiles: TileColumns;
  villes: CityData[];
  merveilles: WonderData[];
}

export interface ExplorerData {
  colonnes: { cle: string; label: string; unite: string; source: string }[];
  lignes: ({ code: string; nom: string; reg: string } & Record<string, number | string | null>)[];
}

/** Une contribution à une valeur, pour l'infobulle « Pourquoi ? ». */
export interface Cause {
  label: string;
  value: number;
}

export type Breakdown = Record<YieldKey, Cause[]>;

export interface DistrictState {
  id: string;
  level: number;
}

export interface CityState {
  id: number;
  nom: string;
  faction: string;
  pop: number;
  prodStock: number;
  queue: string | null;
  buildings: string[];
  districts: DistrictState[];
  workforce: Record<string, number>;
  stability: number;
  cultureStock: number;
  disaster: { kind: RiskKey; turns: number; severity: number } | null;
  yields: Yields;
  energyDemand: number;
  energyBonus: number;
}

export type AccordType = 'energie' | 'commerce' | 'recherche';

export interface FactionStats {
  turn: number;
  score: number;
  pop: number;
  gold: number;
  science: number;
  culture: number;
}

export interface FactionState {
  code: string;
  nom: string;
  isPlayer: boolean;
  treasury: number;
  debt: number;
  /** Dotation de l'État (or par tour), calibrée au départ puis décroissante. */
  grant: number;
  taxRate: number;
  research: string | null;
  researchProgress: number;
  techs: string[];
  policies: string[];
  politicalCapital: number;
  cultureTotal: number;
  relations: Record<string, number>;
  accords: Record<string, AccordType[]>;
  embargoes: string[];
  personality: Record<string, number>;
  energy: { supply: number; demand: number; balance: number; trade: number };
  lastIncome: Cause[];
  history: FactionStats[];
  eliminated: boolean;
}

export interface TradeRoute {
  id: number;
  from: number;
  to: number;
  faction: string;
}

export type EventKind =
  | 'info'
  | 'croissance'
  | 'production'
  | 'recherche'
  | 'catastrophe'
  | 'migration'
  | 'diplomatie'
  | 'territoire'
  | 'stabilite'
  | 'economie'
  | 'energie'
  | 'victoire';

export interface GameEvent {
  id: number;
  turn: number;
  kind: EventKind;
  faction: string | null;
  city?: number;
  tile?: number;
  message: string;
  causes?: Cause[];
}

export type VictoryType = 'score' | 'science' | 'culture';

export interface GameState {
  version: 1;
  seed: number;
  rng: number;
  turn: number;
  maxTurns: number;
  player: string;
  factions: Record<string, FactionState>;
  cities: CityState[];
  tileOwner: number[];
  tileControl: string[];
  explored: boolean[];
  tradeRoutes: TradeRoute[];
  nextRouteId: number;
  climate: { warming: number; emissions: number; thermalStart: number };
  energyPrice: number;
  megaprojects: Record<string, number>;
  proposals: { id: number; from: string; type: AccordType; turn: number }[];
  log: GameEvent[];
  nextEventId: number;
  winner: { faction: string; type: VictoryType } | null;
}
