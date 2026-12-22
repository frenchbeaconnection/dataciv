import type { ArtWorld } from '../../types';

export const GLYPHS_MIN_RPX: number;
export function drawTerrainGlyphs(
  ctx: CanvasRenderingContext2D,
  cells: number[],
  w: ArtWorld,
  opts: { Rpx: number; s: number; lod: string; bridges?: boolean },
): void;
