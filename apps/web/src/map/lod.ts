export type Lod = 'far' | 'mid' | 'near' | 'close';

/** En dessous, aucun glyphe de terrain (seuil usaciv). */
export const GLYPHS_MIN_RPX = 7;

/** Rayon d’hexagone en pixels CSS → niveau de détail (mêmes seuils qu’usaciv). */
export function lodFor(rpx: number): Lod {
  return rpx < 10 ? 'far' : rpx < 22 ? 'mid' : rpx < 44 ? 'near' : 'close';
}

export function hash01(i: number, salt = 0): number {
  const n = Math.imul(i + 1, 374761393) ^ Math.imul(salt + 1, 668265263);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}
