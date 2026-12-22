import type { GameState, World } from '@dataciv/engine';
import { CanvasSource, Sprite, Texture } from 'pixi.js';
import { cityFaction, type ArtMap } from './artWorld';
import { cityIsDot, cityTileVisible, drawCityTile, metroSpill } from './usaciv/render/art/city.js';
import { lodFor } from './usaciv/render/art/lod.js';
import { drawTerrainGlyphs, GLYPHS_MIN_RPX } from './usaciv/render/art/terrain.js';
import type { ArtWorld } from './usaciv/types';

const MARGIN = 0.15;
const MAX_TEXTURE = 4096;

interface View {
  scale: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Une toile 2D (art d'usaciv) affichée comme sprite PixiJS, ancrée dans le monde. */
class ArtCanvas {
  readonly sprite = new Sprite();
  private canvas: HTMLCanvasElement | null = null;

  begin(pw: number, ph: number): CanvasRenderingContext2D {
    if (!this.canvas || this.canvas.width !== pw || this.canvas.height !== ph) {
      const old = this.sprite.texture;
      this.canvas = document.createElement('canvas');
      this.canvas.width = pw;
      this.canvas.height = ph;
      this.sprite.texture = new Texture({ source: new CanvasSource({ resource: this.canvas }) });
      if (old !== Texture.EMPTY) old.destroy(true);
    }
    const ctx = this.canvas.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);
    return ctx;
  }

  end(x: number, y: number, k: number) {
    this.sprite.position.set(x, y);
    this.sprite.scale.set(k);
    this.sprite.texture.source.update();
  }

  destroy() {
    if (this.sprite.texture !== Texture.EMPTY) this.sprite.texture.destroy(true);
  }
}

/** Glyphes de terrain (sous les frontières) et tuiles de villes (au-dessus), redessinés après chaque mouvement. */
export class ArtLayer {
  readonly ground = new ArtCanvas();
  readonly towns = new ArtCanvas();
  private w: ArtWorld;
  private state: GameState | null = null;

  constructor(private world: World, private map: ArtMap) {
    this.w = map.forState(null);
  }

  setState(state: GameState | null) {
    if (state === this.state) return;
    this.state = state;
    this.w = this.map.forState(state);
  }

  render(view: View, glyphs: boolean, selectedCity: number | null) {
    const { grid, ox, oy } = this.map;
    const s = view.scale;
    const Rpx = grid.R * s;
    const lod = lodFor(Rpx);
    const cssW = view.width * (1 + 2 * MARGIN);
    const cssH = view.height * (1 + 2 * MARGIN);
    const dpr = Math.min(window.devicePixelRatio || 1, 2, MAX_TEXTURE / cssW, MAX_TEXTURE / cssH);
    const pw = Math.ceil(cssW * dpr);
    const ph = Math.ceil(cssH * dpr);
    const x0 = (-view.x - view.width * MARGIN) / s - ox;
    const y0 = (-view.y - view.height * MARGIN) / s - oy;
    const x1 = x0 + cssW / s;
    const y1 = y0 + cssH / s;
    const k = dpr * s;
    const toWorld = (ctx: CanvasRenderingContext2D) => ctx.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);

    const g = this.ground.begin(pw, ph);
    if (glyphs && Rpx > GLYPHS_MIN_RPX) {
      toWorld(g);
      const { r0, r1, c0, c1 } = grid.range(x0, y0, x1, y1);
      const cells: number[] = [];
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (!this.w.water[r * grid.cols + c]) cells.push(r * grid.cols + c);
      drawTerrainGlyphs(g, cells, this.w, { Rpx, s, lod });
    }
    this.ground.end(x0 + ox, y0 + oy, 1 / k);

    const c = this.towns.begin(pw, ph);
    toWorld(c);
    const m = 3 * grid.R;
    const inView = (cell: number) => {
      const x = grid.cx(cell);
      const y = grid.cy(cell);
      return x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m;
    };
    const owner = this.w.raw.owner;
    for (const [cell, city] of this.w.cityByCell) {
      if (owner[cell] === -2 || !cityTileVisible(city, Rpx) || !inView(cell)) continue;
      const stateColor = this.map.stateColors[cityFaction(this.world, this.state, city.id as number)] ?? [200, 200, 200];
      drawCityTile(c, city, grid.cx(cell), grid.cy(cell), grid.R, { Rpx, s, lod, stateColor, seed: cell, selected: city.id === selectedCity });
    }
    for (const [cell, spill] of metroSpill(this.w)) {
      if (owner[cell] === -2 || !inView(cell)) continue;
      if (cityIsDot(spill, Rpx) || !cityTileVisible(spill.of, Rpx) || cityIsDot(spill.of, Rpx)) continue;
      const stateColor = this.map.stateColors[cityFaction(this.world, this.state, spill.of.id as number)] ?? [200, 200, 200];
      drawCityTile(c, spill, grid.cx(cell), grid.cy(cell), grid.R, { Rpx, s, lod, stateColor, seed: cell });
    }
    this.towns.end(x0 + ox, y0 + oy, 1 / k);
  }

  destroy() {
    this.ground.destroy();
    this.towns.destroy();
  }
}
