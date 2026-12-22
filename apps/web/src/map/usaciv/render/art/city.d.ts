import type { RGB } from '../../color';
import type { ArtCity, ArtWorld } from '../../types';

export function cityIsDot(city: ArtCity, Rpx: number): boolean;
export function cityTileVisible(city: ArtCity, Rpx: number): boolean;
export function metroSpill(w: ArtWorld): Map<number, ArtCity & { of: ArtCity }>;
export function drawCityTile(
  ctx: CanvasRenderingContext2D,
  city: ArtCity,
  x: number,
  y: number,
  R: number,
  opts: { Rpx: number; s: number; lod: string; stateColor: RGB; seed: number; selected?: boolean },
): void;
