import type { CityReport } from '../city';
import { districtWorkforce } from '../city';
import type { TurnContext } from '../context';
import { formatNumber, record } from '../log';
import { cityBuildingEffects, citySize } from '../modifiers';
import type { Cause, GameState } from '../types';
import type { World } from '../world';

const NATIONAL_INCOME = 25780;

/** Croissance naturelle, stabilité, requalification de la main-d'oeuvre. */
export function runGrowth(state: GameState, ctx: TurnContext, reports: CityReport[], base: Record<string, number>[]): void {
  state.cities.forEach((city, id) => {
    const r = reports[id];
    const size = citySize(city.pop);
    const fx = ctx.factionFx[city.faction];
    const bfx = cityBuildingEffects(city);
    const surplus = (r.yields.food - size * 1.2) / size;
    const rate = 0.0004 + 0.00015 * Math.max(-2, Math.min(2, surplus)) + ((city.stability - 50) / 50) * 0.0002 + fx.growth + bfx.growth;
    city.pop = Math.max(5000, city.pop * (1 + rate));

    city.stability += (r.stabilityTarget - city.stability) * 0.25;
    if (city.stability < 20 && city.faction === state.player && state.turn % 4 === 0) {
      record(state, 'stabilite', city.faction, `Révolte à ${city.nom} (stabilité ${Math.round(city.stability)})`, { city: id, causes: r.stabilityCauses });
    }

    const drift: Record<string, number> = {};
    for (const [k, v] of Object.entries(fx.workforceDrift)) drift[k] = (drift[k] ?? 0) + v;
    for (const [k, v] of Object.entries(bfx.workforceDrift)) drift[k] = (drift[k] ?? 0) + v;
    for (const d of city.districts) {
      const k = districtWorkforce(d.id);
      drift[k] = (drift[k] ?? 0) + 0.004 * d.level;
    }
    let total = 0;
    for (const k of Object.keys(city.workforce)) {
      const target = Math.max(0, (base[id][k] ?? 0) + (drift[k] ?? 0));
      city.workforce[k] += (target - city.workforce[k]) * 0.03;
      total += city.workforce[k];
    }
    for (const k of Object.keys(city.workforce)) city.workforce[k] /= total || 1;
  });
}

export function attractiveness(state: GameState, world: World, ctx: TurnContext, id: number): Cause[] {
  const city = state.cities[id];
  const data = world.cityData[id];
  const fx = ctx.factionFx[city.faction];
  const causes: Cause[] = [{ label: 'Base', value: 50 }];
  const add = (label: string, v: number) => {
    if (Math.abs(v) >= 0.5) causes.push({ label, value: Math.round(v) });
  };
  add('Niveau de vie (INSEE)', ((data.revenu_median ?? NATIONAL_INCOME) - NATIONAL_INCOME) / 400);
  add('Stabilité', (city.stability - 50) * 0.4);
  add('Emplois qualifiés', (city.workforce.ingenieurs ?? 0) * 60);
  add('Bâtiments', cityBuildingEffects(city).attractiveness);
  add('Politiques et technologies', fx.attractiveness);
  add('Littoral et soleil', world.data.tiles.cote[data.tile] ? 3 : 0);
  add('Déficit électrique', -ctx.energyUnmet[city.faction] * 30);
  if (city.disaster) add('Catastrophe récente', -8);
  return causes;
}

/** Migrations internes : la population se déplace vers les villes les plus attractives. */
export function runMigration(state: GameState, world: World, ctx: TurnContext): void {
  const scores = state.cities.map((_, id) => attractiveness(state, world, ctx, id));
  const values = scores.map((c) => c.reduce((s, x) => s + x.value, 0));
  const totalPop = state.cities.reduce((s, c) => s + c.pop, 0);
  const mean = state.cities.reduce((s, c, i) => s + c.pop * values[i], 0) / totalPop;
  const flows = state.cities.map((c, i) => c.pop * 0.00003 * (values[i] - mean));
  const net = flows.reduce((s, x) => s + x, 0);
  state.cities.forEach((c, i) => {
    c.pop += flows[i] - (net * c.pop) / totalPop;
  });

  if (state.turn % 4 !== 3) return;
  const playerCities = state.cities.map((c, i) => ({ c, i })).filter(({ c }) => c.faction === state.player);
  if (!playerCities.length) return;
  const best = playerCities.reduce((a, b) => (flows[b.i] > flows[a.i] ? b : a));
  const worst = playerCities.reduce((a, b) => (flows[b.i] < flows[a.i] ? b : a));
  for (const { c, i } of [best, worst]) {
    const yearly = flows[i] * 4;
    if (Math.abs(yearly) < 50) continue;
    record(state, 'migration', state.player,
      `${c.nom} ${yearly > 0 ? 'attire' : 'perd'} environ ${formatNumber(Math.abs(yearly))} habitants par an (attractivité ${Math.round(values[i])}, moyenne ${Math.round(mean)})`,
      { city: i, causes: scores[i] });
  }
}
