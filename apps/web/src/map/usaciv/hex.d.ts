export interface HexGrid {
  R: number;
  W: number;
  H: number;
  cols: number;
  rows: number;
  size: number;
  corners: [number, number][];
  cx(i: number): number;
  cy(i: number): number;
  neighbour(i: number, d: number): number;
  cellAt(x: number, y: number): number;
  range(x0: number, y0: number, x1: number, y1: number): { r0: number; r1: number; c0: number; c1: number };
}

export const SQRT3: number;
export function makeGrid(opts: { radius: number; cols: number; rows: number }): HexGrid;
export function hash01(i: number, salt?: number): number;
