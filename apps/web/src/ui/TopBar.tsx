import { TECH_BY_ID, cultureShare, techCost, turnLabel } from '@dataciv/engine';
import { factionYields } from '../selectors';
import { usePlayer, useStore, type PanelId } from '../store';
import { compact, fmt, pct } from './format';
import { Why } from './Why';

export const NAV: [PanelId, string, string][] = [
  ['ville', '🏙️', 'Ville'],
  ['conseillers', '🧭', 'Conseillers'],
  ['technologies', '🔬', 'Recherche'],
  ['politiques', '🏛️', 'Politiques'],
  ['diplomatie', '🤝', 'Diplomatie'],
  ['explorer', '📊', 'Explorer'],
  ['journal', '📜', 'Journal'],
];

/** Ressources de la faction du joueur et bouton de fin de tour. */
export function TopBar() {
  const p = usePlayer();
  const busy = useStore((s) => s.busy);
  const panel = useStore((s) => s.panel);
  const openPanel = useStore((s) => s.openPanel);
  const endTurn = useStore((s) => s.endTurn);
  const save = useStore((s) => s.save);
  const quit = useStore((s) => s.quit);
  const notify = useStore((s) => s.notify);
  if (!p) return null;
  const { state, faction: f, reports } = p;
  const yields = factionYields(state, reports, f.code);
  const net = f.lastIncome.reduce((s, c) => s + c.value, 0);
  const tech = f.research ? TECH_BY_ID[f.research] : null;
  const cost = tech ? techCost(tech.tier, f.techs.length) : 0;
  return (
    <header className="topbar">
      <div className="brand" title={f.nom}>
        <span className="brand-emblem" aria-hidden>
          ⬡
        </span>
        <span className="brand-text">DataCiv</span>
      </div>
      <div className="yields" aria-label="Rendements">
        <Why causes={f.lastIncome} title="Revenu net par tour">
          <span className="yield">
            💰 {compact(f.treasury)} <small className={net < 0 ? 'neg' : 'pos'}>{net >= 0 ? '+' : ''}{fmt(net)}</small>
            <span className="caret" />
          </span>
        </Why>
        {f.debt > 0 && (
          <span className="yield neg" title="Dette régionale">
            🏦 −{compact(f.debt)}
          </span>
        )}
        <span className="yield" title={tech ? `Recherche : ${tech.nom}` : 'Aucune recherche en cours'}>
          🔬 {fmt(yields.science)} {tech ? <small>{pct(Math.min(1, f.researchProgress / cost))}</small> : <small className="warn">—</small>}
        </span>
        <span className="yield" title="Part de la culture produite en France (victoire à 18 %)">
          🎭 {pct(cultureShare(state, f.code), 1)}
        </span>
        <span className="yield" title="Capital politique">
          🏛️ {fmt(f.politicalCapital)}
        </span>
        <span className={`yield ${f.energy.balance < 0 ? 'neg' : ''}`} title="Bilan électrique (MW)">
          ⚡ {f.energy.balance >= 0 ? '+' : ''}{compact(f.energy.balance)}
        </span>
        <span className="yield" title="Réchauffement climatique">
          🌡️ +{fmt(state.climate.warming, 2)} °C
        </span>
      </div>
      <div className="spacer" />
      <div className="turn">
        {turnLabel(state.turn)}
      </div>
      <div className="tb-buttons">
        <nav className="tb-nav" aria-label="Panneaux">
          {NAV.map(([id, icon, label]) => (
            <button
              key={id}
              className={`btn btn-icon${panel === id ? ' active' : ''}`}
              onClick={() => openPanel(panel === id ? null : id)}
              aria-label={label}
              title={label}
              aria-pressed={panel === id}
            >
              <span aria-hidden>{icon}</span>
              <span className="lbl">{label}</span>
            </button>
          ))}
        </nav>
        <button
          className="btn"
          onClick={() => {
            save();
            notify('Partie sauvegardée dans ce navigateur');
          }}
          title="Sauvegarder"
        >
          <span className="lbl">Sauver</span>
          <span className="btn-icon-only" aria-hidden>
            💾
          </span>
        </button>
        <button className="btn" onClick={quit} title="Menu">
          <span className="lbl">Menu</span>
          <span className="btn-icon-only" aria-hidden>
            ✕
          </span>
        </button>
        <button className="btn btn-end" onClick={() => endTurn()} disabled={busy || !!state.winner}>
          {busy ? 'Calcul…' : 'Fin du tour'}
        </button>
      </div>
    </header>
  );
}

export function NavBar() {
  const panel = useStore((s) => s.panel);
  const openPanel = useStore((s) => s.openPanel);
  return (
    <nav className="navbar">
      {NAV.map(([id, icon, label]) => (
        <button key={id} className={panel === id ? 'active' : ''} onClick={() => openPanel(panel === id ? null : id)} aria-label={label}>
          <span aria-hidden>{icon}</span>
          <small>{label}</small>
        </button>
      ))}
    </nav>
  );
}
