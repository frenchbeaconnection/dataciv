import { tileKey, type GameState, type World } from '@dataciv/engine';
import { Application, Container, Graphics } from 'pixi.js';
import type { LensId } from './lenses';
import { layoutBanners, type BannerLayout } from './banners';
import { ArtLayer } from './artLayer';
import { buildArtMap } from './artWorld';
import { attachCamera } from './camera';
import { FACTION_COLORS } from './colors';
import { axialAt, buildGeometry, edgePoints, hexPoints, hexPointsXY, tileAt, type Geometry } from './geometry';
import { lodFor, type Lod } from './lod';
import { SEA_NEIGHBORS, type SeaKind } from './sea';

const ART_DELAY_MS = 90;

export interface RendererCallbacks {
  onTap(tile: number): void;
  onHover(tile: number, x: number, y: number, sea?: SeaKind): void;
  onBanners(banners: BannerLayout[]): void;
}

/** Rendu impératif de la carte : couches PixiJS redessinées à la demande. */
export class MapRenderer {
  readonly geo: Geometry;
  private app = new Application();
  private root = new Container();
  private sea = new Graphics();
  private tiles = new Graphics();
  private art: ArtLayer;
  private artTimer = 0;
  private borders = new Graphics();
  private routes = new Graphics();
  private overlay = new Graphics();
  private markers = new Graphics();
  private ready = false;
  private destroyed = false;
  private detach: (() => void) | null = null;
  private fitScale = 1;
  private lod: Lod = 'far';
  private lastState: GameState | null = null;
  private lastLens: LensId = 'aucune';
  private lastCity: number | null = null;
  private lastColors: number[] | null = null;
  private artKey = '';

  constructor(private world: World, private callbacks: RendererCallbacks) {
    this.geo = buildGeometry(world);
    this.art = new ArtLayer(world, buildArtMap(world, this.geo.size));
  }

  async mount(el: HTMLElement): Promise<boolean> {
    await this.app.init({
      resizeTo: el,
      background: 0x0d2a47,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(2, window.devicePixelRatio || 1),
    });
    if (this.destroyed) {
      this.app.destroy({ removeView: true }, { children: true });
      return false;
    }
    el.insertBefore(this.app.canvas, el.firstChild);
    this.app.canvas.style.touchAction = 'none';
    this.root.addChild(this.sea, this.tiles, this.art.ground.sprite, this.borders, this.art.towns.sprite, this.routes, this.overlay, this.markers);
    this.drawSea();
    this.app.stage.addChild(this.root);
    this.detach = attachCamera(this.app.canvas, this.root, {
      minScale: () => this.fitScale * 0.6,
      maxScale: 60,
      onChange: () => this.onCamera(),
      onTap: (x, y) => this.callbacks.onTap(this.pick(x, y)),
      onHover: (x, y, inside) => {
        if (!inside) {
          this.callbacks.onHover(-1, x, y);
          return;
        }
        const tile = this.pick(x, y);
        this.callbacks.onHover(tile, x, y, tile < 0 ? this.pickSea(x, y) : undefined);
      },
    });
    this.app.renderer.on('resize', () => this.onCamera());
    this.ready = true;
    this.fit();
    return true;
  }

  destroy() {
    this.destroyed = true;
    clearTimeout(this.artTimer);
    if (!this.ready) return;
    this.detach?.();
    this.art.destroy();
    this.app.destroy({ removeView: true }, { children: true });
  }

  private pick(x: number, y: number): number {
    const p = this.root.toLocal({ x, y });
    return tileAt(this.geo, p.x, p.y);
  }

  fit() {
    const { minX, minY, maxX, maxY } = this.geo.bounds;
    const { width, height } = this.app.screen;
    this.fitScale = Math.min(width / (maxX - minX), height / (maxY - minY)) * 0.95;
    this.root.scale.set(this.fitScale);
    this.root.position.set(
      (width - (maxX - minX) * this.fitScale) / 2 - minX * this.fitScale,
      (height - (maxY - minY) * this.fitScale) / 2 - minY * this.fitScale,
    );
    this.onCamera();
  }

