import { emptyYields, type CityReport, type GameState, type World, type Yields } from '@dataciv/engine';

/** Somme des rendements des villes d'une faction. */
export function factionYields(state: GameState, reports: CityReport[], code: string): Yields {
  const total = emptyYields();
  state.cities.forEach((c, i) => {
    if (c.faction !== code) return;
    for (const k of Object.keys(total) as (keyof Yields)[]) total[k] += reports[i].yields[k];
  });
  return total;
}

/** Rang (1 = premier) d'une faction selon une valeur, parmi les factions actives. */
export function rank(state: GameState, code: string, value: (code: string) => number): number {
  const active = Object.values(state.factions).filter((f) => !f.eliminated);
  const mine = value(code);
  return 1 + active.filter((f) => value(f.code) > mine).length;
}

/** Puissance installée réelle (MW) par filière sur le territoire contrôlé. */
export function energyMix(state: GameState, world: World, code: string): Record<string, number> {
  const t = world.data.tiles;
  const mix: Record<string, number> = {};
  state.tileControl.forEach((c, i) => {
    if (c !== code || !t.energie_type[i]) return;
    mix[t.energie_type[i]] = (mix[t.energie_type[i]] ?? 0) + t.energie_mw[i];
  });
  return mix;
}

/** Exposition d'une ville : somme des arrêtés CatNat sur ses cases. */
export function cityRisk(state: GameState, world: World, city: number): Record<string, number> {
  const out: Record<string, number> = {};
  state.tileOwner.forEach((o, i) => {
    if (o !== city) return;
    for (const [k, arr] of Object.entries(world.risk)) out[k] = (out[k] ?? 0) + arr[i];
  });
  return out;
}
