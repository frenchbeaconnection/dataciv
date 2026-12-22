import { BUILDING_BY_ID } from './content/buildings';
import { ACTIVITY_RATE, DISASTERS, KW_PER_CAPITA, RESOURCE_BONUS, WORKFORCE_YIELDS } from './content/rules';
import type { TurnContext } from './context';
import { cityBuildingEffects, citySize } from './modifiers';
import { YIELD_KEYS, type Breakdown, type Cause, type CityState, type GameState, type Yields } from './types';
import type { World } from './world';

export function emptyYields(): Yields {
  return { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
}

function emptyBreakdown(): Breakdown {
  return { food: [], production: [], gold: [], science: [], culture: [], faith: [] };
}

function push(b: Breakdown, key: keyof Yields, label: string, value: number) {
  if (Math.abs(value) >= 0.05) b[key].push({ label, value: Math.round(value * 10) / 10 });
}

export interface CityReport {
  yields: Yields;
  breakdown: Breakdown;
  stabilityTarget: number;
  stabilityCauses: Cause[];
  upkeep: number;
}

const DISTRICT_WORKFORCE: Record<string, string> = {
  campus: 'ingenieurs', numerique: 'ingenieurs', finance: 'financiers', aerospatial: 'ouvriers',
  automobile: 'ouvriers', chimie: 'ouvriers', pharma: 'ingenieurs', metallurgie: 'ouvriers',
  electronique: 'ingenieurs', mecanique: 'ouvriers', agroalimentaire: 'ouvriers', textile: 'ouvriers',
  bois: 'ouvriers', energie: 'energeticiens', logistique: 'logisticiens', commerce: 'marchands',
  tourisme: 'hotes', culture: 'artistes', sante: 'soignants',
};

/** Un bâtiment ou un district rapporte davantage dans une grande ville. */
/** Rendements décroissants des bonus en pourcentage cumulés (+100 % devient +50 %). */
export function softCap(pct: number): number {
  return pct > 0 ? pct / (1 + pct) : pct;
}

export function scaleForSize(size: number): number {
  return 0.5 + size / 10;
}

export function districtWorkforce(id: string): string {
  return DISTRICT_WORKFORCE[id] ?? 'administrateurs';
}

/** Rendements d'une ville et décomposition de chaque valeur par cause. */
export function cityReport(state: GameState, world: World, ctx: TurnContext, cityId: number): CityReport {
  const city = state.cities[cityId];
  const t = world.data.tiles;
  const b = emptyBreakdown();
  const fx = ctx.factionFx[city.faction];
  const bfx = cityBuildingEffects(city);
  const size = citySize(city.pop);

  const tiles = ctx.tilesByCity[cityId];
  const tileSum = emptyYields();
  const resSum = emptyYields();
  for (const tile of tiles) {
    for (const k of YIELD_KEYS) tileSum[k] += t[k][tile];
    const bonus = RESOURCE_BONUS[t.ressource[tile]];
    if (bonus) for (const [k, v] of Object.entries(bonus)) resSum[k as keyof Yields] += v;
  }
  for (const k of YIELD_KEYS) {
    push(b, k, `Territoire (${tiles.length} cases)`, tileSum[k]);
    push(b, k, 'Ressources des cases', resSum[k]);
  }

  const workers = city.pop * ACTIVITY_RATE;
  const labels = world.data.citoyens;
  for (const [cat, share] of Object.entries(city.workforce)) {
    const per = WORKFORCE_YIELDS[cat];
    if (!per) continue;
    for (const [k, v] of Object.entries(per)) {
      push(b, k as keyof Yields, `Citoyens : ${labels[cat]?.label ?? cat}`, ((share * workers) / 100000) * v);
    }
  }

  const scale = scaleForSize(size);
  const districtMult = (1 + fx.districtPct) * scale;
  for (const d of city.districts) {
    const def = world.data.districts[d.id];
    if (!def) continue;
    push(b, def.rendement, `District ${def.label} (niv. ${d.level})`, 3 * d.level * districtMult);
  }

  for (const id of city.buildings) {
    const def = BUILDING_BY_ID[id];
    const factor = def?.kind === 'grand-projet' ? 1 : scale;
    for (const [k, v] of Object.entries(def?.effects.flat ?? {})) push(b, k as keyof Yields, def.nom, v * factor);
  }

  for (const tile of tiles) {
    for (const w of world.wondersByTile.get(tile) ?? []) {
      for (const [k, v] of Object.entries(w.effet)) push(b, k as keyof Yields, `Merveille : ${w.nom}`, v ?? 0);
    }
  }

  const trade = ctx.tradeGold.get(cityId) ?? 0;
  push(b, 'gold', 'Routes commerciales', trade);

  const yields = emptyYields();
  for (const k of YIELD_KEYS) yields[k] = b[k].reduce((s, c) => s + c.value, 0);

  const applyPct = (k: keyof Yields, label: string, pct: number) => {
    if (!pct) return;
    const delta = yields[k] * pct;
    push(b, k, label, delta);
    yields[k] += delta;
  };
  for (const k of YIELD_KEYS) {
    applyPct(k, 'Technologies et politiques', softCap((fx.pct[k] ?? 0) + (bfx.pct[k] ?? 0)));
  }
  if (city.stability < 35) {
    const pct = city.stability < 20 ? -0.4 : -0.2;
    for (const k of YIELD_KEYS) applyPct(k, city.stability < 20 ? 'Révolte' : 'Troubles sociaux', pct);
  }
  if (city.disaster) {
    const name = DISASTERS[city.disaster.kind].nom;
    for (const k of ['food', 'production', 'gold'] as const) applyPct(k, `Catastrophe : ${name}`, -city.disaster.severity);
  }
  const unmet = ctx.energyUnmet[city.faction] ?? 0;
  if (unmet > 0.01) applyPct('production', 'Déficit électrique', -Math.min(0.4, unmet));

  for (const k of YIELD_KEYS) yields[k] = Math.max(0, Math.round(yields[k] * 10) / 10);

  const f = state.factions[city.faction];
  const stab: Cause[] = [{ label: 'Base', value: 55 }];
  const add = (label: string, v: number) => {
    if (Math.abs(v) >= 0.5) stab.push({ label, value: Math.round(v) });
  };
  add(`Ressources de luxe (${ctx.luxuries[city.faction].length})`, 3 * ctx.luxuries[city.faction].length);
  add('Foi et patrimoine', Math.min(15, (yields.faith / size) * 4));
  add('Bâtiments', bfx.stability);
  add('Technologies et politiques', fx.stability);
  add('Fiscalité', -(f.taxRate - 0.5) * 40);
  const poverty = world.cityData[cityId].taux_pauvrete;
  if (poverty !== null) add('Pauvreté (INSEE)', -(poverty - 14) * 0.6);
  add('Taille de la ville', -Math.max(0, size - 12) * 0.6);
  add('Déficit électrique', -unmet * 25);
  if (f.debt > 0) add('Dette publique', -Math.min(12, f.debt / 150));
  if (city.disaster) add('Catastrophe en cours', -10);
  const stabilityTarget = Math.max(0, Math.min(100, stab.reduce((s, c) => s + c.value, 0)));

  let upkeep = 0;
  for (const id of city.buildings) upkeep += BUILDING_BY_ID[id]?.upkeep ?? 0;
  upkeep += city.districts.reduce((s, d) => s + d.level, 0);
  upkeep *= Math.max(0.2, 1 + fx.upkeepPct + bfx.upkeepPct);

  return { yields, breakdown: b, stabilityTarget, stabilityCauses: stab, upkeep };
}

export function cityEnergyDemand(city: CityState, fxDemandPct: number): number {
  const bfx = cityBuildingEffects(city);
  return ((city.pop * KW_PER_CAPITA) / 1000) * 1.15 * Math.max(0.5, 1 + fxDemandPct + bfx.energyDemandPct) + bfx.energyDemandMw;
}