  /** Centre la case dans la zone visible, hors panneau (`inset` : marges droite et basse en pixels). */
  centerOn(tile: number, inset = { right: 0, bottom: 0 }, minScale = 3.2) {
    const s = Math.max(this.root.scale.x, minScale);
    const { width, height } = this.app.screen;
    this.root.scale.set(s);
    this.root.position.set((width - inset.right) / 2 - this.geo.x[tile] * s, (height - inset.bottom) / 2 - this.geo.y[tile] * s);
    this.onCamera();
  }

  drawTiles(colors: number[]) {
    this.lastColors = colors;
    const g = this.tiles.clear();
    for (let i = 0; i < this.world.size; i++) g.poly(hexPoints(this.geo, i, -0.2)).fill(colors[i]);
    const rpx = this.geo.size * this.root.scale.x;
    if (rpx > 11) {
      for (let i = 0; i < this.world.size; i++) {
        const pts = hexPoints(this.geo, i, 0);
        g.moveTo(pts[0], pts[1]);
        for (let k = 1; k < 6; k++) g.lineTo(pts[k * 2], pts[k * 2 + 1]);
        g.closePath();
      }
      g.stroke({ width: 0.15, color: 0x120d06, alpha: Math.min(0.18, (rpx - 11) * 0.012) });
    }
  }

  /** Glyphes de terrain, tuiles de ville et bannières (selon le zoom et la lentille). */
  drawDetail(state: GameState | null, lens: LensId, selectedCity: number | null) {
    this.lastState = state;
    this.lastLens = lens;
    this.lastCity = selectedCity;
    this.lod = lodFor(this.geo.size * this.root.scale.x);
    this.art.setState(state);
    this.renderArt();
    this.syncBanners();
  }

  private renderArt() {
    clearTimeout(this.artTimer);
    if (!this.ready) return;
    const { width, height } = this.app.screen;
    this.art.render(
      { scale: this.root.scale.x, x: this.root.position.x, y: this.root.position.y, width, height },
      this.lastLens === 'aucune',
      this.lastCity,
    );
  }

  private scheduleArt() {
    clearTimeout(this.artTimer);
    this.artTimer = window.setTimeout(() => this.renderArt(), ART_DELAY_MS);
  }

  /** Plateau continental, large et rivage — rendu une fois, sous les terres. */
  private drawSea() {
    const g = this.sea.clear();
    const { size, sea } = this.geo;
    for (const c of sea) g.poly(hexPointsXY(size, c.x, c.y, 0.12)).fill(c.color);
    for (let i = 0; i < this.world.size; i++) {
      if (!this.world.data.tiles.cote[i]) continue;
      for (let k = 0; k < 6; k++) {
        if (this.world.neighbors[i * 6 + k] >= 0) continue;
        const nq = this.world.data.tiles.q[i] + SEA_NEIGHBORS[k][0];
        const nr = this.world.data.tiles.r[i] + SEA_NEIGHBORS[k][1];
        const cell = this.geo.seaIndex.get(tileKey(nq, nr));
        if (!cell || cell.kind === 'etranger') continue;
        const [x0, y0, x1, y1] = edgePoints(this.geo, i, k);
        g.moveTo(x0, y0).lineTo(x1, y1);
      }
    }
    g.stroke({ width: 0.9, color: 0xb7e0f2, alpha: 0.55, cap: 'round', join: 'round' });
  }

  private pickSea(x: number, y: number): SeaKind | undefined {
    const p = this.root.toLocal({ x, y });
    const [q, r] = axialAt(this.geo, p.x, p.y);
    return this.geo.seaIndex.get(tileKey(q, r))?.kind;
  }

