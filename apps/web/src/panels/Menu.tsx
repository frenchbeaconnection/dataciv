import { useMemo } from 'react';
import { FACTION_COLORS, hex } from '../map/colors';
import { useStore } from '../store';
import { compact } from '../ui/format';
import { SourcesList } from './SourcesPanel';

type Difficulty = 'facile' | 'normale' | 'difficile';

/** Écran d'accueil : choix de la région, avec une difficulté déduite de son poids réel. */
export function Menu() {
  const world = useStore((s) => s.world)!;
  const newGame = useStore((s) => s.newGame);
  const restore = useStore((s) => s.restore);
  const hasSave = useStore((s) => s.hasSave)();
  const busy = useStore((s) => s.busy);

  const regions = useMemo(
    () =>
      world.data.regions
        .map((reg) => {
          const cities = world.cityData.filter((c) => c.reg === reg.code);
          const pop = cities.reduce((s, c) => s + c.population, 0);
          const capital = cities[0];
          const wonders = world.data.merveilles.filter((w) => cities.some((c) => c.id === w.city)).length;
          const titles = [...new Set(cities.map((c) => c.titre).filter(Boolean))].slice(0, 3);
          const difficulty: Difficulty = pop > 6.5e6 ? 'facile' : pop < 3.5e6 || cities.length < 10 ? 'difficile' : 'normale';
          return { ...reg, cities: cities.length, pop, capital, wonders, titles, difficulty };
        })
        .sort((a, b) => b.pop - a.pop),
    [world],
  );

  return (
    <div className="menu">
      <div className="menu-card">
        <div className="cp-kind">Données ouvertes · France</div>
        <h1>DataCiv</h1>
        <p className="muted">
          Un Civilization où chaque case, ville, district et merveille vient des données ouvertes. Premier monde : la France. Un tour = un trimestre, à
          partir de 2025. Choisissez votre région.
        </p>
        {hasSave && (
          <button className="primary" onClick={() => restore()} disabled={busy}>
            Reprendre la partie sauvegardée
          </button>
        )}
        <div className="factions">
          {regions.map((r) => (
            <button key={r.code} className="card" onClick={() => newGame(r.code)} disabled={busy} style={{ borderLeft: `4px solid ${hex(FACTION_COLORS[r.code])}` }}>
              <span className="card-title">
                {r.nom}
                <span className={`difficulty ${r.difficulty}`}>{r.difficulty}</span>
              </span>
              <span className="muted">
                {r.cities} villes · {compact(r.pop)} hab. · {r.wonders} merveilles
              </span>
              <span className="effects">Capitale : {r.capital?.nom}</span>
              <span>{r.titles.map((t) => <span key={t} className="tag">{t}</span>)}</span>
            </button>
          ))}
        </div>
        <details>
          <summary className="muted">Sources des données</summary>
          <SourcesList />
        </details>
      </div>
    </div>
  );
}
