import type { RGB } from './color';
import type { HexGrid } from './hex';

/** Ville au format attendu par l'art d'usaciv (`cities.json`). */
export interface ArtCity {
  id: number | string;
  name: string;
  population: number;
  capital: boolean;
}

/** Sous-ensemble du monde préparé d'usaciv (`world.js` prepareWorld) lu par les modules d'art. */
export interface ArtWorld {
  raw: { elev: Float32Array; owner: Int16Array; width: number; height: number };
  grid: HexGrid;
  water: Uint8Array;
  relief: Uint8Array;
  cover: Uint8Array;
  pct: { forest: Float32Array };
  cityByCell: Map<number, ArtCity>;
  coverRGB: (RGB | null)[];
}
