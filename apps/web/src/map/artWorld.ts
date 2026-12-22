import type { GameState, World } from '@dataciv/engine';
import { FACTION_COLORS } from './colors';
import type { RGB } from './usaciv/color';
import { parseHex } from './usaciv/color.js';
import { hash01, makeGrid, type HexGrid } from './usaciv/hex.js';
import { COVER, DEFAULT_TABLES } from './usaciv/terrain.js';
import type { ArtCity, ArtWorld } from './usaciv/types';

const FOREIGN = -2;

/**
 * Monde d'usaciv construit depuis la grille DataCiv : grille rectangulaire « odd-r » (y vers le bas)
 * dont chaque case terrestre correspond à une case du moteur. Coordonnées DataCiv = usaciv + (ox, oy).
 */
export interface ArtMap {
  grid: HexGrid;
  cellOf: Int32Array;
  ox: number;
  oy: number;
  stateColors: Record<string, RGB>;
  forState(state: GameState | null): ArtWorld;
}

function coverOf(world: World, i: number): number {
  const t = world.data.tiles;
  const alt = t.altitude[i];
  switch (t.terrain[i]) {
    case 'foret':
      return alt > 900 ? COVER.EVERGREEN : hash01(i, 3) < 0.35 ? COVER.MIXED : COVER.DECIDUOUS;
    case 'plaine':
      return COVER.CROP;
    case 'prairie':
      return alt > 900 || hash01(i, 4) < 0.4 ? COVER.GRASS : COVER.PASTURE;
    case 'garrigue':
      return COVER.SCRUB;
    case 'marais':
      return COVER.WETLAND;
    case 'urbain':
      return COVER.URBAN;
    case 'montagne':
      return t.foret[i] >= 35 ? COVER.EVERGREEN : alt > 2200 ? COVER.BARREN : COVER.GRASS;
    default:
      return COVER.NONE;
  }
}

function reliefOf(world: World, i: number): number {
  const t = world.data.tiles;
  if (t.terrain[i] === 'montagne') return t.altitude[i] > 1900 ? 3 : 2;
  return t.collines[i] ? 1 : 0;
}

export function buildArtMap(world: World, R: number): ArtMap {
  const { q, r } = world.data.tiles;
  let rMin = Infinity;
  let rMax = -Infinity;
  let cMin = Infinity;
  let cMax = -Infinity;
  for (let i = 0; i < world.size; i++) {
    rMin = Math.min(rMin, r[i]);
    rMax = Math.max(rMax, r[i]);
    const c = q[i] + Math.floor(r[i] / 2);
    cMin = Math.min(cMin, c);
    cMax = Math.max(cMax, c);
  }
  // Ligne paire en haut, pour que la parité des lignes suive celle de r.
  const top = rMax + 1 + ((rMax + 1) & 1);
  const rows = top - rMin + 2;
  const cols = cMax - cMin + 3;
  const grid = makeGrid({ radius: R, cols, rows });
  const cellOf = new Int32Array(world.size);
  const water = new Uint8Array(grid.size).fill(1);
  const relief = new Uint8Array(grid.size);
  const cover = new Uint8Array(grid.size);
  const elev = new Float32Array(grid.size);
  const forest = new Float32Array(grid.size);
  const t = world.data.tiles;
  for (let i = 0; i < world.size; i++) {
    const cell = (top - r[i]) * cols + (q[i] + Math.floor(r[i] / 2) - cMin + 1);
    cellOf[i] = cell;
    water[cell] = 0;
    relief[cell] = reliefOf(world, i);
    cover[cell] = coverOf(world, i);
    elev[cell] = t.altitude[i];
    forest[cell] = t.foret[i];
  }
  const coverRGB = DEFAULT_TABLES.cover.map((c) => (c.color ? parseHex(c.color) : null));
  const stateColors: Record<string, RGB> = {};
  for (const [code, color] of Object.entries(FACTION_COLORS)) stateColors[code] = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
  const raw = { elev, width: cols * grid.W, height: rows * grid.H };
  const factionIndex = new Map(world.data.regions.map((reg, k) => [reg.code, k]));

  return {
    grid,
    cellOf,
    ox: grid.W * (cMin - 1),
    oy: -grid.H * top,
    stateColors,
    forState(state) {
      const owner = new Int16Array(grid.size).fill(-1);
      const control = state?.tileControl ?? t.reg;
      for (let i = 0; i < world.size; i++) {
        owner[cellOf[i]] = state && !state.explored[i] ? FOREIGN : (factionIndex.get(control[i]) ?? 0);
      }
      const cities = state?.cities ?? world.cityData.map((c, id) => ({ id, nom: c.nom, faction: c.reg, pop: c.population }));
      const best = new Map<string, number>();
      for (const c of cities) {
        const prev = best.get(c.faction);
        if (prev == null || c.pop > cities[prev].pop) best.set(c.faction, c.id);
      }
      const cityByCell = new Map<number, ArtCity>();
      for (const c of cities) {
        const cell = cellOf[world.cityData[c.id].tile];
        cityByCell.set(cell, { id: c.id, name: c.nom, population: c.pop, capital: best.get(c.faction) === c.id });
      }
      return { raw: { ...raw, owner }, grid, water, relief, cover, pct: { forest }, cityByCell, coverRGB };
    },
  };
}

/** Faction propriétaire d'une ville (pour la couleur des toits et des couronnes). */
export function cityFaction(world: World, state: GameState | null, id: number): string {
  return state?.cities[id].faction ?? world.cityData[id].reg;
}
