import { ACCORD_LABELS, accordUtility, buildContext, routeAllowed, routeCapacity, routeGold, score, scoreBreakdown, type AccordType } from '@dataciv/engine';
import { useMemo, useState } from 'react';
import { FACTION_COLORS, hex } from '../map/colors';
import { usePlayer, useStore } from '../store';
import { fmt } from '../ui/format';
import { Panel, Section, Tabs } from '../ui/Panel';
import { Bar, StatRow } from '../ui/StatRow';
import { Why } from '../ui/Why';

const ACCORDS = Object.keys(ACCORD_LABELS) as AccordType[];

/** Relations, accords, embargos, classement et routes commerciales. */
export function DiplomacyPanel() {
  const [tab, setTab] = useState<'regions' | 'routes'>('regions');
  const openPanel = useStore((s) => s.openPanel);
  return (
    <Panel title="Diplomatie" kind="Relations" onClose={() => openPanel(null)}>
      <Tabs tabs={[['regions', 'Régions'], ['routes', 'Routes commerciales']]} value={tab} onChange={setTab} />
      {tab === 'regions' ? <Regions /> : <Routes />}
    </Panel>
  );
}

function Regions() {
  const p = usePlayer()!;
  const world = useStore((s) => s.world)!;
  const act = useStore((s) => s.act);
  const { state, faction: me } = p;
  const rivals = Object.values(state.factions)
    .filter((f) => !f.eliminated)
    .map((f) => ({ f, score: score(state, world, f.code) }))
    .sort((a, b) => b.score - a.score);
  return (
    <>
      {state.proposals.length > 0 && (
        <Section title="Propositions reçues">
          {state.proposals.map((pr) => (
            <div key={pr.id} className="card">
              <span>
                <strong>{state.factions[pr.from].nom}</strong> propose : {ACCORD_LABELS[pr.type]}
              </span>
              <div className="row">
                <button className="primary small" onClick={() => act({ type: 'answer', id: pr.id, accept: true })}>Accepter</button>
                <button className="ghost small" onClick={() => act({ type: 'answer', id: pr.id, accept: false })}>Refuser</button>
              </div>
            </div>
          ))}
        </Section>
      )}
      <Section title="Classement" aside={<small>score</small>}>
        <ul className="list">
          {rivals.map(({ f, score: s }, i) => {
            const mine = f.code === me.code;
            const relation = mine ? 0 : (me.relations[f.code] ?? 0);
            const embargo = me.embargoes.includes(f.code);
            return (
              <li key={f.code} className="card" style={{ borderLeft: `4px solid ${hex(FACTION_COLORS[f.code])}` }}>
                <span className="card-title">
                  {i + 1}. {f.nom} {mine && <small className="muted">(vous)</small>}
                  <Why causes={scoreBreakdown(state, world, f.code)} title="Score" digits={0}>
                    <span>{fmt(s)}</span>
                  </Why>
                </span>
                {!mine && (
                  <>
                    <Bar value={relation + 100} max={200} color={relation < 0 ? 'var(--neg)' : 'var(--pos)'} label={`Relations ${relation > 0 ? '+' : ''}${fmt(relation)}`} />
                    <div>
                      {(me.accords[f.code] ?? []).map((a) => <span key={a} className="tag">{ACCORD_LABELS[a]}</span>)}
                      {embargo && <span className="tag neg">Embargo</span>}
                    </div>
                    <div className="row">
                      {ACCORDS.filter((a) => !(me.accords[f.code] ?? []).includes(a)).map((a) => {
                        const u = accordUtility(state, me.code, f.code, a);
                        return (
                          <button key={a} className="secondary small" disabled={embargo} onClick={() => act({ type: 'accord', to: f.code, accord: a })} title={`Intérêt estimé pour ${f.nom} : ${fmt(u, 1)} (accepte si positif)`}>
                            {ACCORD_LABELS[a]} <span className={u > 0 ? 'pos' : 'neg'}>{u > 0 ? '✓' : '✗'}</span>
                          </button>
                        );
                      })}
                      <button className="danger small" onClick={() => act({ type: 'embargo', to: f.code })}>
                        {embargo ? 'Lever l’embargo' : 'Embargo'}
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </Section>
    </>
  );
}

function Routes() {
  const p = usePlayer()!;
  const world = useStore((s) => s.world)!;
  const act = useStore((s) => s.act);
  const { state, faction: me } = p;
  const mine = state.cities.filter((c) => c.faction === me.code).sort((a, b) => b.pop - a.pop);
  const [from, setFrom] = useState(mine[0]?.id ?? 0);
  const capacity = useMemo(() => routeCapacity(state, buildContext(state, world), me.code), [state, world, me.code]);
  const routes = state.tradeRoutes.filter((r) => r.faction === me.code);
  const destinations = useMemo(
    () =>
      state.cities
        .filter((c) => !routeAllowed(state, world, from, c.id))
        .map((c) => ({ c, gold: routeGold(state, world, from, c.id).origin }))
        .sort((a, b) => b.gold - a.gold)
        .slice(0, 12),
    [state, world, from],
  );
  return (
    <>
      <Section title="Routes actives" aside={<small>{routes.length} / {capacity}</small>}>
        {routes.length === 0 && <p className="muted">Aucune route. Les routes rapportent de l’or aux deux villes, davantage entre régions et sur longue distance.</p>}
        {routes.map((r) => (
          <StatRow
            key={r.id}
            label={`${state.cities[r.from].nom} → ${state.cities[r.to].nom}`}
            value={
              <span className="row">
                +{fmt(routeGold(state, world, r.from, r.to).origin, 1)} 💰
                <button className="ghost small" onClick={() => act({ type: 'cancelRoute', id: r.id })}>×</button>
              </span>
            }
          />
        ))}
      </Section>
      <Section title="Nouvelle route">
        <select value={from} onChange={(e) => setFrom(Number(e.target.value))}>
          {mine.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
        </select>
        <ul className="list" style={{ marginTop: 8 }}>
          {destinations.map(({ c, gold }) => (
            <li key={c.id}>
              <button className="card" style={{ width: '100%', textAlign: 'left' }} disabled={routes.length >= capacity} onClick={() => act({ type: 'route', from, to: c.id })}>
                <span className="card-title">
                  {c.nom}
                  <small className="pos">+{fmt(gold, 1)} 💰/tour</small>
                </span>
                <span className="effects">{state.factions[c.faction].nom}</span>
              </button>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
