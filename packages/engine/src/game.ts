import { cityReport, type CityReport } from './city';
import { MAX_TURNS, START_WARMING } from './content/rules';
import { buildContext, type TurnContext } from './context';
import { record, turnLabel } from './log';
import { citySize } from './modifiers';
import { runAi } from './ai';
import { runDisasters, runClimate } from './systems/disasters';
import { runDiplomacy } from './systems/diplomacy';
import { TAX_SHARE, runEconomy } from './systems/economy';
import { runEnergy } from './systems/energy';
import { runGrowth, runMigration } from './systems/population';
import { runProduction } from './systems/production';
import { runTerritory, updateVisibility } from './systems/territory';
import { runTrade } from './systems/trade';
import { runVictory } from './systems/victory';
import type { CityState, FactionState, GameState } from './types';
import type { World } from './world';

export interface NewGameOptions {
  player: string;
  seed?: number;
  maxTurns?: number;
}

function personality(world: World, reg: string): Record<string, number> {
  const p: Record<string, number> = { food: 1, production: 1, gold: 1, science: 1, culture: 1, faith: 0.6, stability: 1, energy: 1 };
  for (const c of world.cityData) {
    if (c.reg !== reg) continue;
    for (const d of c.districts) {
      const y = world.data.districts[d.id]?.rendement;
      if (y) p[y] += (0.15 * Math.log10(c.population)) / 5;
    }
  }
  return p;
}

function initialBuildings(world: World, id: number): string[] {
  const c = world.cityData[id];
  const t = world.data.tiles;
  const tiles = t.ville.map((v, i) => (v === id ? i : -1)).filter((i) => i >= 0);
  const b: string[] = [];
  if (c.etudiants > 15000) b.push('universite');
  if (c.population > 350000) b.push('chu');
  if (c.entrees_musees > 250000) b.push('musee');
  if (citySize(c.population) >= 12 && c.population > 600000) b.push('metro');
  if (c.population > 300000) b.push('gare_tgv');
  if (tiles.some((i) => t.cote[i]) && c.population > 150000 && world.data.merveilles.some((w) => w.kind === 'port' && tiles.includes(w.tile))) {
    b.push('port_moderne');
  }
  return b;
}

/** Crée une partie : l'état initial est entièrement issu des données ouvertes. */
export function createGame(world: World, options: NewGameOptions): GameState {
  const seed = options.seed ?? Math.floor(Math.random() * 2 ** 31);
  const t = world.data.tiles;
  const factions: Record<string, FactionState> = {};
  for (const reg of world.data.regions) {
    factions[reg.code] = {
      code: reg.code,
      nom: reg.nom,
      isPlayer: reg.code === options.player,
      treasury: 0,
      debt: 0,
      grant: 0,
      taxRate: 0.5,
      research: null,
      researchProgress: 0,
      techs: ['lgv'],
      policies: [],
      politicalCapital: 12,
      cultureTotal: 0,
      relations: {},
      accords: {},
      embargoes: [],
      personality: personality(world, reg.code),
      energy: { supply: 0, demand: 0, balance: 0, trade: 0 },
      lastIncome: [],
      history: [],
      eliminated: false,
    };
  }
  for (const a of Object.values(factions)) {
    for (const b of Object.keys(factions)) if (b !== a.code) a.relations[b] = 15;
  }

  const cities: CityState[] = world.cityData.map((c) => ({
    id: c.id,
    nom: c.nom,
    faction: c.reg,
    pop: c.population,
    prodStock: 0,
    queue: null,
    buildings: initialBuildings(world, c.id),
    districts: c.districts.map((d) => ({ id: d.id, level: d.lq > 6 ? 3 : d.lq > 3 ? 2 : 1 })),
    workforce: { ...c.citoyens },
    stability: 55,
    cultureStock: 0,
    disaster: null,
    yields: { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
    energyDemand: 0,
    energyBonus: 0,
  }));

  const state: GameState = {
    version: 1,
    seed,
    rng: seed,
    turn: 0,
    maxTurns: options.maxTurns ?? MAX_TURNS,
    player: options.player,
    factions,
    cities,
    tileOwner: [...t.ville],
    tileControl: t.ville.map((v, i) => (v >= 0 ? cities[v].faction : t.reg[i])),
    explored: new Array(world.size).fill(false),
    tradeRoutes: [],
    nextRouteId: 1,
    climate: { warming: START_WARMING, emissions: 1, thermalStart: 0 },
    energyPrice: 1,
    megaprojects: {},
    proposals: [],
    log: [],
    nextEventId: 1,
    winner: null,
  };

  for (const f of Object.values(factions)) {
    const pop = cities.filter((c) => c.faction === f.code).reduce((s, c) => s + c.pop, 0);
    f.treasury = Math.round(80 + pop / 50000);
  }
  const { ctx, reports } = evaluate(state, world);
  state.climate.thermalStart = ctx.thermalMw;
  state.cities.forEach((c, i) => (c.stability = reports[i].stabilityTarget));
  for (const f of Object.values(factions)) {
    let balance = f.energy.trade;
    state.cities.forEach((c, i) => {
      if (c.faction === f.code) balance += reports[i].yields.gold * f.taxRate * TAX_SHARE - reports[i].upkeep;
    });
    f.grant = Math.round(Math.max(0, -balance) + 8);
  }
  updateVisibility(state, world);
  runVictory(state, world);
  record(state, 'info', options.player, `${factions[options.player].nom} entre dans l'histoire. ${turnLabel(0)}.`);
  return state;
}

/** Calcule rendements et rapports sans faire avancer la partie (utilisé par l'interface). */
export function evaluate(state: GameState, world: World): { ctx: TurnContext; reports: CityReport[] } {
  const ctx = buildContext(state, world);
  runTrade(state, world, ctx);
  runEnergy(state, world, ctx);
  const reports = state.cities.map((_, id) => cityReport(state, world, ctx, id));
  state.cities.forEach((c, i) => (c.yields = reports[i].yields));
  return { ctx, reports };
}

export interface TurnOptions {
  /** Laisse l'IA jouer aussi pour le joueur (simulation, tests). */
  autoplay?: boolean;
}

export function endTurn(state: GameState, world: World, options: TurnOptions = {}): GameState {
  if (state.winner && state.turn >= state.maxTurns) return state;
  const pre = buildContext(state, world);
  runTrade(state, world, pre);
  for (const code of Object.keys(state.factions)) {
    if (state.factions[code].eliminated) continue;
    if (code !== state.player || options.autoplay) runAi(state, world, pre, code);
  }

  const ctx = buildContext(state, world);
  runTrade(state, world, ctx);
  runEnergy(state, world, ctx, true);
  const reports = state.cities.map((_, id) => cityReport(state, world, ctx, id));
  state.cities.forEach((c, i) => (c.yields = reports[i].yields));

  runEconomy(state, ctx, reports);
  runProduction(state, world);
  runGrowth(state, ctx, reports, world.cityData.map((c) => c.citoyens));
  runMigration(state, world, ctx);
  runTerritory(state, world, ctx);
  runDisasters(state, world, ctx);
  runClimate(state, ctx);
  runDiplomacy(state);
  updateVisibility(state, world);
  runVictory(state, world);
  state.turn++;
  return state;
}
