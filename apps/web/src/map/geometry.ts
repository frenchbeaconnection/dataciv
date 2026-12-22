import { tileKey, type World } from '@dataciv/engine';
import { buildSea, type SeaCell } from './sea';

/** Géométrie écran de la grille : unités en km, axe y vers le bas. */
export interface Geometry {
  size: number;
  x: Float32Array;
  y: Float32Array;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  index: Map<number, number>;
  sea: SeaCell[];
  seaIndex: Map<number, SeaCell>;
}

const SQRT3 = Math.sqrt(3);
const CORNER_ANGLES = Array.from({ length: 6 }, (_, i) => ((60 * i - 30) * Math.PI) / 180);

export function buildGeometry(world: World): Geometry {
  const { q, r } = world.data.tiles;
  const size = world.data.meta.hexKm / SQRT3;
  const x = new Float32Array(world.size);
  const y = new Float32Array(world.size);
  const index = new Map<number, number>();
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (let i = 0; i < world.size; i++) {
    x[i] = size * SQRT3 * (q[i] + r[i] / 2);
    y[i] = -size * 1.5 * r[i];
    index.set(tileKey(q[i], r[i]), i);
    bounds.minX = Math.min(bounds.minX, x[i] - size);
    bounds.maxX = Math.max(bounds.maxX, x[i] + size);
    bounds.minY = Math.min(bounds.minY, y[i] - size);
    bounds.maxY = Math.max(bounds.maxY, y[i] + size);
  }
  const sea = buildSea(world, size);
  for (const c of sea.cells) {
    bounds.minX = Math.min(bounds.minX, c.x - size);
    bounds.maxX = Math.max(bounds.maxX, c.x + size);
    bounds.minY = Math.min(bounds.minY, c.y - size);
    bounds.maxY = Math.max(bounds.maxY, c.y + size);
  }
  return { size, x, y, bounds, index, sea: sea.cells, seaIndex: sea.index };
}

/** Sommets d'un hexagone centré en (x, y). */
export function hexPointsXY(size: number, x: number, y: number, inset = 0): number[] {
  const s = size - inset;
  const pts: number[] = [];
  for (const a of CORNER_ANGLES) pts.push(x + s * Math.cos(a), y - s * Math.sin(a));
  return pts;
}

/** Sommets d'une case (x0, y0, x1, y1, …), légèrement réduits par `inset`. */
export function hexPoints(g: Geometry, tile: number, inset = 0): number[] {
  return hexPointsXY(g.size, g.x[tile], g.y[tile], inset);
}

/** Arête partagée avec le voisin `k` (ordre des voisins du moteur). */
export function edgePoints(g: Geometry, tile: number, k: number): [number, number, number, number] {
  const a = CORNER_ANGLES[(6 - k) % 6];
  const b = CORNER_ANGLES[(7 - k) % 6];
  return [
    g.x[tile] + g.size * Math.cos(a), g.y[tile] - g.size * Math.sin(a),
    g.x[tile] + g.size * Math.cos(b), g.y[tile] - g.size * Math.sin(b),
  ];
}

/** Coordonnées axiales de la case contenant (px, py). */
export function axialAt(g: Geometry, px: number, py: number): [number, number] {
  const fr = -py / (1.5 * g.size);
  const fq = px / (SQRT3 * g.size) - fr / 2;
  const fs = -fq - fr;
  let rq = Math.round(fq);
  let rr = Math.round(fr);
  const rs = Math.round(fs);
  const dq = Math.abs(rq - fq);
  const dr = Math.abs(rr - fr);
  const ds = Math.abs(rs - fs);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return [rq, rr];
}

/** Case terrestre sous un point (arrondi cubique), ou -1. */
export function tileAt(g: Geometry, px: number, py: number): number {
  const [rq, rr] = axialAt(g, px, py);
  return g.index.get(tileKey(rq, rr)) ?? -1;
}
