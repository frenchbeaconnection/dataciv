import { DISASTERS, START_WARMING } from '../content/rules';
import type { TurnContext } from '../context';
import { record } from '../log';
import { cityBuildingEffects } from '../modifiers';
import { random } from '../rng';
import { RISK_KEYS, type GameState, type RiskKey } from '../types';
import type { World } from '../world';

export function climateMultiplier(state: GameState): number {
  return 1 + Math.max(0, state.climate.warming - START_WARMING) * 0.6;
}

/** Tire une case proportionnellement à son historique d'arrêtés CatNat. */
function pickTile(state: GameState, world: World, kind: RiskKey): number {
  const arr = world.risk[kind];
  let x = random(state) * world.riskTotal[kind];
  for (let i = 0; i < arr.length; i++) {
    x -= arr[i];
    if (x <= 0) return i;
  }
  return arr.length - 1;
}

/** Catastrophes naturelles pondérées par l'historique réel de Géorisques et par le réchauffement. */
export function runDisasters(state: GameState, world: World, ctx: TurnContext): void {
  for (const city of state.cities) {
    if (city.disaster && --city.disaster.turns <= 0) city.disaster = null;
  }
  const season = state.turn % 4;
  const mult = climateMultiplier(state);
  for (const kind of RISK_KEYS) {
    const rule = DISASTERS[kind];
    const expected = rule.rate[season] * (kind === 'seisme' ? 1 : mult);
    let n = Math.floor(expected);
    if (random(state) < expected - n) n++;
    for (let k = 0; k < n; k++) {
      if (!world.riskTotal[kind]) continue;
      const tile = pickTile(state, world, kind);
      const owner = state.tileOwner[tile];
      if (owner < 0) continue;
      const city = state.cities[owner];
      const fx = ctx.factionFx[city.faction];
      const bfx = cityBuildingEffects(city);
      const mitigation = Math.min(0.9, (fx.mitigation[kind] ?? 0) + (bfx.mitigation[kind] ?? 0));
      const severity = Math.round(rule.damage * (0.6 + random(state) * 0.8) * (1 - mitigation) * 100) / 100;
      city.disaster = { kind, turns: rule.turns, severity };
      city.prodStock *= 1 - severity;
      city.stability -= 6 * (1 - mitigation);
      record(state, 'catastrophe', city.faction, `${rule.nom} à ${city.nom} : −${Math.round(severity * 100)} % de rendements pendant ${rule.turns} tour(s)`, {
        city: owner,
        tile,
        causes: [
          { label: 'Arrêtés CatNat historiques de la case', value: world.risk[kind][tile] },
          { label: 'Multiplicateur climatique', value: Math.round(mult * 100) / 100 },
          { label: 'Protection (%)', value: Math.round(mitigation * 100) },
        ],
      });
    }
  }
}

/** Réchauffement : indice d'émissions national (1 = niveau 2025) converti en hausse de température. */
export function runClimate(state: GameState, ctx: TurnContext): void {
  const { thermalStart } = state.climate;
  let pop = 0;
  let weighted = 0;
  for (const [code, f] of Object.entries(state.factions)) {
    if (f.eliminated) continue;
    const fp = state.cities.filter((c) => c.faction === code).reduce((s, c) => s + c.pop, 0);
    pop += fp;
    weighted += fp * Math.max(0.15, 1 + ctx.factionFx[code].emissionsPct);
  }
  const sectors = pop ? weighted / pop : 1;
  const power = thermalStart > 0 ? ctx.thermalMw / thermalStart : 1;
  state.climate.emissions = Math.round((0.88 * sectors + 0.12 * power) * 1000) / 1000;
  state.climate.warming += 0.0075 * state.climate.emissions;
}
