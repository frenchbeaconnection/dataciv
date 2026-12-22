import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { LENS_BY_ID } from './lenses';
import { MapRenderer } from './MapRenderer';
import { FACTION_COLORS, TERRAIN_LABELS, hex } from './colors';
import { popShort, type BannerLayout } from './banners';
import type { SeaKind } from './sea';

interface Hover {
  tile: number;
  x: number;
  y: number;
  sea?: SeaKind;
}

const SEA_LABELS: Record<SeaKind, [string, string]> = {
  cote: ['Eaux côtières', 'Hauts-fonds, moins de ~200 m'],
  large: ['Large', 'Mer ouverte'],
  etranger: ['Hors de France', 'Territoire voisin'],
};

function bannerTransform(b: BannerLayout): string {
  return `translate(${b.x}px, ${b.y}px) translate(-50%, calc(-100% - 6px))`;
}

function capInk(color: number): string {
  const r = (color >> 16) & 255;
  const g = (color >> 8) & 255;
  const b = color & 255;
  return r * 0.3 + g * 0.59 + b * 0.11 > 160 ? '#1a1408' : '#fff';
}

function bannerKey(banners: BannerLayout[]): string {
  return banners.map((b) => `${b.id}:${b.selected}:${b.showYields}:${b.titre ?? ''}`).join('|');
}

/** Carte PixiJS synchronisée avec le store sans re-rendu React. */
export function MapView() {
  const ref = useRef<HTMLDivElement>(null);
  const world = useStore((s) => s.world)!;
  const [hover, setHover] = useState<Hover | null>(null);
  const [banners, setBanners] = useState<BannerLayout[]>([]);
  const idsRef = useRef('');
  const elsRef = useRef(new Map<number, HTMLButtonElement>());

  useEffect(() => {
    const renderer = new MapRenderer(world, {
      onTap: (tile) => useStore.getState().selectTile(tile >= 0 ? tile : null),
      onHover: (tile, x, y, sea) => setHover(tile >= 0 || sea ? { tile, x, y, sea } : null),
      onBanners: (next) => {
        const key = bannerKey(next);
        if (key === idsRef.current) {
          for (const b of next) {
            const el = elsRef.current.get(b.id);
            if (el) el.style.transform = bannerTransform(b);
          }
          return;
        }
        idsRef.current = key;
        elsRef.current.clear();
        setBanners(next);
      },
    });
    let unsubscribe = () => {};
    const panelInset = () => {
      const panel = ref.current?.parentElement?.querySelector('.panel')?.getBoundingClientRect();
      const map = ref.current!.getBoundingClientRect();
      if (!panel) return { right: 0, bottom: 0 };
      return panel.top > map.top + 40 ? { right: 0, bottom: map.bottom - panel.top } : { right: map.right - panel.left, bottom: 0 };
    };
    const highlightTiles = (deps: string[]) => {
      const set = new Set(deps);
      return new Set(world.data.tiles.dep.flatMap((d, i) => (set.has(d) ? [i] : [])));
    };
    renderer.mount(ref.current!).then((ok) => {
      if (!ok) return;
      const draw = (full: boolean) => {
        const s = useStore.getState();
        const state = s.snapshot?.state ?? null;
        if (full) {
          renderer.drawTiles(LENS_BY_ID[s.lens].compute(world, state).colors);
          renderer.drawBorders(state);
          renderer.drawRoutes(state);
          renderer.drawMarkers(state);
        }
        renderer.drawDetail(state, s.lens, s.selectedCity);
        renderer.drawOverlay(s.selectedTile, highlightTiles(s.highlightDeps));
      };
      draw(true);
      unsubscribe = useStore.subscribe((s, prev) => {
        if (s.lens !== prev.lens || s.snapshot !== prev.snapshot) draw(true);
        else if (s.selectedTile !== prev.selectedTile || s.selectedCity !== prev.selectedCity || s.highlightDeps !== prev.highlightDeps) draw(false);
        if (s.focusTile && s.focusTile !== prev.focusTile) renderer.centerOn(s.focusTile.tile, panelInset());
      });
      const focus = useStore.getState().focusTile;
      if (focus) renderer.centerOn(focus.tile, panelInset());
    });
    return () => {
      unsubscribe();
      renderer.destroy();
    };
  }, [world]);

  return (
    <div className="map" ref={ref}>
      <div className="banner-layer">
        {banners.map((b) => {
          const color = FACTION_COLORS[b.faction] ?? 0x3b5bdb;
          return (
            <button
              key={b.id}
              type="button"
              className={`city-banner${b.selected ? ' selected' : ''}`}
              style={{ transform: bannerTransform(b) }}
              aria-label={`${b.nom}, ${popShort(b.pop)} habitants`}
              ref={(el) => {
                if (el) elsRef.current.set(b.id, el);
                else elsRef.current.delete(b.id);
              }}
              onClick={() => useStore.getState().selectTile(world.cityData[b.id].tile)}
            >
              {b.titre && <span className="cb-tab">{b.titre}</span>}
              <span className="cb-plate">
                <span className="cb-cap" style={{ background: hex(color), color: capInk(color) }}>
                  {popShort(b.pop)}
                </span>
                <span className="cb-name">
                  {b.capital ? '★ ' : ''}
                  {b.nom}
                </span>
              </span>
              {b.showYields && b.yields.length > 0 && (
                <span className="cb-yields">
                  {b.yields.map((y) => (
                    <span key={y.icon}>
                      {y.icon} {y.value}
                    </span>
                  ))}
                </span>
              )}
              <i className="cb-ptr" />
            </button>
          );
        })}
      </div>
      {hover && <HoverCard {...hover} />}
    </div>
  );
}

function HoverCard({ tile, x, y, sea }: Hover) {
  const world = useStore((s) => s.world)!;
  const state = useStore((s) => s.snapshot?.state);
  if (tile < 0) {
    const [title, sub] = SEA_LABELS[sea ?? 'large'];
    return (
      <div className="hover-card" style={{ left: x + 14, top: y + 14 }}>
        <strong>{title}</strong>
        <span>{sub}</span>
      </div>
    );
  }
  const t = world.data.tiles;
  const owner = state?.tileOwner[tile] ?? t.ville[tile];
  const dep = world.data.departements.find((d) => d.code === t.dep[tile]);
  return (
    <div className="hover-card" style={{ left: x + 14, top: y + 14 }}>
      <strong>{owner >= 0 ? (state?.cities[owner].nom ?? world.cityData[owner].nom) : TERRAIN_LABELS[t.terrain[tile]]}</strong>
      <span>{dep ? `${dep.nom} (${dep.code})` : ''} · {TERRAIN_LABELS[t.terrain[tile]]}</span>
    </div>
  );
}
