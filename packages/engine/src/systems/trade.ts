import type { TurnContext } from '../context';
import { cityBuildingEffects, citySize, factionCities } from '../modifiers';
import type { GameState } from '../types';
import { distanceKm, type World } from '../world';

export const MAX_ROUTE_KM = 650;

export function routeCapacity(state: GameState, ctx: TurnContext, code: string): number {
  const f = state.factions[code];
  let infra = 0;
  for (const city of factionCities(state, code)) infra += cityBuildingEffects(city).tradeRoutes;
  const accords = Object.values(f.accords).filter((a) => a.includes('commerce')).length;
  return 2 + ctx.factionFx[code].tradeRoutes + Math.floor(infra / 3) + accords;
}

/** Or rapporté par une route : taille des deux villes, distance, infrastructures, frontière. */
export function routeGold(state: GameState, world: World, from: number, to: number): { origin: number; destination: number } {
  const a = state.cities[from];
  const b = state.cities[to];
  const km = distanceKm(world, world.cityData[from].tile, world.cityData[to].tile);
  const sizes = (citySize(a.pop) + citySize(b.pop)) / 2;
  const distance = Math.min(1.6, 0.6 + km / 400);
  const infra = (x: typeof a) => (x.buildings.includes('gare_tgv') ? 0.25 : 0) + (x.buildings.includes('port_moderne') ? 0.25 : 0);
  let gold = (1 + 0.3 * sizes) * distance * (1 + infra(a) + infra(b));
  const foreign = a.faction !== b.faction;
  if (foreign) {
    const commerce = state.factions[a.faction].accords[b.faction]?.includes('commerce');
    gold *= commerce ? 1.5 : 1.25;
  }
  return { origin: Math.round(gold * 10) / 10, destination: foreign ? Math.round(gold * 5) / 10 : 0 };
}

export function routeAllowed(state: GameState, world: World, from: number, to: number): string | null {
  if (from === to) return 'Même ville';
  const a = state.cities[from];
  const b = state.cities[to];
  if (!a || !b) return 'Ville inconnue';
  if (state.factions[a.faction].embargoes.includes(b.faction) || state.factions[b.faction].embargoes.includes(a.faction)) {
    return 'Embargo en cours';
  }
  if (distanceKm(world, world.cityData[from].tile, world.cityData[to].tile) > MAX_ROUTE_KM) return `Plus de ${MAX_ROUTE_KM} km`;
  if (state.tradeRoutes.some((r) => (r.from === from && r.to === to) || (r.from === to && r.to === from))) return 'Route déjà ouverte';
  return null;
}

export function runTrade(state: GameState, world: World, ctx: TurnContext): void {
  state.tradeRoutes = state.tradeRoutes.filter((r) => {
    const a = state.cities[r.from];
    const b = state.cities[r.to];
    if (!a || !b || a.faction !== r.faction) return false;
    const f = state.factions[a.faction];
    return !f.embargoes.includes(b.faction) && !state.factions[b.faction].embargoes.includes(a.faction);
  });
  for (const route of state.tradeRoutes) {
    const g = routeGold(state, world, route.from, route.to);
    ctx.tradeGold.set(route.from, (ctx.tradeGold.get(route.from) ?? 0) + g.origin);
    if (g.destination) ctx.tradeGold.set(route.to, (ctx.tradeGold.get(route.to) ?? 0) + g.destination);
  }
}
