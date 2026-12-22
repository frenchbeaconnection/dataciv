import { citySize, type GameState, type World } from '@dataciv/engine';
import { Graphics } from 'pixi.js';
import { FACTION_COLORS, mix } from './colors';
import type { Geometry } from './geometry';
import { hash01, type Lod } from './lod';

const WALLS = [0xece4d0, 0xf2eee4, 0xdcc8a4, 0xd6dce2];
const ROOFS = [0xaa4e38, 0x7c523c, 0x5c6270, 0xb86e42];
const ASPHALT = 0x4a4846;
const LAWN = 0x76964c;
const DOME = 0xf6f4ec;

function lift(p: [number, number], h: number): [number, number] {
  return [p[0], p[1] - h];
}

function isoBox(g: Graphics, x: number, y: number, w: number, d: number, h: number, wall: number, roof: number) {
  const N: [number, number] = [x, y - d];
  const E: [number, number] = [x + w, y];
  const S: [number, number] = [x, y + d];
  const W: [number, number] = [x - w, y];
  const Nt = lift(N, h);
  const Et = lift(E, h);
  const St = lift(S, h);
  const Wt = lift(W, h);
  g.poly([...W, ...S, ...St, ...Wt]).fill(mix(wall, 0xffffff, 0.08));
  g.poly([...S, ...E, ...Et, ...St]).fill(mix(wall, 0x000000, 0.28));
  g.poly([...Nt, ...Et, ...St, ...Wt]).fill(roof);
}

function gable(g: Graphics, x: number, y: number, w: number, d: number, hw: number, hr: number, wall: number, roof: number) {
  const N: [number, number] = [x, y - d];
  const E: [number, number] = [x + w, y];
  const S: [number, number] = [x, y + d];
  const W: [number, number] = [x - w, y];
  const Nt = lift(N, hw);
  const Et = lift(E, hw);
  const St = lift(S, hw);
  const Wt = lift(W, hw);
  const r0 = lift([(Nt[0] + Wt[0]) / 2, (Nt[1] + Wt[1]) / 2], hr);
  const r1 = lift([(Et[0] + St[0]) / 2, (Et[1] + St[1]) / 2], hr);
  g.poly([...W, ...S, ...St, ...Wt]).fill(mix(wall, 0xffffff, 0.1));
  g.poly([...S, ...E, ...Et, ...St]).fill(mix(wall, 0x000000, 0.3));
  g.poly([...St, ...Et, ...r1]).fill(mix(wall, 0x000000, 0.22));
  g.poly([...Wt, ...St, ...r1, ...r0]).fill(mix(roof, 0xffffff, 0.12));
  g.poly([...Nt, ...Et, ...r1, ...r0]).fill(mix(roof, 0x000000, 0.15));
}

export function cityIsDot(pop: number, rpx: number): boolean {
  return rpx < 9 || (rpx < 18 && pop < 2.5e5) || (rpx < 26 && pop < 1e5);
}

export function cityVisible(pop: number, rpx: number): boolean {
  return !(rpx < 9 && pop < (rpx < 6 ? 1e6 : 2.5e5));
}

function wallOf(i: number): number {
  return WALLS[Math.floor(hash01(i, 21) * WALLS.length)];
}
function roofOf(i: number, accent: number): number {
  return hash01(i, 22) > 0.65 ? mix(accent, 0x222222, 0.15) : ROOFS[Math.floor(hash01(i, 23) * ROOFS.length)];
}

function drawVillage(g: Graphics, x: number, y: number, R: number, seed: number, accent: number) {
  const n = 5 + Math.floor(hash01(seed, 1) * 4);
  const houses: { x: number; y: number; k: number }[] = [];
  for (let k = 0; k < n; k++) {
    houses.push({
      x: x + (hash01(seed, k + 2) - 0.5) * R * 0.7,
      y: y + (hash01(seed, k + 12) - 0.5) * R * 0.55,
      k,
    });
  }
  houses.sort((a, b) => a.y - b.y);
  for (const h of houses) {
    gable(g, h.x, h.y, R * 0.11, R * 0.08, R * 0.09, R * 0.07, wallOf(seed + h.k), roofOf(seed + h.k, accent));
  }
}

