import { buildWorld, type Action, type ExplorerData, type GameState, type World, type WorldData } from '@dataciv/engine';
import { create } from 'zustand';
import { createEngineClient } from './engine/client';
import type { Snapshot } from './engine/protocol';
import type { LensId } from './map/lenses';

export type PanelId = 'ville' | 'conseillers' | 'explorer' | 'technologies' | 'politiques' | 'diplomatie' | 'journal' | 'sources';

const SAVE_KEY = 'dataciv:sauvegarde';
const engine = createEngineClient();

interface Store {
  status: 'chargement' | 'menu' | 'partie' | 'erreur';
  message: string | null;
  world: World | null;
  explorer: ExplorerData | null;
  snapshot: Snapshot | null;
  busy: boolean;
  lens: LensId;
  selectedTile: number | null;
  selectedCity: number | null;
  highlightDeps: string[];
  focusTile: { tile: number; at: number } | null;
  panel: PanelId | null;

  load(): Promise<void>;
  newGame(player: string): Promise<void>;
  act(action: Action): Promise<boolean>;
  endTurn(): Promise<void>;
  save(): void;
  restore(): Promise<void>;
  hasSave(): boolean;
  quit(): void;
  setLens(lens: LensId): void;
  selectTile(tile: number | null): void;
  selectCity(city: number | null, focus?: boolean): void;
  setHighlight(deps: string[]): void;
  openPanel(panel: PanelId | null): void;
  notify(message: string | null): void;
}

export const useStore = create<Store>()((set, get) => ({
  status: 'chargement',
  message: null,
  world: null,
  explorer: null,
  snapshot: null,
  busy: false,
  lens: 'aucune',
  selectedTile: null,
  selectedCity: null,
  highlightDeps: [],
  focusTile: null,
  panel: null,

  async load() {
    try {
      const base = document.baseURI;
      const [data, explorer] = await Promise.all([
        fetch(new URL('world.json', base)).then((r) => r.json() as Promise<WorldData>),
        fetch(new URL('explorer.json', base)).then((r) => r.json() as Promise<ExplorerData>),
      ]);
      await engine.call({ type: 'init', data });
      set({ world: buildWorld(data), explorer, status: 'menu' });
    } catch (err) {
      set({ status: 'erreur', message: `Impossible de charger les données : ${String(err)}` });
    }
  },

  async newGame(player) {
    set({ busy: true });
    const res = await engine.call({ type: 'new', player });
    const capital = res.snapshot!.state.cities.filter((c) => c.faction === player).sort((a, b) => b.pop - a.pop)[0];
    set({ snapshot: res.snapshot!, status: 'partie', busy: false, panel: null });
    if (capital) get().selectCity(capital.id, true);
  },

  async act(action) {
    set({ busy: true });
    const res = await engine.call({ type: 'act', action });
    set({ snapshot: res.snapshot ?? get().snapshot, busy: false, message: res.error ?? null });
    return !res.error;
  },

  async endTurn() {
    if (get().busy) return;
    set({ busy: true });
    const res = await engine.call({ type: 'endTurn' });
    set({ snapshot: res.snapshot ?? get().snapshot, busy: false, message: res.error ?? null });
    if (res.snapshot && res.snapshot.state.turn % 4 === 0) get().save();
  },

  save() {
    const state = get().snapshot?.state;
    if (!state) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      set({ message: 'Sauvegarde impossible : stockage du navigateur plein' });
    }
  },

  async restore() {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    set({ busy: true });
    const res = await engine.call({ type: 'load', state: JSON.parse(raw) as GameState });
    set({ snapshot: res.snapshot!, status: 'partie', busy: false, panel: null });
  },

  hasSave: () => localStorage.getItem(SAVE_KEY) !== null,
  quit: () => set({ status: 'menu', snapshot: null, panel: null, selectedCity: null, selectedTile: null }),
  setLens: (lens) => set({ lens }),
  selectTile(tile) {
    const owner = tile === null ? -1 : (get().snapshot?.state.tileOwner[tile] ?? -1);
    const panel = tile !== null && get().status === 'partie' ? 'ville' : get().panel;
    set({ selectedTile: tile, selectedCity: owner >= 0 ? owner : null, panel });
  },
  selectCity(city, focus = false) {
    if (city === null) return set({ selectedCity: null });
    const tile = get().world!.cityData[city].tile;
    set({ selectedCity: city, selectedTile: tile, focusTile: focus ? { tile, at: Date.now() } : get().focusTile });
  },
  setHighlight: (deps) => set({ highlightDeps: deps }),
  openPanel: (panel) => set({ panel }),
  notify: (message) => set({ message }),
}));

/** Faction du joueur et ses villes, dérivées de l'instantané courant. */
export function usePlayer() {
  const snapshot = useStore((s) => s.snapshot);
  if (!snapshot) return null;
  const { state } = snapshot;
  return { state, faction: state.factions[state.player], reports: snapshot.reports };
}
