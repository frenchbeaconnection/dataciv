import type { Effects } from './content/effects';
import { LUXURIES } from './content/rules';
import { factionEffects } from './modifiers';
import type { GameState } from './types';
import type { World } from './world';

/** Valeurs recalculées une fois par tour et partagées par tous les systèmes. */
export interface TurnContext {
  tilesByCity: number[][];
  factionFx: Record<string, Required<Effects>>;
  luxuries: Record<string, string[]>;
  tradeGold: Map<number, number>;
  energyUnmet: Record<string, number>;
  thermalMw: number;
}

export function buildContext(state: GameState, world: World): TurnContext {
  const tilesByCity: number[][] = state.cities.map(() => []);
  state.tileOwner.forEach((owner, tile) => {
    if (owner >= 0) tilesByCity[owner].push(tile);
  });
  const factionFx: Record<string, Required<Effects>> = {};
  const luxuries: Record<string, string[]> = {};
  const energyUnmet: Record<string, number> = {};
  for (const code of Object.keys(state.factions)) {
    factionFx[code] = factionEffects(state.factions[code]);
    luxuries[code] = [];
    energyUnmet[code] = 0;
  }
  const res = world.data.tiles.ressource;
  state.cities.forEach((city, id) => {
    for (const tile of tilesByCity[id]) {
      const r = res[tile];
      if (LUXURIES[r] && !luxuries[city.faction].includes(r)) luxuries[city.faction].push(r);
    }
  });
  return { tilesByCity, factionFx, luxuries, tradeGold: new Map(), energyUnmet, thermalMw: 0 };
}
