import { Graphics } from 'pixi.js';
import type { World } from '@dataciv/engine';
import { mix } from './colors';
import type { Geometry } from './geometry';
import { hash01, type Lod } from './lod';

const TREE = 0x3d6b34;
const TREE_LIT = 0x5a8f44;
const CONIFER = 0x2f5a38;
const TRUNK = 0x5a3a22;
const PEAK = 0x6a5d52;
const SNOW = 0xe8eef2;
const HILL = 0x7a8a4a;
const FIELD = [0xc2b65c, 0xb8a05a, 0xd0c070, 0x9aaa58];
const SCRUB = 0x8a7a4a;
const REED = 0x4f7f68;
const HOUSE = 0xe6dcc4;
const ROOF = 0xaa4e38;

function jitter(i: number, salt: number, span: number): number {
  return (hash01(i, salt) - 0.5) * span;
}

function tree(g: Graphics, x: number, y: number, s: number, conifer: boolean) {
  g.rect(x - s * 0.07, y, s * 0.14, s * 0.28).fill(TRUNK);
  if (conifer) {
    g.poly([x, y - s * 0.95, x + s * 0.42, y + s * 0.08, x - s * 0.42, y + s * 0.08]).fill(CONIFER);
    g.poly([x, y - s * 1.15, x + s * 0.28, y - s * 0.35, x - s * 0.28, y - s * 0.35]).fill(TREE_LIT);
  } else {
    g.circle(x, y - s * 0.2, s * 0.48).fill(TREE);
    g.circle(x - s * 0.18, y - s * 0.08, s * 0.32).fill(TREE_LIT);
  }
}

function peak(g: Graphics, x: number, y: number, s: number, snow: boolean) {
  g.poly([x, y - s, x + s * 0.7, y + s * 0.35, x - s * 0.7, y + s * 0.35]).fill(PEAK);
  if (snow) g.poly([x, y - s, x + s * 0.22, y - s * 0.35, x - s * 0.22, y - s * 0.35]).fill(SNOW);
}

function hill(g: Graphics, x: number, y: number, s: number) {
  g.ellipse(x, y, s * 0.7, s * 0.35).fill({ color: HILL, alpha: 0.85 });
  g.ellipse(x - s * 0.15, y - s * 0.08, s * 0.35, s * 0.16).fill({ color: mix(HILL, 0xdde8a0, 0.25), alpha: 0.7 });
}

function field(g: Graphics, x: number, y: number, s: number, i: number) {
  const c = FIELD[Math.floor(hash01(i, 9) * FIELD.length)];
  const w = s * (0.7 + hash01(i, 10) * 0.4);
  const h = s * (0.35 + hash01(i, 11) * 0.2);
  g.poly([x - w, y, x, y - h, x + w, y, x, y + h]).fill({ color: c, alpha: 0.55 });
}

function house(g: Graphics, x: number, y: number, s: number) {
  g.rect(x - s * 0.35, y - s * 0.15, s * 0.7, s * 0.45).fill(HOUSE);
  g.poly([x - s * 0.42, y - s * 0.15, x, y - s * 0.55, x + s * 0.42, y - s * 0.15]).fill(ROOF);
}

/** Glyphes de couverture et de relief (forêts, champs, montagnes, maisons). */
export function drawGlyphs(g: Graphics, world: World, geo: Geometry, lod: Lod, skip: Set<number>) {
  g.clear();
  const R = geo.size;
  const dense = lod === 'close' || lod === 'near';
  const far = lod === 'far';
  const t = world.data.tiles;
  const order = Array.from({ length: world.size }, (_, i) => i).sort((a, b) => geo.y[a] - geo.y[b]);
  for (const i of order) {
    if (skip.has(i)) continue;
    const x = geo.x[i];
    const y = geo.y[i];
    const kind = t.terrain[i];
    const n = far ? 1 : dense ? 5 : 3;
    if (kind === 'foret') {
      const conifer = t.altitude[i] > 900;
      for (let k = 0; k < n; k++) {
        tree(g, x + jitter(i, k, R * 0.7), y + jitter(i, k + 20, R * 0.55), R * (0.16 + hash01(i, k) * 0.08), conifer);
      }
    } else if (kind === 'montagne') {
      const snow = t.altitude[i] > 1600;
      peak(g, x + jitter(i, 1, R * 0.25), y + jitter(i, 2, R * 0.15), R * 0.55, snow);
      if (dense) peak(g, x + R * 0.28, y + R * 0.12, R * 0.38, snow);
    } else if (t.collines[i]) {
      hill(g, x + jitter(i, 3, R * 0.2), y + R * 0.05, R * 0.45);
      if (dense) hill(g, x - R * 0.22, y + R * 0.12, R * 0.32);
      if (!far && t.foret[i] > 0.35) tree(g, x - R * 0.2, y - R * 0.05, R * 0.14, t.altitude[i] > 700);
    } else if (kind === 'plaine') {
      field(g, x, y, R * 0.55, i);
      if (dense) field(g, x + R * 0.25, y + R * 0.15, R * 0.32, i + 3);
    } else if (kind === 'prairie' && !far) {
      for (let k = 0; k < (dense ? 6 : 3); k++) {
        const px = x + jitter(i, k + 4, R * 0.7);
        const py = y + jitter(i, k + 8, R * 0.5);
        g.moveTo(px, py).lineTo(px + jitter(i, k + 12, R * 0.08), py - R * 0.12);
      }
      g.stroke({ width: 0.25, color: 0x6a8a3a, alpha: 0.7 });
    } else if (kind === 'garrigue' && !far) {
      for (let k = 0; k < (dense ? 4 : 2); k++) {
        g.circle(x + jitter(i, k, R * 0.6), y + jitter(i, k + 7, R * 0.45), R * 0.08).fill({ color: SCRUB, alpha: 0.8 });
      }
    } else if (kind === 'marais' && !far) {
      g.ellipse(x, y + R * 0.05, R * 0.35, R * 0.14).fill({ color: 0x3a6a78, alpha: 0.35 });
      for (let k = 0; k < 3; k++) {
        const px = x + jitter(i, k, R * 0.4);
        g.moveTo(px, y).lineTo(px, y - R * 0.18);
      }
      g.stroke({ width: 0.2, color: REED, alpha: 0.8 });
    } else if (kind === 'urbain' && dense) {
      const count = lod === 'close' ? 4 : 2;
      for (let k = 0; k < count; k++) {
        house(g, x + jitter(i, k, R * 0.55), y + jitter(i, k + 5, R * 0.4), R * 0.14);
      }
    }
  }
}