function drawTown(g: Graphics, x: number, y: number, R: number, seed: number, accent: number, pop: number, capital: boolean) {
  const extent = pop > 1.5e6 ? 0.9 : pop > 4e5 ? 0.8 : 0.66;
  const grey = pop > 1e6 ? 0.2 : 0.1;
  g.poly(hexFill(x, y, R * 0.92)).fill(mix(LAWN, ASPHALT, grey));
  g.poly(hexFill(x, y, R * extent)).fill(ASPHALT);
  const lots = pop > 1.5e6 ? 14 : pop > 4e5 ? 10 : 7;
  const blocks: { x: number; y: number; h: number; k: number }[] = [];
  for (let k = 0; k < lots; k++) {
    const ang = hash01(seed, k) * Math.PI * 2;
    const rad = hash01(seed, k + 40) * R * extent * 0.72;
    const hx = x + Math.cos(ang) * rad * 0.86;
    const hy = y + Math.sin(ang) * rad * 0.5;
    const core = rad < R * extent * 0.35;
    const h = (core ? 0.28 : 0.12) * R * (pop > 1e6 ? 1.6 : pop > 4e5 ? 1.2 : 0.85) * (0.7 + hash01(seed, k + 60) * 0.5);
    blocks.push({ x: hx, y: hy, h, k });
  }
  blocks.sort((a, b) => a.y - b.y);
  for (const b of blocks) {
    const w = R * (0.08 + hash01(seed, b.k + 80) * 0.04);
    const d = R * 0.055;
    if (b.h > R * 0.22) isoBox(g, b.x, b.y, w, d, b.h, wallOf(seed + b.k), roofOf(seed + b.k, accent));
    else gable(g, b.x, b.y, w, d, b.h * 0.7, b.h * 0.45, wallOf(seed + b.k), roofOf(seed + b.k, accent));
  }
  if (capital) {
    isoBox(g, x, y - R * 0.08, R * 0.14, R * 0.1, R * 0.16, 0xf0ece4, mix(accent, 0xffffff, 0.2));
    g.circle(x, y - R * 0.28, R * 0.09).fill(DOME);
    g.circle(x, y - R * 0.36, R * 0.03).fill(accent);
  }
}

function hexFill(x: number, y: number, s: number): number[] {
  const pts: number[] = [];
  for (let k = 0; k < 6; k++) {
    const a = ((60 * k - 30) * Math.PI) / 180;
    pts.push(x + s * Math.cos(a), y - s * Math.sin(a));
  }
  return pts;
}

function drawDot(g: Graphics, x: number, y: number, pop: number, color: number, hidden: boolean, mine: boolean) {
  const r = 1.2 + citySize(pop) * 0.22;
  g.circle(x, y, r).fill({ color, alpha: hidden ? 0.25 : 1 });
  g.stroke({ width: 0.5, color: mine ? 0xecd08e : 0xefe4c6, alpha: hidden ? 0.3 : 1 });
}

/** Tuiles de ville (bâtiments isométriques) ou points, selon le zoom. */
export function drawCities(
  g: Graphics,
  world: World,
  geo: Geometry,
  state: GameState | null,
  lod: Lod,
  rpx: number,
  selectedCity: number | null,
) {
  g.clear();
  const R = geo.size;
  const capitals = new Set<number>();
  const list = state?.cities ?? world.cityData.map((c, id) => ({ id, pop: c.population, faction: c.reg, buildings: [] as string[] }));
  const byFaction = new Map<string, { id: number; pop: number }>();
  for (const c of list) {
    const prev = byFaction.get(c.faction);
    if (!prev || c.pop > prev.pop) byFaction.set(c.faction, { id: c.id, pop: c.pop });
  }
  for (const v of byFaction.values()) capitals.add(v.id);

  for (const c of list) {
    const data = world.cityData[c.id];
    const pop = c.pop;
    if (!cityVisible(pop, rpx)) continue;
    const x = geo.x[data.tile];
    const y = geo.y[data.tile];
    const hidden = !!(state && !state.explored[data.tile]);
    const color = FACTION_COLORS[c.faction] ?? 0xffffff;
    const mine = c.faction === state?.player;
    if (hidden) {
      drawDot(g, x, y, pop, color, true, mine);
      continue;
    }
    if (lod === 'far' || cityIsDot(pop, rpx)) {
      drawDot(g, x, y, pop, color, false, mine);
      continue;
    }
    if (pop < 1.2e5) drawVillage(g, x, y, R, data.tile, color);
    else drawTown(g, x, y, R, data.tile, color, pop, capitals.has(c.id));
    if (selectedCity === c.id) {
      g.poly(hexFill(x, y, R * 0.95)).stroke({ width: 0.7, color: 0xecd08e, alpha: 0.95 });
    }
  }
}

export function cityTilesAt(world: World, state: GameState | null, rpx: number): Set<number> {
  const skip = new Set<number>();
  if (rpx < 9) return skip;
  const list = state?.cities ?? world.cityData.map((c, id) => ({ id, pop: c.population }));
  for (const c of list) {
    if (cityIsDot(c.pop, rpx) || !cityVisible(c.pop, rpx)) continue;
    skip.add(world.cityData[c.id].tile);
  }
  return skip;
}
