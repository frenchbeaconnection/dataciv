import { cityEnergyDemand } from '../city';
import { BUILDING_BY_ID } from '../content/buildings';
import { CAPACITY_FACTOR, RENEWABLE } from '../content/rules';
import type { TurnContext } from '../context';
import { record } from '../log';
import type { GameState } from '../types';
import type { World } from '../world';

/**
 * Réseau électrique : chaque faction produit avec les centrales réelles de son territoire (ODRÉ)
 * et celles qu'elle construit ; les déficits sont comblés par le marché national à prix variable.
 */
export function runEnergy(state: GameState, world: World, ctx: TurnContext, notify = false): void {
  const t = world.data.tiles;
  const supply: Record<string, number> = {};
  const demand: Record<string, number> = {};
  const emissions: Record<string, number> = {};
  for (const code of Object.keys(state.factions)) {
    supply[code] = 0;
    demand[code] = 0;
    emissions[code] = 0;
  }
  for (let tile = 0; tile < world.size; tile++) {
    const code = state.tileControl[tile];
    const mw = t.energie_mw[tile];
    if (!mw || !Object.hasOwn(supply, code)) continue;
    const type = t.energie_type[tile];
    const fx = ctx.factionFx[code];
    const boost = RENEWABLE.has(type) ? fx.renewablePct : type === 'nucleaire' ? fx.nuclearPct : 0;
    supply[code] += mw * (CAPACITY_FACTOR[type] ?? 0.3) * (1 + boost);
    if (type === 'thermique') emissions[code] += mw * 0.4;
  }
  for (const city of state.cities) {
    const fx = ctx.factionFx[city.faction];
    city.energyDemand = cityEnergyDemand(city, fx.energyDemandPct);
    demand[city.faction] += city.energyDemand;
    let built = 0;
    for (const id of city.buildings) {
      const e = BUILDING_BY_ID[id]?.effects;
      if (!e?.powerMw) continue;
      const renewable = (e.powerCf ?? 0) < 0.3;
      built += e.powerMw * (e.powerCf ?? 0.3) * (1 + (renewable ? fx.renewablePct : 0));
      if (e.emissionsPct) emissions[city.faction] += e.powerMw * 0.4;
    }
    city.energyBonus = built;
    supply[city.faction] += built;
  }

  let surplus = 0;
  let deficit = 0;
  for (const code of Object.keys(supply)) {
    const bal = supply[code] - demand[code];
    if (bal > 0) surplus += bal;
    else deficit -= bal;
  }
  const covered = deficit > 0 ? Math.min(1, surplus / deficit) : 1;
  state.energyPrice = Math.round((1 + Math.max(0, deficit / Math.max(surplus, 1) - 0.3)) * 100) / 100;
  const sold = Math.min(surplus, deficit);

  for (const [code, f] of Object.entries(state.factions)) {
    const bal = supply[code] - demand[code];
    let trade = 0;
    if (bal < 0) {
      const imported = -bal * covered;
      const discount = Object.values(f.accords).some((a) => a.includes('energie')) ? 0.7 : 1;
      trade = -(imported / 100) * state.energyPrice * discount;
      ctx.energyUnmet[code] = demand[code] > 0 ? (-bal - imported) / demand[code] : 0;
    } else if (bal > 0 && surplus > 0) {
      trade = ((bal / surplus) * sold / 100) * state.energyPrice * 0.9;
      ctx.energyUnmet[code] = 0;
    }
    f.energy = { supply: Math.round(supply[code]), demand: Math.round(demand[code]), balance: Math.round(bal), trade: Math.round(trade * 10) / 10 };
    if (notify && ctx.energyUnmet[code] > 0.05 && f.isPlayer) {
      record(state, 'energie', code, `Coupures d'électricité : ${Math.round(ctx.energyUnmet[code] * 100)} % de la demande non couverte`, {
        causes: [
          { label: 'Production (MW moyens)', value: Math.round(supply[code]) },
          { label: 'Consommation (MW moyens)', value: Math.round(demand[code]) },
          { label: 'Excédent national disponible', value: Math.round(surplus) },
        ],
      });
    }
  }
  ctx.thermalMw = Object.values(emissions).reduce((s, e) => s + e, 0);
}
