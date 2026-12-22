import { turnLabel, type EventKind } from '@dataciv/engine';
import { useState } from 'react';
import { usePlayer, useStore } from '../store';
import { Panel, Section } from '../ui/Panel';
import { Why } from '../ui/Why';

const KINDS: Partial<Record<EventKind, string>> = {
  recherche: '🔬', production: '⚙️', catastrophe: '🌪️', migration: '🚶', diplomatie: '🤝', territoire: '🗺️',
  energie: '⚡', economie: '💰', stabilite: '✊', victoire: '🏆', info: 'ℹ️', croissance: '🌱',
};

/** Journal des événements : chaque entrée garde ses causes et renvoie à la carte. */
export function JournalPanel() {
  const p = usePlayer()!;
  const world = useStore((s) => s.world)!;
  const selectTile = useStore((s) => s.selectTile);
  const openPanel = useStore((s) => s.openPanel);
  const [mineOnly, setMineOnly] = useState(true);
  const { state } = p;
  const events = state.log
    .filter((e) => !mineOnly || e.faction === state.player || e.faction === null || (e.city !== undefined && state.cities[e.city]?.faction === state.player))
    .slice(-150)
    .reverse();
  const locate = (tile?: number, city?: number) => {
    const t = tile ?? (city !== undefined ? world.cityData[city].tile : undefined);
    if (t === undefined) return;
    useStore.setState({ focusTile: { tile: t, at: Date.now() } });
    selectTile(t);
  };
  return (
    <Panel title="Journal" kind="Chronique" subtitle="Pourquoi est-ce arrivé ? Survolez les causes." onClose={() => openPanel(null)}>
      <Section title="Filtre">
        <label className="row">
          <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} /> Seulement ma région
        </label>
      </Section>
      {events.map((e) => (
        <div key={e.id} className="event">
          <small className="muted">{turnLabel(e.turn)} · {KINDS[e.kind] ?? '•'} </small>
          {e.tile !== undefined || e.city !== undefined ? (
            <button onClick={() => locate(e.tile, e.city)}>{e.message}</button>
          ) : (
            <span>{e.message}</span>
          )}
          {e.causes && e.causes.length > 0 && (
            <>
              {' '}
              <Why causes={e.causes}>
                <small className="muted">pourquoi ?</small>
              </Why>
            </>
          )}
        </div>
      ))}
    </Panel>
  );
}
