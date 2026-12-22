import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { LENS_BY_ID } from './lenses';
import { MapRenderer } from './MapRenderer';
import { TERRAIN_LABELS } from './colors';

interface Hover {
  tile: number;
  x: number;
  y: number;
}

/** Carte PixiJS synchronisée avec le store sans re-rendu React. */
export function MapView() {
  const ref = useRef<HTMLDivElement>(null);
  const world = useStore((s) => s.world)!;
  const [hover, setHover] = useState<Hover | null>(null);

  useEffect(() => {
    const renderer = new MapRenderer(world, {
      onTap: (tile) => useStore.getState().selectTile(tile >= 0 ? tile : null),
      onHover: (tile, x, y) => setHover(tile >= 0 ? { tile, x, y } : null),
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
        renderer.drawOverlay(s.selectedTile, highlightTiles(s.highlightDeps));
      };
      draw(true);
      unsubscribe = useStore.subscribe((s, prev) => {
        if (s.lens !== prev.lens || s.snapshot !== prev.snapshot) draw(true);
        else if (s.selectedTile !== prev.selectedTile || s.highlightDeps !== prev.highlightDeps) draw(false);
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
      {hover && <HoverCard {...hover} />}
    </div>
  );
}

function HoverCard({ tile, x, y }: Hover) {
  const world = useStore((s) => s.world)!;
  const state = useStore((s) => s.snapshot?.state);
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
