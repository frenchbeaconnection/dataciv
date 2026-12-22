import { citySize, type GameState, type World } from '@dataciv/engine';
import { Application, Container, Graphics, Text } from 'pixi.js';
import { attachCamera } from './camera';
import { FACTION_COLORS } from './colors';
import { buildGeometry, edgePoints, hexPoints, tileAt, type Geometry } from './geometry';

export interface RendererCallbacks {
  onTap(tile: number): void;
  onHover(tile: number, x: number, y: number): void;
}

/** Rendu impératif de la carte : couches PixiJS redessinées à la demande. */
export class MapRenderer {
  readonly geo: Geometry;
  private app = new Application();
  private root = new Container();
  private tiles = new Graphics();
  private borders = new Graphics();
  private routes = new Graphics();
  private overlay = new Graphics();
  private markers = new Graphics();
  private labels = new Container();
  private cityLabels: Text[] = [];
  private ready = false;
  private destroyed = false;
  private detach: (() => void) | null = null;
  private fitScale = 1;
  private sizes: number[] = [];

  constructor(private world: World, private callbacks: RendererCallbacks) {
    this.geo = buildGeometry(world);
  }

  async mount(el: HTMLElement): Promise<boolean> {
    await this.app.init({
      resizeTo: el,
      background: 0x0b0f17,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(2, window.devicePixelRatio || 1),
    });
    if (this.destroyed) {
      this.app.destroy({ removeView: true }, { children: true });
      return false;
    }
    el.appendChild(this.app.canvas);
    this.app.canvas.style.touchAction = 'none';
    this.root.addChild(this.tiles, this.borders, this.routes, this.overlay, this.markers, this.labels);
    this.app.stage.addChild(this.root);
    this.createLabels();
    this.detach = attachCamera(this.app.canvas, this.root, {
      minScale: () => this.fitScale * 0.6,
      maxScale: 60,
      onChange: () => this.updateLabelScale(),
      onTap: (x, y) => this.callbacks.onTap(this.pick(x, y)),
      onHover: (x, y, inside) => this.callbacks.onHover(inside ? this.pick(x, y) : -1, x, y),
    });
    this.app.renderer.on('resize', () => this.updateLabelScale());
    this.ready = true;
    this.fit();
    return true;
  }

  destroy() {
    this.destroyed = true;
    if (!this.ready) return;
    this.detach?.();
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
    this.updateLabelScale();
  }

  /** Centre la case dans la zone visible, hors panneau (`inset` : marges droite et basse en pixels). */
  centerOn(tile: number, inset = { right: 0, bottom: 0 }, minScale = 2.2) {
    const s = Math.max(this.root.scale.x, minScale);
    const { width, height } = this.app.screen;
    this.root.scale.set(s);
    this.root.position.set((width - inset.right) / 2 - this.geo.x[tile] * s, (height - inset.bottom) / 2 - this.geo.y[tile] * s);
    this.updateLabelScale();
  }

  drawTiles(colors: number[]) {
    const g = this.tiles.clear();
    for (let i = 0; i < this.world.size; i++) g.poly(hexPoints(this.geo, i, 0.15)).fill(colors[i]);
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
        if (n < 0 || control[n] !== control[i]) faction.push(...edge);
        else if (owner[n] !== owner[i]) city.push(...edge);
      }
    }
    const strokeSegments = (pts: number[], width: number, color: number, alpha: number) => {
      for (let j = 0; j < pts.length; j += 4) g.moveTo(pts[j], pts[j + 1]).lineTo(pts[j + 2], pts[j + 3]);
      g.stroke({ width, color, alpha, cap: 'round' });
    };
    strokeSegments(city, 0.5, 0x0b0f17, 0.35);
    strokeSegments(faction, 1.6, 0xf8f9fa, 0.85);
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
      g.stroke({ width: mine ? 1.4 : 0.7, color: mine ? 0xffd43b : 0xffffff, alpha: mine ? 0.9 : 0.25 });
    }
  }

  drawMarkers(state: GameState | null) {
    const g = this.markers.clear();
    for (const w of this.world.data.merveilles) {
      if (state && !state.explored[w.tile]) continue;
      const x = this.geo.x[w.tile] + this.geo.size * 0.45;
      const y = this.geo.y[w.tile] - this.geo.size * 0.45;
      const r = 1.8;
      g.poly([x, y - r, x + r, y, x, y + r, x - r, y]).fill(0xffd43b).stroke({ width: 0.4, color: 0x0b0f17 });
    }
    this.sizes = this.world.cityData.map((c, id) => citySize(state?.cities[id].pop ?? c.population));
    this.world.cityData.forEach((c, id) => {
      const faction = state?.cities[id].faction ?? c.reg;
      const hidden = state && !state.explored[c.tile];
      const r = 1.2 + this.sizes[id] * 0.22;
      g.circle(this.geo.x[c.tile], this.geo.y[c.tile], r).fill({ color: FACTION_COLORS[faction] ?? 0xffffff, alpha: hidden ? 0.25 : 1 });
      g.stroke({ width: 0.5, color: faction === state?.player ? 0xffd43b : 0xf8f9fa, alpha: hidden ? 0.3 : 1 });
      const label = this.cityLabels[id];
      label.text = hidden ? '' : c.nom;
    });
    this.updateLabelScale();
  }

  drawOverlay(selected: number | null, highlight: Set<number>) {
    const g = this.overlay.clear();
    for (const i of highlight) g.poly(hexPoints(this.geo, i, 0.6)).stroke({ width: 1, color: 0x66d9e8, alpha: 0.9 });
    if (selected !== null && selected >= 0) g.poly(hexPoints(this.geo, selected, 0.4)).stroke({ width: 1.4, color: 0xffffff });
  }

  private createLabels() {
    this.cityLabels = this.world.cityData.map((c) => {
      const t = new Text({
        text: c.nom,
        style: { fontFamily: 'system-ui, sans-serif', fontSize: 12, fontWeight: '600', fill: 0xffffff, stroke: { color: 0x0b0f17, width: 3 } },
        resolution: 2,
      });
      t.anchor.set(0.5, 0);
      t.position.set(this.geo.x[c.tile], this.geo.y[c.tile] + 2.5);
      this.labels.addChild(t);
      return t;
    });
  }

  /** Taille d'étiquette constante à l'écran ; seules les grandes villes s'affichent en vue large. */
  private updateLabelScale() {
    const s = this.root.scale.x;
    const minSize = s < 0.5 ? 17 : s < 0.9 ? 15 : s < 1.6 ? 12 : s < 3 ? 9 : s < 6 ? 5 : 0;
    this.cityLabels.forEach((t, id) => {
      t.scale.set(1 / s);
      t.visible = (this.sizes[id] ?? 0) >= minSize;
    });
  }
}
