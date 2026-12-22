import type { CityData, RiskKey, WonderData, WorldData } from './types';

const NEIGHBORS: [number, number][] = [
  [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1],
];

/** Données statiques dérivées de `world.json`, partagées par toutes les parties. */
export interface World {
  data: WorldData;
  size: number;
  neighbors: Int32Array;
  regionNames: Record<string, string>;
  cityData: CityData[];
  wondersByTile: Map<number, WonderData[]>;
  risk: Record<RiskKey, Float32Array>;
  riskTotal: Record<RiskKey, number>;
}

export function tileKey(q: number, r: number): number {
  return q * 4096 + r;
}

export function buildWorld(data: WorldData): World {
  const { q, r } = data.tiles;
  const size = q.length;
  const index = new Map<number, number>();
  for (let i = 0; i < size; i++) index.set(tileKey(q[i], r[i]), i);
  const neighbors = new Int32Array(size * 6).fill(-1);
  for (let i = 0; i < size; i++) {
    NEIGHBORS.forEach(([dq, dr], k) => {
      neighbors[i * 6 + k] = index.get(tileKey(q[i] + dq, r[i] + dr)) ?? -1;
    });
  }
  const wondersByTile = new Map<number, WonderData[]>();
  for (const w of data.merveilles) {
    const list = wondersByTile.get(w.tile) ?? [];
    list.push(w);
    wondersByTile.set(w.tile, list);
  }
  const t = data.tiles;
  const risk = {
    inondation: Float32Array.from(t.risque_inondation),
    secheresse: Float32Array.from(t.risque_secheresse),
    seisme: Float32Array.from(t.risque_seisme),
    tempete: Float32Array.from(t.risque_tempete),
    mouvement: Float32Array.from(t.risque_mouvement),
    feu: Float32Array.from(t.risque_feu),
  };
  const riskTotal = Object.fromEntries(
    Object.entries(risk).map(([k, arr]) => [k, arr.reduce((a, b) => a + b, 0)]),
  ) as Record<RiskKey, number>;
  return {
    data,
    size,
    neighbors,
    regionNames: Object.fromEntries(data.regions.map((reg) => [reg.code, reg.nom])),
    cityData: data.villes,
    wondersByTile,
    risk,
    riskTotal,
  };
}

export function neighborsOf(world: World, tile: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < 6; k++) {
    const n = world.neighbors[tile * 6 + k];
    if (n >= 0) out.push(n);
  }
  return out;
}

export function hexDistance(world: World, a: number, b: number): number {
  const { q, r } = world.data.tiles;
  const dq = q[a] - q[b];
  const dr = r[a] - r[b];
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

export function distanceKm(world: World, a: number, b: number): number {
  return hexDistance(world, a, b) * world.data.meta.hexKm;
}
