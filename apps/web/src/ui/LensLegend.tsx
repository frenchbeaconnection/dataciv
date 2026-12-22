import { useMemo, useState } from 'react';
import { hex } from '../map/colors';
import { LENSES, LENS_BY_ID } from '../map/lenses';
import { useStore } from '../store';

/** Sélecteur de lentilles (défilant sur mobile) et légende de la lentille active. */
export function LensBar() {
  const lens = useStore((s) => s.lens);
  const setLens = useStore((s) => s.setLens);
  return (
    <div className="lens-bar" role="toolbar" aria-label="Lentilles de données">
      {LENSES.map((l) => (
        <button key={l.id} className={`chip${lens === l.id ? ' active' : ''}`} onClick={() => setLens(l.id)}>
          {l.label}
        </button>
      ))}
    </div>
  );
}

export function LensLegend() {
  const lens = useStore((s) => s.lens);
  const world = useStore((s) => s.world)!;
  const state = useStore((s) => s.snapshot?.state ?? null);
  const openPanel = useStore((s) => s.openPanel);
  const [open, setOpen] = useState(() => window.matchMedia('(min-width: 761px)').matches);
  const def = LENS_BY_ID[lens];
  const legend = useMemo(() => def.compute(world, state).legend, [def, world, state]);
  return (
    <div className="legend">
      <button className="legend-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <strong>{def.label}</strong> <span className="muted">{open ? '▾' : '▸ légende'}</span>
      </button>
      {!open ? null : legend.kind === 'gradient' ? (
        <>
          <div className="legend-gradient" style={{ background: `linear-gradient(90deg, ${legend.stops.map(hex).join(',')})` }} />
          <div className="legend-scale">
            <span>{legend.min}</span>
            <span>{legend.max}</span>
          </div>
          <small className="muted">{legend.unit}</small>
        </>
      ) : (
        <ul className="legend-items">
          {legend.items.map((it) => (
            <li key={it.label}>
              <i style={{ background: hex(it.color) }} />
              {it.label}
            </li>
          ))}
        </ul>
      )}
      {open && (
        <button className="legend-toggle muted" onClick={() => openPanel('sources')} disabled={!state}>
          <small>Source : {def.source}</small>
        </button>
      )}
    </div>
  );
}
