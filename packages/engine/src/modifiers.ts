import { BUILDING_BY_ID } from './content/buildings';
import { addEffects, emptyEffects, type Effects } from './content/effects';
import { BASE_POLICY_SLOTS, POLICY_BY_ID } from './content/policies';
import { TECH_BY_ID } from './content/techs';
import type { CityState, FactionState, GameState } from './types';

/** Effets cumulés des technologies et politiques d'une faction. */
export function factionEffects(f: FactionState): Required<Effects> {
  const total = emptyEffects();
  for (const id of f.techs) addEffects(total, TECH_BY_ID[id]?.effects ?? {});
  for (const id of f.policies) addEffects(total, POLICY_BY_ID[id]?.effects ?? {});
  return total;
}

export function cityBuildingEffects(city: CityState): Required<Effects> {
  const total = emptyEffects();
  for (const id of city.buildings) addEffects(total, BUILDING_BY_ID[id]?.effects ?? {});
  return total;
}

export function policySlots(f: FactionState): number {
  return BASE_POLICY_SLOTS + factionEffects(f).policySlots;
}

export function citySize(pop: number): number {
  return Math.max(1, Math.round(2.5 * Math.log2(Math.max(pop, 15000) / 15000)) + 1);
}

export function factionCities(state: GameState, code: string): CityState[] {
  return state.cities.filter((c) => c.faction === code);
}

export function capitalOf(state: GameState, code: string): CityState | undefined {
  let best: CityState | undefined;
  for (const c of state.cities) if (c.faction === code && (!best || c.pop > best.pop)) best = c;
  return best;
}
