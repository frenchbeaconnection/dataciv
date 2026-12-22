import { YIELD_KEYS, type GameState, type World } from '@dataciv/engine';
import { compact, YIELD_ICONS } from '../ui/format';
import type { Lod } from './lod';

export interface BannerLayout {
  id: number;
  nom: string;
  pop: number;
  titre: string | null;
  faction: string;
  capital: boolean;
  selected: boolean;
  showYields: boolean;
  yields: { icon: string; value: string }[];
  x: number;
  y: number;
}

const W = 168;
const H = 26;
const GAP = 8;

function collide(a: BannerLayout, b: BannerLayout): boolean {
  return Math.abs(a.x - b.x) < W + GAP && Math.abs(a.y - b.y) < H + GAP;
}

/** Choisit et place les bannières (dé-clutter comme usaciv : sélection, puis plus peuplées). */
export function layoutBanners(
  world: World,
  state: GameState | null,
  screen: (tile: number) => { x: number; y: number },
  view: { w: number; h: number },
  lod: Lod,
  selectedCity: number | null,
): BannerLayout[] {
  const cities = state?.cities ?? world.cityData.map((c, id) => ({
    id, nom: c.nom, faction: c.reg, pop: c.population, yields: { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
  }));
  const byFaction = new Map<string, number>();
  for (const c of cities) {
    const prev = byFaction.get(c.faction);
    if (prev == null || c.pop > cities[prev].pop) byFaction.set(c.faction, c.id);
  }
  const floor = lod === 'far' ? 4e5 : lod === 'mid' ? 1.2e5 : lod === 'near' ? 4e4 : 0;
  const budget = lod === 'far' ? 8 : lod === 'mid' ? 14 : 22;
  const ranked = [...cities].sort((a, b) => b.pop - a.pop);
  const candidates = ranked.filter((c) => {
    if (c.id === selectedCity) return true;
    if (state && !state.explored[world.cityData[c.id].tile]) return false;
    return c.pop >= floor;
  });
  const showYieldsN = lod === 'far' ? 0 : lod === 'mid' ? 3 : 7;
  const placed: BannerLayout[] = [];
  for (const c of candidates) {
    if (placed.length >= budget && c.id !== selectedCity) break;
    const p = screen(world.cityData[c.id].tile);
    if (p.x < 8 || p.y < 48 || p.x > view.w - 8 || p.y > view.h - 40) {
      if (c.id !== selectedCity) continue;
    }
    const data = world.cityData[c.id];
    const ys = 'yields' in c && c.yields ? c.yields : null;
    const item: BannerLayout = {
      id: c.id,
      nom: data.nom,
      pop: c.pop,
      titre: data.titre,
      faction: c.faction,
      capital: byFaction.get(c.faction) === c.id,
      selected: c.id === selectedCity,
      yields: ys
        ? YIELD_KEYS.filter((k) => ys[k] > 0).map((k) => ({ icon: YIELD_ICONS[k], value: compact(ys[k]) }))
        : [],
      showYields: showYieldsN > 0 && (c.id === selectedCity || placed.length < showYieldsN),
      x: p.x,
      y: p.y,
    };
    if (item.selected || !placed.some((q) => collide(item, q))) placed.push(item);
  }
  return placed;
}

export function popShort(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)} M`;
  if (n >= 1e4) return `${Math.round(n / 1e3)} k`;
  return Math.round(n).toLocaleString('fr-FR');
}
