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
      <div className="brand">
        <strong>DataCiv</strong>
        <span className="muted">{f.nom}</span>
      </div>
      <div className="resources">
        <span className="res" title="Date (un tour = un trimestre)">📅 {turnLabel(state.turn)}</span>
        <Why causes={f.lastIncome} title="Revenu net par tour">
          <span className="res">
            💰 {compact(f.treasury)} <small className={net < 0 ? 'neg' : 'pos'}>{net >= 0 ? '+' : ''}{fmt(net)}</small>
          </span>
        </Why>
        {f.debt > 0 && <span className="res neg" title="Dette régionale">🏦 −{compact(f.debt)}</span>}
        <span className="res" title={tech ? `Recherche : ${tech.nom}` : 'Aucune recherche en cours'}>
          🔬 {fmt(yields.science)} {tech ? <small>{tech.nom} {pct(Math.min(1, f.researchProgress / cost))}</small> : <small className="warn">à choisir</small>}
        </span>
        <span className="res" title="Part de la culture produite en France (victoire à 18 %)">🎭 {pct(cultureShare(state, f.code), 1)}</span>
        <span className="res" title="Capital politique">🏛️ {fmt(f.politicalCapital)}</span>
        <span className={`res ${f.energy.balance < 0 ? 'neg' : ''}`} title="Bilan électrique (MW)">⚡ {f.energy.balance >= 0 ? '+' : ''}{compact(f.energy.balance)}</span>
        <span className="res" title="Réchauffement climatique">🌡️ +{fmt(state.climate.warming, 2)} °C</span>
      </div>
      <div className="actions">
        <button
          className="ghost"
          onClick={() => {
            save();
            notify('Partie sauvegardée dans ce navigateur');
          }}
        >
          Sauver
        </button>
        <button className="ghost" onClick={quit}>
          Menu
        </button>
        <button className="primary end-turn" onClick={() => endTurn()} disabled={busy || !!state.winner}>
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
