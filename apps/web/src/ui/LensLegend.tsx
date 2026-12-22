import { useMemo, useState } from 'react';
import { hex } from '../map/colors';
import { LENSES, LENS_BY_ID, type LensId } from '../map/lenses';
import { useStore } from '../store';

const QUICK: LensId[] = ['aucune', 'population', 'energie', 'revenus'];

/** Sélecteur de lentilles (défilant sur mobile) et légende de la lentille active. */
export function LensBar() {
  const lens = useStore((s) => s.lens);
  const setLens = useStore((s) => s.setLens);
  const [more, setMore] = useState(false);
  const quick = LENSES.filter((l) => QUICK.includes(l.id));
  const rest = LENSES.filter((l) => !QUICK.includes(l.id));
  return (
    <>
      {more && (
        <div className="lens-picker" role="dialog" aria-label="Choisir une lentille">
          <div className="lp-head">Lentilles</div>
          <div className="lp-tiles">
            {rest.map((l) => (
              <button
                key={l.id}
                className={`lens-btn${lens === l.id ? ' active' : ''}`}
                onClick={() => {
                  setLens(l.id);
                  setMore(false);
                }}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="lens-dock" role="toolbar" aria-label="Lentilles de données">
        <div className="lens-quick">
          {quick.map((l) => (
            <button key={l.id} className={`lens-btn${lens === l.id ? ' active' : ''}`} onClick={() => setLens(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
        <button
          className="lens-btn lens-more"
          aria-haspopup="dialog"
          aria-expanded={more}
          onClick={() => setMore((v) => !v)}
        >
          Plus <span className="caret">{more ? '▴' : '▾'}</span>
        </button>
      </div>
    </>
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
      <div className="lg-head">
        <span className="lg-ic" aria-hidden>
          ◆
        </span>
        <button className="legend-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span className="title">{def.label}</span>
        </button>
      </div>
      {!open ? null : legend.kind === 'gradient' ? (
        <>
          <div className="desc">{legend.unit}</div>
          <div className="legend-gradient ramp" style={{ background: `linear-gradient(90deg, ${legend.stops.map(hex).join(',')})` }} />
          <div className="legend-scale">
            <span>{legend.min}</span>
            <span>{legend.max}</span>
          </div>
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
          Source : {def.source}
        </button>
      )}
    </div>
  );
}
