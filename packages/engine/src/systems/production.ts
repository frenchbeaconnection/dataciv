import { BUILDING_BY_ID, DISTRICT_BASE_COST, PROJECT_RATE } from '../content/buildings';
import { record } from '../log';
import { citySize } from '../modifiers';
import type { CityState, GameState } from '../types';
import type { World } from '../world';

/** Identifiants de file : `b:<bâtiment>`, `d:<district>` (création ou amélioration). */
export function itemCost(city: CityState, item: string): number {
  const [kind, id] = item.split(':');
  if (kind === 'b') return BUILDING_BY_ID[id]?.cost ?? Infinity;
  const existing = city.districts.find((d) => d.id === id);
  if (existing) return 150 * (existing.level + 1);
  return DISTRICT_BASE_COST + 60 * city.districts.length;
}

export function itemName(world: World, item: string): string {
  const [kind, id] = item.split(':');
  if (kind === 'b') return BUILDING_BY_ID[id]?.nom ?? id;
  return `District ${world.data.districts[id]?.label ?? id}`;
}

/** Raison pour laquelle un élément ne peut pas être produit, ou null. */
export function canBuild(state: GameState, world: World, city: CityState, item: string): string | null {
  const [kind, id] = item.split(':');
  const f = state.factions[city.faction];
  if (kind === 'd') {
    if (!world.data.districts[id]) return 'District inconnu';
    const existing = city.districts.find((d) => d.id === id);
    if (existing && existing.level >= 3) return 'Niveau maximal atteint';
    if (!existing && city.districts.length >= 2 + Math.floor(citySize(city.pop) / 6)) return 'Ville trop petite pour un district de plus';
    return null;
  }
  const def = BUILDING_BY_ID[id];
  if (!def) return 'Inconnu';
  if (def.kind !== 'projet' && city.buildings.includes(id)) return 'Déjà construit';
  if (def.tech && !f.techs.includes(def.tech)) return 'Technologie requise';
  if (def.coastal && !world.data.tiles.cote[world.cityData[city.id].tile]) return 'Ville côtière requise';
  if (def.minSize && citySize(city.pop) < def.minSize) return `Taille ${def.minSize} requise`;
  if (def.kind === 'grand-projet' && state.megaprojects[id] !== undefined) return 'Déjà réalisé en France';
  return null;
}

export function runProduction(state: GameState, world: World): void {
  for (const city of state.cities) {
    const f = state.factions[city.faction];
    if (!city.queue) {
      city.prodStock += city.yields.production * 0.5;
      continue;
    }
    if (canBuild(state, world, city, city.queue)) {
      city.queue = null;
      continue;
    }
    city.prodStock += city.yields.production;
    const [kind, id] = city.queue.split(':');
    const def = kind === 'b' ? BUILDING_BY_ID[id] : undefined;
    if (def?.kind === 'projet') {
      const amount = city.prodStock * PROJECT_RATE;
      city.prodStock = 0;
      if (id === 'festival') {
        f.cultureTotal += amount;
        city.cultureStock += amount;
      } else if (id === 'recherche') f.researchProgress += amount;
      else f.treasury += amount;
      continue;
    }
    const cost = itemCost(city, city.queue);
    if (city.prodStock < cost) continue;
    city.prodStock -= cost;
    if (kind === 'd') {
      const existing = city.districts.find((d) => d.id === id);
      if (existing) existing.level++;
      else city.districts.push({ id, level: 1 });
    } else if (def) {
      city.buildings.push(id);
      if (def.kind === 'grand-projet') state.megaprojects[id] = city.id;
    }
    if (f.isPlayer || def?.kind === 'grand-projet') {
      record(state, 'production', city.faction, `${city.nom} achève : ${itemName(world, city.queue)}`, { city: city.id });
    }
    city.queue = null;
  }
}
