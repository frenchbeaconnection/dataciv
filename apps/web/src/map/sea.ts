import { tileKey, type World } from '@dataciv/engine';
import { mix } from './colors';

/** Couleurs usaciv : hauts-fonds, plateau, large. */
export const SEA_COAST = 0x2d6d97;
export const SEA_SHELF = 0x1b4266;
export const SEA_DEEP = 0x0d2a47;
export const FOREIGN_FILL = 0x2a3544;

export const SEA_NEIGHBORS: [number, number][] = [
  [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1],
];
const MARGIN = 8;
const FOREIGN_RINGS = 3;
const SQRT3 = Math.sqrt(3);

export type SeaKind = 'cote' | 'large' | 'etranger';

export interface SeaCell {
  q: number;
  r: number;
  x: number;
  y: number;
  dist: number;
  kind: SeaKind;
  color: number;
}

function hash01(q: number, r: number, salt = 0): number {
  const n = ((q * 73856093) ^ (r * 19349663) ^ (salt * 83492791)) >>> 0;
  return n / 4294967296;
}

function axialXY(size: number, q: number, r: number): { x: number; y: number } {
  return { x: size * SQRT3 * (q + r / 2), y: -size * 1.5 * r };
}

function seaColor(dist: number, q: number, r: number): number {
  const t = Math.min(1, (dist - 1) / 10);
  const base = mix(SEA_COAST, SEA_DEEP, t);
  const jitter = (hash01(q, r) - 0.5) * 0.12 * (1 - t);
  return mix(base, jitter > 0 ? 0x3a80b0 : 0x0a1c30, Math.abs(jitter));
}

/** Cases d’eau et de voisinage étranger autour de la France, pour le rendu seulement. */
export function buildSea(world: World, hexSize: number): { cells: SeaCell[]; index: Map<number, SeaCell> } {
  const { q, r, cote } = world.data.tiles;
  const n = world.size;
  const land = new Set<number>();
  let minQ = Infinity;
  let maxQ = -Infinity;
  let minR = Infinity;
  let maxR = -Infinity;
  for (let i = 0; i < n; i++) {
    land.add(tileKey(q[i], r[i]));
    minQ = Math.min(minQ, q[i]);
    maxQ = Math.max(maxQ, q[i]);
    minR = Math.min(minR, r[i]);
    maxR = Math.max(maxR, r[i]);
  }
  minQ -= MARGIN;
  maxQ += MARGIN;
  minR -= MARGIN;
  maxR += MARGIN;
  const inBounds = (qq: number, rr: number) => qq >= minQ && qq <= maxQ && rr >= minR && rr <= maxR;

  const foreign = new Map<number, { q: number; r: number }>();
  const queue: { q: number; r: number; dist: number }[] = [];
  const queued = new Set<number>();

  for (let i = 0; i < n; i++) {
    for (const [dq, dr] of SEA_NEIGHBORS) {
      const nq = q[i] + dq;
      const nr = r[i] + dr;
      const k = tileKey(nq, nr);
      if (land.has(k) || !inBounds(nq, nr)) continue;
      if (cote[i]) {
        if (!queued.has(k)) {
          queued.add(k);
          queue.push({ q: nq, r: nr, dist: 1 });
        }
      } else {
        foreign.set(k, { q: nq, r: nr });
      }
    }
  }

  let ring = [...foreign.values()];
  for (let step = 0; step < FOREIGN_RINGS - 1; step++) {
    const next: { q: number; r: number }[] = [];
    for (const cell of ring) {
      for (const [dq, dr] of SEA_NEIGHBORS) {
        const nq = cell.q + dq;
        const nr = cell.r + dr;
        const k = tileKey(nq, nr);
        if (land.has(k) || foreign.has(k) || !inBounds(nq, nr)) continue;
        foreign.set(k, { q: nq, r: nr });
        next.push({ q: nq, r: nr });
      }
    }
    ring = next;
  }

  const sea = new Map<number, { q: number; r: number; dist: number }>();
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    const k = tileKey(cur.q, cur.r);
    if (land.has(k) || foreign.has(k) || sea.has(k) || !inBounds(cur.q, cur.r)) continue;
    sea.set(k, cur);
    for (const [dq, dr] of SEA_NEIGHBORS) {
      const nq = cur.q + dq;
      const nr = cur.r + dr;
      const nk = tileKey(nq, nr);
      if (land.has(nk) || foreign.has(nk) || sea.has(nk) || queued.has(nk) || !inBounds(nq, nr)) continue;
      queued.add(nk);
      queue.push({ q: nq, r: nr, dist: cur.dist + 1 });
    }
  }

  const cells: SeaCell[] = [];
  const index = new Map<number, SeaCell>();
  const push = (q0: number, r0: number, dist: number, kind: SeaKind, color: number) => {
    const { x, y } = axialXY(hexSize, q0, r0);
    const cell: SeaCell = { q: q0, r: r0, x, y, dist, kind, color };
    cells.push(cell);
    index.set(tileKey(q0, r0), cell);
  };

  for (const cell of sea.values()) {
    const kind: SeaKind = cell.dist <= 2 ? 'cote' : 'large';
    push(cell.q, cell.r, cell.dist, kind, seaColor(cell.dist, cell.q, cell.r));
  }
  for (const cell of foreign.values()) {
    if (sea.has(tileKey(cell.q, cell.r))) continue;
    const tint = mix(FOREIGN_FILL, 0x3d4c3a, 0.25 + hash01(cell.q, cell.r, 3) * 0.2);
    push(cell.q, cell.r, 0, 'etranger', tint);
  }

  return { cells, index };
}
