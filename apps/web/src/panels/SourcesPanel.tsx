import { useStore } from '../store';
import { Panel } from '../ui/Panel';

export function SourcesList() {
  const meta = useStore((s) => s.world!.data.meta);
  return (
    <ul className="list">
      {meta.sources.map((s) => (
        <li key={s.id}>
          <a href={s.url} target="_blank" rel="noreferrer">
            {s.nom}
          </a>{' '}
          <span className="muted">— {s.producteur}</span>
        </li>
      ))}
      <li className="muted">
        Grille de {meta.nbCases} cases hexagonales de {meta.hexKm} km ({meta.projection}), générée le {meta.genere}.
      </li>
    </ul>
  );
}

export function SourcesPanel() {
  const openPanel = useStore((s) => s.openPanel);
  return (
    <Panel title="Sources" kind="Almanach" subtitle="Données ouvertes utilisées" onClose={() => openPanel(null)}>
      <SourcesList />
    </Panel>
  );
}