  /** Frontières de factions (épaisses) et de territoires urbains (fines). */
  drawBorders(state: GameState | null) {
    const g = this.borders.clear();
    const owner = state?.tileOwner ?? this.world.data.tiles.ville;
    const control = state?.tileControl ?? this.world.data.tiles.reg;
    const faction: number[] = [];
    const city: number[] = [];
    for (let i = 0; i < this.world.size; i++) {
      for (let k = 0; k < 6; k++) {
        const n = this.world.neighbors[i * 6 + k];
        if (n >= 0 && n < i) continue;
        const edge = edgePoints(this.geo, i, k);
        if (n < 0) {
          const nq = this.world.data.tiles.q[i] + SEA_NEIGHBORS[k][0];
          const nr = this.world.data.tiles.r[i] + SEA_NEIGHBORS[k][1];
          const water = this.geo.seaIndex.get(tileKey(nq, nr));
          if (water && water.kind !== 'etranger') continue;
          faction.push(...edge);
        } else if (control[n] !== control[i]) faction.push(...edge);
        else if (owner[n] !== owner[i]) city.push(...edge);
      }
    }
    const band = 0.22;
    for (let i = 0; i < this.world.size; i++) {
      const color = FACTION_COLORS[control[i]];
      if (color === undefined || (state && !state.explored[i])) continue;
      const cx = this.geo.x[i];
      const cy = this.geo.y[i];
      for (let k = 0; k < 6; k++) {
        const n = this.world.neighbors[i * 6 + k];
        if (n >= 0 ? control[n] === control[i] : this.world.data.tiles.cote[i]) continue;
        const [x0, y0, x1, y1] = edgePoints(this.geo, i, k);
        g.poly([x0, y0, x1, y1, x1 + (cx - x1) * band, y1 + (cy - y1) * band, x0 + (cx - x0) * band, y0 + (cy - y0) * band]);
        g.fill({ color, alpha: 0.6 });
      }
    }
    const strokeSegments = (pts: number[], width: number, color: number, alpha: number) => {
      for (let j = 0; j < pts.length; j += 4) g.moveTo(pts[j], pts[j + 1]).lineTo(pts[j + 2], pts[j + 3]);
      g.stroke({ width, color, alpha, cap: 'round' });
    };
    strokeSegments(city, 0.5, 0x120d06, 0.4);
    strokeSegments(faction, 1.6, 0xecd08e, 0.55);
  }

  drawRoutes(state: GameState | null) {
    const g = this.routes.clear();
    if (!state) return;
    for (const route of state.tradeRoutes) {
      if (!state.explored[this.world.cityData[route.from].tile] && !state.explored[this.world.cityData[route.to].tile]) continue;
      const a = this.world.cityData[route.from].tile;
      const b = this.world.cityData[route.to].tile;
      const mine = route.faction === state.player;
      g.moveTo(this.geo.x[a], this.geo.y[a]).lineTo(this.geo.x[b], this.geo.y[b]);
      g.stroke({ width: mine ? 1.4 : 0.7, color: mine ? 0xc9a45c : 0xefe4c6, alpha: mine ? 0.9 : 0.25 });
    }
  }

  drawMarkers(state: GameState | null) {
    const g = this.markers.clear();
    const r = this.geo.size * 0.09;
    for (const w of this.world.data.merveilles) {
      if (state && !state.explored[w.tile]) continue;
      const x = this.geo.x[w.tile] + this.geo.size * 0.55;
      const y = this.geo.y[w.tile] + this.geo.size * 0.5;
      g.poly([x, y - r, x + r * 0.7, y - r * 0.2, x + r * 0.4, y + r, x - r * 0.4, y + r, x - r * 0.7, y - r * 0.2]).fill(0xc9a45c).stroke({ width: 0.35, color: 0x120d06 });
    }
  }

  drawOverlay(selected: number | null, highlight: Set<number>) {
    const g = this.overlay.clear();
    for (const i of highlight) g.poly(hexPoints(this.geo, i, 0.6)).stroke({ width: 1, color: 0xc9a45c, alpha: 0.9 });
    if (selected !== null && selected >= 0) g.poly(hexPoints(this.geo, selected, 0.4)).stroke({ width: 1.4, color: 0xecd08e });
  }

  private onCamera() {
    if (!this.ready) return;
    const rpx = this.geo.size * this.root.scale.x;
    const key = `${rpx > 11}`;
    if (key !== this.artKey) {
      this.artKey = key;
      if (this.lastColors) this.drawTiles(this.lastColors);
    }
    this.lod = lodFor(rpx);
    this.syncBanners();
    this.scheduleArt();
  }

  private syncBanners() {
    const s = this.root.scale.x;
    const { width, height } = this.app.screen;
    const banners = layoutBanners(
      this.world,
      this.lastState,
      (tile) => ({ x: this.root.position.x + this.geo.x[tile] * s, y: this.root.position.y + this.geo.y[tile] * s }),
      { w: width, h: height },
      this.lod,
      this.lastCity,
    );
    this.callbacks.onBanners?.(banners);
  }
}
